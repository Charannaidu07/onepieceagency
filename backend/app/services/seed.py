import json
from sqlalchemy.orm import Session
from ..auth.security import hash_password
from ..config import get_settings
from ..models.package import AgencySetting, ServicePackage
from ..models.user import User


DEFAULT_PACKAGES = [
    # Tickets
    {
        "category": "tickets",
        "sub_category": "Flights",
        "title": "Domestic Flight Concierge Booking",
        "description": "End-to-end flight booking from Hyderabad / Bengaluru / Vijayawada with seat selection and priority support.",
        "price": 5500.0,
        "advance_amount": 0.0,
        "duration_or_unit": "Per Ticket (Est.)",
        "highlights": ["Instant e-ticket & boarding alerts", "Best fare search", "Reschedule assistance"],
        "is_customizable": False,
    },
    {
        "category": "tickets",
        "sub_category": "Trains",
        "title": "Express / AC Train Ticket Assistance",
        "description": "Confirmed rail itinerary planning for Kurnool, Secunderabad, Tirupati, Bengaluru & pan-India routes.",
        "price": 1200.0,
        "advance_amount": 0.0,
        "duration_or_unit": "Per Passenger (Est.)",
        "highlights": ["PNR tracking", "Sleeper / 3AC / 2AC options", "Zero hassle booking"],
        "is_customizable": False,
    },
    {
        "category": "tickets",
        "sub_category": "Buses",
        "title": "Luxury AC Sleeper Bus Booking",
        "description": "Volvo & BharatBenz AC sleeper seats from Kurnool to Hyderabad, Bengaluru, Chennai, and Vijayawada.",
        "price": 950.0,
        "advance_amount": 0.0,
        "duration_or_unit": "Per Seat",
        "highlights": ["Verified luxury operators", "Live boarding point SMS", "24/7 support"],
        "is_customizable": False,
    },
    # Tours
    {
        "category": "tours",
        "sub_category": "Tirupati & Srisailam",
        "title": "Tirupati – Srisailam Pilgrimage Package",
        "description": "3-Day AC cab & hotel tour package starting from Kurnool with darshan coordination.",
        "price": 18500.0,
        "advance_amount": 0.0,
        "duration_or_unit": "3 Days / 2 Nights",
        "highlights": ["Private AC SUV", "Verified 3-star stay", "Doorstep pickup in Kurnool"],
        "is_customizable": False,
    },
    {
        "category": "tours",
        "sub_category": "Goa & Coastal",
        "title": "Goa Luxury Getaway Package",
        "description": "4-Day curated Goa tour with resort stay, North & South Goa sightseeing, and round-trip travel.",
        "price": 24999.0,
        "advance_amount": 0.0,
        "duration_or_unit": "4 Days / 3 Nights",
        "highlights": ["Beachside resort stay", "Private sightseeing transfers", "Breakfast included"],
        "is_customizable": False,
    },
    {
        "category": "tours",
        "sub_category": "Customized Tour",
        "title": "Bespoke Family / Group Tour (Customized)",
        "description": "Tailor your own destinations, hotels, and fleet. Agency reviews and collects advance upon approval.",
        "price": 0.0,
        "advance_amount": 5000.0,
        "duration_or_unit": "Custom Itinerary",
        "highlights": ["100% custom itinerary", "Advance payment after approval", "Dedicated tour manager"],
        "is_customizable": True,
    },
    # Events
    {
        "category": "events",
        "sub_category": "DJ & Sound",
        "title": "Signature DJ & Concert Lighting Package",
        "description": "High-power line-array sound, truss lighting, CO2 jets, and pro DJ for birthdays & sangeet nights.",
        "price": 25000.0,
        "advance_amount": 0.0,
        "duration_or_unit": "Per Event (6 Hrs)",
        "highlights": ["Pro DJ & MC", "Concert LED & moving heads", "Backup generator ready"],
        "is_customizable": False,
    },
    {
        "category": "events",
        "sub_category": "Marriage",
        "title": "Royal Wedding Decor & Mandapam Package",
        "description": "Complete floral stage, entrance arch, ambient lighting, and guest welcome hospitality.",
        "price": 125000.0,
        "advance_amount": 0.0,
        "duration_or_unit": "Full Wedding Day",
        "highlights": ["Custom floral mandap", "LED backdrop & stage", "On-site event coordinator"],
        "is_customizable": False,
    },
    {
        "category": "events",
        "sub_category": "Customized Event",
        "title": "Bespoke Marriage / Birthday / Corporate Event",
        "description": "Tell us your guest count, venue, DJ, catering, and decor vision. Pay full after mutual quotation approval.",
        "price": 0.0,
        "advance_amount": 0.0,
        "duration_or_unit": "Custom Event",
        "highlights": ["Tailored quotation", "Both-party approval flow", "Full execution team"],
        "is_customizable": True,
    },
    # Logistics
    {
        "category": "logistics",
        "sub_category": "Packers & Movers",
        "title": "2BHK Home Shifting (Kurnool Local / Regional)",
        "description": "Multi-layer bubble & corrugated packing, loading, closed-container transport, and unloading.",
        "price": 14500.0,
        "advance_amount": 0.0,
        "duration_or_unit": "Up to 2BHK",
        "highlights": ["3-layer protective packing", "Trained crew", "GPS-tracked closed truck"],
        "is_customizable": False,
    },
    {
        "category": "logistics",
        "sub_category": "Transport",
        "title": "Commercial & Parcel Transport Booking",
        "description": "Dedicated pickup / LCV / container goods transport across Andhra Pradesh, Telangana & Karnataka.",
        "price": 6500.0,
        "advance_amount": 0.0,
        "duration_or_unit": "Per Trip (Base)",
        "highlights": ["Door-to-door delivery", "Verified drivers", "On-time transit guarantee"],
        "is_customizable": False,
    },
]

DEFAULT_SETTINGS = [
    ("agency_name", "ONE PIECE AGENCY", "Public agency display name"),
    ("agency_tagline", "RUN LAST WIN FIRST", "Brand slogan"),
    ("agency_city", "Kurnool, Andhra Pradesh - 518001", "Primary office location"),
    ("proprietor_1", "Bommana Praveen Kumar Reddy (+91 9581397831)", "Primary proprietor contact"),
    ("proprietor_2", "Paladi Yugandhar (+91 7337475787)", "Co-proprietor contact"),
    ("custom_tour_advance_percent", "30", "Default advance percentage for customized tour quotations"),
    ("gst_percent", "0", "Optional tax percentage applied on quotations"),
    ("support_email", "charanedamalapati2005@gmail.com", "Agency support & alert email"),
]


def seed_initial_data(db: Session) -> None:
    settings = get_settings()

    admin_email = settings.ADMIN_EMAIL.lower()
    existing_admin = db.query(User).filter(User.email == admin_email).first()
    if not existing_admin:
        db.add(
            User(
                name=settings.ADMIN_NAME,
                phone=settings.ADMIN_PHONE,
                email=admin_email,
                password_hash=hash_password(settings.ADMIN_PASSWORD),
                role="admin",
                auth_provider="local",
                is_verified=True,
                city="Kurnool",
                address="Kurnool, Pin 518001",
            )
        )

    if db.query(ServicePackage).count() == 0:
        for pkg in DEFAULT_PACKAGES:
            db.add(
                ServicePackage(
                    category=pkg["category"],
                    sub_category=pkg["sub_category"],
                    title=pkg["title"],
                    description=pkg["description"],
                    price=pkg["price"],
                    advance_amount=pkg["advance_amount"],
                    duration_or_unit=pkg["duration_or_unit"],
                    highlights_json=json.dumps(pkg["highlights"]),
                    is_customizable=pkg["is_customizable"],
                    is_active=True,
                )
            )

    for key, value, desc in DEFAULT_SETTINGS:
        if not db.query(AgencySetting).filter(AgencySetting.key == key).first():
            db.add(AgencySetting(key=key, value=value, description=desc))

    db.commit()

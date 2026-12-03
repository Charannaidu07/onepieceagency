from sqlalchemy.orm import Session
from ..core.config import get_settings
from ..core.security import hash_password
from ..models import (
    AvailabilitySlot,
    Category,
    CateringMenu,
    CateringMenuItem,
    NotificationTemplate,
    Package,
    PackageItem,
    Service,
    ServiceArea,
    ServiceFormField,
    Subcategory,
    SystemSetting,
    User,
    Vendor,
    Worker,
)


SEED_CATALOG = [
    {
        "name": "Tickets Booking",
        "slug": "tickets-booking",
        "icon": "Ticket",
        "description": "Agency-assisted flight, train, and luxury sleeper bus ticket booking from Kurnool & across India.",
        "subcategories": [
            ("Flight tickets", "flight-tickets"),
            ("Train tickets", "train-tickets"),
            ("Bus tickets", "bus-tickets"),
        ],
        "services": [
            {
                "name": "Agency-Assisted Ticket Booking (Flights / Trains / Buses)",
                "slug": "agency-ticket-booking",
                "sub_slug": "flight-tickets",
                "description": "Submit your journey details. Our team checks live authorized carrier fares, sends a confirmed payment request, and issues your verified PNR / e-ticket.",
                "pricing_model": "custom_quote",
                "payment_policy": "full",
                "workflow_type": "ticket_assisted",
                "starting_price_paise": 95000,
                "base_price_paise": 0,
                "fields": [
                    ("transport_type", "Transport Type", "dropdown", ["Flight", "Train", "Bus"], True),
                    ("source", "From City / Station / Airport", "text", [], True),
                    ("destination", "To City / Station / Airport", "text", [], True),
                    ("travel_date", "Travel Date", "date", [], True),
                    ("return_date", "Return Date (if round-trip)", "date", [], False),
                    ("passengers", "Number of Passengers", "number", [], True),
                    ("passenger_names", "Passenger Names & Ages", "textarea", [], True),
                    ("travel_class", "Travel Class / Coach", "dropdown", ["Economy", "Business", "Sleeper", "3AC", "2AC", "AC Sleeper"], True),
                    ("preferred_time", "Preferred Departure Time", "time", [], False),
                ],
            },
        ],
    },
    {
        "name": "Tours and Travels",
        "slug": "tours-and-travels",
        "icon": "Compass",
        "description": "Domestic, international, family, group, honeymoon, pilgrimage, and bespoke customized tour packages.",
        "subcategories": [
            ("Domestic tours", "domestic-tours"),
            ("International tours", "international-tours"),
            ("Family tours", "family-tours"),
            ("Group tours", "group-tours"),
            ("Honeymoon packages", "honeymoon-packages"),
            ("Pilgrimage tours", "pilgrimage-tours"),
            ("Customized tours", "customized-tours"),
        ],
        "services": [
            {
                "name": "Fixed Tour Packages",
                "slug": "fixed-tour-packages",
                "sub_slug": "pilgrimage-tours",
                "description": "Curated domestic, pilgrimage, family, and honeymoon tour packages with transparent inclusions.",
                "pricing_model": "per_person",
                "payment_policy": "full",
                "workflow_type": "package",
                "starting_price_paise": 1850000,
                "base_price_paise": 1850000,
                "fields": [
                    ("travelers", "Number of Travelers", "number", [], True),
                    ("start_date", "Preferred Start Date", "date", [], True),
                    ("pickup_city", "Pickup City", "text", [], True),
                    ("special_notes", "Dietary / Room Preferences", "textarea", [], False),
                ],
                "packages": [
                    {
                        "name": "Tirupati & Srisailam Pilgrimage (Demo Package)",
                        "slug": "tirupati-srisailam-pilgrimage",
                        "destination_or_scope": "Tirupati & Srisailam",
                        "duration_label": "3 Days / 2 Nights",
                        "days_count": 3,
                        "nights_count": 2,
                        "price_paise": 1850000,
                        "advance_percentage": 0,
                        "is_customizable": False,
                        "items": [
                            ("included", "Private AC SUV from Kurnool", "Doorstep pickup and drop in Kurnool (518001)"),
                            ("included", "3-Star Hotel Accommodation", "Twin-sharing rooms with breakfast"),
                            ("excluded", "Temple VIP Darshan Tickets", "Charged at actuals if requested"),
                        ],
                    },
                    {
                        "name": "Goa Coastal Family Retreat (Demo Package)",
                        "slug": "goa-coastal-family-retreat",
                        "destination_or_scope": "North & South Goa",
                        "duration_label": "4 Days / 3 Nights",
                        "days_count": 4,
                        "nights_count": 3,
                        "price_paise": 2499900,
                        "advance_percentage": 0,
                        "is_customizable": False,
                        "items": [
                            ("included", "Beachside Resort Stay", "Breakfast & airport/station transfers included"),
                            ("included", "Sightseeing Cab", "Full-day North & South Goa private cab"),
                        ],
                    },
                ],
            },
            {
                "name": "Customized Tour Request",
                "slug": "customized-tours",
                "sub_slug": "customized-tours",
                "description": "Design your custom itinerary. Agency prepares itinerary & quotation; after customer acceptance, pay advance via Razorpay.",
                "pricing_model": "custom_quote",
                "payment_policy": "advance",
                "workflow_type": "customized_tour",
                "starting_price_paise": 0,
                "base_price_paise": 0,
                "advance_percentage": 30,
                "fields": [
                    ("destination", "Preferred Destinations", "text", [], True),
                    ("tour_type", "Tour Style", "dropdown", ["Domestic", "International", "Family", "Group", "Honeymoon", "Pilgrimage"], True),
                    ("days_nights", "Duration (Days / Nights)", "text", [], True),
                    ("travelers", "Travelers Count", "number", [], True),
                    ("hotel_tier", "Hotel Category", "radio", ["3 Star", "4 Star", "5 Star Luxury"], True),
                    ("transport_pref", "Transport Preference", "checkbox", ["Flight", "Train", "AC SUV", "Tempo Traveller"], False),
                    ("budget_notes", "Budget & Itinerary Notes", "textarea", [], True),
                ],
            },
        ],
    },
    {
        "name": "Event Management",
        "slug": "event-management",
        "icon": "PartyPopper",
        "description": "Weddings, engagements, birthdays, anniversaries, corporate events, DJ nights, and luxury decor.",
        "subcategories": [
            ("Weddings", "weddings"),
            ("Engagements", "engagements"),
            ("Birthdays", "birthdays"),
            ("Anniversaries", "anniversaries"),
            ("Corporate events", "corporate-events"),
            ("Get-togethers", "get-togethers"),
            ("DJ services", "dj-services"),
            ("Event decoration", "event-decoration"),
        ],
        "services": [
            {
                "name": "Event Packages & Customized Events",
                "slug": "event-management-service",
                "sub_slug": "weddings",
                "description": "Predefined event packages (full payment) or bespoke customized events (full Razorpay payment after both agency and customer accept the quotation).",
                "pricing_model": "custom_quote",
                "payment_policy": "full_after_approval",
                "workflow_type": "customized_event",
                "starting_price_paise": 2500000,
                "fields": [
                    ("event_type", "Event Type", "dropdown", ["Wedding", "Engagement", "Birthday", "Anniversary", "Corporate", "Get-Together", "DJ Night"], True),
                    ("event_date", "Event Date", "date", [], True),
                    ("event_time", "Event Start Time", "time", [], True),
                    ("venue", "Venue / Hall Address", "address", [], True),
                    ("guest_count", "Expected Guest Count", "number", [], True),
                    ("services_needed", "Services Needed", "multi_select", ["Stage Decor", "Pro DJ & Sound", "Lighting", "Catering", "Photography"], True),
                    ("budget", "Estimated Budget (INR)", "number", [], False),
                    ("ref_image", "Reference Decor Image", "image", [], False),
                ],
                "packages": [
                    {
                        "name": "Signature DJ & Concert Lighting (Demo Package)",
                        "slug": "signature-dj-concert-lighting",
                        "destination_or_scope": "Kurnool & Nearby",
                        "duration_label": "6 Hours",
                        "days_count": 1,
                        "nights_count": 0,
                        "price_paise": 2500000,
                        "advance_percentage": 0,
                        "is_customizable": False,
                        "items": [
                            ("included", "Line-Array Sound + Pro DJ", "6 hours continuous performance"),
                            ("included", "LED Moving Heads & Truss", "Complete stage lighting rig"),
                        ],
                    },
                ],
            },
        ],
    },
    {
        "name": "Logistics",
        "slug": "logistics",
        "icon": "Truck",
        "description": "Goods transportation, packers & movers, household/commercial relocation, and vehicle transport.",
        "subcategories": [
            ("Goods transportation", "goods-transportation"),
            ("Packers and movers", "packers-and-movers"),
            ("Household relocation", "household-relocation"),
            ("Commercial transportation", "commercial-transportation"),
            ("Vehicle transportation", "vehicle-transportation"),
            ("Local transport", "local-transport"),
            ("Long-distance transport", "long-distance-transport"),
        ],
        "services": [
            {
                "name": "Packers, Movers & Goods Transport",
                "slug": "packers-movers-logistics",
                "sub_slug": "packers-and-movers",
                "description": "Reliable household shifting and commercial transport. Agency confirms availability and final price before full payment.",
                "pricing_model": "custom_quote",
                "payment_policy": "full",
                "workflow_type": "logistics",
                "starting_price_paise": 650000,
                "fields": [
                    ("pickup_address", "Pickup Address", "address", [], True),
                    ("drop_address", "Drop Address", "address", [], True),
                    ("transport_type", "Logistics Service Type", "dropdown", ["Packers & Movers", "Household Relocation", "Goods Transport", "Commercial Transport", "Vehicle Transport"], True),
                    ("moving_date", "Moving Date", "date", [], True),
                    ("goods_type", "Goods Description", "text", [], True),
                    ("approx_weight", "Approximate Weight (kg)", "number", [], False),
                    ("item_count", "Number of Items / Boxes", "number", [], True),
                    ("vehicle_req", "Vehicle Requirement", "dropdown", ["Pickup / Tata Ace", "14ft Closed Truck", "17ft Container", "Shared Load"], True),
                    ("floor_no", "Floor Number", "number", [], True),
                    ("lift_available", "Lift Available?", "radio", ["Yes", "No"], True),
                    ("loading_needed", "Loading & Unloading Crew Needed?", "checkbox", ["Yes, include crew"], False),
                    ("goods_photo", "Goods Photograph", "image", [], False),
                ],
            },
        ],
    },
    {
        "name": "Pest Control",
        "slug": "pest-control",
        "icon": "Bug",
        "description": "Safe odorless general pest, cockroach, termite, bedbug, mosquito, and rodent treatments.",
        "subcategories": [
            ("General pest control", "general-pest-control"),
            ("Cockroach control", "cockroach-control"),
            ("Termite treatment", "termite-treatment"),
            ("Bedbug treatment", "bedbug-treatment"),
            ("Mosquito control", "mosquito-control"),
            ("Rodent control", "rodent-control"),
        ],
        "services": [
            {
                "name": "Residential & Commercial Pest Control",
                "slug": "pest-control-service",
                "sub_slug": "general-pest-control",
                "description": "Certified pest control treatment in Kurnool with inspection or fixed BHK pricing.",
                "pricing_model": "fixed",
                "payment_policy": "full",
                "workflow_type": "home_service",
                "base_price_paise": 149900,
                "starting_price_paise": 149900,
                "inspection_fee_paise": 29900,
                "fields": [
                    ("pest_type", "Pest Type", "dropdown", ["General Pest", "Cockroach", "Termite", "Bedbug", "Mosquito", "Rodent"], True),
                    ("property_size", "Property Size", "dropdown", ["1 BHK", "2 BHK", "3 BHK", "Villa / Commercial"], True),
                    ("affected_area", "Affected Areas", "text", [], True),
                    ("severity", "Infestation Severity", "radio", ["Mild", "Moderate", "Severe"], True),
                    ("pin_code", "PIN Code", "text", [], True),
                    ("issue_photo", "Photo (Optional)", "image", [], False),
                ],
            },
        ],
    },
    {
        "name": "Home Cleaning",
        "slug": "home-cleaning",
        "icon": "Sparkles",
        "description": "Bathroom, kitchen, deep full-home cleaning for furnished & unfurnished properties.",
        "subcategories": [
            ("Bathroom cleaning", "bathroom-cleaning"),
            ("Kitchen cleaning", "kitchen-cleaning"),
            ("Full home cleaning", "full-home-cleaning"),
            ("Deep cleaning", "deep-cleaning"),
            ("Furnished house cleaning", "furnished-house-cleaning"),
            ("Unfurnished house cleaning", "unfurnished-house-cleaning"),
        ],
        "services": [
            {
                "name": "Deep Home, Kitchen & Bathroom Cleaning",
                "slug": "home-deep-cleaning",
                "sub_slug": "full-home-cleaning",
                "description": "Trained housekeeping specialists with eco-safe machines and hospital-grade disinfectants.",
                "pricing_model": "fixed",
                "payment_policy": "full",
                "workflow_type": "home_service",
                "base_price_paise": 349900,
                "starting_price_paise": 79900,
                "fields": [
                    ("cleaning_scope", "Cleaning Type", "dropdown", ["Full Home Deep Cleaning", "Bathroom Cleaning", "Kitchen Cleaning", "Furnished House", "Unfurnished House"], True),
                    ("bhk", "BHK / Size", "dropdown", ["1 BHK", "2 BHK", "3 BHK", "4+ BHK / Villa"], True),
                    ("bathrooms_count", "Number of Bathrooms", "number", [], False),
                    ("furnished_status", "Furnishing", "radio", ["Furnished", "Unfurnished"], True),
                    ("pin_code", "PIN Code", "text", [], True),
                ],
            },
        ],
    },
    {
        "name": "Home Repairs",
        "slug": "home-repairs",
        "icon": "Wrench",
        "description": "Verified electricians, plumbers, carpenters, and home fixture installations.",
        "subcategories": [
            ("Electrician", "electrician"),
            ("Plumber", "plumber"),
            ("Carpenter", "carpenter"),
            ("Home installation", "home-installation"),
            ("Appliance repair", "appliance-repair"),
        ],
        "services": [
            {
                "name": "Electrician, Plumber & Carpenter On-Demand",
                "slug": "home-repairs-service",
                "sub_slug": "electrician",
                "description": "Inspection & repair service. Additional spare-part/repair quotes require customer approval before payment.",
                "pricing_model": "inspection",
                "payment_policy": "inspection_then_quote",
                "workflow_type": "home_service",
                "base_price_paise": 39900,
                "starting_price_paise": 39900,
                "inspection_fee_paise": 29900,
                "fields": [
                    ("trade_type", "Technician Required", "dropdown", ["Electrician", "Plumber", "Carpenter", "Home Installation"], True),
                    ("property_type", "Property Type", "radio", ["Apartment", "Independent House", "Commercial"], True),
                    ("fixture_count", "Number of Fixtures / Points", "number", [], False),
                    ("problem_desc", "Problem Description", "textarea", [], True),
                    ("pin_code", "PIN Code", "text", [], True),
                    ("issue_photo", "Photo of Issue", "image", [], False),
                ],
            },
        ],
    },
    {
        "name": "Appliance Services",
        "slug": "appliance-services",
        "icon": "Cpu",
        "description": "AC, geyser, washing machine, water purifier, and gas stove service and repair.",
        "subcategories": [
            ("AC service and repair", "ac-service-and-repair"),
            ("Geyser service and repair", "geyser-service-and-repair"),
            ("Washing machine service and repair", "washing-machine-service"),
            ("Water purifier service", "water-purifier-service"),
            ("Stove service and repair", "stove-service-and-repair"),
        ],
        "services": [
            {
                "name": "AC, Geyser, Washing Machine & RO Purifier Repair",
                "slug": "appliance-repair-service",
                "sub_slug": "ac-service-and-repair",
                "description": "Multi-brand home appliance servicing with transparent inspection and spare-part approval.",
                "pricing_model": "inspection",
                "payment_policy": "inspection_then_quote",
                "workflow_type": "home_service",
                "base_price_paise": 49900,
                "starting_price_paise": 49900,
                "inspection_fee_paise": 29900,
                "fields": [
                    ("appliance", "Appliance", "dropdown", ["AC", "Geyser", "Washing Machine", "Water Purifier", "Stove / Hob"], True),
                    ("brand_model", "Brand & Model", "text", [], True),
                    ("variant", "Type / Capacity (e.g. Split 1.5T / Front-Load)", "text", [], True),
                    ("unit_count", "Number of Units", "number", [], True),
                    ("issue_desc", "Issue Description", "textarea", [], True),
                    ("pin_code", "PIN Code", "text", [], True),
                ],
            },
        ],
    },
    {
        "name": "Beauty Services",
        "slug": "beauty-services",
        "icon": "HeartHandshake",
        "description": "Bridal makeup, party makeup, engagement styling, and bridal/traditional mehndi artists.",
        "subcategories": [
            ("Bridal makeup", "bridal-makeup"),
            ("Party makeup", "party-makeup"),
            ("Engagement makeup", "engagement-makeup"),
            ("Professional makeup", "professional-makeup"),
            ("Bridal mehndi", "bridal-mehndi"),
            ("Traditional mehndi", "traditional-mehndi"),
            ("Party mehndi", "party-mehndi"),
        ],
        "services": [
            {
                "name": "Bridal & Party Makeup / Mehndi Artistry",
                "slug": "beauty-makeup-mehndi",
                "sub_slug": "bridal-makeup",
                "description": "Verified makeup & mehndi artists at your venue or home with package and custom quote options.",
                "pricing_model": "custom_quote",
                "payment_policy": "advance",
                "workflow_type": "beauty",
                "starting_price_paise": 450000,
                "advance_percentage": 25,
                "fields": [
                    ("occasion", "Occasion", "text", [], True),
                    ("event_date", "Event Date", "date", [], True),
                    ("location", "Venue / Home Location", "address", [], True),
                    ("people_count", "Number of People", "number", [], True),
                    ("makeup_type", "Makeup Type", "dropdown", ["HD Bridal", "Airbrush Bridal", "Engagement", "Party Makeup", "None"], True),
                    ("mehndi_type", "Mehndi Type", "dropdown", ["Bridal Mehndi", "Traditional Mehndi", "Party Mehndi", "None"], True),
                    ("trial_req", "Trial Session Required?", "radio", ["Yes", "No"], True),
                    ("ref_photo", "Reference Look Photo", "image", [], False),
                ],
            },
        ],
    },
    {
        "name": "Photography",
        "slug": "photography",
        "icon": "Camera",
        "description": "Wedding, pre-wedding, birthday, corporate photography, cinematic videography & drone coverage.",
        "subcategories": [
            ("Wedding photography", "wedding-photography"),
            ("Pre-wedding photography", "pre-wedding-photography"),
            ("Birthday photography", "birthday-photography"),
            ("Event photography", "event-photography"),
            ("Corporate photography", "corporate-photography"),
            ("Videography", "videography"),
            ("Customized photography packages", "customized-photography"),
        ],
        "services": [
            {
                "name": "Wedding, Event & Candid Photography",
                "slug": "photography-videography",
                "sub_slug": "wedding-photography",
                "description": "Candid, traditional, cinematic films, albums, and legally compliant drone shoots with private cloud delivery.",
                "pricing_model": "custom_quote",
                "payment_policy": "advance",
                "workflow_type": "photography",
                "starting_price_paise": 1500000,
                "advance_percentage": 30,
                "fields": [
                    ("event_type", "Event Type", "dropdown", ["Wedding", "Pre-Wedding", "Birthday", "Corporate", "Other Event"], True),
                    ("event_date", "Event Date", "date", [], True),
                    ("venue", "Venue", "address", [], True),
                    ("duration_hrs", "Duration (Hours / Days)", "text", [], True),
                    ("photographers_count", "Number of Photographers", "number", [], True),
                    ("requirements", "Coverage Required", "multi_select", ["Candid Photography", "Traditional Photography", "Cinematic Videography", "Printed Album", "Drone Coverage"], True),
                    ("budget", "Estimated Budget (INR)", "number", [], False),
                ],
            },
        ],
    },
    {
        "name": "Catering",
        "slug": "catering",
        "icon": "UtensilsCrossed",
        "description": "Wedding, birthday, corporate veg & non-veg buffet catering with live counters.",
        "subcategories": [
            ("Wedding catering", "wedding-catering"),
            ("Birthday catering", "birthday-catering"),
            ("Corporate catering", "corporate-catering"),
            ("Vegetarian catering", "vegetarian-catering"),
            ("Non-vegetarian catering", "non-vegetarian-catering"),
            ("Buffet catering", "buffet-catering"),
            ("Customized menus", "customized-menus"),
        ],
        "services": [
            {
                "name": "Royal Wedding & Event Catering",
                "slug": "catering-service",
                "sub_slug": "wedding-catering",
                "description": "Hygienic Andhra, South & North Indian menus with per-plate pricing, live counters, and serving staff.",
                "pricing_model": "per_person",
                "payment_policy": "advance",
                "workflow_type": "catering",
                "starting_price_paise": 45000,
                "advance_percentage": 30,
                "fields": [
                    ("event_type", "Event Type", "text", [], True),
                    ("event_date", "Event Date", "date", [], True),
                    ("venue", "Venue Address", "address", [], True),
                    ("guest_count", "Guest Count", "number", [], True),
                    ("diet_pref", "Dietary Preference", "radio", ["Pure Veg", "Veg + Non-Veg", "Jain / Special Diet"], True),
                    ("meal_slots", "Meals Required", "multi_select", ["Breakfast", "Lunch", "High Tea", "Dinner"], True),
                    ("live_counters", "Live Counters & Staff Notes", "textarea", [], False),
                    ("budget_per_person", "Budget Per Person (INR)", "number", [], False),
                ],
            },
        ],
    },
]


def seed_all(db: Session) -> None:
    settings = get_settings()

    # Admin bootstrap (only if explicitly invoked or dev startup)
    admin_email = settings.ADMIN_EMAIL.lower()
    if not db.query(User).filter(User.email == admin_email).first():
        db.add(
            User(
                name=settings.ADMIN_NAME,
                phone=settings.ADMIN_PHONE,
                email=admin_email,
                password_hash=hash_password(settings.ADMIN_PASSWORD),
                role="admin",
                is_verified=True,
                is_active=True,
            )
        )

    # Seed Categories, Subcategories, Services, Form Fields, Demo Packages
    if db.query(Category).count() == 0:
        for cat_idx, cat_data in enumerate(SEED_CATALOG):
            cat = Category(
                name=cat_data["name"],
                slug=cat_data["slug"],
                description=cat_data["description"],
                icon=cat_data["icon"],
                sort_order=cat_idx,
                seo_title=f"{cat_data['name']} in Kurnool | One Piece Agency",
                seo_description=cat_data["description"],
            )
            db.add(cat)
            db.flush()

            sub_map = {}
            for sub_idx, (sub_name, sub_slug) in enumerate(cat_data["subcategories"]):
                sub = Subcategory(
                    category_id=cat.id,
                    name=sub_name,
                    slug=sub_slug,
                    sort_order=sub_idx,
                )
                db.add(sub)
                db.flush()
                sub_map[sub_slug] = sub

            for svc_idx, svc_data in enumerate(cat_data["services"]):
                sub_obj = sub_map.get(svc_data["sub_slug"])
                svc = Service(
                    category_id=cat.id,
                    subcategory_id=sub_obj.id if sub_obj else None,
                    name=svc_data["name"],
                    slug=svc_data["slug"],
                    description=svc_data["description"],
                    pricing_model=svc_data["pricing_model"],
                    payment_policy=svc_data["payment_policy"],
                    workflow_type=svc_data["workflow_type"],
                    base_price_paise=svc_data.get("base_price_paise", 0),
                    starting_price_paise=svc_data.get("starting_price_paise", 0),
                    inspection_fee_paise=svc_data.get("inspection_fee_paise", 0),
                    advance_percentage=svc_data.get("advance_percentage", 0),
                    is_demo_price=True,
                    is_featured=(svc_idx == 0),
                    sort_order=svc_idx,
                    terms_and_conditions="Demo pricing shown for development preview. Final price is confirmed by One Piece Agency.",
                    cancellation_policy="Free cancellation up to 24 hours before scheduled slot unless third-party ticket rules apply.",
                    seo_title=f"{svc_data['name']} — One Piece Agency Kurnool",
                    seo_description=svc_data["description"][:280],
                )
                db.add(svc)
                db.flush()

                for f_idx, (fkey, label, ftype, opts, req) in enumerate(svc_data.get("fields", [])):
                    db.add(
                        ServiceFormField(
                            service_id=svc.id,
                            field_key=fkey,
                            label=label,
                            field_type=ftype,
                            options_json=opts,
                            is_required=req,
                            sort_order=f_idx,
                        )
                    )

                for p_idx, pkg_data in enumerate(svc_data.get("packages", [])):
                    pkg = Package(
                        service_id=svc.id,
                        name=pkg_data["name"],
                        slug=pkg_data["slug"],
                        description=pkg_data.get("description", svc_data["description"]),
                        destination_or_scope=pkg_data["destination_or_scope"],
                        duration_label=pkg_data["duration_label"],
                        days_count=pkg_data["days_count"],
                        nights_count=pkg_data["nights_count"],
                        price_paise=pkg_data["price_paise"],
                        advance_percentage=pkg_data["advance_percentage"],
                        is_customizable=pkg_data["is_customizable"],
                        is_demo_price=True,
                        is_featured=True,
                        sort_order=p_idx,
                    )
                    db.add(pkg)
                    db.flush()
                    for i_idx, (itype, ititle, idetail) in enumerate(pkg_data.get("items", [])):
                        db.add(
                            PackageItem(
                                package_id=pkg.id,
                                item_type=itype,
                                title=ititle,
                                detail=idetail,
                                sort_order=i_idx,
                            )
                        )

    # Service areas (Kurnool PIN codes)
    for pin, city in [("518001", "Kurnool"), ("518002", "Kurnool"), ("518003", "Kurnool"), ("518004", "Kurnool")]:
        if not db.query(ServiceArea).filter(ServiceArea.pin_code == pin).first():
            db.add(ServiceArea(pin_code=pin, city=city, district="Kurnool", state="Andhra Pradesh", surcharge_paise=0))

    # Availability slots
    if db.query(AvailabilitySlot).count() == 0:
        for label, s, e in [
            ("09:00 AM - 11:00 AM", "09:00", "11:00"),
            ("11:00 AM - 01:00 PM", "11:00", "13:00"),
            ("02:00 PM - 04:00 PM", "14:00", "16:00"),
            ("04:00 PM - 06:00 PM", "16:00", "18:00"),
        ]:
            db.add(AvailabilitySlot(slot_label=label, start_time=s, end_time=e, capacity=4))

    # Catering Menus (Demo)
    if db.query(CateringMenu).count() == 0:
        veg_menu = CateringMenu(
            name="Royal Andhra Pure Veg Buffet (Demo Menu)",
            diet_type="veg",
            meal_type="lunch",
            price_per_person_paise=45000,
            min_guests=50,
            is_demo_price=True,
        )
        db.add(veg_menu)
        db.flush()
        for fcat, iname in [("Starters", "Paneer Tikka"), ("Main Course", "Gutti Vankaya & Veg Biryani"), ("Desserts", "Double Ka Meetha")]:
            db.add(CateringMenuItem(menu_id=veg_menu.id, food_category=fcat, name=iname, is_veg=True))

    # Sample Workers & Vendors
    if db.query(Worker).count() == 0:
        db.add(Worker(name="Suresh Reddy", phone="9848011223", specialization="Appliance & AC Technician", service_areas_json=["518001", "518002"], experience_years=6))
        db.add(Worker(name="Kiran Kumar", phone="9848044556", specialization="Deep Cleaning & Pest Specialist", service_areas_json=["518001", "518003"], experience_years=5))
    if db.query(Vendor).count() == 0:
        db.add(Vendor(name="Rayalaseema Luxury Travels & Movers", phone="9581397831", specialization="Logistics & Tour Fleet", service_areas_json=["518001"], agreed_charge_paise=0))

    # Notification Templates
    default_templates = [
        ("new_booking", "both", "booking_received_v1", "Booking Received ({{reference}}) — One Piece Agency", "Hello {{name}}, your booking {{reference}} for {{service}} has been received. Status: {{status}}."),
        ("quotation_sent", "both", "quotation_sent_v1", "Quotation Ready ({{reference}}) — One Piece Agency", "Hello {{name}}, quotation for {{reference}} is ready (Total: INR {{amount}}). Review and accept in your dashboard."),
        ("payment_success", "both", "payment_success_v1", "Payment Receipt {{receipt}} — One Piece Agency", "Payment of INR {{amount}} confirmed for {{reference}}. Receipt: {{receipt}}."),
        ("booking_confirmed", "both", "booking_confirmed_v1", "Booking Confirmed ({{reference}}) — One Piece Agency", "Your booking {{reference}} is CONFIRMED! Thank you for choosing One Piece Agency."),
    ]
    for ev, ch, wa_name, subj, body in default_templates:
        if not db.query(NotificationTemplate).filter(NotificationTemplate.event_key == ev).first():
            db.add(NotificationTemplate(event_key=ev, channel=ch, whatsapp_template_name=wa_name, email_subject_template=subj, body_template=body))

    # System Settings
    default_settings = [
        ("business_name", "ONE PIECE AGENCY", "Legal display name", True),
        ("tagline", "RUN LAST WIN FIRST", "Brand slogan", True),
        ("address", "Kurnool, Andhra Pradesh - 518001", "Office address", True),
        ("proprietors", "Bommana Praveen Kumar Reddy (9581397831) & Paladi Yugandhar (7337475787)", "Agency proprietors", True),
        ("gstin", "", "Configured GSTIN (shown on PDF invoices only when non-empty)", False),
        ("gst_percentage", "0", "Tax percentage applied when GSTIN is configured", True),
        ("enable_bookings_with_demo_prices", "true", "Development flag allowing bookings while demo prices are active", False),
    ]
    for k, v, d, pub in default_settings:
        if not db.query(SystemSetting).filter(SystemSetting.key == k).first():
            db.add(SystemSetting(key=k, value=v, description=d, is_public=pub))

    db.commit()

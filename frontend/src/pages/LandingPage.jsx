import { useState } from 'react';
import {
  Ticket,
  PartyPopper,
  Truck,
  Phone,
  MapPin,
  MessageCircle,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Clock,
  Award,
  Compass,
  CalendarPlus,
} from 'lucide-react';
import CompassEmblem from '../components/CompassEmblem.jsx';
import { AGENCY, PROPRIETORS, SERVICES, PILLARS } from '../data/agencyData.js';

const SERVICE_ICONS = {
  tickets: Ticket,
  events: PartyPopper,
  logistics: Truck,
};

const PILLAR_ICONS = [Award, Clock, ShieldCheck];

const FALLBACK_PACKAGES = [
  {
    id: 'f1',
    category: 'tours',
    sub_category: 'Tirupati & Srisailam',
    title: 'Tirupati – Srisailam Pilgrimage Package',
    description: '3-Day AC cab & hotel tour package starting from Kurnool with darshan coordination.',
    price: 18500,
    duration_or_unit: '3 Days / 2 Nights',
    is_customizable: false,
    highlights: ['Private AC SUV', 'Verified 3-star stay', 'Doorstep pickup in Kurnool'],
  },
  {
    id: 'f2',
    category: 'events',
    sub_category: 'DJ & Sound',
    title: 'Signature DJ & Concert Lighting Package',
    description: 'High-power line-array sound, truss lighting, and pro DJ for birthdays & sangeet nights.',
    price: 25000,
    duration_or_unit: 'Per Event (6 Hrs)',
    is_customizable: false,
    highlights: ['Pro DJ & MC', 'Concert LED & moving heads', 'Backup generator ready'],
  },
  {
    id: 'f3',
    category: 'logistics',
    sub_category: 'Packers & Movers',
    title: '2BHK Home Shifting (Kurnool Local / Regional)',
    description: 'Multi-layer bubble & corrugated packing, loading, closed-container transport, and unloading.',
    price: 14500,
    duration_or_unit: 'Up to 2BHK',
    is_customizable: false,
    highlights: ['3-layer protective packing', 'Trained crew', 'GPS-tracked closed truck'],
  },
];

export default function LandingPage({ packages = [], onOpenBooking }) {
  const [activePackageCat, setActivePackageCat] = useState('all');
  const displayPackages = packages.length > 0 ? packages : FALLBACK_PACKAGES;
  const filteredPackages =
    activePackageCat === 'all'
      ? displayPackages
      : displayPackages.filter((p) => p.category === activePackageCat);

  const servicePresets = {
    tickets: { category: 'tickets', bookingType: 'booking_form', subCategory: 'Flights', price: 5500 },
    events: { category: 'events', bookingType: 'customized', subCategory: 'Marriage', price: 0 },
    logistics: { category: 'logistics', bookingType: 'booking_form', subCategory: 'Packers & Movers', price: 14500 },
  };

  return (
    <main id="top" style={{ flex: 1 }}>
      {/* Hero Section */}
      <section className="hero-section facet-bg">
        <div className="container-max" style={{ textAlign: 'center' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.38rem 0.95rem',
              borderRadius: '9999px',
              border: '1px solid rgba(212, 175, 55, 0.35)',
              background: 'rgba(212, 175, 55, 0.08)',
              color: 'var(--gold-light)',
              fontSize: '0.78rem',
              fontWeight: 600,
              letterSpacing: '0.14em',
              marginBottom: '1.5rem',
            }}
          >
            <MapPin size={14} />
            <span>
              {AGENCY.location.toUpperCase()} • PIN {AGENCY.pinCode}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.25rem' }}>
            <CompassEmblem className="w-24 h-24" />
          </div>

          <h1
            className="font-display gold-gradient-text"
            style={{
              margin: 0,
              fontSize: 'clamp(2.15rem, 5.2vw, 3.85rem)',
              fontWeight: 800,
              letterSpacing: '0.08em',
              lineHeight: 1.12,
            }}
          >
            {AGENCY.name}
          </h1>

          <p
            className="font-display"
            style={{
              marginTop: '0.65rem',
              marginBottom: '1.25rem',
              fontSize: 'clamp(0.95rem, 2.2vw, 1.35rem)',
              letterSpacing: '0.34em',
              color: 'var(--gold-light)',
            }}
          >
            {AGENCY.tagline}
          </p>

          <p
            style={{
              maxWidth: '700px',
              margin: '0 auto 2rem',
              color: 'var(--text-muted)',
              fontSize: '1.04rem',
              lineHeight: 1.7,
            }}
          >
            Complete online booking &amp; concierge management for{' '}
            <strong style={{ color: 'var(--text-primary)' }}>Tickets &amp; Tours</strong>,{' '}
            <strong style={{ color: 'var(--text-primary)' }}>Events &amp; DJ</strong>, and{' '}
            <strong style={{ color: 'var(--text-primary)' }}>Logistics &amp; Movers</strong> — with instant Razorpay checkout, live approval tracking, and WhatsApp &amp; Email updates.
          </p>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: '0.9rem',
              marginBottom: '2.5rem',
            }}
          >
            <button
              type="button"
              onClick={() => onOpenBooking(servicePresets.tickets)}
              className="btn-gold"
              style={{ padding: '0.88rem 1.75rem', fontSize: '0.96rem' }}
            >
              <Sparkles size={17} />
              <span>Book Service / Request Quote</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenBooking({ category: 'tours', bookingType: 'customized', subCategory: 'Customized Tour', price: 0 })
              }
              className="btn-outline-gold"
              style={{ padding: '0.88rem 1.65rem', fontSize: '0.96rem' }}
            >
              <Compass size={17} />
              <span>Plan Customized Tour</span>
            </button>
            <a
              href={`https://wa.me/${PROPRIETORS[0].whatsapp}?text=${encodeURIComponent(
                'Hello One Piece Agency, I would like to enquire about your services.'
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-outline-gold"
              style={{ padding: '0.88rem 1.5rem', fontSize: '0.96rem' }}
            >
              <MessageCircle size={17} />
              <span>WhatsApp Proprietors</span>
            </a>
          </div>

          {/* Quick Proprietors Bar */}
          <div
            className="gold-border-glow"
            style={{
              maxWidth: '780px',
              margin: '0 auto',
              background: 'rgba(14, 16, 23, 0.85)',
              borderRadius: '1rem',
              padding: '1rem 1.4rem',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-around',
              gap: '1rem',
            }}
          >
            {PROPRIETORS.map((prop) => (
              <a
                key={prop.id}
                href={`tel:${prop.tel}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  textDecoration: 'none',
                  color: 'var(--text-primary)',
                }}
              >
                <span
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '0.55rem',
                    background: 'linear-gradient(135deg, #f3dc84, #c59b27)',
                    color: '#09090c',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Phone size={15} />
                </span>
                <div style={{ textAlign: 'left' }}>
                  <div
                    style={{
                      fontSize: '0.72rem',
                      color: 'var(--gold-light)',
                      letterSpacing: '0.06em',
                      fontWeight: 600,
                    }}
                  >
                    {prop.name.toUpperCase()}
                  </div>
                  <div style={{ fontSize: '0.98rem', fontWeight: 700 }}>{prop.phone}</div>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      <div className="divider-gold" />

      {/* Services Section */}
      <section id="services" className="section-pad">
        <div className="container-max">
          <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
            <span style={{ fontSize: '0.78rem', letterSpacing: '0.24em', color: 'var(--gold)', fontWeight: 700 }}>
              OUR CORE VERTICALS
            </span>
            <h2
              className="font-display gold-gradient-text"
              style={{ fontSize: 'clamp(1.65rem, 3.2vw, 2.35rem)', margin: '0.45rem 0 0.65rem' }}
            >
              Three Pillars of Excellence
            </h2>
            <p style={{ color: 'var(--text-muted)', maxWidth: '620px', margin: '0 auto' }}>
              Book instantly with Razorpay or submit a customized tour/event quotation for mutual agency approval.
            </p>
          </div>

          <div className="grid-3">
            {SERVICES.map((service) => {
              const Icon = SERVICE_ICONS[service.id];
              return (
                <article key={service.id} className="service-card gold-border-glow">
                  <div>
                    <div
                      style={{
                        width: '52px',
                        height: '52px',
                        borderRadius: '0.9rem',
                        background: 'rgba(212, 175, 55, 0.14)',
                        border: '1px solid rgba(212, 175, 55, 0.35)',
                        color: 'var(--gold-light)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '1.25rem',
                      }}
                    >
                      <Icon size={25} />
                    </div>

                    <h3
                      className="font-display"
                      style={{
                        margin: '0 0 0.35rem',
                        fontSize: '1.35rem',
                        color: 'var(--gold-light)',
                        letterSpacing: '0.04em',
                      }}
                    >
                      {service.title}
                    </h3>
                    <div style={{ fontSize: '0.82rem', color: 'var(--gold)', fontWeight: 600, marginBottom: '0.9rem' }}>
                      {service.subtitle}
                    </div>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.94rem', lineHeight: 1.65, marginBottom: '1.2rem' }}>
                      {service.description}
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '1.25rem' }}>
                      {service.items.map((item) => (
                        <span key={item} className="chip">
                          {item}
                        </span>
                      ))}
                    </div>
                    <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 1.5rem', display: 'grid', gap: '0.5rem' }}>
                      {service.highlights.map((hl) => (
                        <li
                          key={hl}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            fontSize: '0.86rem',
                            color: '#dcd7cc',
                          }}
                        >
                          <CheckCircle2 size={15} color="#d4af37" style={{ flexShrink: 0 }} />
                          <span>{hl}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenBooking(servicePresets[service.id])}
                    className="btn-outline-gold"
                    style={{ width: '100%', padding: '0.72rem 1rem', fontSize: '0.88rem' }}
                  >
                    <span>Book {service.title}</span>
                    <ArrowRight size={15} />
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Packages Catalog */}
      <section id="packages" className="section-pad" style={{ background: 'rgba(14, 16, 23, 0.55)' }}>
        <div className="container-max">
          <div style={{ textAlign: 'center', marginBottom: '1.8rem' }}>
            <span style={{ fontSize: '0.78rem', letterSpacing: '0.24em', color: 'var(--gold)', fontWeight: 700 }}>
              CURATED PACKAGES &amp; SERVICES
            </span>
            <h2
              className="font-display gold-gradient-text"
              style={{ fontSize: 'clamp(1.55rem, 3vw, 2.2rem)', margin: '0.4rem 0 0.85rem' }}
            >
              Ready-to-Book Packages &amp; Custom Quotes
            </h2>
            <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '0.55rem' }}>
              {[
                { id: 'all', label: 'All' },
                { id: 'tickets', label: 'Tickets' },
                { id: 'tours', label: 'Tours' },
                { id: 'events', label: 'Events' },
                { id: 'logistics', label: 'Logistics' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActivePackageCat(tab.id)}
                  className={activePackageCat === tab.id ? 'btn-gold' : 'btn-outline-gold'}
                  style={{ padding: '0.48rem 1rem', fontSize: '0.82rem' }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid-3">
            {filteredPackages.map((pkg) => {
              const bookingType = pkg.is_customizable
                ? 'customized'
                : pkg.category === 'tickets' || pkg.category === 'logistics'
                  ? 'booking_form'
                  : 'package';
              return (
                <article key={pkg.id} className="service-card gold-border-glow">
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                      <span className="chip" style={{ textTransform: 'uppercase' }}>
                        {pkg.category} • {pkg.sub_category}
                      </span>
                      <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        {pkg.duration_or_unit}
                      </span>
                    </div>
                    <h3 className="font-display" style={{ margin: '0 0 0.45rem', fontSize: '1.12rem', color: 'var(--gold-light)' }}>
                      {pkg.title}
                    </h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.6, marginBottom: '1rem' }}>
                      {pkg.description}
                    </p>
                    <div style={{ marginBottom: '1.1rem' }}>
                      {pkg.price > 0 ? (
                        <div className="gold-gradient-text" style={{ fontSize: '1.35rem', fontWeight: 800 }}>
                          INR {Number(pkg.price).toLocaleString('en-IN')}
                        </div>
                      ) : (
                        <div style={{ color: 'var(--gold-light)', fontSize: '0.95rem', fontWeight: 700 }}>
                          Custom Quotation (Approval Flow)
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onOpenBooking({
                        category: pkg.category,
                        bookingType,
                        subCategory: pkg.sub_category,
                        packageId: typeof pkg.id === 'number' ? pkg.id : undefined,
                        title: pkg.title,
                        price: pkg.price,
                      })
                    }
                    className="btn-gold"
                    style={{ width: '100%', padding: '0.7rem', fontSize: '0.86rem' }}
                  >
                    <CalendarPlus size={15} />
                    <span>{pkg.is_customizable ? 'Request Quotation' : 'Book This Package'}</span>
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why Choose Us */}
      <section id="why-us" className="section-pad">
        <div className="container-max">
          <div style={{ textAlign: 'center', marginBottom: '2.2rem' }}>
            <span style={{ fontSize: '0.78rem', letterSpacing: '0.24em', color: 'var(--gold)', fontWeight: 700 }}>
              {AGENCY.subTagline}
            </span>
            <h2
              className="font-display gold-gradient-text"
              style={{ fontSize: 'clamp(1.55rem, 3vw, 2.2rem)', margin: '0.4rem 0 0' }}
            >
              Built on Trust &amp; Execution
            </h2>
          </div>

          <div className="grid-3">
            {PILLARS.map((pillar, idx) => {
              const Icon = PILLAR_ICONS[idx];
              return (
                <div
                  key={pillar.title}
                  className="gold-border-glow"
                  style={{
                    background: 'var(--bg-card)',
                    borderRadius: '1rem',
                    padding: '1.5rem',
                    display: 'flex',
                    gap: '1rem',
                    alignItems: 'flex-start',
                  }}
                >
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '0.75rem',
                      background: 'rgba(212, 175, 55, 0.12)',
                      color: 'var(--gold-light)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={21} />
                  </div>
                  <div>
                    <h3 style={{ margin: '0 0 0.35rem', fontSize: '1.05rem', color: 'var(--gold-light)' }}>
                      {pillar.title}
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                      {pillar.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Contact & Proprietors */}
      <section id="contact" className="section-pad" style={{ background: 'rgba(14, 16, 23, 0.55)' }}>
        <div className="container-max">
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <span style={{ fontSize: '0.78rem', letterSpacing: '0.24em', color: 'var(--gold)', fontWeight: 700 }}>
              PROPRIETORS &amp; OFFICE
            </span>
            <h2
              className="font-display gold-gradient-text"
              style={{ fontSize: 'clamp(1.55rem, 3vw, 2.2rem)', margin: '0.4rem 0 0' }}
            >
              Connect With Us Directly
            </h2>
          </div>

          <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
            {PROPRIETORS.map((prop) => (
              <div
                key={prop.id}
                className="gold-border-glow"
                style={{
                  background: 'var(--bg-card)',
                  borderRadius: '1.1rem',
                  padding: '1.65rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.75rem', letterSpacing: '0.18em', color: 'var(--gold)', fontWeight: 700 }}>
                    {prop.role.toUpperCase()}
                  </div>
                  <h3 className="font-display" style={{ margin: '0.35rem 0 0.2rem', fontSize: '1.22rem' }}>
                    {prop.name}
                  </h3>
                  <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--gold-light)' }}>
                    +91 {prop.phone}
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.7rem' }}>
                  <a href={`tel:${prop.tel}`} className="btn-gold" style={{ padding: '0.62rem 1.2rem', fontSize: '0.86rem' }}>
                    <Phone size={15} />
                    <span>Call {prop.phone}</span>
                  </a>
                  <a
                    href={`https://wa.me/${prop.whatsapp}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-outline-gold"
                    style={{ padding: '0.62rem 1.2rem', fontSize: '0.86rem' }}
                  >
                    <MessageCircle size={15} />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>
            ))}
          </div>

          <div
            className="gold-border-glow"
            style={{
              background: 'var(--bg-card)',
              borderRadius: '1.1rem',
              padding: '1.4rem 1.75rem',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '0.75rem',
                  background: 'rgba(212, 175, 55, 0.14)',
                  color: 'var(--gold-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <MapPin size={22} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--gold-light)' }}>
                  {AGENCY.location} • Pin {AGENCY.pinCode}
                </div>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  Andhra Pradesh, India — Serving Local &amp; Pan-India Routes
                </div>
              </div>
            </div>

            <div style={{ fontSize: '0.82rem', letterSpacing: '0.18em', color: 'var(--gold)', fontWeight: 700 }}>
              {AGENCY.categoryLine}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

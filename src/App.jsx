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
  Copy,
  Check,
} from 'lucide-react';
import CompassEmblem from './components/CompassEmblem.jsx';
import { AGENCY, PROPRIETORS, SERVICES, PILLARS } from './data/agencyData.js';

const SERVICE_ICONS = {
  tickets: Ticket,
  events: PartyPopper,
  logistics: Truck,
};

const PILLAR_ICONS = [Award, Clock, ShieldCheck];

export default function App() {
  const [selectedService, setSelectedService] = useState('Tickets Booking');
  const [subCategory, setSubCategory] = useState('Flights');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [travelOrEventDate, setTravelOrEventDate] = useState('');
  const [details, setDetails] = useState('');
  const [selectedProprietor, setSelectedProprietor] = useState(PROPRIETORS[0].id);
  const [copied, setCopied] = useState(false);

  const activeServiceObj =
    SERVICES.find((s) => s.title === selectedService) || SERVICES[0];

  function handleSelectServiceCard(service) {
    setSelectedService(service.title);
    setSubCategory(service.items[0]);
    const el = document.getElementById('enquiry');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }

  function buildMessage() {
    const lines = [
      `Hello *One Piece Agency*,`,
      `I would like to enquire about *${selectedService}* (${subCategory}).`,
      customerName ? `• Name: ${customerName}` : null,
      customerPhone ? `• Phone: ${customerPhone}` : null,
      travelOrEventDate ? `• Preferred Date: ${travelOrEventDate}` : null,
      details ? `• Details: ${details}` : null,
    ].filter(Boolean);
    return lines.join('\n');
  }

  function handleWhatsAppSubmit(e) {
    e.preventDefault();
    const proprietor =
      PROPRIETORS.find((p) => p.id === selectedProprietor) || PROPRIETORS[0];
    const url = `https://wa.me/${proprietor.whatsapp}?text=${encodeURIComponent(
      buildMessage()
    )}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  async function handleCopyEnquiry() {
    try {
      await navigator.clipboard.writeText(buildMessage().replace(/\*/g, ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top Navigation */}
      <header className="nav-bar">
        <div className="container-max nav-inner">
          <a
            href="#top"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              textDecoration: 'none',
            }}
          >
            <CompassEmblem className="w-10 h-10" />
            <div>
              <div
                className="font-display gold-gradient-text"
                style={{ fontSize: '1.05rem', fontWeight: 700, letterSpacing: '0.08em' }}
              >
                {AGENCY.name}
              </div>
              <div
                style={{
                  fontSize: '0.68rem',
                  letterSpacing: '0.22em',
                  color: 'var(--text-muted)',
                }}
              >
                {AGENCY.tagline}
              </div>
            </div>
          </a>

          <nav className="nav-links" aria-label="Primary">
            <a href="#services" className="nav-link">
              Services
            </a>
            <a href="#why-us" className="nav-link">
              Why Us
            </a>
            <a href="#enquiry" className="nav-link">
              Book / Enquire
            </a>
            <a href="#contact" className="nav-link">
              Contact
            </a>
          </nav>

          <a
            href={`tel:${PROPRIETORS[0].tel}`}
            className="btn-gold"
            style={{ padding: '0.58rem 1.1rem', fontSize: '0.86rem' }}
          >
            <Phone size={15} />
            <span>Call Now</span>
          </a>
        </div>
      </header>

      {/* Hero Section */}
      <main id="top" style={{ flex: 1 }}>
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
                maxWidth: '680px',
                margin: '0 auto 2rem',
                color: 'var(--text-muted)',
                fontSize: '1.04rem',
                lineHeight: 1.7,
              }}
            >
              Your trusted Kurnool partner for{' '}
              <strong style={{ color: 'var(--text-primary)' }}>Tickets Booking</strong>,{' '}
              <strong style={{ color: 'var(--text-primary)' }}>Grand Events</strong>, and{' '}
              <strong style={{ color: 'var(--text-primary)' }}>Logistics & Movers</strong>.
              Luxury service, modern coordination, and personal accountability.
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
              <a
                href="#enquiry"
                className="btn-gold"
                style={{ padding: '0.88rem 1.75rem', fontSize: '0.96rem' }}
              >
                <Sparkles size={17} />
                <span>Book or Request Quote</span>
              </a>
              <a
                href={`https://wa.me/${PROPRIETORS[0].whatsapp}?text=${encodeURIComponent(
                  'Hello One Piece Agency, I would like to enquire about your services.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-outline-gold"
                style={{ padding: '0.88rem 1.65rem', fontSize: '0.96rem' }}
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
              <span
                style={{
                  fontSize: '0.78rem',
                  letterSpacing: '0.24em',
                  color: 'var(--gold)',
                  fontWeight: 700,
                }}
              >
                OUR CORE VERTICALS
              </span>
              <h2
                className="font-display gold-gradient-text"
                style={{ fontSize: 'clamp(1.65rem, 3.2vw, 2.35rem)', margin: '0.45rem 0 0.65rem' }}
              >
                Three Pillars of Excellence
              </h2>
              <p style={{ color: 'var(--text-muted)', maxWidth: '580px', margin: '0 auto' }}>
                Select any service below to immediately pre-fill an instant WhatsApp or call enquiry.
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
                      <div
                        style={{
                          fontSize: '0.82rem',
                          color: 'var(--gold)',
                          fontWeight: 600,
                          marginBottom: '0.9rem',
                        }}
                      >
                        {service.subtitle}
                      </div>

                      <p
                        style={{
                          color: 'var(--text-muted)',
                          fontSize: '0.94rem',
                          lineHeight: 1.65,
                          marginBottom: '1.2rem',
                        }}
                      >
                        {service.description}
                      </p>

                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '0.45rem',
                          marginBottom: '1.25rem',
                        }}
                      >
                        {service.items.map((item) => (
                          <span key={item} className="chip">
                            {item}
                          </span>
                        ))}
                      </div>

                      <ul
                        style={{
                          listStyle: 'none',
                          padding: 0,
                          margin: '0 0 1.5rem',
                          display: 'grid',
                          gap: '0.5rem',
                        }}
                      >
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
                      onClick={() => handleSelectServiceCard(service)}
                      className="btn-outline-gold"
                      style={{ width: '100%', padding: '0.72rem 1rem', fontSize: '0.88rem' }}
                    >
                      <span>Enquire for {service.title}</span>
                      <ArrowRight size={15} />
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Why Choose Us */}
        <section id="why-us" className="section-pad" style={{ background: 'rgba(14, 16, 23, 0.55)' }}>
          <div className="container-max">
            <div style={{ textAlign: 'center', marginBottom: '2.2rem' }}>
              <span
                style={{
                  fontSize: '0.78rem',
                  letterSpacing: '0.24em',
                  color: 'var(--gold)',
                  fontWeight: 700,
                }}
              >
                {AGENCY.subTagline}
              </span>
              <h2
                className="font-display gold-gradient-text"
                style={{ fontSize: 'clamp(1.55rem, 3vw, 2.2rem)', margin: '0.4rem 0 0' }}
              >
                Built on Trust & Execution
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

        {/* Interactive Enquiry Form */}
        <section id="enquiry" className="section-pad">
          <div className="container-max">
            <div
              className="gold-border-glow"
              style={{
                background: 'linear-gradient(160deg, rgba(19, 21, 30, 0.96), rgba(9, 10, 14, 0.98))',
                borderRadius: '1.35rem',
                padding: 'clamp(1.5rem, 4vw, 2.75rem)',
                maxWidth: '860px',
                margin: '0 auto',
              }}
            >
              <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                <span
                  style={{
                    fontSize: '0.78rem',
                    letterSpacing: '0.24em',
                    color: 'var(--gold)',
                    fontWeight: 700,
                  }}
                >
                  INSTANT BOOKING DESK
                </span>
                <h2
                  className="font-display gold-gradient-text"
                  style={{ fontSize: 'clamp(1.55rem, 3vw, 2.2rem)', margin: '0.4rem 0 0.5rem' }}
                >
                  Send Your Enquiry Directly
                </h2>
                <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.94rem' }}>
                  Fill in your trip, event, or transport details and send directly to our proprietors on WhatsApp.
                </p>
              </div>

              <form onSubmit={handleWhatsAppSubmit} style={{ display: 'grid', gap: '1.15rem' }}>
                {/* Service selector pills */}
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      color: 'var(--gold-light)',
                      marginBottom: '0.55rem',
                    }}
                  >
                    Select Service
                  </label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                    {SERVICES.map((svc) => {
                      const active = svc.title === selectedService;
                      return (
                        <button
                          key={svc.id}
                          type="button"
                          onClick={() => {
                            setSelectedService(svc.title);
                            setSubCategory(svc.items[0]);
                          }}
                          style={{
                            padding: '0.55rem 1rem',
                            borderRadius: '9999px',
                            border: active
                              ? '1px solid #f3dc84'
                              : '1px solid rgba(212, 175, 55, 0.25)',
                            background: active
                              ? 'linear-gradient(135deg, #f3dc84, #d4af37)'
                              : 'rgba(212, 175, 55, 0.06)',
                            color: active ? '#09090c' : 'var(--text-primary)',
                            fontWeight: 600,
                            fontSize: '0.86rem',
                            cursor: 'pointer',
                          }}
                        >
                          {svc.title}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid-2">
                  <div>
                    <label
                      htmlFor="sub-category"
                      style={{
                        display: 'block',
                        fontSize: '0.84rem',
                        fontWeight: 600,
                        color: 'var(--gold-light)',
                        marginBottom: '0.45rem',
                      }}
                    >
                      Category
                    </label>
                    <select
                      id="sub-category"
                      className="input-field"
                      value={subCategory}
                      onChange={(e) => setSubCategory(e.target.value)}
                    >
                      {activeServiceObj.items.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="preferred-date"
                      style={{
                        display: 'block',
                        fontSize: '0.84rem',
                        fontWeight: 600,
                        color: 'var(--gold-light)',
                        marginBottom: '0.45rem',
                      }}
                    >
                      Preferred Date (Optional)
                    </label>
                    <input
                      id="preferred-date"
                      type="date"
                      className="input-field"
                      value={travelOrEventDate}
                      onChange={(e) => setTravelOrEventDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid-2">
                  <div>
                    <label
                      htmlFor="customer-name"
                      style={{
                        display: 'block',
                        fontSize: '0.84rem',
                        fontWeight: 600,
                        color: 'var(--gold-light)',
                        marginBottom: '0.45rem',
                      }}
                    >
                      Your Name
                    </label>
                    <input
                      id="customer-name"
                      type="text"
                      required
                      placeholder="Enter your full name"
                      className="input-field"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="customer-phone"
                      style={{
                        display: 'block',
                        fontSize: '0.84rem',
                        fontWeight: 600,
                        color: 'var(--gold-light)',
                        marginBottom: '0.45rem',
                      }}
                    >
                      Mobile Number
                    </label>
                    <input
                      id="customer-phone"
                      type="tel"
                      required
                      placeholder="10-digit mobile number"
                      className="input-field"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="enquiry-details"
                    style={{
                      display: 'block',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      color: 'var(--gold-light)',
                      marginBottom: '0.45rem',
                    }}
                  >
                    Route / Event / Shifting Details
                  </label>
                  <textarea
                    id="enquiry-details"
                    rows={3}
                    placeholder="E.g. Kurnool to Hyderabad flight for 2 passengers / Marriage DJ & decor / 2BHK shifting..."
                    className="input-field"
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                  />
                </div>

                <div>
                  <label
                    htmlFor="proprietor-select"
                    style={{
                      display: 'block',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      color: 'var(--gold-light)',
                      marginBottom: '0.45rem',
                    }}
                  >
                    Send WhatsApp Message To
                  </label>
                  <select
                    id="proprietor-select"
                    className="input-field"
                    value={selectedProprietor}
                    onChange={(e) => setSelectedProprietor(e.target.value)}
                  >
                    {PROPRIETORS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.phone})
                      </option>
                    ))}
                  </select>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.85rem',
                    marginTop: '0.4rem',
                  }}
                >
                  <button
                    type="submit"
                    className="btn-gold"
                    style={{ flex: '1 1 240px', padding: '0.92rem 1.5rem', fontSize: '0.96rem' }}
                  >
                    <MessageCircle size={18} />
                    <span>Send Enquiry on WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyEnquiry}
                    className="btn-outline-gold"
                    style={{ padding: '0.92rem 1.35rem', fontSize: '0.9rem' }}
                  >
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                    <span>{copied ? 'Copied!' : 'Copy Summary'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </section>

        {/* Contact & Proprietors Section */}
        <section
          id="contact"
          className="section-pad"
          style={{ background: 'rgba(14, 16, 23, 0.55)' }}
        >
          <div className="container-max">
            <div style={{ textAlign: 'center', marginBottom: '2.2rem' }}>
              <span
                style={{
                  fontSize: '0.78rem',
                  letterSpacing: '0.24em',
                  color: 'var(--gold)',
                  fontWeight: 700,
                }}
              >
                PROPRIETORS & OFFICE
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
                    <div
                      style={{
                        fontSize: '0.75rem',
                        letterSpacing: '0.18em',
                        color: 'var(--gold)',
                        fontWeight: 700,
                      }}
                    >
                      {prop.role.toUpperCase()}
                    </div>
                    <h3
                      className="font-display"
                      style={{
                        margin: '0.35rem 0 0.2rem',
                        fontSize: '1.22rem',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {prop.name}
                    </h3>
                    <div
                      style={{
                        fontSize: '1.15rem',
                        fontWeight: 700,
                        color: 'var(--gold-light)',
                      }}
                    >
                      +91 {prop.phone}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.7rem' }}>
                    <a
                      href={`tel:${prop.tel}`}
                      className="btn-gold"
                      style={{ padding: '0.62rem 1.2rem', fontSize: '0.86rem' }}
                    >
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
                    Andhra Pradesh, India — Serving Local & Pan-India Routes
                  </div>
                </div>
              </div>

              <div
                style={{
                  fontSize: '0.82rem',
                  letterSpacing: '0.18em',
                  color: 'var(--gold)',
                  fontWeight: 700,
                }}
              >
                {AGENCY.categoryLine}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        style={{
          borderTop: '1px solid rgba(212, 175, 55, 0.2)',
          padding: '1.75rem 0',
          background: '#050507',
        }}
      >
        <div
          className="container-max"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            fontSize: '0.85rem',
            color: 'var(--text-muted)',
          }}
        >
          <div>
            <strong className="font-display" style={{ color: 'var(--gold-light)' }}>
              {AGENCY.name}
            </strong>{' '}
            • {AGENCY.tagline}
          </div>
          <div>
            {AGENCY.subTagline} • {AGENCY.domain}
          </div>
        </div>
      </footer>
    </div>
  );
}

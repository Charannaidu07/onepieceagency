import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  ArrowRight,
  ShieldCheck,
  Clock,
  Award,
  MapPin,
  Phone,
  Star,
  CheckCircle2,
  ChevronDown,
  Sparkles,
  Plane,
  Compass,
  PartyPopper,
  Truck,
} from 'lucide-react';
import { http } from '../services/http';
import { formatPaiseToINR } from '../utils/format';
import { getCategoryIcon } from '../utils/categoryIcons';
import type { Category, ServiceItem, ServicePackage } from '../types';

const QUICK_SEARCHES = [
  'Flight Tickets',
  'Tour Packages',
  'Wedding Events',
  'Packers & Movers',
  'AC Service',
  'Deep Cleaning',
];

const HERO_PILLARS = [
  {
    title: 'Tickets & Travel',
    subtitle: 'Flights, Trains & Buses with verified PNR',
    to: '/services/tickets-booking',
    icon: Plane,
    tag: 'Fast Quote',
  },
  {
    title: 'Tours & Holidays',
    subtitle: 'Fixed packages or custom family itineraries',
    to: '/services/tours-and-travels',
    icon: Compass,
    tag: 'Customizable',
  },
  {
    title: 'Events, DJ & Catering',
    subtitle: 'Weddings, birthdays, photography & decor',
    to: '/services/event-management',
    icon: PartyPopper,
    tag: 'End-to-End',
  },
  {
    title: 'Movers & Home Care',
    subtitle: 'Logistics, AC, plumbing, cleaning & beauty',
    to: '/services/logistics',
    icon: Truck,
    tag: 'Kurnool Desk',
  },
];

function policyBadgeLabel(policy: string): string {
  switch (policy) {
    case 'full':
      return 'Instant Book';
    case 'advance':
      return 'Pay Advance';
    case 'full_after_approval':
      return 'Custom Quote';
    case 'inspection_then_quote':
      return 'Inspection First';
    default:
      return 'Book Online';
  }
}

export default function HomePage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [openFaq, setOpenFaq] = useState<number>(0);

  const { data: categories = [], isLoading: catLoading } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => (await http.get('/categories')).data,
  });

  const { data: featuredPackages = [] } = useQuery<ServicePackage[]>({
    queryKey: ['packages', 'featured'],
    queryFn: async () => (await http.get('/packages', { params: { featured: true } })).data,
  });

  const { data: popularServices = [] } = useQuery<ServiceItem[]>({
    queryKey: ['services', 'featured'],
    queryFn: async () => (await http.get('/services', { params: { featured: true } })).data,
  });

  const { data: reviews = [] } = useQuery<{ id: number; rating: number; comment: string }[]>({
    queryKey: ['reviews', 'approved'],
    queryFn: async () => (await http.get('/reviews')).data,
  });

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    navigate(`/services?q=${encodeURIComponent(searchQuery.trim())}`);
  }

  const faqs = [
    {
      q: 'How do customized tours & event bookings work?',
      a: 'Tell us what you need on the booking form. Our team reviews it, sends a clear price quotation, and only asks for payment once you approve.',
    },
    {
      q: 'How do flight, train, and bus ticket bookings work?',
      a: 'Submit your route and travel dates. We verify live seat availability and exact fare, confirm the total with you, and share your e-ticket / PNR after payment.',
    },
    {
      q: 'Which areas do you serve?',
      a: 'Home services & local logistics cover Kurnool (PIN 518001–518004), while tickets, tours, events, and long-distance moving operate across India.',
    },
  ];

  return (
    <main>
      {/* Modern 2-Column Luxury Split Hero */}
      <section className="hero-grid-bg relative overflow-hidden border-b border-[#D4AF37]/20 py-12 sm:py-16 lg:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 lg:grid-cols-12 sm:px-6">
          {/* Left Column: Clear Promise + Search */}
          <div className="space-y-6 lg:col-span-7">
            <div className="pill-gold-hover inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-wider">
              <MapPin className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>Kurnool, Andhra Pradesh • PIN 518001</span>
            </div>

            <div>
              <h1 className="font-display text-3xl font-extrabold leading-tight tracking-wide text-white sm:text-5xl lg:text-[3.25rem]">
                Every Essential Service,{' '}
                <span className="bg-gradient-to-r from-[#D4AF37] via-[#F3DA8B] to-[#D4AF37] bg-clip-text text-transparent">
                  Handled Simply.
                </span>
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#B4BCC8] sm:text-base">
                Travel tickets, custom holidays, weddings &amp; DJ events, packers &amp; movers, and trusted home care — booked in minutes with clear pricing and direct owner support.
              </p>
            </div>

            {/* Search Bar */}
            <form
              onSubmit={handleSearch}
              className="gold-card flex max-w-xl flex-col gap-2 rounded-2xl p-2 sm:flex-row sm:items-center sm:rounded-full"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#D4AF37]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search flights, AC repair, wedding DJ, movers..."
                  className="w-full rounded-full bg-transparent py-2.5 pl-10 pr-4 text-sm text-white placeholder-[#9CA3AF] outline-none"
                />
              </div>
              <button type="submit" className="btn-gold px-6 py-2.5 text-xs sm:text-sm">
                Find Service
              </button>
            </form>

            {/* Quick Clickable Searches */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#9CA3AF]">Quick search:</span>
              {QUICK_SEARCHES.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => navigate(`/services?q=${encodeURIComponent(term)}`)}
                  className="pill-gold-hover cursor-pointer rounded-full px-3 py-1 text-xs font-medium"
                >
                  {term}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-1 text-xs text-[#9CA3AF]">
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-[#D4AF37]" /> Verified Quotes</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-[#D4AF37]" /> Razorpay Safe Checkout</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-[#D4AF37]" /> PDF Invoices &amp; WhatsApp Updates</span>
            </div>
          </div>

          {/* Right Column: Interactive Quick-Launch Hub Card */}
          <div className="lg:col-span-5">
            <div className="gold-card rounded-3xl p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between border-b border-[#D4AF37]/20 pb-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Quick Start</div>
                  <div className="font-display text-lg font-bold text-[#F3DA8B]">Start a Booking</div>
                </div>
                <Link to="/services" className="text-xs font-semibold text-[#D4AF37] transition hover:text-white">
                  All 11 verticals →
                </Link>
              </div>

              <div className="space-y-2.5">
                {HERO_PILLARS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.title}
                      to={item.to}
                      className="group flex items-center justify-between gap-3 rounded-2xl border border-[#D4AF37]/20 bg-[#070E18]/80 p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F3DA8B]/65 hover:bg-[#111C30] hover:shadow-[0_10px_24px_-14px_rgba(212,175,55,0.45)]"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#F3DA8B] transition-all group-hover:scale-105 group-hover:bg-[#D4AF37] group-hover:text-[#070E18]">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-white transition-colors group-hover:text-[#F3DA8B]">
                            {item.title}
                          </div>
                          <div className="text-xs text-[#9CA3AF]">{item.subtitle}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="hidden rounded-full border border-[#D4AF37]/25 px-2.5 py-0.5 text-[10px] font-semibold text-[#F3DA8B] sm:inline-block">
                          {item.tag}
                        </span>
                        <ArrowRight className="h-4 w-4 text-[#D4AF37] transition-transform group-hover:translate-x-1" />
                      </div>
                    </Link>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#D4AF37]/15 pt-3.5 text-xs">
                <span className="text-[#9CA3AF]">Need help choosing?</span>
                <div className="flex items-center gap-3">
                  <Link to="/help" className="font-semibold text-[#F3DA8B] underline transition hover:text-white">
                    Ask Help Desk
                  </Link>
                  <a href="tel:+919581397831" className="font-semibold text-white transition hover:text-[#F3DA8B]">
                    +91 9581397831
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* All 11 Service Categories with Icons */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Explore Services</span>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#F3DA8B] sm:text-3xl">All 11 Service Categories</h2>
          </div>
          <Link to="/services" className="btn-outline-gold group inline-flex items-center gap-1.5 px-4 py-2 text-xs">
            <span>Browse All Services</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>

        {catLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="gold-card h-40 animate-pulse rounded-2xl p-5" />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <div className="gold-card rounded-2xl p-8 text-center text-sm text-[#9CA3AF]">
            Loading services catalog... Please wait a moment if our server is waking up.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => {
              const Icon = getCategoryIcon(cat.slug);
              return (
                <Link
                  key={cat.id}
                  to={`/services/${cat.slug}`}
                  className="gold-card-hover group flex flex-col justify-between rounded-2xl p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#F3DA8B] transition-all duration-200 group-hover:scale-105 group-hover:border-[#F3DA8B] group-hover:bg-[#D4AF37] group-hover:text-[#070E18]">
                          <Icon className="h-5 w-5" />
                        </div>
                        <h3 className="font-display text-lg font-bold text-white transition-colors group-hover:text-[#F3DA8B]">
                          {cat.name}
                        </h3>
                      </div>
                      <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[#D4AF37] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#F3DA8B]" />
                    </div>
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#9CA3AF]">{cat.description}</p>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {cat.subcategories.slice(0, 3).map((sc) => (
                      <span
                        key={sc.id}
                        className="rounded-full border border-[#D4AF37]/20 bg-[#070E18]/90 px-2.5 py-0.5 text-[11px] text-[#D1D5DB] transition-colors group-hover:border-[#D4AF37]/50 group-hover:text-[#F3DA8B]"
                      >
                        {sc.name}
                      </span>
                    ))}
                    {cat.subcategories.length > 3 && (
                      <span className="px-1.5 py-0.5 text-[11px] text-[#9CA3AF]">+{cat.subcategories.length - 3} more</span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Featured Packages */}
      {featuredPackages.length > 0 && (
        <section className="border-y border-[#D4AF37]/15 bg-[#0E1726]/55 py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Ready-to-Book Bundles</span>
                <h2 className="font-display mt-1 text-2xl font-bold text-[#F3DA8B] sm:text-3xl">Featured Packages</h2>
              </div>
              <Link to="/services" className="text-xs font-semibold text-[#D4AF37] transition hover:text-[#F3DA8B]">
                Explore packages →
              </Link>
            </div>
            <div className="mt-7 grid gap-5 md:grid-cols-3">
              {featuredPackages.map((pkg) => (
                <div key={pkg.id} className="gold-card-hover group flex flex-col justify-between rounded-2xl p-6">
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                      <span className="font-medium text-[#D4AF37]">{pkg.duration_label || 'Flexible Schedule'}</span>
                      {pkg.is_customizable && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#D4AF37]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#F3DA8B]">
                          <Sparkles className="h-3 w-3" /> Customizable
                        </span>
                      )}
                    </div>
                    <h3 className="font-display mt-2.5 text-lg font-bold text-white transition-colors group-hover:text-[#F3DA8B]">
                      {pkg.name}
                    </h3>
                    <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#9CA3AF]">{pkg.description}</p>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-[#D4AF37]/15 pt-4">
                    <div>
                      <div className="text-[11px] text-[#9CA3AF]">{pkg.is_demo_price ? 'Sample estimate' : 'Package price'}</div>
                      <span className="text-lg font-extrabold text-[#F3DA8B]">
                        {pkg.price_paise > 0 ? formatPaiseToINR(pkg.price_paise) : 'Custom Quote'}
                      </span>
                    </div>
                    <Link to="/services" className="btn-gold inline-flex items-center gap-1 px-4 py-2 text-xs">
                      <span>Book Now</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Popular Services */}
      {popularServices.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Most Requested</span>
              <h2 className="font-display mt-1 text-2xl font-bold text-[#F3DA8B]">Popular Services</h2>
            </div>
            <Link to="/services" className="text-xs font-semibold text-[#D4AF37] transition hover:text-[#F3DA8B]">
              See all services →
            </Link>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {popularServices.slice(0, 8).map((svc) => (
              <Link
                key={svc.id}
                to={`/service/${svc.slug}`}
                className="gold-card-hover group flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <span className="inline-block rounded-full border border-[#D4AF37]/25 bg-[#070E18] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                    {policyBadgeLabel(svc.payment_policy)}
                  </span>
                  <h3 className="mt-2.5 font-semibold text-white transition-colors group-hover:text-[#F3DA8B]">{svc.name}</h3>
                  <p className="mt-1.5 line-clamp-2 text-xs text-[#9CA3AF]">{svc.description}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#D4AF37]/15 pt-3 text-xs">
                  <span className="font-bold text-[#F3DA8B]">
                    {svc.base_price_paise > 0
                      ? formatPaiseToINR(svc.base_price_paise)
                      : svc.starting_price_paise > 0
                        ? `From ${formatPaiseToINR(svc.starting_price_paise)}`
                        : 'Get Quote'}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#9CA3AF] transition-colors group-hover:text-white">
                    Book <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Connected 4-Step Process + Why Choose Us */}
      <section className="border-y border-[#D4AF37]/15 bg-[#0E1726]/55 py-14">
        <div className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6">
          <div>
            <div className="text-center">
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">4 Easy Steps</span>
              <h2 className="font-display mt-1 text-2xl font-bold text-[#F3DA8B] sm:text-3xl">How Booking Works</h2>
            </div>
            <div className="relative mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { title: 'Pick or Customize', desc: 'Select a ready package or customize exact requirements for your service.' },
                { title: 'Get Clear Quote', desc: 'See upfront fixed prices or review & approve a personalized quotation.' },
                { title: 'Pay Safely', desc: 'Complete full or advance payment via Razorpay UPI, Cards, or NetBanking.' },
                { title: 'Track & Done', desc: 'Follow booking progress, download PDF invoices/tickets, and receive WhatsApp alerts.' },
              ].map((step, i) => (
                <div key={step.title} className="gold-card-hover group relative rounded-2xl p-5">
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D4AF37] text-xs font-extrabold text-[#070E18] transition-transform duration-200 group-hover:scale-110">
                      0{i + 1}
                    </span>
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-[#D4AF37]/60">Step {i + 1}</span>
                  </div>
                  <h3 className="mt-4 font-semibold text-white transition-colors group-hover:text-[#F3DA8B]">{step.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#9CA3AF]">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {[
              { icon: ShieldCheck, title: 'Clear, Honest Pricing', desc: 'Every rupee is itemized clearly with official PDF invoices and zero surprise charges.' },
              { icon: Clock, title: 'On-Time Local Service', desc: 'Dedicated scheduling across Kurnool with assigned technicians and proactive updates.' },
              { icon: Award, title: 'Direct Owner Support', desc: 'Personally overseen by Bommana Praveen Kumar Reddy & Paladi Yugandhar (PIN 518001).' },
            ].map((item) => (
              <div key={item.title} className="gold-card-hover group flex items-start gap-3.5 rounded-2xl p-5">
                <div className="rounded-xl border border-[#D4AF37]/25 bg-[#070E18] p-2.5 text-[#D4AF37] transition-all group-hover:border-[#F3DA8B] group-hover:bg-[#D4AF37] group-hover:text-[#070E18]">
                  <item.icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-semibold text-white transition-colors group-hover:text-[#F3DA8B]">{item.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Approved Customer Reviews */}
      {reviews.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Customer Stories</span>
          <h2 className="font-display mt-1 text-2xl font-bold text-[#F3DA8B]">Verified Reviews</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {reviews.map((r) => (
              <div key={r.id} className="gold-card-hover rounded-2xl p-5">
                <div className="flex gap-1 text-[#D4AF37]">
                  {Array.from({ length: r.rating }).map((_, idx) => (
                    <Star key={idx} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[#D1D5DB]">{r.comment}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Interactive FAQ + Help Desk Card */}
      <section className="border-t border-[#D4AF37]/15 bg-[#0E1726]/55 py-14">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 lg:grid-cols-2 sm:px-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Quick Answers</span>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#F3DA8B]">Common Questions</h2>
            <div className="mt-4 space-y-3">
              {faqs.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <button
                    key={item.q}
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="gold-card w-full rounded-xl p-4 text-left transition hover:border-[#F3DA8B]/60"
                  >
                    <div className="flex items-center justify-between gap-2 text-sm font-semibold text-white">
                      <span>{item.q}</span>
                      <ChevronDown className={`h-4 w-4 shrink-0 text-[#D4AF37] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </div>
                    {isOpen && <p className="mt-2 text-xs leading-relaxed text-[#9CA3AF]">{item.a}</p>}
                  </button>
                );
              })}
              <Link to="/faq" className="group inline-flex items-center gap-1 pt-1 text-xs font-semibold text-[#F3DA8B]">
                <span>View all FAQs</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </div>

          <div className="gold-card-hover flex flex-col justify-between rounded-3xl p-6 sm:p-7">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Help Desk</span>
              <h2 className="font-display mt-1 text-2xl font-bold text-[#F3DA8B]">Need Direct Help?</h2>
              <p className="mt-2 text-sm text-[#9CA3AF]">
                Reach our Kurnool office (PIN 518001) by phone, WhatsApp, or submit a request via our Help Desk form.
              </p>
              <div className="mt-5 space-y-2.5 text-sm">
                <div className="flex items-center gap-2 text-[#E5E7EB]">
                  <CheckCircle2 className="h-4 w-4 text-[#D4AF37]" /> Bommana Praveen Kumar Reddy — +91 9581397831
                </div>
                <div className="flex items-center gap-2 text-[#E5E7EB]">
                  <CheckCircle2 className="h-4 w-4 text-[#D4AF37]" /> Paladi Yugandhar — +91 7337475787
                </div>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/help" className="btn-gold px-5 py-2.5 text-xs">Open Help Form</Link>
              <a href="tel:+919581397831" className="btn-outline-gold inline-flex items-center gap-1.5 px-5 py-2.5 text-xs">
                <Phone className="h-3.5 w-3.5" /> Call Kurnool Desk
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

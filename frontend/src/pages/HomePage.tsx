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
} from 'lucide-react';
import CompassEmblem from '../components/CompassEmblem';
import { http } from '../services/http';
import { formatPaiseToINR } from '../utils/format';
import type { Category, ServiceItem, ServicePackage } from '../types';

const QUICK_SEARCHES = [
  'Flight Tickets',
  'Tour Packages',
  'Wedding Events',
  'Packers & Movers',
  'AC Service',
  'Deep Cleaning',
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
      a: 'Tell us what you need on the booking form. Our team reviews it, shares a clear price quote, and only asks for payment once you approve.',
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
      {/* Hero Banner */}
      <section className="relative overflow-hidden border-b border-[#D4AF37]/20 bg-[radial-gradient(circle_at_top,rgba(212,175,55,0.12),transparent_58%)] py-14 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
          <div className="pill-gold-hover mx-auto mb-5 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold tracking-widest">
            <MapPin className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>KURNOOL, ANDHRA PRADESH • PIN 518001</span>
          </div>

          <div className="mb-4 flex justify-center">
            <CompassEmblem className="h-20 w-20 transition-transform duration-500 hover:scale-105 hover:rotate-6 sm:h-24 sm:w-24" />
          </div>

          <h1 className="font-display text-4xl font-extrabold tracking-wider text-[#F2D58A] sm:text-6xl">
            ONE PIECE AGENCY
          </h1>
          <p className="mt-2 font-display text-xs tracking-[0.35em] text-[#D4AF37] sm:text-sm">
            RUN LAST WIN FIRST
          </p>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#B4BCC8] sm:text-base">
            Book <strong className="text-white">travel tickets, tours, events, movers, and trusted home care</strong> in minutes — with clear quotes, safe payments, and direct Kurnool support.
          </p>

          {/* Search Services */}
          <form onSubmit={handleSearch} className="mx-auto mt-7 flex max-w-xl flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#9CA3AF]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="What do you need help with today?"
                className="input-dark pl-10"
              />
            </div>
            <button type="submit" className="btn-gold px-6 py-2.5 text-sm">
              Find Service
            </button>
          </form>

          {/* Quick Clickable Searches */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs text-[#9CA3AF]">Popular:</span>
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
        </div>
      </section>

      {/* All 11 Service Categories */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Explore Services</span>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#F2D58A] sm:text-3xl">What We Can Do For You</h2>
          </div>
          <Link to="/services" className="btn-outline-gold group inline-flex items-center gap-1.5 px-4 py-2 text-xs">
            <span>View All Services</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>

        {catLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="gold-card h-36 animate-pulse rounded-2xl p-5" />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <div className="gold-card rounded-2xl p-8 text-center text-sm text-[#9CA3AF]">
            Loading services catalog... Please wait a moment if our server is waking up.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/services/${cat.slug}`}
                className="gold-card-hover group flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-[#F2D58A] transition-colors group-hover:text-white">
                      {cat.name}
                    </h3>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D4AF37]/25 bg-[#08111D] text-[#D4AF37] transition-all group-hover:border-[#F2D58A] group-hover:bg-[#D4AF37] group-hover:text-[#08111D]">
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#9CA3AF]">{cat.description}</p>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {cat.subcategories.slice(0, 3).map((sc) => (
                    <span
                      key={sc.id}
                      className="rounded-full border border-[#D4AF37]/20 bg-[#08111D]/90 px-2.5 py-0.5 text-[11px] text-[#E5E7EB] transition-colors group-hover:border-[#D4AF37]/45 group-hover:text-[#F2D58A]"
                    >
                      {sc.name}
                    </span>
                  ))}
                  {cat.subcategories.length > 3 && (
                    <span className="px-1.5 py-0.5 text-[11px] text-[#9CA3AF]">+{cat.subcategories.length - 3} more</span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Featured Packages */}
      {featuredPackages.length > 0 && (
        <section className="border-y border-[#D4AF37]/15 bg-[#111827]/50 py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Ready-to-Book Bundles</span>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#F2D58A] sm:text-3xl">Featured Packages</h2>
            <div className="mt-7 grid gap-5 md:grid-cols-3">
              {featuredPackages.map((pkg) => (
                <div key={pkg.id} className="gold-card-hover group flex flex-col justify-between rounded-2xl p-6">
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                      <span className="font-medium text-[#D4AF37]">{pkg.duration_label || 'Flexible Schedule'}</span>
                      {pkg.is_customizable && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#D4AF37]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#F2D58A]">
                          <Sparkles className="h-3 w-3" /> Customizable
                        </span>
                      )}
                    </div>
                    <h3 className="font-display mt-2 text-lg font-bold text-white transition-colors group-hover:text-[#F2D58A]">
                      {pkg.name}
                    </h3>
                    <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#9CA3AF]">{pkg.description}</p>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-[#D4AF37]/15 pt-4">
                    <div>
                      <div className="text-[11px] text-[#9CA3AF]">{pkg.is_demo_price ? 'Sample estimate' : 'Package price'}</div>
                      <span className="text-lg font-extrabold text-[#F2D58A]">
                        {pkg.price_paise > 0 ? formatPaiseToINR(pkg.price_paise) : 'Custom Quote'}
                      </span>
                    </div>
                    <Link to="/services" className="btn-gold inline-flex items-center gap-1 px-4 py-1.5 text-xs">
                      <span>Book</span>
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
              <h2 className="font-display mt-1 text-2xl font-bold text-[#F2D58A]">Popular Services</h2>
            </div>
            <Link to="/services" className="text-xs font-semibold text-[#D4AF37] transition hover:text-[#F2D58A]">
              See all →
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
                  <span className="inline-block rounded-full border border-[#D4AF37]/25 bg-[#08111D] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                    {policyBadgeLabel(svc.payment_policy)}
                  </span>
                  <h3 className="mt-2.5 font-semibold text-white transition-colors group-hover:text-[#F2D58A]">{svc.name}</h3>
                  <p className="mt-1.5 line-clamp-2 text-xs text-[#9CA3AF]">{svc.description}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#D4AF37]/15 pt-3 text-xs">
                  <span className="font-bold text-[#F2D58A]">
                    {svc.base_price_paise > 0
                      ? formatPaiseToINR(svc.base_price_paise)
                      : svc.starting_price_paise > 0
                        ? `From ${formatPaiseToINR(svc.starting_price_paise)}`
                        : 'Get Quote'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#9CA3AF] transition-colors group-hover:text-white">
                    Book <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Simple 4-Step How It Works */}
      <section className="border-y border-[#D4AF37]/15 bg-[#111827]/50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-12">
          <div>
            <div className="text-center">
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Simple Process</span>
              <h2 className="font-display mt-1 text-2xl font-bold text-[#F2D58A] sm:text-3xl">How It Works</h2>
            </div>
            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { title: 'Choose or Customize', desc: 'Pick a service package or request custom details tailored to your needs.' },
                { title: 'Confirm Price', desc: 'See fixed prices upfront or approve your personalized quotation before paying.' },
                { title: 'Pay Safely Online', desc: 'Pay full or advance securely via UPI, Cards, or NetBanking with Razorpay.' },
                { title: 'Track & Receive', desc: 'Follow live status, download PDF receipts & tickets, and get WhatsApp alerts.' },
              ].map((step, i) => (
                <div key={step.title} className="gold-card-hover group rounded-2xl p-5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D4AF37] text-xs font-extrabold text-[#08111D] transition-transform group-hover:scale-110">
                    {i + 1}
                  </span>
                  <h3 className="mt-3 font-semibold text-white group-hover:text-[#F2D58A]">{step.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#9CA3AF]">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {[
              { icon: ShieldCheck, title: 'Clear, Honest Pricing', desc: 'Every rupee is itemized clearly with official PDF invoices and zero hidden fees.' },
              { icon: Clock, title: 'On-Time Local Service', desc: 'Dedicated scheduling across Kurnool with assigned technicians and direct updates.' },
              { icon: Award, title: 'Direct Owner Support', desc: 'Personally overseen by Bommana Praveen Kumar Reddy & Paladi Yugandhar (PIN 518001).' },
            ].map((item) => (
              <div key={item.title} className="gold-card-hover group flex items-start gap-3.5 rounded-2xl p-5">
                <div className="rounded-xl border border-[#D4AF37]/25 bg-[#08111D] p-2.5 text-[#D4AF37] transition-colors group-hover:border-[#F2D58A] group-hover:bg-[#D4AF37]/15">
                  <item.icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-semibold text-white group-hover:text-[#F2D58A]">{item.title}</div>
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
          <h2 className="font-display mt-1 text-2xl font-bold text-[#F2D58A]">Verified Reviews</h2>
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

      {/* Interactive FAQ + Direct Support */}
      <section className="border-t border-[#D4AF37]/15 bg-[#111827]/50 py-14">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 lg:grid-cols-2 sm:px-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Quick Answers</span>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#F2D58A]">Common Questions</h2>
            <div className="mt-4 space-y-3">
              {faqs.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <button
                    key={item.q}
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="gold-card w-full rounded-xl p-4 text-left transition hover:border-[#F2D58A]/55"
                  >
                    <div className="flex items-center justify-between gap-2 text-sm font-semibold text-white">
                      <span>{item.q}</span>
                      <ChevronDown className={`h-4 w-4 shrink-0 text-[#D4AF37] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </div>
                    {isOpen && <p className="mt-2 text-xs leading-relaxed text-[#9CA3AF]">{item.a}</p>}
                  </button>
                );
              })}
              <Link to="/faq" className="group inline-flex items-center gap-1 pt-1 text-xs font-semibold text-[#F2D58A]">
                <span>View all FAQs</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </div>

          <div className="gold-card-hover flex flex-col justify-between rounded-2xl p-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Help Desk</span>
              <h2 className="font-display mt-1 text-2xl font-bold text-[#F2D58A]">Need Direct Help?</h2>
              <p className="mt-2 text-sm text-[#9CA3AF]">
                Reach our Kurnool office (PIN 518001) by phone, WhatsApp, or send a quick help request.
              </p>
              <div className="mt-4 space-y-2 text-sm">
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

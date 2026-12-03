import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, ArrowRight, ShieldCheck, Clock, Award, MapPin, Phone, Star, CheckCircle2 } from 'lucide-react';
import CompassEmblem from '../components/CompassEmblem';
import { http } from '../services/http';
import { formatPaiseToINR } from '../utils/format';
import type { Category, ServiceItem, ServicePackage } from '../types';

export default function HomePage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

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

  return (
    <main>
      {/* 2. Hero Banner */}
      <section className="border-b border-[#D4AF37]/20 bg-[#08111D] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 text-center sm:px-6">
          <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/35 bg-[#111827] px-4 py-1.5 text-xs font-semibold tracking-widest text-[#F2D58A]">
            <MapPin className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>KURNOOL, ANDHRA PRADESH • PIN 518001</span>
          </div>
          <div className="mb-4 flex justify-center">
            <CompassEmblem className="h-24 w-24" />
          </div>
          <h1 className="font-display text-4xl font-extrabold tracking-wider text-[#F2D58A] sm:text-6xl">
            ONE PIECE AGENCY
          </h1>
          <p className="mt-2 font-display text-sm tracking-[0.35em] text-[#D4AF37] sm:text-base">
            RUN LAST WIN FIRST
          </p>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#9CA3AF]">
            One unified Kurnool platform for <strong className="text-white">Tickets Booking</strong>,{' '}
            <strong className="text-white">Tours</strong>, <strong className="text-white">Event Management</strong>,{' '}
            <strong className="text-white">Logistics</strong>, <strong className="text-white">Home Services</strong>,{' '}
            <strong className="text-white">Appliance Care</strong>, <strong className="text-white">Beauty &amp; Mehndi</strong>,{' '}
            <strong className="text-white">Photography</strong>, and <strong className="text-white">Catering</strong>.
          </p>

          {/* 3. Search Services */}
          <form onSubmit={handleSearch} className="mx-auto mt-8 flex max-w-xl flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#9CA3AF]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search flights, AC repair, wedding DJ, packers & movers..."
                className="input-dark pl-10"
              />
            </div>
            <button type="submit" className="btn-gold px-6 py-2.5 text-sm">
              Search Services
            </button>
          </form>
        </div>
      </section>

      {/* 4. All 11 Service Categories */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Dynamic Catalog</span>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#F2D58A] sm:text-3xl">All 11 Service Verticals</h2>
          </div>
          <Link to="/services" className="btn-outline-gold inline-flex items-center gap-1.5 px-4 py-2 text-xs">
            <span>Browse Full Catalog</span>
            <ArrowRight className="h-3.5 w-3.5" />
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
            Connect the FastAPI backend to load the dynamic service catalog.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/services/${cat.slug}`}
                className="gold-card group flex flex-col justify-between rounded-2xl p-5 transition hover:border-[#F2D58A]/60"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-bold text-[#F2D58A] group-hover:text-white">{cat.name}</h3>
                    <ArrowRight className="h-4 w-4 text-[#D4AF37] transition group-hover:translate-x-1" />
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#9CA3AF]">{cat.description}</p>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {cat.subcategories.slice(0, 4).map((sc) => (
                    <span key={sc.id} className="rounded-full border border-[#D4AF37]/25 bg-[#08111D] px-2.5 py-0.5 text-[11px] text-[#F2D58A]">
                      {sc.name}
                    </span>
                  ))}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 5. Featured Packages */}
      {featuredPackages.length > 0 && (
        <section className="border-y border-[#D4AF37]/15 bg-[#111827]/60 py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Curated Experiences</span>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#F2D58A] sm:text-3xl">Featured Packages</h2>
            <div className="mt-7 grid gap-5 md:grid-cols-3">
              {featuredPackages.map((pkg) => (
                <div key={pkg.id} className="gold-card flex flex-col justify-between rounded-2xl p-6">
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                      <span>{pkg.duration_label}</span>
                      {pkg.is_demo_price && (
                        <span className="rounded bg-[#D4AF37]/15 px-2 py-0.5 text-[10px] font-bold text-[#F2D58A]">
                          DEMO PRICE
                        </span>
                      )}
                    </div>
                    <h3 className="font-display mt-2 text-lg font-bold text-white">{pkg.name}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#9CA3AF]">{pkg.description}</p>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-[#D4AF37]/15 pt-4">
                    <span className="text-lg font-extrabold text-[#F2D58A]">
                      {pkg.price_paise > 0 ? formatPaiseToINR(pkg.price_paise) : 'Custom Quote'}
                    </span>
                    <Link to={`/services`} className="btn-gold px-4 py-1.5 text-xs">
                      Book Now
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. Popular Services */}
      {popularServices.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Quick Booking</span>
          <h2 className="font-display mt-1 text-2xl font-bold text-[#F2D58A]">Popular Services</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {popularServices.slice(0, 8).map((svc) => (
              <Link
                key={svc.id}
                to={`/service/${svc.slug}`}
                className="gold-card rounded-2xl p-5 transition hover:border-[#F2D58A]/60"
              >
                <div className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">{svc.workflow_type.replace(/_/g, ' ')}</div>
                <h3 className="mt-1 font-semibold text-white">{svc.name}</h3>
                <p className="mt-2 line-clamp-2 text-xs text-[#9CA3AF]">{svc.description}</p>
                <div className="mt-4 text-xs font-bold text-[#F2D58A]">
                  {svc.starting_price_paise > 0
                    ? `From ${formatPaiseToINR(svc.starting_price_paise)}${svc.is_demo_price ? ' (Demo)' : ''}`
                    : 'Request Custom Quotation'}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 7 & 8. How It Works + Why Choose Us */}
      <section className="border-y border-[#D4AF37]/15 bg-[#111827]/50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Workflow</span>
              <h2 className="font-display mt-1 text-2xl font-bold text-[#F2D58A]">How One Piece Agency Works</h2>
              <div className="mt-5 space-y-3">
                {[
                  'Choose a service or submit your customized tour, event, ticket, or home-care requirements.',
                  'Receive transparent quotation & availability confirmation (for customized requests, both parties approve).',
                  'Pay securely via Razorpay (UPI, Cards, NetBanking) with full/advance/balance tracking.',
                  'Get verified PDF invoices, receipts, worker assignments, and Email + WhatsApp updates.',
                ].map((step, i) => (
                  <div key={step} className="gold-card flex items-start gap-3 rounded-xl p-4 text-sm">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#D4AF37] text-xs font-bold text-[#08111D]">
                      {i + 1}
                    </span>
                    <span className="text-[#9CA3AF]">{step}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Standards</span>
              <h2 className="font-display mt-1 text-2xl font-bold text-[#F2D58A]">Why Choose Us</h2>
              <div className="mt-5 grid gap-4">
                {[
                  { icon: ShieldCheck, title: 'Verified Security & Pricing', desc: 'Backend-calculated paise accounting, HMAC Razorpay verification, and private encrypted file access.' },
                  { icon: Clock, title: 'Reliable Kurnool Operations', desc: 'Slot-capacity scheduling, conflict-free technician assignment, and proactive alerts.' },
                  { icon: Award, title: 'Proprietor Accountability', desc: 'Backed directly by Bommana Praveen Kumar Reddy & Paladi Yugandhar in Kurnool (518001).' },
                ].map((item) => (
                  <div key={item.title} className="gold-card flex items-start gap-3 rounded-xl p-4">
                    <item.icon className="mt-0.5 h-5 w-5 shrink-0 text-[#D4AF37]" />
                    <div>
                      <div className="font-semibold text-white">{item.title}</div>
                      <p className="mt-1 text-xs text-[#9CA3AF]">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Approved Customer Reviews */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Verified Feedback</span>
        <h2 className="font-display mt-1 text-2xl font-bold text-[#F2D58A]">Customer Reviews</h2>
        {reviews.length === 0 ? (
          <div className="gold-card mt-5 rounded-2xl p-6 text-sm text-[#9CA3AF]">
            Genuine customer reviews will appear here as completed bookings are reviewed and approved.
          </div>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {reviews.map((r) => (
              <div key={r.id} className="gold-card rounded-2xl p-5">
                <div className="flex gap-1 text-[#D4AF37]">
                  {Array.from({ length: r.rating }).map((_, idx) => (
                    <Star key={idx} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <p className="mt-3 text-sm text-[#9CA3AF]">{r.comment}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 10 & 11. FAQ Preview & Support */}
      <section className="border-t border-[#D4AF37]/15 bg-[#111827]/60 py-14">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 lg:grid-cols-2 sm:px-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F2D58A]">Frequently Asked Questions</h2>
            <div className="mt-4 space-y-3 text-sm">
              <div className="gold-card rounded-xl p-4">
                <div className="font-semibold text-white">How do customized tour &amp; event payments work?</div>
                <p className="mt-1 text-xs text-[#9CA3AF]">
                  Customized tours collect an advance after quotation acceptance; customized events require both agency and customer acceptance before full Razorpay payment.
                </p>
              </div>
              <div className="gold-card rounded-xl p-4">
                <div className="font-semibold text-white">Are ticket bookings issued directly or agency-assisted?</div>
                <p className="mt-1 text-xs text-[#9CA3AF]">
                  Tickets are agency-assisted: we confirm real availability and fare first, collect full payment, and upload your verified PNR/e-ticket.
                </p>
              </div>
              <Link to="/faq" className="inline-flex items-center gap-1 text-xs font-semibold text-[#F2D58A]">
                <span>View all FAQs</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="gold-card flex flex-col justify-between rounded-2xl p-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F2D58A]">Need Direct Support?</h2>
              <p className="mt-2 text-sm text-[#9CA3AF]">
                Reach our Kurnool desk (PIN 518001) directly by phone, WhatsApp, or our online contact form.
              </p>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[#D4AF37]" /> Bommana Praveen Kumar Reddy — +91 9581397831</div>
                <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[#D4AF37]" /> Paladi Yugandhar — +91 7337475787</div>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/contact" className="btn-gold px-5 py-2.5 text-xs">Send Enquiry</Link>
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

import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Search, Sparkles } from 'lucide-react';
import { http } from '../services/http';
import { formatPaiseToINR } from '../utils/format';
import { getCategoryIcon } from '../utils/categoryIcons';
import DynamicBookingForm from '../components/DynamicBookingForm';
import type { Category, ServiceItem, ServicePackage } from '../types';

function friendlyPolicy(policy: string): string {
  switch (policy) {
    case 'full':
      return 'Instant Booking';
    case 'advance':
      return 'Advance Option';
    case 'full_after_approval':
      return 'Custom Quote';
    case 'inspection_then_quote':
      return 'Inspection First';
    default:
      return 'Book Online';
  }
}

export function ServicesCatalogPage({ forcedCategory }: { forcedCategory?: string }) {
  const { categorySlug } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const [searchDraft, setSearchDraft] = useState(q);
  const activeSlug = forcedCategory || categorySlug || '';

  useEffect(() => {
    setSearchDraft(q);
  }, [q]);

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => (await http.get('/categories')).data,
  });

  const { data: services = [], isLoading } = useQuery<ServiceItem[]>({
    queryKey: ['services', activeSlug, q],
    queryFn: async () => (await http.get('/services', { params: { category: activeSlug || undefined, q: q || undefined } })).data,
  });

  const activeCategory = categories.find((c) => c.slug === activeSlug);
  const categorySlugById: Record<number, string> = {};
  categories.forEach((c) => {
    categorySlugById[c.id] = c.slug;
  });

  function handleFilterSearch(e: React.FormEvent) {
    e.preventDefault();
    const base = activeSlug ? `/services/${activeSlug}` : '/services';
    const trimmed = searchDraft.trim();
    navigate(trimmed ? `${base}?q=${encodeURIComponent(trimmed)}` : base);
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="mb-8 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Service Directory</span>
            <h1 className="font-display mt-1 text-3xl font-bold text-[#F2D58A]">
              {activeCategory ? activeCategory.name : q ? `Results for "${q}"` : 'All Services'}
            </h1>
            {activeCategory ? (
              <p className="mt-2 max-w-2xl text-sm text-[#9CA3AF]">{activeCategory.description}</p>
            ) : (
              <p className="mt-2 max-w-2xl text-sm text-[#9CA3AF]">Pick a service below to see packages, customize details, or book right away.</p>
            )}
          </div>

          <form onSubmit={handleFilterSearch} className="flex w-full max-w-sm gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#9CA3AF]" />
              <input
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                placeholder="Filter services..."
                className="input-dark pl-9 text-xs"
              />
            </div>
            <button type="submit" className="btn-outline-gold px-4 py-2 text-xs">Find</button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/services" className={!activeSlug ? 'btn-gold px-4 py-1.5 text-xs' : 'btn-outline-gold px-4 py-1.5 text-xs'}>
            All
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              to={`/services/${c.slug}`}
              className={activeSlug === c.slug ? 'btn-gold px-4 py-1.5 text-xs' : 'btn-outline-gold px-4 py-1.5 text-xs'}
            >
              {c.name}
            </Link>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="gold-card h-48 animate-pulse rounded-2xl p-6" />
          ))}
        </div>
      ) : services.length === 0 ? (
        <div className="gold-card rounded-2xl p-8 text-center text-sm text-[#9CA3AF]">
          No active services matched your search.{' '}
          <Link to="/services" className="text-[#F2D58A] underline">Reset filters</Link>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {services.map((svc) => {
            const Icon = getCategoryIcon(categorySlugById[svc.category_id] || activeSlug);
            return (
              <Link
                key={svc.id}
                to={`/service/${svc.slug}`}
                className="gold-card-hover group flex flex-col justify-between rounded-2xl p-6"
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/25 bg-[#070E18] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                      <Icon className="h-3 w-3" />
                      {friendlyPolicy(svc.payment_policy)}
                    </span>
                    {svc.is_demo_price && (
                      <span className="text-[10px] font-medium text-[#9CA3AF]">Sample Estimate</span>
                    )}
                  </div>
                  <h2 className="font-display mt-3 text-lg font-bold text-white transition-colors group-hover:text-[#F3DA8B]">
                    {svc.name}
                  </h2>
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#9CA3AF]">{svc.description}</p>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-[#D4AF37]/15 pt-4">
                  <div className="text-sm font-bold text-[#F3DA8B]">
                    {svc.base_price_paise > 0
                      ? formatPaiseToINR(svc.base_price_paise)
                      : svc.starting_price_paise > 0
                        ? `From ${formatPaiseToINR(svc.starting_price_paise)}`
                        : 'Custom Quote'}
                  </div>
                  <span className="btn-gold inline-flex items-center gap-1 px-4 py-1.5 text-xs">
                    <span>Book / Customize</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}

export function ServiceDetailPage() {
  const { serviceSlug } = useParams();
  const [selectedPkg, setSelectedPkg] = useState<ServicePackage | null>(null);

  const { data: service, isLoading, error } = useQuery<ServiceItem>({
    queryKey: ['service', serviceSlug],
    queryFn: async () => (await http.get(`/services/${serviceSlug}`)).data,
    enabled: Boolean(serviceSlug),
  });

  useEffect(() => {
    setSelectedPkg(null);
  }, [serviceSlug]);

  if (isLoading) {
    return <div className="mx-auto max-w-5xl px-4 py-14"><div className="gold-card h-72 animate-pulse rounded-2xl" /></div>;
  }
  if (error || !service) {
    return <div className="mx-auto max-w-5xl px-4 py-14 text-center text-[#9CA3AF]">Service not found.</div>;
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="mb-8">
        <Link to="/services" className="inline-flex items-center gap-1 text-xs font-semibold text-[#D4AF37] transition hover:-translate-x-0.5 hover:text-[#F2D58A]">
          ← Back to All Services
        </Link>
        <h1 className="font-display mt-2 text-3xl font-bold text-[#F2D58A]">{service.name}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#9CA3AF]">{service.description}</p>
      </div>

      {service.packages && service.packages.length > 0 && (
        <div className="mb-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-white">1. Choose a Ready Package (Optional)</h2>
            {selectedPkg && (
              <button type="button" onClick={() => setSelectedPkg(null)} className="text-xs text-[#D4AF37] underline hover:text-[#F2D58A]">
                Clear selection &amp; book custom
              </button>
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {service.packages.map((pkg) => {
              const active = selectedPkg?.id === pkg.id;
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => setSelectedPkg(active ? null : pkg)}
                  className={`gold-card-hover rounded-2xl p-5 text-left ${active ? '!border-[#F2D58A] ring-2 ring-[#D4AF37]/50' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-semibold text-[#F2D58A]">
                      {active && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                      <span>{pkg.name}</span>
                    </span>
                    <span className="text-sm font-bold text-white">
                      {pkg.price_paise > 0 ? formatPaiseToINR(pkg.price_paise) : 'Custom Quote'}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
                    <span>{pkg.duration_label || 'Flexible'} • {pkg.destination_or_scope || 'Tailored scope'}</span>
                    {pkg.is_customizable && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#D4AF37]/15 px-2 py-0.5 text-[10px] text-[#F2D58A]">
                        <Sparkles className="h-2.5 w-2.5" /> Customizable
                      </span>
                    )}
                  </div>
                  {pkg.items.length > 0 && (
                    <ul className="mt-2.5 space-y-1 text-xs text-[#9CA3AF]">
                      {pkg.items.slice(0, 3).map((i) => (
                        <li key={i.id}>• {i.title}</li>
                      ))}
                    </ul>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <DynamicBookingForm service={service} selectedPackage={selectedPkg} />
    </main>
  );
}

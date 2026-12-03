import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { http } from '../services/http';
import { formatPaiseToINR } from '../utils/format';
import DynamicBookingForm from '../components/DynamicBookingForm';
import type { Category, ServiceItem, ServicePackage } from '../types';

export function ServicesCatalogPage({ forcedCategory }: { forcedCategory?: string }) {
  const { categorySlug } = useParams();
  const [searchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const activeSlug = forcedCategory || categorySlug || '';

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => (await http.get('/categories')).data,
  });

  const { data: services = [], isLoading } = useQuery<ServiceItem[]>({
    queryKey: ['services', activeSlug, q],
    queryFn: async () => (await http.get('/services', { params: { category: activeSlug || undefined, q: q || undefined } })).data,
  });

  const activeCategory = categories.find((c) => c.slug === activeSlug);

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="mb-8">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Service Directory</span>
        <h1 className="font-display mt-1 text-3xl font-bold text-[#F2D58A]">
          {activeCategory ? activeCategory.name : q ? `Search Results for "${q}"` : 'All Services'}
        </h1>
        {activeCategory && <p className="mt-2 max-w-2xl text-sm text-[#9CA3AF]">{activeCategory.description}</p>}

        <div className="mt-5 flex flex-wrap gap-2">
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
          No active services matched your filter.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {services.map((svc) => (
            <div key={svc.id} className="gold-card flex flex-col justify-between rounded-2xl p-6">
              <div>
                <div className="flex items-center justify-between text-xs text-[#D4AF37]">
                  <span className="uppercase">{svc.payment_policy.replace(/_/g, ' ')}</span>
                  {svc.is_demo_price && <span className="rounded bg-[#D4AF37]/15 px-2 py-0.5 text-[10px]">DEMO DATA</span>}
                </div>
                <h2 className="font-display mt-2 text-lg font-bold text-white">{svc.name}</h2>
                <p className="mt-2 text-xs leading-relaxed text-[#9CA3AF]">{svc.description}</p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-[#D4AF37]/15 pt-4">
                <div className="text-sm font-bold text-[#F2D58A]">
                  {svc.base_price_paise > 0
                    ? formatPaiseToINR(svc.base_price_paise)
                    : svc.starting_price_paise > 0
                      ? `From ${formatPaiseToINR(svc.starting_price_paise)}`
                      : 'Custom Quote'}
                </div>
                <Link to={`/service/${svc.slug}`} className="btn-gold inline-flex items-center gap-1 px-4 py-1.5 text-xs">
                  <span>Configure &amp; Book</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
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
        <Link to="/services" className="text-xs text-[#D4AF37] hover:underline">← Back to Services</Link>
        <h1 className="font-display mt-2 text-3xl font-bold text-[#F2D58A]">{service.name}</h1>
        <p className="mt-2 max-w-3xl text-sm text-[#9CA3AF]">{service.description}</p>
      </div>

      {service.packages && service.packages.length > 0 && (
        <div className="mb-8">
          <h2 className="font-display mb-3 text-lg font-bold text-white">Select a Package (Optional)</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {service.packages.map((pkg) => {
              const active = selectedPkg?.id === pkg.id;
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => setSelectedPkg(active ? null : pkg)}
                  className={`gold-card rounded-2xl p-5 text-left transition ${active ? 'border-[#F2D58A] ring-2 ring-[#D4AF37]/40' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#F2D58A]">{pkg.name}</span>
                    <span className="text-sm font-bold text-white">
                      {pkg.price_paise > 0 ? formatPaiseToINR(pkg.price_paise) : 'Custom'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#9CA3AF]">{pkg.duration_label} • {pkg.destination_or_scope}</p>
                  {pkg.items.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs text-[#9CA3AF]">
                      {pkg.items.slice(0, 3).map((i) => (
                        <li key={i.id}>• [{i.item_type}] {i.title}</li>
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

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, SlidersHorizontal, Package, X } from 'lucide-react';
import { http } from '../../services/http';
import { formatPaiseToINR } from '../../utils/format';
import type { Category, FormField, ServicePackage } from '../../types';

interface AdminServiceRow {
  id: number;
  category_id: number;
  category_name: string;
  name: string;
  slug: string;
  description: string;
  pricing_model: string;
  payment_policy: string;
  workflow_type: string;
  base_price_paise: number;
  starting_price_paise: number;
  inspection_fee_paise: number;
  advance_percentage: number;
  is_demo_price: boolean;
  is_active: boolean;
  is_featured: boolean;
  form_fields: FormField[];
  packages: ServicePackage[];
}

interface EditableField {
  field_key: string;
  label: string;
  field_type: string;
  placeholder: string;
  optionsText: string;
  is_required: boolean;
}

function toSlug(val: string): string {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const PRICING_MODELS = [
  { value: 'fixed', label: 'Fixed Price' },
  { value: 'starting', label: 'Starting From' },
  { value: 'custom_quote', label: 'Custom Quotation' },
  { value: 'hourly', label: 'Hourly' },
  { value: 'per_person', label: 'Per Person' },
  { value: 'per_unit', label: 'Per Unit' },
  { value: 'inspection', label: 'Inspection First' },
];

const PAYMENT_POLICIES = [
  { value: 'full', label: 'Full Payment' },
  { value: 'advance', label: 'Advance + Balance' },
  { value: 'full_after_approval', label: 'Full After Both Accept' },
  { value: 'inspection_then_quote', label: 'Inspection Then Quote' },
];

const FIELD_TYPES = ['text', 'number', 'date', 'time', 'dropdown', 'radio', 'multi_select', 'checkbox', 'address', 'textarea', 'phone', 'email', 'file', 'image'];

export default function AdminCatalogManager({ categories }: { categories: Category[] }) {
  const qc = useQueryClient();
  const [catFilter, setCatFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // Create / Edit Service Modal
  const [svcModalOpen, setSvcModalOpen] = useState(false);
  const [editingSvc, setEditingSvc] = useState<AdminServiceRow | null>(null);
  const [svcForm, setSvcForm] = useState({
    category_id: categories[0]?.id || 1,
    name: '',
    slug: '',
    description: '',
    pricing_model: 'fixed',
    payment_policy: 'full',
    base_price_inr: '0',
    starting_price_inr: '0',
    advance_percentage: '30',
    is_demo_price: false,
    is_active: true,
    is_featured: false,
  });

  // Dynamic Form Fields Modal
  const [fieldsModalSvc, setFieldsModalSvc] = useState<AdminServiceRow | null>(null);
  const [fieldsList, setFieldsList] = useState<EditableField[]>([]);

  // Packages Modal
  const [pkgModalSvc, setPkgModalSvc] = useState<AdminServiceRow | null>(null);
  const [newPkg, setNewPkg] = useState({
    name: '',
    slug: '',
    description: '',
    destination_or_scope: '',
    duration_label: '',
    price_inr: '0',
    advance_percentage: '30',
    is_customizable: false,
  });

  const { data: services = [], isLoading, refetch } = useQuery<AdminServiceRow[]>({
    queryKey: ['adm-svcs'],
    queryFn: async () => (await http.get('/admin/services')).data,
  });

  function invalidateAllCatalog() {
    refetch();
    qc.invalidateQueries({ queryKey: ['services'] });
    qc.invalidateQueries({ queryKey: ['categories'] });
    qc.invalidateQueries({ queryKey: ['packages'] });
    qc.invalidateQueries({ queryKey: ['service'] });
  }

  function openCreateModal() {
    setEditingSvc(null);
    setSvcForm({
      category_id: categories[0]?.id || 1,
      name: '',
      slug: '',
      description: '',
      pricing_model: 'fixed',
      payment_policy: 'full',
      base_price_inr: '0',
      starting_price_inr: '0',
      advance_percentage: '30',
      is_demo_price: false,
      is_active: true,
      is_featured: false,
    });
    setSvcModalOpen(true);
  }

  function openEditModal(svc: AdminServiceRow) {
    setEditingSvc(svc);
    setSvcForm({
      category_id: svc.category_id,
      name: svc.name,
      slug: svc.slug,
      description: svc.description,
      pricing_model: svc.pricing_model,
      payment_policy: svc.payment_policy,
      base_price_inr: String(Math.round(svc.base_price_paise / 100)),
      starting_price_inr: String(Math.round(svc.starting_price_paise / 100)),
      advance_percentage: String(svc.advance_percentage),
      is_demo_price: svc.is_demo_price,
      is_active: svc.is_active,
      is_featured: svc.is_featured,
    });
    setSvcModalOpen(true);
  }

  async function saveService(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      category_id: Number(svcForm.category_id),
      name: svcForm.name.trim(),
      slug: (svcForm.slug || toSlug(svcForm.name)).trim(),
      description: svcForm.description.trim(),
      pricing_model: svcForm.pricing_model,
      payment_policy: svcForm.payment_policy,
      base_price_paise: Math.max(0, Math.round(Number(svcForm.base_price_inr || 0) * 100)),
      starting_price_paise: Math.max(0, Math.round(Number(svcForm.starting_price_inr || 0) * 100)),
      advance_percentage: Math.min(100, Math.max(0, Number(svcForm.advance_percentage || 0))),
      is_demo_price: svcForm.is_demo_price,
      is_active: svcForm.is_active,
      is_featured: svcForm.is_featured,
    };
    try {
      if (editingSvc) {
        await http.patch(`/admin/services/${editingSvc.id}`, payload);
        toast.success(`Updated "${payload.name}"`);
      } else {
        await http.post('/admin/services', payload);
        toast.success(`Added "${payload.name}"`);
      }
      setSvcModalOpen(false);
      invalidateAllCatalog();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save service');
    }
  }

  async function toggleServiceActive(svc: AdminServiceRow) {
    try {
      await http.patch(`/admin/services/${svc.id}`, { is_active: !svc.is_active });
      toast.success(svc.is_active ? `"${svc.name}" disabled` : `"${svc.name}" enabled`);
      invalidateAllCatalog();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Toggle failed');
    }
  }

  async function deleteService(svc: AdminServiceRow) {
    if (!window.confirm(`Delete service "${svc.name}"? If bookings already use it, it will be safely disabled instead.`)) {
      return;
    }
    try {
      const res = await http.delete(`/admin/services/${svc.id}`);
      if (res.data?.archived) {
        toast.info(res.data.detail || 'Service has existing bookings and was disabled.');
      } else {
        toast.success(`Deleted "${svc.name}"`);
      }
      invalidateAllCatalog();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  function openFieldsModal(svc: AdminServiceRow) {
    setFieldsModalSvc(svc);
    setFieldsList(
      (svc.form_fields || []).map((f) => ({
        field_key: f.field_key,
        label: f.label,
        field_type: f.field_type,
        placeholder: f.placeholder || '',
        optionsText: (f.options || []).join(', '),
        is_required: f.is_required,
      }))
    );
  }

  async function saveFormFields() {
    if (!fieldsModalSvc) return;
    const payload = fieldsList
      .filter((f) => f.label.trim())
      .map((f, idx) => ({
        field_key: (f.field_key || toSlug(f.label).replace(/-/g, '_')).trim(),
        label: f.label.trim(),
        field_type: f.field_type,
        placeholder: f.placeholder.trim(),
        options_json: f.optionsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        is_required: f.is_required,
        sort_order: idx,
      }));
    try {
      await http.put(`/admin/services/${fieldsModalSvc.id}/form-fields`, payload);
      toast.success(`Saved ${payload.length} custom form fields for ${fieldsModalSvc.name}`);
      setFieldsModalSvc(null);
      invalidateAllCatalog();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save fields');
    }
  }

  async function createPackage(e: React.FormEvent) {
    e.preventDefault();
    if (!pkgModalSvc) return;
    try {
      await http.post('/admin/packages', {
        service_id: pkgModalSvc.id,
        name: newPkg.name.trim(),
        slug: (newPkg.slug || toSlug(`${pkgModalSvc.slug}-${newPkg.name}`)).trim(),
        description: newPkg.description.trim(),
        destination_or_scope: newPkg.destination_or_scope.trim(),
        duration_label: newPkg.duration_label.trim(),
        price_paise: Math.max(0, Math.round(Number(newPkg.price_inr || 0) * 100)),
        advance_percentage: Math.min(100, Math.max(0, Number(newPkg.advance_percentage || 0))),
        is_customizable: newPkg.is_customizable,
        is_active: true,
      });
      toast.success('Package added');
      setNewPkg({ name: '', slug: '', description: '', destination_or_scope: '', duration_label: '', price_inr: '0', advance_percentage: '30', is_customizable: false });
      const updated = (await http.get('/admin/services')).data as AdminServiceRow[];
      setPkgModalSvc(updated.find((s) => s.id === pkgModalSvc.id) || null);
      invalidateAllCatalog();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Package creation failed');
    }
  }

  async function togglePackageCustomizable(pkg: ServicePackage) {
    if (!pkgModalSvc) return;
    try {
      await http.patch(`/admin/packages/${pkg.id}`, { is_customizable: !pkg.is_customizable });
      toast.success('Package updated');
      const updated = (await http.get('/admin/services')).data as AdminServiceRow[];
      setPkgModalSvc(updated.find((s) => s.id === pkgModalSvc.id) || null);
      invalidateAllCatalog();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    }
  }

  async function deletePackage(pkgId: number) {
    if (!pkgModalSvc || !window.confirm('Delete this package?')) return;
    try {
      await http.delete(`/admin/packages/${pkgId}`);
      toast.success('Package removed');
      const updated = (await http.get('/admin/services')).data as AdminServiceRow[];
      setPkgModalSvc(updated.find((s) => s.id === pkgModalSvc.id) || null);
      invalidateAllCatalog();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete package failed');
    }
  }

  const visibleServices = services.filter((s) => {
    if (catFilter !== 'all' && String(s.category_id) !== catFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return s.name.toLowerCase().includes(q) || s.category_name.toLowerCase().includes(q) || s.slug.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="gold-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#F2D58A]">
            Services, Packages &amp; Custom Fields ({visibleServices.length})
          </h2>
          <p className="text-xs text-[#9CA3AF]">
            Add, edit, enable/disable, or delete services, and configure custom booking fields &amp; packages for customers.
          </p>
        </div>
        <button type="button" onClick={openCreateModal} className="btn-gold inline-flex items-center gap-1.5 px-4 py-2 text-xs">
          <Plus className="h-4 w-4" /> Add New Service
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <input
          placeholder="Search service name or slug..."
          className="input-dark text-xs"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input-dark text-xs" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
          <option value="all">All Categories ({categories.length})</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="p-4 text-xs text-[#9CA3AF]">Loading services catalog...</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {visibleServices.map((s) => (
            <div key={s.id} className={`rounded-xl border p-4 text-xs ${s.is_active ? 'border-[#D4AF37]/25 bg-[#08111D]' : 'border-red-500/30 bg-[#08111D]/60 opacity-80'}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-white text-sm">{s.name}</span>
                    {!s.is_active && <span className="rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] text-red-300">DISABLED</span>}
                    {s.is_demo_price && <span className="rounded bg-[#D4AF37]/15 px-1.5 py-0.5 text-[10px] text-[#F2D58A]">DEMO</span>}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#D4AF37]">{s.category_name} • /{s.slug}</div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleServiceActive(s)}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${s.is_active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-[#9CA3AF]'}`}
                >
                  {s.is_active ? 'Active' : 'Disabled'}
                </button>
              </div>

              <div className="mt-2 text-[#9CA3AF]">
                Policy: {s.payment_policy} • Model: {s.pricing_model} • Base: {formatPaiseToINR(s.base_price_paise)} • Start: {formatPaiseToINR(s.starting_price_paise)}
              </div>
              <div className="mt-1 text-[11px] text-[#9CA3AF]">
                Fields: {s.form_fields.length} • Packages: {s.packages.length}
              </div>

              <div className="mt-3 flex flex-wrap gap-2 border-t border-[#D4AF37]/15 pt-2.5">
                <button type="button" onClick={() => openEditModal(s)} className="btn-outline-gold inline-flex items-center gap-1 px-2.5 py-1 text-[11px]">
                  <Pencil className="h-3 w-3" /> Edit
                </button>
                <button type="button" onClick={() => openFieldsModal(s)} className="btn-outline-gold inline-flex items-center gap-1 px-2.5 py-1 text-[11px]">
                  <SlidersHorizontal className="h-3 w-3" /> Custom Fields ({s.form_fields.length})
                </button>
                <button type="button" onClick={() => setPkgModalSvc(s)} className="btn-outline-gold inline-flex items-center gap-1 px-2.5 py-1 text-[11px]">
                  <Package className="h-3 w-3" /> Packages ({s.packages.length})
                </button>
                <button type="button" onClick={() => deleteService(s)} className="inline-flex items-center gap-1 rounded-full border border-red-500/40 px-2.5 py-1 text-[11px] text-red-300 hover:bg-red-500/10">
                  <Trash2 className="h-3 w-3" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Service Modal */}
      {svcModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <form onSubmit={saveService} className="gold-card max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F2D58A]">
                {editingSvc ? `Edit Service: ${editingSvc.name}` : 'Create New Service'}
              </h3>
              <button type="button" onClick={() => setSvcModalOpen(false)} className="rounded-full border border-[#D4AF37]/30 p-1">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[#F2D58A]">Category</label>
                <select className="input-dark" value={svcForm.category_id} onChange={(e) => setSvcForm({ ...svcForm, category_id: Number(e.target.value) })}>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[#F2D58A]">Service Name</label>
                <input
                  required
                  className="input-dark"
                  value={svcForm.name}
                  onChange={(e) => setSvcForm({
                    ...svcForm,
                    name: e.target.value,
                    slug: editingSvc ? svcForm.slug : toSlug(e.target.value),
                  })}
                />
              </div>
              <div>
                <label className="mb-1 block text-[#F2D58A]">URL Slug</label>
                <input required className="input-dark" value={svcForm.slug} onChange={(e) => setSvcForm({ ...svcForm, slug: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-[#F2D58A]">Pricing Model</label>
                <select className="input-dark" value={svcForm.pricing_model} onChange={(e) => setSvcForm({ ...svcForm, pricing_model: e.target.value })}>
                  {PRICING_MODELS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[#F2D58A]">Payment Policy</label>
                <select className="input-dark" value={svcForm.payment_policy} onChange={(e) => setSvcForm({ ...svcForm, payment_policy: e.target.value })}>
                  {PAYMENT_POLICIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[#F2D58A]">Advance % (if applicable)</label>
                <input type="number" min={0} max={100} className="input-dark" value={svcForm.advance_percentage} onChange={(e) => setSvcForm({ ...svcForm, advance_percentage: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-[#F2D58A]">Base / Fixed Price (INR)</label>
                <input type="number" min={0} className="input-dark" value={svcForm.base_price_inr} onChange={(e) => setSvcForm({ ...svcForm, base_price_inr: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-[#F2D58A]">Starting Price (INR)</label>
                <input type="number" min={0} className="input-dark" value={svcForm.starting_price_inr} onChange={(e) => setSvcForm({ ...svcForm, starting_price_inr: e.target.value })} />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[#F2D58A]">Description</label>
              <textarea rows={3} className="input-dark" value={svcForm.description} onChange={(e) => setSvcForm({ ...svcForm, description: e.target.value })} />
            </div>

            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2"><input type="checkbox" checked={svcForm.is_active} onChange={(e) => setSvcForm({ ...svcForm, is_active: e.target.checked })} /> Active on website</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={svcForm.is_featured} onChange={(e) => setSvcForm({ ...svcForm, is_featured: e.target.checked })} /> Featured</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={svcForm.is_demo_price} onChange={(e) => setSvcForm({ ...svcForm, is_demo_price: e.target.checked })} /> Demo price label</label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setSvcModalOpen(false)} className="btn-outline-gold px-4 py-2">Cancel</button>
              <button type="submit" className="btn-gold px-5 py-2">{editingSvc ? 'Save Changes' : 'Create Service'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Custom Form Fields Editor Modal */}
      {fieldsModalSvc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="gold-card max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#F2D58A]">Custom Booking Fields: {fieldsModalSvc.name}</h3>
                <p className="text-[#9CA3AF]">Customers fill and customize these exact fields when booking this service.</p>
              </div>
              <button type="button" onClick={() => setFieldsModalSvc(null)} className="rounded-full border border-[#D4AF37]/30 p-1"><X className="h-4 w-4" /></button>
            </div>

            <div className="space-y-3">
              {fieldsList.map((f, idx) => (
                <div key={idx} className="grid gap-2 rounded-xl border border-[#D4AF37]/20 bg-[#08111D] p-3 sm:grid-cols-6">
                  <input
                    placeholder="Field Label"
                    className="input-dark sm:col-span-2"
                    value={f.label}
                    onChange={(e) => {
                      const next = [...fieldsList];
                      next[idx] = { ...f, label: e.target.value, field_key: f.field_key || toSlug(e.target.value).replace(/-/g, '_') };
                      setFieldsList(next);
                    }}
                  />
                  <select
                    className="input-dark"
                    value={f.field_type}
                    onChange={(e) => {
                      const next = [...fieldsList];
                      next[idx] = { ...f, field_type: e.target.value };
                      setFieldsList(next);
                    }}
                  >
                    {FIELD_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <input
                    placeholder="Options (comma-sep)"
                    className="input-dark sm:col-span-2"
                    value={f.optionsText}
                    onChange={(e) => {
                      const next = [...fieldsList];
                      next[idx] = { ...f, optionsText: e.target.value };
                      setFieldsList(next);
                    }}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={f.is_required}
                        onChange={(e) => {
                          const next = [...fieldsList];
                          next[idx] = { ...f, is_required: e.target.checked };
                          setFieldsList(next);
                        }}
                      />
                      Req
                    </label>
                    <button
                      type="button"
                      onClick={() => setFieldsList(fieldsList.filter((_, i) => i !== idx))}
                      className="text-red-400 hover:text-red-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap justify-between gap-2">
              <button
                type="button"
                onClick={() => setFieldsList([...fieldsList, { field_key: '', label: '', field_type: 'text', placeholder: '', optionsText: '', is_required: false }])}
                className="btn-outline-gold inline-flex items-center gap-1 px-3 py-1.5"
              >
                <Plus className="h-3.5 w-3.5" /> Add Field
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setFieldsModalSvc(null)} className="btn-outline-gold px-4 py-1.5">Cancel</button>
                <button type="button" onClick={saveFormFields} className="btn-gold px-5 py-1.5">Save Form Fields</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Packages Editor Modal */}
      {pkgModalSvc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="gold-card max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F2D58A]">Packages for {pkgModalSvc.name}</h3>
              <button type="button" onClick={() => setPkgModalSvc(null)} className="rounded-full border border-[#D4AF37]/30 p-1"><X className="h-4 w-4" /></button>
            </div>

            <div className="space-y-2">
              {pkgModalSvc.packages.length === 0 ? (
                <div className="text-[#9CA3AF]">No packages yet for this service.</div>
              ) : (
                pkgModalSvc.packages.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/20 bg-[#08111D] p-3">
                    <div>
                      <div className="font-semibold text-white">{p.name} — {formatPaiseToINR(p.price_paise)}</div>
                      <div className="text-[#9CA3AF]">{p.duration_label || 'Custom Duration'} • {p.is_customizable ? 'Customer Customizable' : 'Fixed Package'}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => togglePackageCustomizable(p)} className="btn-outline-gold px-2.5 py-1">
                        {p.is_customizable ? 'Make Fixed' : 'Allow Customize'}
                      </button>
                      <button type="button" onClick={() => deletePackage(p.id)} className="rounded-full border border-red-500/40 px-2.5 py-1 text-red-300">
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={createPackage} className="space-y-2 border-t border-[#D4AF37]/20 pt-3">
              <div className="font-semibold text-[#F2D58A]">Add Package</div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input required placeholder="Package Name" className="input-dark" value={newPkg.name} onChange={(e) => setNewPkg({ ...newPkg, name: e.target.value, slug: toSlug(`${pkgModalSvc.slug}-${e.target.value}`) })} />
                <input type="number" min={0} placeholder="Price (INR)" className="input-dark" value={newPkg.price_inr} onChange={(e) => setNewPkg({ ...newPkg, price_inr: e.target.value })} />
                <input placeholder="Duration (e.g. 3D/2N)" className="input-dark" value={newPkg.duration_label} onChange={(e) => setNewPkg({ ...newPkg, duration_label: e.target.value })} />
                <input placeholder="Scope / Destination" className="input-dark" value={newPkg.destination_or_scope} onChange={(e) => setNewPkg({ ...newPkg, destination_or_scope: e.target.value })} />
              </div>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={newPkg.is_customizable} onChange={(e) => setNewPkg({ ...newPkg, is_customizable: e.target.checked })} />
                <span>Customer can customize this package (opens quotation flow)</span>
              </label>
              <button type="submit" className="btn-gold px-4 py-1.5">Add Package</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

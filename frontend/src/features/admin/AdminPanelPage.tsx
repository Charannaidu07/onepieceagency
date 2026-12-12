import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  LayoutDashboard, Users, Calendar, Ticket, Compass, PartyPopper, Truck, Wrench, HeartHandshake, Camera, UtensilsCrossed,
  Layers, FileSpreadsheet, UserCog, MapPin, CreditCard, Bell, MessageSquare, Star, BarChart3, Settings, ShieldAlert,
  X, Download, Send, CheckCircle2, Clock, IndianRupee, Search,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { http, downloadAuthorizedBlob } from '../../services/http';
import { formatIST, formatPaiseToINR } from '../../utils/format';
import AdminCatalogManager from './AdminCatalogManager';
import AdminEnquiriesPanel, { type EnquiryRow } from './AdminEnquiriesPanel';
import type { Booking, Category } from '../../types';

const SIDEBAR_GROUPS = [
  {
    heading: 'Overview & Management',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'catalog', label: 'Services & Packages', icon: Layers },
      { id: 'enquiries', label: 'Help & Enquiries', icon: MessageSquare },
      { id: 'all-bookings', label: 'All Bookings', icon: Calendar },
      { id: 'customers', label: 'Customers', icon: Users },
    ],
  },
  {
    heading: 'Bookings by Category',
    items: [
      { id: 'tickets-booking', label: 'Ticket Bookings', icon: Ticket },
      { id: 'tours-and-travels', label: 'Tour Bookings', icon: Compass },
      { id: 'event-management', label: 'Event Bookings', icon: PartyPopper },
      { id: 'logistics', label: 'Logistics', icon: Truck },
      { id: 'home-services', label: 'Home Services', icon: Wrench },
      { id: 'beauty-services', label: 'Beauty Services', icon: HeartHandshake },
      { id: 'photography', label: 'Photography', icon: Camera },
      { id: 'catering', label: 'Catering', icon: UtensilsCrossed },
    ],
  },
  {
    heading: 'Operations & Finance',
    items: [
      { id: 'payments', label: 'Payments & Refunds', icon: CreditCard },
      { id: 'workers', label: 'Workers & Team', icon: UserCog },
      { id: 'areas', label: 'Service PIN Areas', icon: MapPin },
      { id: 'notifications', label: 'WhatsApp & Email', icon: Bell },
      { id: 'reviews', label: 'Customer Reviews', icon: Star },
      { id: 'reports', label: 'Reports & CSV', icon: BarChart3 },
      { id: 'settings', label: 'Agency Settings', icon: Settings },
      { id: 'audit-logs', label: 'Activity Logs', icon: ShieldAlert },
    ],
  },
];

function statusBadgeClass(status: string): string {
  if (['COMPLETED', 'CONFIRMED', 'CAPTURED', 'RESOLVED'].includes(status)) {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  }
  if (['CANCELLED', 'REJECTED', 'FAILED', 'REFUNDED'].includes(status)) {
    return 'bg-red-500/15 text-red-300 border-red-500/30';
  }
  if (['PAYMENT_PENDING', 'ADVANCE_PAID', 'QUOTATION_SENT'].includes(status)) {
    return 'bg-[#D4AF37]/20 text-[#F3DA8B] border-[#D4AF37]/40';
  }
  return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
}

export default function AdminPanelPage() {
  const [mod, setMod] = useState('dashboard');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBookingId, setSelectedBookingId] = useState<number | null>(null);
  const [quoteItemDesc, setQuoteItemDesc] = useState('Customized Service Package');
  const [quoteTotalInr, setQuoteTotalInr] = useState('25000');
  const [quoteAdvanceInr, setQuoteAdvanceInr] = useState('5000');
  const [rejectReason, setRejectReason] = useState('');
  const [assignWorkerId, setAssignWorkerId] = useState('');
  const [assignDate, setAssignDate] = useState('');
  const [assignSlot, setAssignSlot] = useState('09:00 AM - 11:00 AM');
  const [pnrRef, setPnrRef] = useState('');
  const [manualChannel, setManualChannel] = useState('both');
  const [manualEmail, setManualEmail] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualMsg, setManualMsg] = useState('');
  const [workerForm, setWorkerForm] = useState({ name: '', phone: '', specialization: 'AC & Appliance Technician' });

  const { data: dash, refetch: refetchDash } = useQuery({ queryKey: ['adm-dash'], queryFn: async () => (await http.get('/admin/dashboard')).data });
  const { data: bookingsData, refetch: refetchBookings } = useQuery<{ items: Booking[] }>({
    queryKey: ['adm-bookings', mod, searchTerm],
    queryFn: async () => (await http.get('/admin/bookings', { params: { q: searchTerm || undefined } })).data,
  });
  const { data: customers = [] } = useQuery({ queryKey: ['adm-cust'], queryFn: async () => (await http.get('/admin/customers')).data });
  const { data: payments = [], refetch: refetchPayments } = useQuery({ queryKey: ['adm-pay'], queryFn: async () => (await http.get('/admin/payments')).data });
  const { data: notifications = [], refetch: refetchNotifs } = useQuery({ queryKey: ['adm-notifs'], queryFn: async () => (await http.get('/admin/notifications')).data });
  const { data: workers = [], refetch: refetchWorkers } = useQuery({ queryKey: ['adm-workers'], queryFn: async () => (await http.get('/admin/workers')).data });
  const { data: categories = [] } = useQuery<Category[]>({ queryKey: ['adm-cats'], queryFn: async () => (await http.get('/categories')).data });
  const { data: areas = [] } = useQuery({ queryKey: ['adm-areas'], queryFn: async () => (await http.get('/service-areas')).data });
  const { data: enquiries = [], refetch: refetchEnquiries } = useQuery<EnquiryRow[]>({ queryKey: ['adm-enq'], queryFn: async () => (await http.get('/admin/enquiries')).data });
  const { data: reviews = [], refetch: refetchReviews } = useQuery({ queryKey: ['adm-rev'], queryFn: async () => (await http.get('/admin/reviews')).data });
  const { data: reports } = useQuery({ queryKey: ['adm-rep'], queryFn: async () => (await http.get('/admin/reports')).data });
  const { data: settings = [], refetch: refetchSettings } = useQuery({ queryKey: ['adm-set'], queryFn: async () => (await http.get('/admin/settings')).data });
  const { data: auditLogs = [] } = useQuery({ queryKey: ['adm-aud'], queryFn: async () => (await http.get('/admin/audit-logs')).data });

  const { data: detail, refetch: refetchDetail } = useQuery({
    queryKey: ['adm-detail', selectedBookingId],
    queryFn: async () => (await http.get(`/admin/bookings/${selectedBookingId}`)).data,
    enabled: selectedBookingId !== null,
  });

  const allBookings = bookingsData?.items || [];
  const categoryIdsBySlug: Record<string, number[]> = {};
  categories.forEach((c) => {
    categoryIdsBySlug[c.slug] = [c.id];
  });
  const homeIds = ['pest-control', 'home-cleaning', 'home-repairs', 'appliance-services'].flatMap((s) => categoryIdsBySlug[s] || []);

  const filteredBookings = allBookings.filter((b) => {
    if (['all-bookings', 'dashboard'].includes(mod)) return true;
    if (mod === 'home-services') return homeIds.includes(b.category_id);
    return (categoryIdsBySlug[mod] || []).includes(b.category_id);
  });

  const openEnqCount = enquiries.filter((e) => e.status !== 'RESOLVED').length;

  async function handleAccept(bId: number) {
    try {
      await http.post(`/admin/bookings/${bId}/accept`, { quoted_amount_paise: Math.round(Number(quoteTotalInr) * 100), note: 'Accepted by admin' });
      toast.success('Booking accepted & confirmed');
      refetchDetail();
      refetchBookings();
      refetchDash();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    }
  }

  async function handleReject(bId: number) {
    if (!rejectReason.trim()) {
      toast.error('Please enter a short reason before rejecting.');
      return;
    }
    try {
      await http.post(`/admin/bookings/${bId}/reject`, { reason: rejectReason.trim() });
      toast.success('Booking rejected');
      setRejectReason('');
      refetchDetail();
      refetchBookings();
      refetchDash();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Reject failed');
    }
  }

  async function handleSendQuotation(bId: number) {
    try {
      await http.post('/admin/quotations', {
        booking_id: bId,
        items: [{ description: quoteItemDesc, quantity: 1, unit_price_paise: Math.round(Number(quoteTotalInr) * 100) }],
        advance_paise: Math.round(Number(quoteAdvanceInr) * 100),
        send_immediately: true,
      });
      toast.success('Quotation sent to customer');
      refetchDetail();
      refetchBookings();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Quotation failed');
    }
  }

  async function handleAssign(bId: number) {
    try {
      await http.post(`/admin/bookings/${bId}/assign`, {
        worker_id: assignWorkerId ? Number(assignWorkerId) : null,
        appointment_date: assignDate,
        time_slot: assignSlot,
      });
      toast.success('Worker assigned');
      refetchDetail();
      refetchBookings();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Assignment conflict or error');
    }
  }

  async function handleSavePnr(bId: number, nextStatus: string) {
    try {
      await http.post(`/admin/bookings/${bId}/transition`, {
        to_status: nextStatus,
        shipment_or_pnr_ref: pnrRef || undefined,
        note: `Updated to ${nextStatus}`,
      });
      toast.success(`Booking updated to ${nextStatus}`);
      refetchDetail();
      refetchBookings();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Transition failed');
    }
  }

  async function handleRefund(pId: number) {
    if (!window.confirm('Confirm Razorpay refund for this captured payment?')) return;
    try {
      await http.post(`/admin/payments/${pId}/refund`, { reason: 'Admin refund' });
      toast.success('Refund processed');
      refetchPayments();
      refetchDash();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Refund failed');
    }
  }

  const bookingViewTitle =
    mod === 'dashboard'
      ? 'Recent Bookings'
      : SIDEBAR_GROUPS.flatMap((g) => g.items).find((i) => i.id === mod)?.label || 'Bookings';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Top Admin Control Header */}
      <div className="gold-card mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Admin Control Center</span>
          <h1 className="font-display mt-0.5 text-2xl font-bold text-[#F3DA8B]">One Piece Agency Operations</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setMod('catalog')} className="btn-outline-gold inline-flex items-center gap-1.5 px-4 py-2 text-xs">
            <Layers className="h-3.5 w-3.5" /> Manage Services
          </button>
          <button type="button" onClick={() => setMod('enquiries')} className="btn-outline-gold inline-flex items-center gap-1.5 px-4 py-2 text-xs">
            <MessageSquare className="h-3.5 w-3.5" /> Help Desk {openEnqCount > 0 ? `(${openEnqCount} Open)` : ''}
          </button>
          <button
            type="button"
            onClick={() => downloadAuthorizedBlob('/admin/reports/export', 'onepiece-bookings.csv')}
            className="btn-gold inline-flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Clean Grouped Sidebar */}
        <aside className="gold-card w-full shrink-0 rounded-2xl p-3.5 lg:w-64 lg:self-start">
          <div className="space-y-4">
            {SIDEBAR_GROUPS.map((group) => (
              <div key={group.heading}>
                <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#D4AF37]/80">
                  {group.heading}
                </div>
                <div className="flex flex-wrap gap-1 lg:flex-col">
                  {group.items.map((m) => {
                    const Icon = m.icon;
                    const badge = m.id === 'enquiries' ? openEnqCount : m.id === 'all-bookings' ? (dash?.pending_requests || 0) : 0;
                    const active = mod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMod(m.id)}
                        className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition-all duration-150 ${
                          active
                            ? 'bg-gradient-to-r from-[#D4AF37] to-[#F3DA8B] font-bold text-[#070E18] shadow-[0_6px_16px_-6px_rgba(212,175,55,0.6)]'
                            : 'text-[#B4BCC8] hover:translate-x-0.5 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{m.label}</span>
                        </span>
                        {badge > 0 && (
                          <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${active ? 'bg-[#070E18] text-[#F3DA8B]' : 'bg-amber-500/20 text-amber-300'}`}>
                            {badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Main Content */}
        <section className="min-w-0 flex-1 space-y-6">
          {mod === 'dashboard' && dash && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <button type="button" onClick={() => setMod('all-bookings')} className="gold-card-hover rounded-2xl p-4 text-left">
                  <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                    <span>Total Bookings</span>
                    <Calendar className="h-4 w-4 text-[#D4AF37]" />
                  </div>
                  <div className="mt-2 text-2xl font-extrabold text-[#F3DA8B]">{dash.total_bookings}</div>
                  <div className="mt-1 text-[11px] text-[#9CA3AF]">{dash.total_customers} registered customers</div>
                </button>

                <button type="button" onClick={() => setMod('all-bookings')} className="gold-card-hover rounded-2xl p-4 text-left">
                  <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                    <span>Needs Action</span>
                    <Clock className="h-4 w-4 text-amber-300" />
                  </div>
                  <div className="mt-2 text-2xl font-extrabold text-amber-300">{dash.pending_requests}</div>
                  <div className="mt-1 text-[11px] text-[#9CA3AF]">Pending review / quote</div>
                </button>

                <button type="button" onClick={() => setMod('payments')} className="gold-card-hover rounded-2xl p-4 text-left">
                  <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                    <span>Net Collections</span>
                    <IndianRupee className="h-4 w-4 text-emerald-300" />
                  </div>
                  <div className="mt-2 text-2xl font-extrabold text-emerald-300">{formatPaiseToINR(dash.net_collections_paise)}</div>
                  <div className="mt-1 text-[11px] text-[#9CA3AF]">Gross: {formatPaiseToINR(dash.gross_collections_paise)}</div>
                </button>

                <button type="button" onClick={() => setMod('enquiries')} className="gold-card-hover rounded-2xl p-4 text-left">
                  <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                    <span>Help Enquiries</span>
                    <CheckCircle2 className="h-4 w-4 text-[#D4AF37]" />
                  </div>
                  <div className="mt-2 text-2xl font-extrabold text-white">{openEnqCount} Open</div>
                  <div className="mt-1 text-[11px] text-[#9CA3AF]">{enquiries.length} total support tickets</div>
                </button>
              </div>

              {dash.category_breakdown?.length > 0 && (
                <div className="gold-card rounded-2xl p-5">
                  <h2 className="font-display mb-4 text-lg font-bold text-[#F3DA8B]">Bookings by Category</h2>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dash.category_breakdown}>
                        <XAxis dataKey="category" stroke="#9CA3AF" fontSize={11} />
                        <YAxis stroke="#9CA3AF" fontSize={11} />
                        <Tooltip contentStyle={{ backgroundColor: '#0E1726', border: '1px solid rgba(212,175,55,0.4)', borderRadius: '12px', fontSize: '12px' }} />
                        <Bar dataKey="count" fill="#D4AF37" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </>
          )}

          {['dashboard', 'all-bookings', 'tickets-booking', 'tours-and-travels', 'event-management', 'logistics', 'home-services', 'beauty-services', 'photography', 'catering'].includes(mod) && (
            <div className="gold-card rounded-2xl p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#F3DA8B]">{bookingViewTitle} ({filteredBookings.length})</h2>
                  <p className="text-xs text-[#9CA3AF]">Click Inspect on any row to accept, send quotation, assign worker, or update status.</p>
                </div>
                <div className="relative w-full max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#9CA3AF]" />
                  <input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search reference, title, or phone..."
                    className="input-dark pl-9 text-xs"
                  />
                </div>
              </div>

              {filteredBookings.length === 0 ? (
                <div className="rounded-xl border border-[#D4AF37]/20 bg-[#070E18] p-8 text-center text-xs text-[#9CA3AF]">
                  No bookings found in this view.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#D4AF37]/20 text-[#F3DA8B]">
                      <tr>
                        <th className="p-3">Reference</th>
                        <th className="p-3">Customer</th>
                        <th className="p-3">Service / Mode</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Due / Paid</th>
                        <th className="p-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBookings.map((b) => (
                        <tr key={b.id} className="border-b border-[#D4AF37]/10 transition-colors hover:bg-[#D4AF37]/[0.06]">
                          <td className="p-3 font-bold text-white">{b.reference_code}</td>
                          <td className="p-3">
                            <div className="font-medium text-white">{b.customer_name}</div>
                            <div className="text-[#9CA3AF]">{b.customer_phone}</div>
                          </td>
                          <td className="p-3">
                            <div className="font-medium text-white">{b.title}</div>
                            <div className="text-[11px] uppercase text-[#D4AF37]">{b.booking_mode}</div>
                          </td>
                          <td className="p-3">
                            <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${statusBadgeClass(b.booking_status)}`}>
                              {b.booking_status.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="p-3">
                            <div className="font-semibold text-white">{formatPaiseToINR(b.remaining_amount_paise)} due</div>
                            <div className="text-[#9CA3AF]">{formatPaiseToINR(b.paid_amount_paise)} paid</div>
                          </td>
                          <td className="p-3 text-right">
                            <button type="button" onClick={() => setSelectedBookingId(b.id)} className="btn-outline-gold px-3.5 py-1.5 text-xs">
                              Inspect
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {mod === 'customers' && (
            <div className="gold-card overflow-x-auto rounded-2xl p-5">
              <h2 className="font-display mb-3 text-lg font-bold text-[#F3DA8B]">Registered Customers ({customers.length})</h2>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#D4AF37]/20 text-[#F3DA8B]">
                  <tr><th className="p-3">Name</th><th className="p-3">Email / Phone</th><th className="p-3">Verified</th><th className="p-3">Bookings</th><th className="p-3">Total Paid</th></tr>
                </thead>
                <tbody>
                  {customers.map((c: { id: number; name: string; email: string; phone: string; is_verified: boolean; bookings_count: number; paid_total_paise: number }) => (
                    <tr key={c.id} className="border-b border-[#D4AF37]/10 transition-colors hover:bg-[#D4AF37]/[0.05]">
                      <td className="p-3 font-semibold text-white">{c.name}</td>
                      <td className="p-3">{c.email}<div className="text-[#9CA3AF]">{c.phone || '—'}</div></td>
                      <td className="p-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${c.is_verified ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                          {c.is_verified ? 'Verified' : 'Pending'}
                        </span>
                      </td>
                      <td className="p-3">{c.bookings_count}</td>
                      <td className="p-3 font-semibold text-[#F3DA8B]">{formatPaiseToINR(c.paid_total_paise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {mod === 'catalog' && <AdminCatalogManager categories={categories} />}

          {mod === 'workers' && (
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="gold-card rounded-2xl p-5 space-y-2.5">
                <h2 className="font-display text-lg font-bold text-[#F3DA8B]">Workers &amp; Technicians ({workers.length})</h2>
                {workers.map((w: { id: number; name: string; phone: string; specialization: string }) => (
                  <div key={w.id} className="gold-card-hover rounded-xl p-3.5 text-xs">
                    <strong className="text-white">{w.name}</strong> ({w.phone}) — <span className="text-[#D4AF37]">{w.specialization}</span>
                  </div>
                ))}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await http.post('/admin/workers', { ...workerForm, service_areas_json: ['518001'] });
                  toast.success('Worker added');
                  setWorkerForm({ name: '', phone: '', specialization: 'Technician' });
                  refetchWorkers();
                }}
                className="gold-card space-y-3 rounded-2xl p-5"
              >
                <h3 className="font-display text-base font-bold text-[#F3DA8B]">Add Worker / Technician</h3>
                <input required placeholder="Name" className="input-dark" value={workerForm.name} onChange={(e) => setWorkerForm({ ...workerForm, name: e.target.value })} />
                <input required placeholder="Phone" className="input-dark" value={workerForm.phone} onChange={(e) => setWorkerForm({ ...workerForm, phone: e.target.value })} />
                <input required placeholder="Specialization" className="input-dark" value={workerForm.specialization} onChange={(e) => setWorkerForm({ ...workerForm, specialization: e.target.value })} />
                <button type="submit" className="btn-gold px-5 py-2 text-xs">Add Worker</button>
              </form>
            </div>
          )}

          {mod === 'areas' && (
            <div className="gold-card rounded-2xl p-5">
              <h2 className="font-display mb-3 text-lg font-bold text-[#F3DA8B]">Service Coverage PIN Codes ({areas.length})</h2>
              <div className="flex flex-wrap gap-2">
                {areas.map((a: { id: number; pin_code: string; city: string }) => (
                  <span key={a.id} className="pill-gold-hover rounded-full px-3.5 py-1.5 text-xs font-medium">{a.pin_code} — {a.city}</span>
                ))}
              </div>
            </div>
          )}

          {mod === 'payments' && (
            <div className="gold-card overflow-x-auto rounded-2xl p-5">
              <h2 className="font-display mb-3 text-lg font-bold text-[#F3DA8B]">Razorpay Payments &amp; Refunds</h2>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#D4AF37]/20 text-[#F3DA8B]">
                  <tr><th className="p-3">Receipt</th><th className="p-3">Booking</th><th className="p-3">Amount</th><th className="p-3">Refunded</th><th className="p-3">Status</th><th className="p-3">Action</th></tr>
                </thead>
                <tbody>
                  {payments.map((p: { id: number; receipt_number: string; booking_reference: string; amount_paise: number; refunded_paise: number; status: string }) => (
                    <tr key={p.id} className="border-b border-[#D4AF37]/10 transition-colors hover:bg-[#D4AF37]/[0.05]">
                      <td className="p-3 font-semibold text-white">{p.receipt_number}</td>
                      <td className="p-3">{p.booking_reference}</td>
                      <td className="p-3">{formatPaiseToINR(p.amount_paise)}</td>
                      <td className="p-3">{formatPaiseToINR(p.refunded_paise)}</td>
                      <td className="p-3">
                        <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadgeClass(p.status)}`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="p-3">
                        {['CAPTURED', 'PARTIALLY_REFUNDED'].includes(p.status) && (
                          <button type="button" onClick={() => handleRefund(p.id)} className="rounded-full border border-red-500/40 px-2.5 py-1 text-[11px] text-red-300 transition hover:bg-red-500/15">
                            Refund
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {mod === 'notifications' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await http.post('/admin/notifications/send', { channel: manualChannel, recipient_email: manualEmail, recipient_phone: manualPhone, message: manualMsg });
                  toast.success('Notification queued');
                  setManualMsg('');
                  refetchNotifs();
                }}
                className="gold-card space-y-3 rounded-2xl p-5"
              >
                <h2 className="font-display text-lg font-bold text-[#F3DA8B]">Send Manual WhatsApp / Email</h2>
                <div className="grid gap-3 sm:grid-cols-3">
                  <select className="input-dark" value={manualChannel} onChange={(e) => setManualChannel(e.target.value)}>
                    <option value="both">Email + WhatsApp</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="email">Email</option>
                  </select>
                  <input placeholder="Email" className="input-dark" value={manualEmail} onChange={(e) => setManualEmail(e.target.value)} />
                  <input placeholder="Phone" className="input-dark" value={manualPhone} onChange={(e) => setManualPhone(e.target.value)} />
                </div>
                <textarea required rows={2} placeholder="Message..." className="input-dark" value={manualMsg} onChange={(e) => setManualMsg(e.target.value)} />
                <button type="submit" className="btn-gold inline-flex items-center gap-1.5 px-4 py-2 text-xs"><Send className="h-3.5 w-3.5" /> Send</button>
              </form>

              <div className="gold-card overflow-x-auto rounded-2xl p-4">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#D4AF37]/20 text-[#F3DA8B]">
                    <tr><th className="p-2.5">Event</th><th className="p-2.5">Channel</th><th className="p-2.5">Recipient</th><th className="p-2.5">Status</th><th className="p-2.5">Retry</th></tr>
                  </thead>
                  <tbody>
                    {notifications.map((n: { id: number; event_type: string; channel: string; recipient: string; status: string }) => (
                      <tr key={n.id} className="border-b border-[#D4AF37]/10 transition-colors hover:bg-[#D4AF37]/[0.05]">
                        <td className="p-2.5">{n.event_type}</td>
                        <td className="p-2.5 uppercase">{n.channel}</td>
                        <td className="p-2.5">{n.recipient}</td>
                        <td className="p-2.5">{n.status}</td>
                        <td className="p-2.5">
                          <button type="button" onClick={() => http.post(`/admin/notifications/${n.id}/retry`).then(() => refetchNotifs())} className="btn-outline-gold px-2.5 py-0.5 text-[11px]">
                            Retry
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {mod === 'enquiries' && <AdminEnquiriesPanel enquiries={enquiries} onRefresh={refetchEnquiries} />}

          {mod === 'reviews' && (
            <div className="gold-card rounded-2xl p-5 space-y-2.5">
              <h2 className="font-display text-lg font-bold text-[#F3DA8B]">Reviews Moderation</h2>
              {reviews.map((r: { id: number; rating: number; comment: string; is_approved: boolean }) => (
                <div key={r.id} className="gold-card-hover flex items-center justify-between rounded-xl p-3.5 text-xs">
                  <span>{r.rating}★ — {r.comment}</span>
                  <button type="button" onClick={() => http.post(`/admin/reviews/${r.id}/approve?approve=${!r.is_approved}`).then(() => refetchReviews())} className="btn-outline-gold px-3 py-1">
                    {r.is_approved ? 'Unapprove' : 'Approve'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {mod === 'reports' && reports && (
            <div className="gold-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#F3DA8B]">Collections Reports (Net)</h2>
                <button type="button" onClick={() => downloadAuthorizedBlob('/admin/reports/export', 'onepiece-bookings.csv')} className="btn-gold inline-flex items-center gap-1.5 px-4 py-2 text-xs">
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </button>
              </div>
              <div className="grid gap-4 md:grid-cols-3 text-xs">
                {[['Daily', reports.daily], ['Monthly', reports.monthly], ['Yearly', reports.yearly]].map(([lbl, rows]) => (
                  <div key={String(lbl)} className="gold-card-hover rounded-xl p-3.5">
                    <div className="mb-2 font-bold text-[#F3DA8B]">{String(lbl)}</div>
                    {(rows as { period: string; net_paise: number }[]).map((r) => (
                      <div key={r.period} className="flex justify-between py-0.5"><span>{r.period}</span><span>{formatPaiseToINR(r.net_paise)}</span></div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {mod === 'settings' && (
            <div className="gold-card rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#F3DA8B]">System Settings</h2>
              {settings.map((s: { key: string; value: string }) => (
                <div key={s.key} className="grid gap-2 sm:grid-cols-3 items-center text-xs">
                  <span className="font-semibold text-[#F3DA8B]">{s.key}</span>
                  <input
                    className="input-dark sm:col-span-2"
                    defaultValue={s.value}
                    onBlur={(e) => http.put('/admin/settings', [{ key: s.key, value: e.target.value }]).then(() => { toast.success(`Saved ${s.key}`); refetchSettings(); })}
                  />
                </div>
              ))}
            </div>
          )}

          {mod === 'audit-logs' && (
            <div className="gold-card overflow-x-auto rounded-2xl p-5">
              <h2 className="font-display mb-3 text-lg font-bold text-[#F3DA8B]">Activity Logs</h2>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#D4AF37]/20 text-[#F3DA8B]">
                  <tr><th className="p-2.5">Action</th><th className="p-2.5">Entity</th><th className="p-2.5">Details</th><th className="p-2.5">Time (IST)</th></tr>
                </thead>
                <tbody>
                  {auditLogs.map((a: { id: number; action: string; entity_type: string; entity_id: string; details: unknown; created_at: string }) => (
                    <tr key={a.id} className="border-b border-[#D4AF37]/10 transition-colors hover:bg-[#D4AF37]/[0.05]">
                      <td className="p-2.5 font-semibold text-white">{a.action}</td>
                      <td className="p-2.5">{a.entity_type} #{a.entity_id}</td>
                      <td className="p-2.5 text-[#9CA3AF]">{JSON.stringify(a.details)}</td>
                      <td className="p-2.5 text-[#9CA3AF]">{formatIST(a.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Clear Human-Readable Booking Inspection Modal */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="gold-card max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl p-6 space-y-5 text-xs">
            <div className="flex items-start justify-between gap-3 border-b border-[#D4AF37]/20 pb-3">
              <div>
                <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${statusBadgeClass(detail.booking.booking_status)}`}>
                  {detail.booking.booking_status.replace(/_/g, ' ')}
                </span>
                <h3 className="font-display mt-1.5 text-lg font-bold text-[#F3DA8B]">
                  {detail.booking.reference_code} — {detail.booking.title}
                </h3>
                <div className="mt-0.5 text-[#9CA3AF]">
                  {detail.booking.customer_name} • {detail.booking.customer_phone} • {detail.booking.customer_email}
                </div>
              </div>
              <button type="button" onClick={() => setSelectedBookingId(null)} className="rounded-full border border-[#D4AF37]/30 p-1.5 transition hover:border-[#F3DA8B] hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Readable Submitted Details */}
            <div className="rounded-2xl border border-[#D4AF37]/20 bg-[#070E18] p-4 space-y-2">
              <div className="font-semibold text-[#F3DA8B]">Customer Submitted Details</div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div><span className="text-[#9CA3AF]">Booking Mode:</span> <strong className="text-white uppercase">{detail.booking.booking_mode}</strong></div>
                <div><span className="text-[#9CA3AF]">Preferred Schedule:</span> <strong className="text-white">{detail.booking.preferred_date || 'Flexible'} {detail.booking.preferred_time_slot}</strong></div>
                {detail.booking.special_instructions && (
                  <div className="sm:col-span-2"><span className="text-[#9CA3AF]">Special Notes:</span> <span className="text-white">{detail.booking.special_instructions}</span></div>
                )}
              </div>
              {detail.booking.form_responses && Object.keys(detail.booking.form_responses).length > 0 && (
                <div className="grid gap-2 border-t border-[#D4AF37]/15 pt-2.5 sm:grid-cols-2">
                  {Object.entries(detail.booking.form_responses as Record<string, unknown>).map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-[#0E1726] px-3 py-2">
                      <div className="text-[10px] uppercase tracking-wider text-[#D4AF37]">{k.replace(/_/g, ' ')}</div>
                      <div className="mt-0.5 font-medium text-white">{Array.isArray(v) ? v.join(', ') : String(v)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Step 1: Pricing & Quotation */}
            <div className="rounded-2xl border border-[#D4AF37]/20 bg-[#070E18] p-4 space-y-3">
              <div className="font-semibold text-[#F3DA8B]">1. Price &amp; Quotation</div>
              <div className="grid gap-3 sm:grid-cols-3">
                <input placeholder="Item description" className="input-dark" value={quoteItemDesc} onChange={(e) => setQuoteItemDesc(e.target.value)} />
                <input type="number" placeholder="Total (INR)" className="input-dark" value={quoteTotalInr} onChange={(e) => setQuoteTotalInr(e.target.value)} />
                <input type="number" placeholder="Advance (INR)" className="input-dark" value={quoteAdvanceInr} onChange={(e) => setQuoteAdvanceInr(e.target.value)} />
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => handleAccept(detail.booking.id)} className="btn-gold px-4 py-2">Accept &amp; Confirm Price</button>
                <button type="button" onClick={() => handleSendQuotation(detail.booking.id)} className="btn-outline-gold px-4 py-2">
                  <FileSpreadsheet className="mr-1 inline h-3.5 w-3.5" /> Send Quotation
                </button>
              </div>
            </div>

            {/* Step 2: Assign Worker */}
            <div className="rounded-2xl border border-[#D4AF37]/20 bg-[#070E18] p-4 space-y-3">
              <div className="font-semibold text-[#F3DA8B]">2. Assign Worker / Schedule</div>
              <div className="grid gap-2 sm:grid-cols-4">
                <select className="input-dark" value={assignWorkerId} onChange={(e) => setAssignWorkerId(e.target.value)}>
                  <option value="">Select Worker</option>
                  {workers.map((w: { id: number; name: string }) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
                <input type="date" className="input-dark" value={assignDate} onChange={(e) => setAssignDate(e.target.value)} />
                <input className="input-dark" value={assignSlot} onChange={(e) => setAssignSlot(e.target.value)} />
                <button type="button" onClick={() => handleAssign(detail.booking.id)} className="btn-outline-gold px-3 py-2">Assign Worker</button>
              </div>
            </div>

            {/* Step 3: Complete / Reject */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#D4AF37]/20 bg-[#070E18] p-4 space-y-2">
                <div className="font-semibold text-[#F3DA8B]">3. Ticket / PNR &amp; Complete</div>
                <div className="flex gap-2">
                  <input placeholder="PNR / Ref #" className="input-dark" value={pnrRef} onChange={(e) => setPnrRef(e.target.value)} />
                  <button type="button" onClick={() => handleSavePnr(detail.booking.id, 'COMPLETED')} className="btn-gold shrink-0 px-4 py-2">Complete</button>
                </div>
              </div>
              <div className="rounded-2xl border border-red-500/25 bg-[#070E18] p-4 space-y-2">
                <div className="font-semibold text-red-300">Reject Request</div>
                <div className="flex gap-2">
                  <input placeholder="Reason for rejection" className="input-dark" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
                  <button type="button" onClick={() => handleReject(detail.booking.id)} className="shrink-0 rounded-full border border-red-500/40 px-4 py-2 text-red-300 transition hover:bg-red-500/15">Reject</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

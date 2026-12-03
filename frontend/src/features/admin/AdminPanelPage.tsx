import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  LayoutDashboard, Users, Calendar, Ticket, Compass, PartyPopper, Truck, Wrench, HeartHandshake, Camera, UtensilsCrossed,
  Layers, FileSpreadsheet, UserCog, MapPin, CreditCard, Bell, MessageSquare, Star, BarChart3, Settings, ShieldAlert, X, Download, Send,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { http, downloadAuthorizedBlob } from '../../services/http';
import { formatIST, formatPaiseToINR } from '../../utils/format';
import type { Booking, Category, ServiceItem } from '../../types';

const SIDEBAR_MODULES = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'all-bookings', label: 'All Bookings', icon: Calendar },
  { id: 'tickets-booking', label: 'Ticket Bookings', icon: Ticket },
  { id: 'tours-and-travels', label: 'Tour Bookings', icon: Compass },
  { id: 'event-management', label: 'Event Bookings', icon: PartyPopper },
  { id: 'logistics', label: 'Logistics', icon: Truck },
  { id: 'home-services', label: 'Home Services', icon: Wrench },
  { id: 'beauty-services', label: 'Beauty Services', icon: HeartHandshake },
  { id: 'photography', label: 'Photography', icon: Camera },
  { id: 'catering', label: 'Catering', icon: UtensilsCrossed },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'catalog', label: 'Categories & Services', icon: Layers },
  { id: 'workers', label: 'Workers & Vendors', icon: UserCog },
  { id: 'areas', label: 'Areas & Slots', icon: MapPin },
  { id: 'payments', label: 'Payments & Refunds', icon: CreditCard },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'enquiries', label: 'Contact Enquiries', icon: MessageSquare },
  { id: 'reviews', label: 'Reviews', icon: Star },
  { id: 'reports', label: 'Reports & Export', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'audit-logs', label: 'Audit Logs', icon: ShieldAlert },
];

export default function AdminPanelPage() {
  const [mod, setMod] = useState('dashboard');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBookingId, setSelectedBookingId] = useState<number | null>(null);
  const [quoteItemDesc, setQuoteItemDesc] = useState('Customized Service Package');
  const [quoteTotalInr, setQuoteTotalInr] = useState('25000');
  const [quoteAdvanceInr, setQuoteAdvanceInr] = useState('5000');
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
  const { data: services = [] } = useQuery<ServiceItem[]>({ queryKey: ['adm-svcs'], queryFn: async () => (await http.get('/services')).data });
  const { data: areas = [] } = useQuery({ queryKey: ['adm-areas'], queryFn: async () => (await http.get('/service-areas')).data });
  const { data: enquiries = [] } = useQuery({ queryKey: ['adm-enq'], queryFn: async () => (await http.get('/admin/enquiries')).data });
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

  async function handleAccept(bId: number) {
    try {
      await http.post(`/admin/bookings/${bId}/accept`, { quoted_amount_paise: Math.round(Number(quoteTotalInr) * 100), note: 'Accepted by admin' });
      toast.success('Booking accepted');
      refetchDetail();
      refetchBookings();
      refetchDash();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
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
        note: `Transitioned to ${nextStatus}`,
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

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 lg:flex-row sm:px-6">
      {/* Sidebar */}
      <aside className="gold-card w-full shrink-0 rounded-2xl p-3 lg:w-64">
        <div className="px-3 py-2 text-xs font-bold uppercase tracking-widest text-[#D4AF37]">Admin Modules</div>
        <div className="flex flex-wrap gap-1 lg:flex-col">
          {SIDEBAR_MODULES.map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMod(m.id)}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                  mod === m.id ? 'bg-[#D4AF37] font-bold text-[#08111D]' : 'text-[#9CA3AF] hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Content */}
      <section className="min-w-0 flex-1 space-y-6">
        {mod === 'dashboard' && dash && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="gold-card rounded-2xl p-4"><div className="text-xs text-[#9CA3AF]">Total Bookings</div><div className="mt-1 text-2xl font-bold text-[#F2D58A]">{dash.total_bookings}</div></div>
              <div className="gold-card rounded-2xl p-4"><div className="text-xs text-[#9CA3AF]">Gross Collections</div><div className="mt-1 text-2xl font-bold text-white">{formatPaiseToINR(dash.gross_collections_paise)}</div></div>
              <div className="gold-card rounded-2xl p-4"><div className="text-xs text-[#9CA3AF]">Net Collections</div><div className="mt-1 text-2xl font-bold text-emerald-300">{formatPaiseToINR(dash.net_collections_paise)}</div></div>
              <div className="gold-card rounded-2xl p-4"><div className="text-xs text-[#9CA3AF]">Pending Requests</div><div className="mt-1 text-2xl font-bold text-amber-300">{dash.pending_requests}</div></div>
            </div>

            {dash.category_breakdown?.length > 0 && (
              <div className="gold-card rounded-2xl p-5">
                <h2 className="font-display mb-4 text-lg font-bold text-[#F2D58A]">Category-wise Bookings</h2>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dash.category_breakdown}>
                      <XAxis dataKey="category" stroke="#9CA3AF" fontSize={11} />
                      <YAxis stroke="#9CA3AF" fontSize={11} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#D4AF37" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </>
        )}

        {['dashboard', 'all-bookings', 'tickets-booking', 'tours-and-travels', 'event-management', 'logistics', 'home-services', 'beauty-services', 'photography', 'catering'].includes(mod) && (
          <div className="gold-card rounded-2xl p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#F2D58A]">Bookings</h2>
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search reference or title..."
                className="input-dark max-w-xs"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#D4AF37]/20 text-[#F2D58A]">
                  <tr><th className="p-2.5">Ref</th><th className="p-2.5">Customer</th><th className="p-2.5">Title</th><th className="p-2.5">Status</th><th className="p-2.5">Due / Paid</th><th className="p-2.5">Action</th></tr>
                </thead>
                <tbody>
                  {filteredBookings.map((b) => (
                    <tr key={b.id} className="border-b border-[#D4AF37]/10">
                      <td className="p-2.5 font-bold text-white">{b.reference_code}</td>
                      <td className="p-2.5">{b.customer_name}<div className="text-[#9CA3AF]">{b.customer_phone}</div></td>
                      <td className="p-2.5">{b.title}</td>
                      <td className="p-2.5">{b.booking_status}</td>
                      <td className="p-2.5">{formatPaiseToINR(b.remaining_amount_paise)} / {formatPaiseToINR(b.paid_amount_paise)}</td>
                      <td className="p-2.5">
                        <button type="button" onClick={() => setSelectedBookingId(b.id)} className="btn-outline-gold px-3 py-1 text-xs">
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mod === 'customers' && (
          <div className="gold-card overflow-x-auto rounded-2xl p-4">
            <h2 className="font-display mb-3 text-lg font-bold text-[#F2D58A]">Registered Customers ({customers.length})</h2>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D4AF37]/20 text-[#F2D58A]">
                <tr><th className="p-2">Name</th><th className="p-2">Email / Phone</th><th className="p-2">Verified</th><th className="p-2">Bookings</th><th className="p-2">Total Paid</th></tr>
              </thead>
              <tbody>
                {customers.map((c: { id: number; name: string; email: string; phone: string; is_verified: boolean; bookings_count: number; paid_total_paise: number }) => (
                  <tr key={c.id} className="border-b border-[#D4AF37]/10">
                    <td className="p-2 font-semibold text-white">{c.name}</td>
                    <td className="p-2">{c.email}<div className="text-[#9CA3AF]">{c.phone}</div></td>
                    <td className="p-2">{c.is_verified ? 'Yes' : 'No'}</td>
                    <td className="p-2">{c.bookings_count}</td>
                    <td className="p-2">{formatPaiseToINR(c.paid_total_paise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {mod === 'catalog' && (
          <div className="gold-card rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#F2D58A]">Categories ({categories.length}) &amp; Services ({services.length})</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {services.map((s) => (
                <div key={s.id} className="rounded-xl border border-[#D4AF37]/20 bg-[#08111D] p-3 text-xs">
                  <div className="font-semibold text-white">{s.name}</div>
                  <div className="text-[#9CA3AF]">Policy: {s.payment_policy} • Starting: {formatPaiseToINR(s.starting_price_paise)} {s.is_demo_price ? '(Demo)' : ''}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {mod === 'workers' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="gold-card rounded-2xl p-5 space-y-2">
              <h2 className="font-display text-lg font-bold text-[#F2D58A]">Workers ({workers.length})</h2>
              {workers.map((w: { id: number; name: string; phone: string; specialization: string }) => (
                <div key={w.id} className="rounded-xl border border-[#D4AF37]/20 bg-[#08111D] p-3 text-xs">
                  <strong className="text-white">{w.name}</strong> ({w.phone}) — {w.specialization}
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
              <h3 className="font-display text-base font-bold text-[#F2D58A]">Add Worker / Technician</h3>
              <input required placeholder="Name" className="input-dark" value={workerForm.name} onChange={(e) => setWorkerForm({ ...workerForm, name: e.target.value })} />
              <input required placeholder="Phone" className="input-dark" value={workerForm.phone} onChange={(e) => setWorkerForm({ ...workerForm, phone: e.target.value })} />
              <input required placeholder="Specialization" className="input-dark" value={workerForm.specialization} onChange={(e) => setWorkerForm({ ...workerForm, specialization: e.target.value })} />
              <button type="submit" className="btn-gold px-5 py-2 text-xs">Add Worker</button>
            </form>
          </div>
        )}

        {mod === 'areas' && (
          <div className="gold-card rounded-2xl p-5">
            <h2 className="font-display mb-3 text-lg font-bold text-[#F2D58A]">Service Coverage PIN Codes ({areas.length})</h2>
            <div className="flex flex-wrap gap-2">
              {areas.map((a: { id: number; pin_code: string; city: string }) => (
                <span key={a.id} className="rounded-full border border-[#D4AF37]/30 px-3 py-1 text-xs">{a.pin_code} — {a.city}</span>
              ))}
            </div>
          </div>
        )}

        {mod === 'payments' && (
          <div className="gold-card overflow-x-auto rounded-2xl p-4">
            <h2 className="font-display mb-3 text-lg font-bold text-[#F2D58A]">Razorpay Payments &amp; Refunds</h2>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D4AF37]/20 text-[#F2D58A]">
                <tr><th className="p-2">Receipt</th><th className="p-2">Booking</th><th className="p-2">Amount</th><th className="p-2">Refunded</th><th className="p-2">Status</th><th className="p-2">Action</th></tr>
              </thead>
              <tbody>
                {payments.map((p: { id: number; receipt_number: string; booking_reference: string; amount_paise: number; refunded_paise: number; status: string }) => (
                  <tr key={p.id} className="border-b border-[#D4AF37]/10">
                    <td className="p-2 font-semibold text-white">{p.receipt_number}</td>
                    <td className="p-2">{p.booking_reference}</td>
                    <td className="p-2">{formatPaiseToINR(p.amount_paise)}</td>
                    <td className="p-2">{formatPaiseToINR(p.refunded_paise)}</td>
                    <td className="p-2">{p.status}</td>
                    <td className="p-2">
                      {['CAPTURED', 'PARTIALLY_REFUNDED'].includes(p.status) && (
                        <button type="button" onClick={() => handleRefund(p.id)} className="rounded-full border border-red-500/40 px-2.5 py-1 text-[11px] text-red-300">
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
              <h2 className="font-display text-lg font-bold text-[#F2D58A]">Send Manual WhatsApp / Email</h2>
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
                <thead className="border-b border-[#D4AF37]/20 text-[#F2D58A]">
                  <tr><th className="p-2">Event</th><th className="p-2">Channel</th><th className="p-2">Recipient</th><th className="p-2">Status</th><th className="p-2">Retry</th></tr>
                </thead>
                <tbody>
                  {notifications.map((n: { id: number; event_type: string; channel: string; recipient: string; status: string }) => (
                    <tr key={n.id} className="border-b border-[#D4AF37]/10">
                      <td className="p-2">{n.event_type}</td>
                      <td className="p-2 uppercase">{n.channel}</td>
                      <td className="p-2">{n.recipient}</td>
                      <td className="p-2">{n.status}</td>
                      <td className="p-2">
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

        {mod === 'enquiries' && (
          <div className="gold-card rounded-2xl p-5 space-y-2">
            <h2 className="font-display text-lg font-bold text-[#F2D58A]">Contact Enquiries ({enquiries.length})</h2>
            {enquiries.map((eq: { id: number; name: string; phone: string; subject: string; message: string }) => (
              <div key={eq.id} className="rounded-xl border border-[#D4AF37]/20 bg-[#08111D] p-3 text-xs">
                <strong className="text-white">{eq.subject}</strong> — {eq.name} ({eq.phone})<p className="mt-1 text-[#9CA3AF]">{eq.message}</p>
              </div>
            ))}
          </div>
        )}

        {mod === 'reviews' && (
          <div className="gold-card rounded-2xl p-5 space-y-2">
            <h2 className="font-display text-lg font-bold text-[#F2D58A]">Reviews Moderation</h2>
            {reviews.map((r: { id: number; rating: number; comment: string; is_approved: boolean }) => (
              <div key={r.id} className="flex items-center justify-between rounded-xl border border-[#D4AF37]/20 bg-[#08111D] p-3 text-xs">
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
              <h2 className="font-display text-lg font-bold text-[#F2D58A]">Collections Reports (Net)</h2>
              <button type="button" onClick={() => downloadAuthorizedBlob('/admin/reports/export', 'onepiece-bookings.csv')} className="btn-gold inline-flex items-center gap-1.5 px-4 py-2 text-xs">
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>
            <div className="grid gap-4 md:grid-cols-3 text-xs">
              {[['Daily', reports.daily], ['Monthly', reports.monthly], ['Yearly', reports.yearly]].map(([lbl, rows]) => (
                <div key={String(lbl)} className="rounded-xl border border-[#D4AF37]/20 bg-[#08111D] p-3">
                  <div className="mb-2 font-bold text-[#F2D58A]">{String(lbl)}</div>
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
            <h2 className="font-display text-lg font-bold text-[#F2D58A]">System Settings</h2>
            {settings.map((s: { key: string; value: string }) => (
              <div key={s.key} className="grid gap-2 sm:grid-cols-3 items-center text-xs">
                <span className="font-semibold text-[#F2D58A]">{s.key}</span>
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
          <div className="gold-card overflow-x-auto rounded-2xl p-4">
            <h2 className="font-display mb-3 text-lg font-bold text-[#F2D58A]">Audit Logs</h2>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#D4AF37]/20 text-[#F2D58A]">
                <tr><th className="p-2">Action</th><th className="p-2">Entity</th><th className="p-2">Details</th><th className="p-2">Time (IST)</th></tr>
              </thead>
              <tbody>
                {auditLogs.map((a: { id: number; action: string; entity_type: string; entity_id: string; details: unknown; created_at: string }) => (
                  <tr key={a.id} className="border-b border-[#D4AF37]/10">
                    <td className="p-2 font-semibold text-white">{a.action}</td>
                    <td className="p-2">{a.entity_type} #{a.entity_id}</td>
                    <td className="p-2 text-[#9CA3AF]">{JSON.stringify(a.details)}</td>
                    <td className="p-2 text-[#9CA3AF]">{formatIST(a.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Booking Inspection Modal */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="gold-card max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F2D58A]">{detail.booking.reference_code} — {detail.booking.title}</h3>
              <button type="button" onClick={() => setSelectedBookingId(null)} className="rounded-full border border-[#D4AF37]/30 p-1.5"><X className="h-4 w-4" /></button>
            </div>
            <div className="rounded-xl bg-[#08111D] p-3">
              <strong>Submitted Form Responses:</strong>
              <pre className="mt-1 whitespace-pre-wrap text-[#9CA3AF]">{JSON.stringify(detail.booking.form_responses, null, 2)}</pre>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <input placeholder="Item description" className="input-dark" value={quoteItemDesc} onChange={(e) => setQuoteItemDesc(e.target.value)} />
              <input type="number" placeholder="Total INR" className="input-dark" value={quoteTotalInr} onChange={(e) => setQuoteTotalInr(e.target.value)} />
              <input type="number" placeholder="Advance INR" className="input-dark" value={quoteAdvanceInr} onChange={(e) => setQuoteAdvanceInr(e.target.value)} />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => handleAccept(detail.booking.id)} className="btn-gold px-3.5 py-1.5">Accept &amp; Confirm Price</button>
              <button type="button" onClick={() => handleSendQuotation(detail.booking.id)} className="btn-outline-gold px-3.5 py-1.5"><FileSpreadsheet className="mr-1 inline h-3.5 w-3.5" /> Send Quotation</button>
            </div>
            <div className="grid gap-2 sm:grid-cols-4 pt-2 border-t border-[#D4AF37]/20">
              <select className="input-dark" value={assignWorkerId} onChange={(e) => setAssignWorkerId(e.target.value)}>
                <option value="">Select Worker</option>
                {workers.map((w: { id: number; name: string }) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
              <input type="date" className="input-dark" value={assignDate} onChange={(e) => setAssignDate(e.target.value)} />
              <input className="input-dark" value={assignSlot} onChange={(e) => setAssignSlot(e.target.value)} />
              <button type="button" onClick={() => handleAssign(detail.booking.id)} className="btn-outline-gold px-3 py-1.5">Assign Worker</button>
            </div>
            <div className="grid gap-2 sm:grid-cols-3 pt-2 border-t border-[#D4AF37]/20">
              <input placeholder="PNR / Ticket / Shipment Ref" className="input-dark sm:col-span-2" value={pnrRef} onChange={(e) => setPnrRef(e.target.value)} />
              <button type="button" onClick={() => handleSavePnr(detail.booking.id, 'COMPLETED')} className="btn-gold px-3 py-1.5">Save Ref &amp; Complete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

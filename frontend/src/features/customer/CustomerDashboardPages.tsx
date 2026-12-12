import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CreditCard, Download, CheckCircle2, XCircle, MapPin, Star, FileText, Trash2 } from 'lucide-react';
import { http, downloadAuthorizedBlob } from '../../services/http';
import { initiateRazorpayPayment } from '../../services/razorpay';
import { useAuth } from '../../contexts/AuthContext';
import { formatIST, formatPaiseToINR } from '../../utils/format';
import type { Booking, Quotation } from '../../types';

export function CustomerDashboardPage() {
  const { user, refreshMe } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'overview' | 'bookings' | 'payments' | 'invoices' | 'addresses' | 'profile'>('overview');
  const [addrForm, setAddrForm] = useState({ label: 'Home', line1: '', city: 'Kurnool', pin_code: '518001' });
  const [profName, setProfName] = useState(user?.name || '');
  const [profPhone, setProfPhone] = useState(user?.phone || '');

  const { data: bookings = [], isLoading } = useQuery<Booking[]>({
    queryKey: ['my-bookings'],
    queryFn: async () => (await http.get('/bookings')).data,
  });

  const { data: payments = [] } = useQuery<
    { id: number; receipt_number: string; booking_reference: string; amount_paise: number; payment_type: string; status: string; paid_at: string }[]
  >({
    queryKey: ['my-payments'],
    queryFn: async () => (await http.get('/payments/history')).data,
  });

  const { data: invoices = [] } = useQuery<
    { id: number; invoice_number: string; booking_reference: string; total_paise: number; issued_at: string }[]
  >({
    queryKey: ['my-invoices'],
    queryFn: async () => (await http.get('/invoices')).data,
  });

  const { data: addresses = [], refetch: refetchAddresses } = useQuery<
    { id: number; label: string; line1: string; city: string; pin_code: string; is_default: boolean }[]
  >({
    queryKey: ['my-addresses'],
    queryFn: async () => (await http.get('/addresses')).data,
  });

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    try {
      await http.post('/addresses', { ...addrForm, is_default: addresses.length === 0 });
      toast.success('Address saved');
      setAddrForm({ label: 'Home', line1: '', city: 'Kurnool', pin_code: '518001' });
      refetchAddresses();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save address');
    }
  }

  async function handleDeleteAddress(id: number) {
    await http.delete(`/addresses/${id}`);
    toast.success('Address removed');
    refetchAddresses();
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    try {
      await http.patch('/users/me', { name: profName, phone: profPhone });
      await refreshMe();
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  }

  const upcoming = bookings.filter((b) => b.preferred_date && !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(b.booking_status));
  const pendingPay = bookings.filter((b) => b.remaining_amount_paise > 0 && ['PAYMENT_PENDING', 'ADVANCE_PAID'].includes(b.booking_status));

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Customer Portal</span>
          <h1 className="font-display text-2xl font-bold text-[#F2D58A]">Welcome, {user?.name}</h1>
        </div>
        <Link to="/services" className="btn-gold px-5 py-2 text-xs">New Service Booking</Link>
      </div>

      {!user?.is_verified && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <span>Email verification is required before creating bookings or paying.</span>
          <Link to={`/verify-email?email=${encodeURIComponent(user?.email || '')}`} className="btn-gold px-3.5 py-1.5 text-xs">
            Verify Email
          </Link>
        </div>
      )}

      <div className="mb-6 flex flex-wrap gap-2">
        {[
          ['overview', 'Overview'],
          ['bookings', `My Bookings (${bookings.length})`],
          ['payments', `Payments (${payments.length})`],
          ['invoices', `Invoices (${invoices.length})`],
          ['addresses', 'Saved Addresses'],
          ['profile', 'Profile & Support'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id as typeof tab)}
            className={tab === id ? 'btn-gold px-4 py-1.5 text-xs' : 'btn-outline-gold px-4 py-1.5 text-xs'}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="gold-card-hover rounded-2xl p-5">
              <div className="text-xs text-[#9CA3AF]">Total Bookings</div>
              <div className="mt-1 text-3xl font-extrabold text-[#F2D58A]">{bookings.length}</div>
            </div>
            <div className="gold-card-hover rounded-2xl p-5">
              <div className="text-xs text-[#9CA3AF]">Upcoming Appointments</div>
              <div className="mt-1 text-3xl font-extrabold text-white">{upcoming.length}</div>
            </div>
            <div className="gold-card-hover rounded-2xl p-5">
              <div className="text-xs text-[#9CA3AF]">Pending Payments</div>
              <div className="mt-1 text-3xl font-extrabold text-amber-300">{pendingPay.length}</div>
            </div>
          </div>

          {pendingPay.length > 0 && (
            <div className="gold-card rounded-2xl p-5">
              <h2 className="font-display mb-3 text-lg font-bold text-[#F2D58A]">Pending Payments</h2>
              <div className="space-y-3">
                {pendingPay.map((b) => (
                  <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/20 bg-[#08111D] p-3 text-sm">
                    <div>
                      <div className="font-semibold text-white">{b.reference_code} — {b.title}</div>
                      <div className="text-xs text-[#9CA3AF]">Remaining: {formatPaiseToINR(b.remaining_amount_paise)}</div>
                    </div>
                    <Link to={`/checkout/${b.id}`} className="btn-gold px-4 py-1.5 text-xs">Proceed to Checkout</Link>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'bookings' && (
        <div className="space-y-4">
          {isLoading ? (
            <div className="gold-card h-32 animate-pulse rounded-2xl" />
          ) : bookings.length === 0 ? (
            <div className="gold-card rounded-2xl p-8 text-center text-sm text-[#9CA3AF]">No bookings yet.</div>
          ) : (
            bookings.map((b) => (
              <div key={b.id} className="gold-card-hover flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-[#D4AF37]/20 px-2.5 py-0.5 font-bold text-[#F2D58A]">{b.reference_code}</span>
                    <span className="rounded-full border border-[#D4AF37]/30 px-2.5 py-0.5 text-[#9CA3AF]">{b.booking_status}</span>
                    <span className="text-[#9CA3AF]">{formatIST(b.created_at)}</span>
                  </div>
                  <h3 className="mt-2 font-semibold text-white">{b.title}</h3>
                  <div className="mt-1 text-xs text-[#9CA3AF]">
                    Quoted: {formatPaiseToINR(b.quoted_amount_paise)} • Paid: {formatPaiseToINR(b.paid_amount_paise)} • Due: {formatPaiseToINR(b.remaining_amount_paise)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to={`/dashboard/bookings/${b.id}`} className="btn-outline-gold px-4 py-1.5 text-xs">View Details</Link>
                  {['PAYMENT_PENDING', 'ADVANCE_PAID'].includes(b.booking_status) && b.remaining_amount_paise > 0 && (
                    <Link to={`/checkout/${b.id}`} className="btn-gold px-4 py-1.5 text-xs">Pay Now</Link>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'payments' && (
        <div className="gold-card overflow-x-auto rounded-2xl">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#D4AF37]/20 text-[#F2D58A]">
              <tr><th className="p-3">Receipt</th><th className="p-3">Booking</th><th className="p-3">Amount</th><th className="p-3">Type</th><th className="p-3">Status</th><th className="p-3">Paid At (IST)</th></tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="border-b border-[#D4AF37]/10">
                  <td className="p-3 font-semibold text-white">{p.receipt_number}</td>
                  <td className="p-3">{p.booking_reference}</td>
                  <td className="p-3">{formatPaiseToINR(p.amount_paise)}</td>
                  <td className="p-3 uppercase">{p.payment_type}</td>
                  <td className="p-3">{p.status}</td>
                  <td className="p-3 text-[#9CA3AF]">{formatIST(p.paid_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'invoices' && (
        <div className="space-y-3">
          {invoices.map((inv) => (
            <div key={inv.id} className="gold-card flex items-center justify-between rounded-2xl p-4 text-sm">
              <div>
                <div className="font-semibold text-[#F2D58A]">{inv.invoice_number}</div>
                <div className="text-xs text-[#9CA3AF]">Booking {inv.booking_reference} • {formatPaiseToINR(inv.total_paise)} • {formatIST(inv.issued_at)}</div>
              </div>
              <button
                type="button"
                onClick={() => downloadAuthorizedBlob(`/invoices/${inv.id}/download`, `${inv.invoice_number}.pdf`)}
                className="btn-gold inline-flex items-center gap-1.5 px-4 py-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" /> PDF
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            {addresses.map((a) => (
              <div key={a.id} className="gold-card flex items-center justify-between rounded-2xl p-4 text-sm">
                <div>
                  <div className="font-semibold text-[#F2D58A]"><MapPin className="mr-1 inline h-3.5 w-3.5" />{a.label}</div>
                  <div className="text-xs text-[#9CA3AF]">{a.line1}, {a.city} - {a.pin_code}</div>
                </div>
                <button type="button" onClick={() => handleDeleteAddress(a.id)} className="text-red-400 hover:text-red-300" aria-label="Delete address">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddAddress} className="gold-card space-y-3 rounded-2xl p-5">
            <h3 className="font-display text-base font-bold text-[#F2D58A]">Add Saved Address</h3>
            <input required placeholder="Label (Home / Office)" className="input-dark" value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} />
            <input required placeholder="Address Line 1" className="input-dark" value={addrForm.line1} onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="City" className="input-dark" value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} />
              <input required placeholder="PIN Code" className="input-dark" value={addrForm.pin_code} onChange={(e) => setAddrForm({ ...addrForm, pin_code: e.target.value })} />
            </div>
            <button type="submit" className="btn-gold px-5 py-2 text-xs">Save Address</button>
          </form>
        </div>
      )}

      {tab === 'profile' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleSaveProfile} className="gold-card space-y-3 rounded-2xl p-5">
            <h3 className="font-display text-lg font-bold text-[#F2D58A]">Profile Management</h3>
            <input className="input-dark" value={profName} onChange={(e) => setProfName(e.target.value)} required />
            <input className="input-dark" value={profPhone} onChange={(e) => setProfPhone(e.target.value)} required />
            <button type="submit" className="btn-gold px-5 py-2 text-xs">Save Profile</button>
          </form>
          <div className="gold-card space-y-3 rounded-2xl p-5 text-sm">
            <h3 className="font-display text-lg font-bold text-[#F2D58A]">Support &amp; Account</h3>
            <p className="text-xs text-[#9CA3AF]">Need help with an existing booking? Contact +91 9581397831 or submit a support enquiry.</p>
            <div className="flex flex-wrap gap-2">
              <Link to="/contact" className="btn-outline-gold px-4 py-2 text-xs">Contact Support</Link>
              <button
                type="button"
                onClick={() => http.post('/users/me/delete-request').then(() => { toast.success('Deletion request submitted'); qc.invalidateQueries(); })}
                className="rounded-full border border-red-500/40 px-4 py-2 text-xs text-red-300"
              >
                Request Account Deletion
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export function BookingDetailsPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const { data: booking, refetch } = useQuery<Booking>({
    queryKey: ['booking', bookingId],
    queryFn: async () => (await http.get(`/bookings/${bookingId}`)).data,
  });
  const { data: timeline = [] } = useQuery<{ id: number; from_status: string; to_status: string; note: string; created_at: string }[]>({
    queryKey: ['booking-timeline', bookingId],
    queryFn: async () => (await http.get(`/bookings/${bookingId}/timeline`)).data,
  });
  const { data: quotations = [], refetch: refetchQuotes } = useQuery<Quotation[]>({
    queryKey: ['booking-quotations', bookingId],
    queryFn: async () => (await http.get(`/bookings/${bookingId}/quotations`)).data,
  });

  if (!booking) return <div className="mx-auto max-w-5xl px-4 py-12 text-[#9CA3AF]">Loading booking...</div>;

  async function handleQuotationAction(qId: number, action: 'accept' | 'reject' | 'request-changes') {
    try {
      await http.post(`/quotations/${qId}/${action}`, { note: `Customer ${action}` });
      toast.success(`Quotation ${action} recorded`);
      refetch();
      refetchQuotes();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed');
    }
  }

  async function handleCancel() {
    try {
      await http.post(`/bookings/${booking!.id}/cancel`, { reason: 'Cancelled by customer' });
      toast.success('Booking cancelled');
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cancel failed');
    }
  }

  async function handleReview(e: React.FormEvent) {
    e.preventDefault();
    try {
      await http.post('/reviews', { booking_id: booking!.id, rating, comment });
      toast.success('Review submitted for approval');
      setComment('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not submit review');
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/dashboard" className="text-xs text-[#D4AF37]">← Back to Dashboard</Link>
          <h1 className="font-display mt-1 text-2xl font-bold text-[#F2D58A]">{booking.reference_code} — {booking.title}</h1>
        </div>
        <div className="flex gap-2">
          {['PAYMENT_PENDING', 'ADVANCE_PAID'].includes(booking.booking_status) && booking.remaining_amount_paise > 0 && (
            <button type="button" onClick={() => navigate(`/checkout/${booking.id}`)} className="btn-gold px-4 py-2 text-xs">
              <CreditCard className="mr-1 inline h-3.5 w-3.5" /> Pay {formatPaiseToINR(booking.remaining_amount_paise)}
            </button>
          )}
          {!['COMPLETED', 'CANCELLED', 'REJECTED'].includes(booking.booking_status) && (
            <button type="button" onClick={handleCancel} className="rounded-full border border-red-500/40 px-4 py-2 text-xs text-red-300">
              Cancel Booking
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="gold-card rounded-2xl p-5 text-sm space-y-1.5">
          <div className="font-semibold text-[#F2D58A]">Status &amp; Financials</div>
          <div>Booking Status: <strong>{booking.booking_status}</strong></div>
          <div>Payment Status: <strong>{booking.payment_status}</strong></div>
          <div>Quoted Total: {formatPaiseToINR(booking.quoted_amount_paise)}</div>
          <div>Paid: {formatPaiseToINR(booking.paid_amount_paise)} | Remaining: {formatPaiseToINR(booking.remaining_amount_paise)}</div>
          {booking.shipment_or_pnr_ref && <div>PNR / Tracking Ref: <strong className="text-[#F2D58A]">{booking.shipment_or_pnr_ref}</strong></div>}
          {booking.delivery_link && <div>Delivery Link: <a href={booking.delivery_link} target="_blank" rel="noreferrer" className="text-[#F2D58A] underline">Open Delivery</a></div>}
        </div>

        <div className="gold-card rounded-2xl p-5 text-sm">
          <div className="mb-2 font-semibold text-[#F2D58A]">Attachments &amp; Tickets</div>
          {booking.attachments.length === 0 ? (
            <div className="text-xs text-[#9CA3AF]">No attachments uploaded yet.</div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {booking.attachments.map((att) => (
                <button
                  key={att.id}
                  type="button"
                  onClick={() => downloadAuthorizedBlob(`/bookings/${booking.id}/attachments/${att.id}/download`, att.filename)}
                  className="btn-outline-gold inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                >
                  <FileText className="h-3.5 w-3.5" /> {att.filename}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {quotations.length > 0 && (
        <div className="gold-card rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-lg font-bold text-[#F2D58A]">Quotations</h2>
          {quotations.map((q) => (
            <div key={q.id} className="rounded-xl border border-[#D4AF37]/20 bg-[#08111D] p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>{q.quotation_number} (v{q.version}) — {q.status}</strong>
                <span className="font-bold text-[#F2D58A]">Total: {formatPaiseToINR(q.total_paise)}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => downloadAuthorizedBlob(`/quotations/${q.id}/pdf`, `${q.quotation_number}.pdf`)}
                  className="btn-outline-gold px-3 py-1 text-xs"
                >
                  <Download className="mr-1 inline h-3 w-3" /> PDF Quotation
                </button>
                {q.status === 'SENT' && (
                  <>
                    <button type="button" onClick={() => handleQuotationAction(q.id, 'accept')} className="btn-gold px-3 py-1 text-xs">
                      <CheckCircle2 className="mr-1 inline h-3 w-3" /> Accept
                    </button>
                    <button type="button" onClick={() => handleQuotationAction(q.id, 'request-changes')} className="btn-outline-gold px-3 py-1 text-xs">
                      Request Changes
                    </button>
                    <button type="button" onClick={() => handleQuotationAction(q.id, 'reject')} className="rounded-full border border-red-500/40 px-3 py-1 text-xs text-red-300">
                      <XCircle className="mr-1 inline h-3 w-3" /> Reject
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="gold-card rounded-2xl p-5">
        <h2 className="font-display mb-3 text-lg font-bold text-[#F2D58A]">Booking Timeline</h2>
        <div className="space-y-2 text-xs">
          {timeline.map((t) => (
            <div key={t.id} className="flex justify-between border-b border-[#D4AF37]/10 pb-2">
              <span><strong className="text-white">{t.to_status}</strong> — {t.note}</span>
              <span className="text-[#9CA3AF]">{formatIST(t.created_at)}</span>
            </div>
          ))}
        </div>
      </div>

      {booking.booking_status === 'COMPLETED' && (
        <form onSubmit={handleReview} className="gold-card space-y-3 rounded-2xl p-5">
          <h2 className="font-display text-lg font-bold text-[#F2D58A]">Leave a Verified Review</h2>
          <div className="flex items-center gap-2 text-sm">
            <span>Rating:</span>
            {[1, 2, 3, 4, 5].map((r) => (
              <button key={r} type="button" onClick={() => setRating(r)} className={r <= rating ? 'text-[#D4AF37]' : 'text-[#9CA3AF]'}>
                <Star className="h-5 w-5 fill-current" />
              </button>
            ))}
          </div>
          <textarea className="input-dark" rows={2} placeholder="Share your experience..." value={comment} onChange={(e) => setComment(e.target.value)} />
          <button type="submit" className="btn-gold px-5 py-2 text-xs">Submit Review</button>
        </form>
      )}
    </main>
  );
}

export function CheckoutPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const { data: booking } = useQuery<Booking>({
    queryKey: ['booking', bookingId],
    queryFn: async () => (await http.get(`/bookings/${bookingId}`)).data,
  });

  if (!booking) return <div className="mx-auto max-w-xl px-4 py-14 text-[#9CA3AF]">Loading checkout...</div>;

  function startPayment(type: 'auto' | 'full' | 'balance' = 'auto') {
    setBusy(true);
    initiateRazorpayPayment({
      bookingId: booking!.id,
      paymentType: type,
      onSuccess: (verified) => {
        setBusy(false);
        navigate(`/payment-success?receipt=${verified.receipt_number}&invoice=${verified.invoice_id}`);
      },
      onFailure: (msg) => {
        setBusy(false);
        toast.error(msg);
        navigate(`/payment-failure?reason=${encodeURIComponent(msg)}&booking=${booking!.id}`);
      },
    });
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-14">
      <div className="gold-card space-y-4 rounded-2xl p-6">
        <span className="text-xs font-bold uppercase tracking-widest text-[#D4AF37]">Razorpay Secure Checkout</span>
        <h1 className="font-display text-2xl font-bold text-[#F2D58A]">{booking.reference_code}</h1>
        <p className="text-sm text-[#9CA3AF]">{booking.title}</p>
        <div className="rounded-xl border border-[#D4AF37]/20 bg-[#08111D] p-4 text-sm space-y-1">
          <div className="flex justify-between"><span>Total Order</span><strong>{formatPaiseToINR(booking.quoted_amount_paise)}</strong></div>
          <div className="flex justify-between"><span>Paid</span><span>{formatPaiseToINR(booking.paid_amount_paise)}</span></div>
          <div className="flex justify-between text-[#F2D58A]"><span>Remaining Balance</span><strong>{formatPaiseToINR(booking.remaining_amount_paise)}</strong></div>
        </div>
        <button type="button" disabled={busy} onClick={() => startPayment('auto')} className="btn-gold w-full py-3 text-sm">
          {busy ? 'Opening Razorpay...' : 'Pay Eligible Installment via Razorpay'}
        </button>
      </div>
    </main>
  );
}

export function PaymentSuccessPage() {
  const [params] = useSearchParams();
  const receipt = params.get('receipt') || '';
  const invoiceId = params.get('invoice') || '';
  return (
    <main className="mx-auto max-w-lg px-4 py-20 text-center">
      <div className="gold-card space-y-4 rounded-2xl p-8">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
        <h1 className="font-display text-2xl font-bold text-[#F2D58A]">Payment Verified!</h1>
        <p className="text-sm text-[#9CA3AF]">Receipt <strong>{receipt}</strong> has been recorded and emailed to you.</p>
        <div className="flex justify-center gap-3">
          {invoiceId && (
            <button type="button" onClick={() => downloadAuthorizedBlob(`/invoices/${invoiceId}/download`, `invoice-${invoiceId}.pdf`)} className="btn-gold px-4 py-2 text-xs">
              Download PDF Invoice
            </button>
          )}
          <Link to="/dashboard" className="btn-outline-gold px-4 py-2 text-xs">Go to Dashboard</Link>
        </div>
      </div>
    </main>
  );
}

export function PaymentFailurePage() {
  const [params] = useSearchParams();
  const reason = params.get('reason') || 'Payment could not be completed.';
  const bookingId = params.get('booking') || '';
  return (
    <main className="mx-auto max-w-lg px-4 py-20 text-center">
      <div className="gold-card space-y-4 rounded-2xl p-8">
        <XCircle className="mx-auto h-12 w-12 text-red-400" />
        <h1 className="font-display text-2xl font-bold text-[#F2D58A]">Payment Incomplete</h1>
        <p className="text-sm text-[#9CA3AF]">{reason}</p>
        <div className="flex justify-center gap-3">
          {bookingId && <Link to={`/checkout/${bookingId}`} className="btn-gold px-4 py-2 text-xs">Retry Payment</Link>}
          <Link to="/dashboard" className="btn-outline-gold px-4 py-2 text-xs">Dashboard</Link>
        </div>
      </div>
    </main>
  );
}

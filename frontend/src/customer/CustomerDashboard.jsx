import { useEffect, useState } from 'react';
import {
  CreditCard,
  CheckCircle2,
  XCircle,
  Upload,
  FileText,
  Receipt,
  UserCheck,
  CalendarPlus,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest, downloadProtectedFile } from '../services/api.js';
import { payBookingWithRazorpay } from '../services/razorpay.js';
import ReceiptModal from '../components/ReceiptModal.jsx';

export default function CustomerDashboard({ onOpenBooking, onOpenVerify }) {
  const { user, updateProfile } = useAuth();
  const [tab, setTab] = useState('bookings'); // bookings | profile
  const [bookings, setBookings] = useState([]);
  const [paymentsByBooking, setPaymentsByBooking] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [activeReceipt, setActiveReceipt] = useState(null);

  const [profileName, setProfileName] = useState(user?.name || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [profileCity, setProfileCity] = useState(user?.city || 'Kurnool');
  const [profileAddress, setProfileAddress] = useState(user?.address || '');

  async function loadBookings() {
    setLoading(true);
    setError('');
    try {
      const list = await apiRequest('/api/bookings');
      setBookings(list);
      const paymentMap = {};
      await Promise.all(
        list.map(async (b) => {
          try {
            paymentMap[b.id] = await apiRequest(`/api/payments/booking/${b.id}`);
          } catch {
            paymentMap[b.id] = [];
          }
        })
      );
      setPaymentsByBooking(paymentMap);
    } catch (err) {
      setError(err.message || 'Could not load bookings.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBookings();
  }, []);

  async function handleQuotationDecision(bookingId, accept) {
    setBusyId(bookingId);
    setError('');
    setMessage('');
    try {
      await apiRequest(`/api/bookings/${bookingId}/decision`, {
        method: 'POST',
        body: {
          accept,
          customer_note: accept ? 'Quotation accepted by customer.' : 'Requested minor adjustment.',
        },
      });
      setMessage(accept ? 'Quotation accepted! You can now pay via Razorpay.' : 'Change request sent to agency.');
      await loadBookings();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function handlePay(booking, paymentType = 'auto') {
    setBusyId(booking.id);
    setError('');
    setMessage('');
    payBookingWithRazorpay({
      booking,
      paymentType,
      onSuccess: async (verifiedPayment) => {
        setBusyId(null);
        setMessage(`Payment verified! Receipt ${verifiedPayment.receipt_number} generated.`);
        await loadBookings();
      },
      onError: (errMsg) => {
        setBusyId(null);
        setError(errMsg);
      },
    });
  }

  async function handleUploadDoc(bookingId, file) {
    if (!file) return;
    setBusyId(bookingId);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      await apiRequest(`/api/bookings/${bookingId}/documents`, {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      setMessage(`Uploaded ${file.name} successfully.`);
      await loadBookings();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleOpenReceipt(receiptNumber) {
    try {
      const rcpt = await apiRequest(`/api/payments/receipt/${receiptNumber}`);
      setActiveReceipt(rcpt);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await updateProfile({
        name: profileName,
        phone: profilePhone,
        city: profileCity,
        address: profileAddress,
      });
      setMessage('Profile updated successfully.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="container-max section-pad" style={{ flex: 1 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
        <div>
          <span style={{ fontSize: '0.76rem', letterSpacing: '0.2em', color: 'var(--gold)', fontWeight: 700 }}>
            CUSTOMER DASHBOARD
          </span>
          <h1 className="font-display gold-gradient-text" style={{ margin: '0.25rem 0 0', fontSize: '1.85rem' }}>
            Welcome, {user?.name}
          </h1>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setTab('bookings')}
            className={tab === 'bookings' ? 'btn-gold' : 'btn-outline-gold'}
            style={{ padding: '0.55rem 1rem', fontSize: '0.84rem' }}
          >
            Bookings &amp; Payments
          </button>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={tab === 'profile' ? 'btn-gold' : 'btn-outline-gold'}
            style={{ padding: '0.55rem 1rem', fontSize: '0.84rem' }}
          >
            My Profile
          </button>
          <button
            type="button"
            onClick={() => onOpenBooking()}
            className="btn-gold"
            style={{ padding: '0.55rem 1rem', fontSize: '0.84rem' }}
          >
            <CalendarPlus size={15} />
            <span>New Booking</span>
          </button>
        </div>
      </div>

      {!user?.is_verified && (
        <div className="alert-info" style={{ marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem' }}>
          <span>Your email address is not verified yet. Verify using your 6-digit OTP.</span>
          <button type="button" onClick={onOpenVerify} className="btn-gold" style={{ padding: '0.42rem 0.9rem', fontSize: '0.8rem' }}>
            <UserCheck size={14} />
            <span>Verify Email</span>
          </button>
        </div>
      )}

      {error && <div className="alert-error">{error}</div>}
      {message && <div className="alert-success">{message}</div>}

      {tab === 'bookings' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.9rem' }}>
            <button type="button" onClick={loadBookings} className="btn-outline-gold" style={{ padding: '0.45rem 0.9rem', fontSize: '0.8rem' }}>
              <RefreshCw size={14} />
              <span>Refresh</span>
            </button>
          </div>

          {loading ? (
            <div className="gold-border-glow card-box">Loading your bookings...</div>
          ) : bookings.length === 0 ? (
            <div className="gold-border-glow card-box" style={{ textAlign: 'center', padding: '2.5rem' }}>
              <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>You haven&apos;t made any bookings yet.</p>
              <button type="button" onClick={() => onOpenBooking()} className="btn-gold" style={{ padding: '0.75rem 1.4rem' }}>
                Create Your First Booking
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '1.15rem' }}>
              {bookings.map((b) => {
                const pays = paymentsByBooking[b.id] || [];
                const paidPays = pays.filter((p) => p.status === 'paid');
                const canPay =
                  (b.status === 'awaiting_payment' || b.status === 'advance_paid') && b.remaining_amount > 0;
                const dueNow =
                  b.payment_rule === 'advance' && b.paid_amount === 0
                    ? b.advance_amount || Math.round(b.total_amount * 0.3)
                    : b.remaining_amount;

                return (
                  <div key={b.id} className="gold-border-glow card-box">
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.8rem', marginBottom: '0.85rem' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <span className="chip">{b.booking_code}</span>
                          <span className="chip" style={{ textTransform: 'uppercase' }}>{b.service_category} • {b.booking_type}</span>
                          <span className={`status-pill status-${b.status}`}>{b.status.replace(/_/g, ' ')}</span>
                        </div>
                        <h3 className="font-display" style={{ margin: '0.5rem 0 0.2rem', color: 'var(--gold-light)' }}>
                          {b.title}
                        </h3>
                        <div style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>
                          Payment Rule: <strong>{b.payment_rule.replace(/_/g, ' ')}</strong> • Payment Status: <strong>{b.payment_status}</strong>
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Total / Paid / Remaining</div>
                        <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--gold-light)' }}>
                          INR {b.total_amount.toLocaleString('en-IN')} / {b.paid_amount.toLocaleString('en-IN')} / {b.remaining_amount.toLocaleString('en-IN')}
                        </div>
                        {b.payment_rule === 'advance' && b.advance_amount > 0 && (
                          <div style={{ fontSize: '0.78rem', color: 'var(--gold)' }}>
                            Required Advance: INR {b.advance_amount.toLocaleString('en-IN')}
                          </div>
                        )}
                      </div>
                    </div>

                    {b.agency_proposal_notes && (
                      <div className="alert-info" style={{ marginBottom: '0.8rem' }}>
                        <strong>Agency Proposal:</strong> {b.agency_proposal_notes}
                      </div>
                    )}
                    {b.rejection_reason && (
                      <div className="alert-error" style={{ marginBottom: '0.8rem' }}>
                        <strong>Agency Note:</strong> {b.rejection_reason}
                      </div>
                    )}

                    {/* Action buttons */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
                      {b.status === 'awaiting_customer_acceptance' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() => handleQuotationDecision(b.id, true)}
                            className="btn-gold"
                            style={{ padding: '0.55rem 1rem', fontSize: '0.84rem' }}
                          >
                            <CheckCircle2 size={15} />
                            <span>Accept Quotation</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() => handleQuotationDecision(b.id, false)}
                            className="btn-outline-gold"
                            style={{ padding: '0.55rem 1rem', fontSize: '0.84rem' }}
                          >
                            <XCircle size={15} />
                            <span>Request Changes</span>
                          </button>
                        </>
                      )}

                      {canPay && (
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() => handlePay(b)}
                          className="btn-gold"
                          style={{ padding: '0.58rem 1.1rem', fontSize: '0.85rem' }}
                        >
                          <CreditCard size={15} />
                          <span>
                            Pay INR {Number(dueNow).toLocaleString('en-IN')} via Razorpay
                          </span>
                        </button>
                      )}

                      <label className="btn-outline-gold" style={{ padding: '0.52rem 0.95rem', fontSize: '0.82rem', cursor: 'pointer' }}>
                        <Upload size={14} />
                        <span>Upload Document</span>
                        <input
                          type="file"
                          style={{ display: 'none' }}
                          onChange={(e) => handleUploadDoc(b.id, e.target.files?.[0])}
                        />
                      </label>

                      {b.documents?.map((doc) => (
                        <button
                          key={doc.stored_name}
                          type="button"
                          onClick={() =>
                            downloadProtectedFile(
                              `/api/bookings/${b.id}/documents/${doc.stored_name}`,
                              doc.filename
                            )
                          }
                          className="chip"
                          style={{ cursor: 'pointer' }}
                        >
                          <FileText size={13} style={{ marginRight: 4 }} />
                          {doc.filename}
                        </button>
                      ))}

                      {paidPays.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleOpenReceipt(p.receipt_number)}
                          className="btn-outline-gold"
                          style={{ padding: '0.48rem 0.85rem', fontSize: '0.8rem' }}
                        >
                          <Receipt size={14} />
                          <span>Receipt {p.receipt_number}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="gold-border-glow card-box" style={{ maxWidth: '580px', display: 'grid', gap: '0.9rem' }}>
          <h2 className="font-display gold-gradient-text" style={{ margin: 0, fontSize: '1.25rem' }}>
            Customer Profile
          </h2>
          <div>
            <label className="field-label">Full Name</label>
            <input className="input-field" value={profileName} onChange={(e) => setProfileName(e.target.value)} required />
          </div>
          <div className="grid-2">
            <div>
              <label className="field-label">Phone</label>
              <input className="input-field" value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} required />
            </div>
            <div>
              <label className="field-label">City</label>
              <input className="input-field" value={profileCity} onChange={(e) => setProfileCity(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="field-label">Address</label>
            <textarea rows={2} className="input-field" value={profileAddress} onChange={(e) => setProfileAddress(e.target.value)} />
          </div>
          <button type="submit" className="btn-gold" style={{ padding: '0.78rem', fontSize: '0.92rem' }}>
            Save Profile Changes
          </button>
        </form>
      )}

      <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </main>
  );
}

import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Ticket,
  Compass,
  PartyPopper,
  Truck,
  CheckSquare,
  CreditCard,
  Bell,
  BarChart3,
  Settings,
  X,
  Send,
  FileText,
  RefreshCw,
} from 'lucide-react';
import { apiRequest, downloadProtectedFile } from '../services/api.js';

const ADMIN_MODULES = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'tickets', label: 'Tickets', icon: Ticket },
  { id: 'tours', label: 'Tours', icon: Compass },
  { id: 'events', label: 'Events', icon: PartyPopper },
  { id: 'logistics', label: 'Logistics', icon: Truck },
  { id: 'approvals', label: 'Approvals', icon: CheckSquare },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function AdminDashboard() {
  const [activeMod, setActiveMod] = useState('dashboard');
  const [stats, setStats] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [reports, setReports] = useState(null);
  const [packages, setPackages] = useState([]);
  const [settingsList, setSettingsList] = useState([]);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Review form state inside detail modal
  const [reviewTotal, setReviewTotal] = useState('');
  const [reviewAdvance, setReviewAdvance] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [rejectReason, setRejectReason] = useState('');

  // Manual notification state
  const [manualChannel, setManualChannel] = useState('both');
  const [manualEmail, setManualEmail] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualSubject, setManualSubject] = useState('Update from One Piece Agency');
  const [manualMessage, setManualMessage] = useState('');

  // New package state
  const [newPkg, setNewPkg] = useState({
    category: 'tours',
    sub_category: 'Custom Package',
    title: '',
    description: '',
    price: 15000,
    advance_amount: 0,
    duration_or_unit: '3 Days',
    is_customizable: false,
  });

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [s, b, c, p, n, r, pkgs, sets] = await Promise.all([
        apiRequest('/api/admin/dashboard'),
        apiRequest('/api/admin/bookings'),
        apiRequest('/api/admin/customers'),
        apiRequest('/api/admin/payments'),
        apiRequest('/api/admin/notifications'),
        apiRequest('/api/admin/reports'),
        apiRequest('/api/admin/packages'),
        apiRequest('/api/admin/settings'),
      ]);
      setStats(s);
      setBookings(b);
      setCustomers(c);
      setPayments(p);
      setNotifications(n);
      setReports(r);
      setPackages(pkgs);
      setSettingsList(sets);
    } catch (err) {
      setError(err.message || 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function openBookingDetail(bookingId) {
    setError('');
    try {
      const detail = await apiRequest(`/api/admin/bookings/${bookingId}`);
      setSelectedDetail(detail);
      setReviewTotal(String(detail.booking.total_amount || ''));
      setReviewAdvance(String(detail.booking.advance_amount || ''));
      setReviewNotes(detail.booking.agency_proposal_notes || '');
      setRejectReason(detail.booking.rejection_reason || '');
      setManualEmail(detail.booking.customer_email || '');
      setManualPhone(detail.booking.customer_phone || '');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleReview(action) {
    if (!selectedDetail) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/bookings/${selectedDetail.booking.id}/review`, {
        method: 'POST',
        body: {
          action,
          total_amount: reviewTotal ? Number(reviewTotal) : null,
          advance_amount: reviewAdvance ? Number(reviewAdvance) : null,
          proposal_notes: reviewNotes,
          rejection_reason: rejectReason,
        },
      });
      setNotice(`Booking ${selectedDetail.booking.booking_code} updated (${action}).`);
      await openBookingDetail(selectedDetail.booking.id);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSendManualNotification(e, bookingId = null, userId = null) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/admin/notifications/send', {
        method: 'POST',
        body: {
          booking_id: bookingId,
          user_id: userId,
          channel: manualChannel,
          recipient_email: manualEmail,
          recipient_phone: manualPhone,
          subject: manualSubject,
          message: manualMessage,
        },
      });
      setNotice('Notification dispatched and logged.');
      setManualMessage('');
      if (bookingId) await openBookingDetail(bookingId);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRemindPending(bookingId) {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/notifications/remind-pending/${bookingId}`, { method: 'POST' });
      setNotice('Pending payment reminder sent via Email + WhatsApp.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRefund(paymentId) {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/payments/${paymentId}/refund`, {
        method: 'POST',
        body: { reason: 'Admin initiated refund' },
      });
      setNotice('Refund processed via Razorpay.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreatePackage(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/admin/packages', {
        method: 'POST',
        body: {
          ...newPkg,
          price: Number(newPkg.price),
          advance_amount: Number(newPkg.advance_amount),
          highlights: ['One Piece Agency Verified'],
          is_active: true,
        },
      });
      setNotice('New package created.');
      setNewPkg({ ...newPkg, title: '', description: '' });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: settingsList.map((s) => ({ key: s.key, value: s.value })),
      });
      setNotice('Agency settings saved.');
    } catch (err) {
      setError(err.message);
    }
  }

  function renderBookingTable(items) {
    return (
      <div className="table-wrap gold-border-glow">
        <table className="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Customer</th>
              <th>Service / Type</th>
              <th>Title</th>
              <th>Total / Paid</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                  No bookings in this view.
                </td>
              </tr>
            ) : (
              items.map((b) => (
                <tr key={b.id}>
                  <td><strong>{b.booking_code}</strong></td>
                  <td>
                    <div>{b.customer_name || 'Customer'}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{b.customer_phone}</div>
                  </td>
                  <td>
                    <span className="chip">{b.service_category} • {b.booking_type}</span>
                  </td>
                  <td>{b.title}</td>
                  <td>
                    INR {b.total_amount.toLocaleString('en-IN')}
                    <div style={{ fontSize: '0.75rem', color: 'var(--gold)' }}>
                      Paid: INR {b.paid_amount.toLocaleString('en-IN')}
                    </div>
                  </td>
                  <td>
                    <span className={`status-pill status-${b.status}`}>{b.status.replace(/_/g, ' ')}</span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button
                        type="button"
                        onClick={() => openBookingDetail(b.id)}
                        className="btn-outline-gold"
                        style={{ padding: '0.35rem 0.7rem', fontSize: '0.76rem' }}
                      >
                        Inspect
                      </button>
                      {b.remaining_amount > 0 && b.status === 'awaiting_payment' && (
                        <button
                          type="button"
                          onClick={() => handleRemindPending(b.id)}
                          className="btn-outline-gold"
                          style={{ padding: '0.35rem 0.65rem', fontSize: '0.76rem' }}
                        >
                          Remind
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <main className="container-max section-pad" style={{ flex: 1 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem' }}>
        <div>
          <span style={{ fontSize: '0.76rem', letterSpacing: '0.2em', color: 'var(--gold)', fontWeight: 700 }}>
            AGENCY MANAGEMENT PORTAL
          </span>
          <h1 className="font-display gold-gradient-text" style={{ margin: '0.2rem 0 0', fontSize: '1.85rem' }}>
            One Piece Agency — Admin Control
          </h1>
        </div>
        <button type="button" onClick={loadAll} className="btn-outline-gold" style={{ padding: '0.5rem 0.95rem', fontSize: '0.82rem' }}>
          <RefreshCw size={14} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* 11-module Navigation Pills */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '1.4rem' }}>
        {ADMIN_MODULES.map((mod) => {
          const Icon = mod.icon;
          const active = activeMod === mod.id;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => setActiveMod(mod.id)}
              className={active ? 'btn-gold' : 'btn-outline-gold'}
              style={{ padding: '0.48rem 0.85rem', fontSize: '0.8rem' }}
            >
              <Icon size={14} />
              <span>{mod.label}</span>
            </button>
          );
        })}
      </div>

      {error && <div className="alert-error">{error}</div>}
      {notice && <div className="alert-success">{notice}</div>}

      {loading ? (
        <div className="gold-border-glow card-box">Loading admin control panel...</div>
      ) : (
        <>
          {activeMod === 'dashboard' && stats && (
            <div style={{ display: 'grid', gap: '1.25rem' }}>
              <div className="grid-4-kpis">
                <div className="gold-border-glow card-box">
                  <div className="kpi-label">Total Bookings</div>
                  <div className="kpi-val gold-gradient-text">{stats.total_bookings}</div>
                </div>
                <div className="gold-border-glow card-box">
                  <div className="kpi-label">Total Revenue (Paid)</div>
                  <div className="kpi-val gold-gradient-text">
                    INR {Number(stats.total_revenue).toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="gold-border-glow card-box">
                  <div className="kpi-label">Pending Requests</div>
                  <div className="kpi-val" style={{ color: '#f8d06b' }}>{stats.pending_requests}</div>
                </div>
                <div className="gold-border-glow card-box">
                  <div className="kpi-label">Registered Customers</div>
                  <div className="kpi-val">{stats.total_customers}</div>
                </div>
              </div>
              <h2 className="font-display" style={{ margin: '0.4rem 0 0', fontSize: '1.2rem', color: 'var(--gold-light)' }}>
                Recent Bookings
              </h2>
              {renderBookingTable(bookings)}
            </div>
          )}

          {activeMod === 'customers' && (
            <div className="table-wrap gold-border-glow">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Phone / Email</th>
                    <th>City</th>
                    <th>Verified</th>
                    <th>Bookings</th>
                    <th>Total Paid</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td><strong>{c.name}</strong></td>
                      <td>
                        <div>{c.phone}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{c.email}</div>
                      </td>
                      <td>{c.city}</td>
                      <td>{c.is_verified ? 'Verified' : 'Pending'}</td>
                      <td>{c.bookings_count}</td>
                      <td>INR {Number(c.total_spent).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {['tickets', 'tours', 'events', 'logistics'].includes(activeMod) &&
            renderBookingTable(bookings.filter((b) => b.service_category === activeMod))}

          {activeMod === 'approvals' &&
            renderBookingTable(
              bookings.filter((b) =>
                ['pending_agency_review', 'changes_requested', 'awaiting_customer_acceptance'].includes(b.status)
              )
            )}

          {activeMod === 'payments' && (
            <div className="table-wrap gold-border-glow">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Receipt</th>
                    <th>Order / Payment ID</th>
                    <th>Type / Method</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td><strong>{p.receipt_number}</strong></td>
                      <td>
                        <div style={{ fontSize: '0.8rem' }}>{p.razorpay_order_id}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{p.razorpay_payment_id || '—'}</div>
                      </td>
                      <td style={{ textTransform: 'uppercase' }}>{p.payment_type} {p.method ? `(${p.method})` : ''}</td>
                      <td>INR {Number(p.amount).toLocaleString('en-IN')}</td>
                      <td><span className="chip">{p.status}</span></td>
                      <td>
                        {p.status === 'paid' && p.razorpay_payment_id && (
                          <button
                            type="button"
                            onClick={() => handleRefund(p.id)}
                            className="btn-outline-gold"
                            style={{ padding: '0.32rem 0.68rem', fontSize: '0.75rem' }}
                          >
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

          {activeMod === 'notifications' && (
            <div style={{ display: 'grid', gap: '1.25rem' }}>
              <form onSubmit={(e) => handleSendManualNotification(e)} className="gold-border-glow card-box" style={{ display: 'grid', gap: '0.8rem' }}>
                <h3 className="font-display" style={{ margin: 0, color: 'var(--gold-light)' }}>
                  Send Manual WhatsApp / Email to Customer
                </h3>
                <div className="grid-3-compact">
                  <div>
                    <label className="field-label">Channel</label>
                    <select className="input-field" value={manualChannel} onChange={(e) => setManualChannel(e.target.value)}>
                      <option value="both">Email + WhatsApp</option>
                      <option value="whatsapp">WhatsApp Only</option>
                      <option value="email">Email Only</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label">Customer Email</label>
                    <input className="input-field" value={manualEmail} onChange={(e) => setManualEmail(e.target.value)} placeholder="customer@example.com" />
                  </div>
                  <div>
                    <label className="field-label">Customer Phone</label>
                    <input className="input-field" value={manualPhone} onChange={(e) => setManualPhone(e.target.value)} placeholder="9876543210" />
                  </div>
                </div>
                <div>
                  <label className="field-label">Subject</label>
                  <input className="input-field" value={manualSubject} onChange={(e) => setManualSubject(e.target.value)} />
                </div>
                <div>
                  <label className="field-label">Message</label>
                  <textarea rows={2} required className="input-field" value={manualMessage} onChange={(e) => setManualMessage(e.target.value)} />
                </div>
                <button type="submit" className="btn-gold" style={{ width: 'fit-content', padding: '0.6rem 1.2rem' }}>
                  <Send size={14} />
                  <span>Send Message</span>
                </button>
              </form>

              <div className="table-wrap gold-border-glow">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Event</th>
                      <th>Channel</th>
                      <th>Recipient</th>
                      <th>Status</th>
                      <th>Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {notifications.map((n) => (
                      <tr key={n.id}>
                        <td>{n.event_type}</td>
                        <td style={{ textTransform: 'uppercase' }}>{n.channel} ({n.recipient_type})</td>
                        <td>{n.recipient}</td>
                        <td><span className="chip">{n.status}</span></td>
                        <td style={{ maxWidth: '320px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>{n.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeMod === 'reports' && reports && (
            <div className="grid-3">
              {[
                { title: 'Daily Revenue', rows: reports.daily },
                { title: 'Monthly Revenue', rows: reports.monthly },
                { title: 'Yearly Revenue', rows: reports.yearly },
              ].map((blk) => (
                <div key={blk.title} className="gold-border-glow card-box">
                  <h3 className="font-display" style={{ margin: '0 0 0.85rem', color: 'var(--gold-light)' }}>{blk.title}</h3>
                  {blk.rows.length === 0 ? (
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>No paid transactions yet.</div>
                  ) : (
                    <div style={{ display: 'grid', gap: '0.5rem' }}>
                      {blk.rows.map((r) => (
                        <div key={r.period} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                          <span>{r.period}</span>
                          <strong>INR {Number(r.revenue).toLocaleString('en-IN')}</strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {activeMod === 'settings' && (
            <div className="grid-2">
              <form onSubmit={handleSaveSettings} className="gold-border-glow card-box" style={{ display: 'grid', gap: '0.75rem' }}>
                <h3 className="font-display" style={{ margin: 0, color: 'var(--gold-light)' }}>Agency &amp; Payment Settings</h3>
                {settingsList.map((s, idx) => (
                  <div key={s.key}>
                    <label className="field-label">{s.key}</label>
                    <input
                      className="input-field"
                      value={s.value}
                      onChange={(e) => {
                        const copy = [...settingsList];
                        copy[idx] = { ...s, value: e.target.value };
                        setSettingsList(copy);
                      }}
                    />
                  </div>
                ))}
                <button type="submit" className="btn-gold" style={{ padding: '0.68rem' }}>
                  Save Settings
                </button>
              </form>

              <form onSubmit={handleCreatePackage} className="gold-border-glow card-box" style={{ display: 'grid', gap: '0.75rem' }}>
                <h3 className="font-display" style={{ margin: 0, color: 'var(--gold-light)' }}>
                  Add Service Package ({packages.length} active)
                </h3>
                <div className="grid-2">
                  <div>
                    <label className="field-label">Category</label>
                    <select className="input-field" value={newPkg.category} onChange={(e) => setNewPkg({ ...newPkg, category: e.target.value })}>
                      <option value="tickets">Tickets</option>
                      <option value="tours">Tours</option>
                      <option value="events">Events</option>
                      <option value="logistics">Logistics</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label">Sub-Category</label>
                    <input className="input-field" value={newPkg.sub_category} onChange={(e) => setNewPkg({ ...newPkg, sub_category: e.target.value })} required />
                  </div>
                </div>
                <div>
                  <label className="field-label">Title</label>
                  <input className="input-field" value={newPkg.title} onChange={(e) => setNewPkg({ ...newPkg, title: e.target.value })} required />
                </div>
                <div>
                  <label className="field-label">Description</label>
                  <textarea rows={2} className="input-field" value={newPkg.description} onChange={(e) => setNewPkg({ ...newPkg, description: e.target.value })} />
                </div>
                <div className="grid-2">
                  <div>
                    <label className="field-label">Price (INR)</label>
                    <input type="number" className="input-field" value={newPkg.price} onChange={(e) => setNewPkg({ ...newPkg, price: e.target.value })} />
                  </div>
                  <div>
                    <label className="field-label">Advance (INR)</label>
                    <input type="number" className="input-field" value={newPkg.advance_amount} onChange={(e) => setNewPkg({ ...newPkg, advance_amount: e.target.value })} />
                  </div>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}>
                  <input type="checkbox" checked={newPkg.is_customizable} onChange={(e) => setNewPkg({ ...newPkg, is_customizable: e.target.checked })} />
                  Customizable Quotation Flow
                </label>
                <button type="submit" className="btn-gold" style={{ padding: '0.68rem' }}>
                  Create Package
                </button>
              </form>
            </div>
          )}
        </>
      )}

      {/* Full Booking Detail & Approval Drawer/Modal */}
      {selectedDetail && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Booking Detail">
          <div className="modal-card gold-border-glow" style={{ maxWidth: '760px', maxHeight: '92vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <span className="chip">{selectedDetail.booking.booking_code}</span>
                <h2 className="font-display gold-gradient-text" style={{ margin: '0.4rem 0 0', fontSize: '1.35rem' }}>
                  {selectedDetail.booking.title}
                </h2>
              </div>
              <button type="button" onClick={() => setSelectedDetail(null)} className="icon-btn" aria-label="Close">
                <X size={18} />
              </button>
            </div>

            <div className="grid-2" style={{ marginBottom: '1rem', fontSize: '0.86rem' }}>
              <div className="card-box gold-border-glow">
                <strong style={{ color: 'var(--gold-light)' }}>Customer Info</strong>
                <div>Name: {selectedDetail.booking.customer_name}</div>
                <div>Phone: {selectedDetail.booking.customer_phone}</div>
                <div>Email: {selectedDetail.booking.customer_email}</div>
              </div>
              <div className="card-box gold-border-glow">
                <strong style={{ color: 'var(--gold-light)' }}>Form &amp; Payment State</strong>
                <div>Status: {selectedDetail.booking.status}</div>
                <div>Rule: {selectedDetail.booking.payment_rule}</div>
                <div>Paid / Remaining: INR {selectedDetail.booking.paid_amount} / INR {selectedDetail.booking.remaining_amount}</div>
              </div>
            </div>

            <div className="card-box gold-border-glow" style={{ marginBottom: '1rem', fontSize: '0.84rem' }}>
              <strong style={{ color: 'var(--gold-light)' }}>Submitted Form Details</strong>
              <pre style={{ margin: '0.45rem 0 0', whiteSpace: 'pre-wrap', color: 'var(--text-muted)' }}>
                {JSON.stringify(selectedDetail.booking.form_details, null, 2)}
              </pre>
              {selectedDetail.booking.documents?.length > 0 && (
                <div style={{ marginTop: '0.6rem', display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                  {selectedDetail.booking.documents.map((doc) => (
                    <button
                      key={doc.stored_name}
                      type="button"
                      onClick={() =>
                        downloadProtectedFile(
                          `/api/bookings/${selectedDetail.booking.id}/documents/${doc.stored_name}`,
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
                </div>
              )}
            </div>

            {/* Agency Review / Quotation Controls */}
            <div className="card-box gold-border-glow" style={{ marginBottom: '1rem', display: 'grid', gap: '0.7rem' }}>
              <strong style={{ color: 'var(--gold-light)' }}>Agency Review &amp; Quotation</strong>
              <div className="grid-2">
                <div>
                  <label className="field-label">Total Quotation (INR)</label>
                  <input type="number" className="input-field" value={reviewTotal} onChange={(e) => setReviewTotal(e.target.value)} />
                </div>
                <div>
                  <label className="field-label">Advance Amount (INR, for Customized Tours)</label>
                  <input type="number" className="input-field" value={reviewAdvance} onChange={(e) => setReviewAdvance(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="field-label">Proposal / Itinerary Notes</label>
                <textarea rows={2} className="input-field" value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} />
              </div>
              <div>
                <label className="field-label">Rejection Reason (if declining)</label>
                <input className="input-field" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => handleReview('accept')} className="btn-gold" style={{ padding: '0.52rem 1rem', fontSize: '0.84rem' }}>
                  Accept &amp; Send Quotation
                </button>
                <button type="button" onClick={() => handleReview('request_changes')} className="btn-outline-gold" style={{ padding: '0.52rem 1rem', fontSize: '0.84rem' }}>
                  Request Changes
                </button>
                <button type="button" onClick={() => handleReview('reject')} className="btn-outline-gold" style={{ padding: '0.52rem 1rem', fontSize: '0.84rem', borderColor: '#d9534f', color: '#f39c99' }}>
                  Reject
                </button>
              </div>
            </div>

            {/* Communication History + Direct Send */}
            <div className="card-box gold-border-glow" style={{ display: 'grid', gap: '0.65rem' }}>
              <strong style={{ color: 'var(--gold-light)' }}>
                Communication History ({selectedDetail.notifications.length})
              </strong>
              <div style={{ maxHeight: '140px', overflowY: 'auto', display: 'grid', gap: '0.4rem', fontSize: '0.8rem' }}>
                {selectedDetail.notifications.map((n) => (
                  <div key={n.id} style={{ padding: '0.45rem', background: 'rgba(255,255,255,0.03)', borderRadius: '0.5rem' }}>
                    <strong>[{n.channel.toUpperCase()} • {n.status}]</strong> {n.event_type} → {n.recipient}: {n.message}
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) =>
                  handleSendManualNotification(e, selectedDetail.booking.id, selectedDetail.booking.user_id)
                }
                style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.4rem' }}
              >
                <input
                  className="input-field"
                  style={{ flex: '1 1 240px' }}
                  required
                  placeholder="Send manual WhatsApp/Email update to this customer..."
                  value={manualMessage}
                  onChange={(e) => setManualMessage(e.target.value)}
                />
                <button type="submit" className="btn-gold" style={{ padding: '0.55rem 1rem', fontSize: '0.82rem' }}>
                  <Send size={14} />
                  <span>Send</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

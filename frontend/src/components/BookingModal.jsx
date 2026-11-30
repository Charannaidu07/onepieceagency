import { useEffect, useState } from 'react';
import { X, Upload, ShieldCheck, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../services/api.js';
import { payBookingWithRazorpay } from '../services/razorpay.js';

const CATEGORY_OPTIONS = [
  { id: 'tickets', label: 'Tickets Booking', types: [{ id: 'booking_form', label: 'Ticket Booking Form (Full Payment)' }] },
  {
    id: 'tours',
    label: 'Tours',
    types: [
      { id: 'package', label: 'Tour Package (Full Payment)' },
      { id: 'customized', label: 'Customized Tour (Advance after Approval)' },
    ],
  },
  {
    id: 'events',
    label: 'Events',
    types: [
      { id: 'package', label: 'Event Package (Full Payment)' },
      { id: 'customized', label: 'Customized Event (Full Payment after Both Accept)' },
    ],
  },
  { id: 'logistics', label: 'Logistics', types: [{ id: 'booking_form', label: 'Transport / Packers & Movers (Full Payment)' }] },
];

const SUB_CAT_DEFAULTS = {
  tickets: ['Flights', 'Trains', 'Buses'],
  tours: ['Tirupati & Srisailam', 'Goa & Coastal', 'Customized Tour'],
  events: ['Marriage', 'Birthdays', 'DJ & Sound', 'Get Togethers', 'Customized Event'],
  logistics: ['Transport', 'Packers & Movers'],
};

export default function BookingModal({ open, initialPreset, packages = [], onClose, onCreated, onNeedAuth }) {
  const { user } = useAuth();
  const [category, setCategory] = useState('tickets');
  const [bookingType, setBookingType] = useState('booking_form');
  const [subCategory, setSubCategory] = useState('Flights');
  const [packageId, setPackageId] = useState('');
  const [title, setTitle] = useState('');
  const [travelDate, setTravelDate] = useState('');
  const [origin, setOrigin] = useState('Kurnool');
  const [destination, setDestination] = useState('');
  const [passengersOrGuests, setPassengersOrGuests] = useState('2');
  const [notes, setNotes] = useState('');
  const [amount, setAmount] = useState('5500');
  const [docFile, setDocFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setDocFile(null);
    if (initialPreset) {
      const cat = initialPreset.category || 'tickets';
      const bType =
        initialPreset.bookingType ||
        CATEGORY_OPTIONS.find((c) => c.id === cat)?.types[0].id ||
        'booking_form';
      setCategory(cat);
      setBookingType(bType);
      setSubCategory(initialPreset.subCategory || SUB_CAT_DEFAULTS[cat][0]);
      setPackageId(initialPreset.packageId ? String(initialPreset.packageId) : '');
      setTitle(initialPreset.title || '');
      setAmount(
        bType === 'customized'
          ? '0'
          : initialPreset.price !== undefined
            ? String(initialPreset.price)
            : cat === 'tickets'
              ? '5500'
              : cat === 'logistics'
                ? '6500'
                : '18500'
      );
    }
  }, [open, initialPreset]);

  if (!open) return null;

  const activeCategoryObj = CATEGORY_OPTIONS.find((c) => c.id === category) || CATEGORY_OPTIONS[0];
  const matchingPackages = packages.filter(
    (p) => p.category === category && (bookingType === 'customized' ? p.is_customizable : !p.is_customizable)
  );

  function handleCategoryChange(nextCat) {
    setCategory(nextCat);
    const defaultType = CATEGORY_OPTIONS.find((c) => c.id === nextCat).types[0].id;
    setBookingType(defaultType);
    setSubCategory(SUB_CAT_DEFAULTS[nextCat][0]);
    setPackageId('');
    setAmount(defaultType === 'customized' ? '0' : nextCat === 'tickets' ? '5500' : nextCat === 'logistics' ? '6500' : '18500');
  }

  function handleTypeChange(nextType) {
    setBookingType(nextType);
    setPackageId('');
    if (nextType === 'customized') {
      setAmount('0');
    }
  }

  function handlePackageSelect(idStr) {
    setPackageId(idStr);
    const pkg = packages.find((p) => String(p.id) === idStr);
    if (pkg) {
      setSubCategory(pkg.sub_category);
      setTitle(pkg.title);
      setAmount(pkg.is_customizable ? '0' : String(pkg.price));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!user) {
      onNeedAuth();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const created = await apiRequest('/api/bookings', {
        method: 'POST',
        body: {
          service_category: category,
          booking_type: bookingType,
          sub_category: subCategory,
          package_id: packageId ? Number(packageId) : null,
          title: title || `${subCategory} (${category.toUpperCase()})`,
          total_amount: bookingType === 'customized' ? 0 : Number(amount || 0),
          form_details: {
            preferred_date: travelDate,
            origin,
            destination_or_venue: destination,
            passengers_or_guests: passengersOrGuests,
            notes,
          },
        },
      });

      let latest = created;
      if (docFile) {
        const fd = new FormData();
        fd.append('file', docFile);
        latest = await apiRequest(`/api/bookings/${created.id}/documents`, {
          method: 'POST',
          body: fd,
          isFormData: true,
        });
      }

      if (latest.status === 'awaiting_payment' && latest.remaining_amount > 0 && window.Razorpay) {
        // Trigger Razorpay checkout or let dashboard show Pay button if Razorpay isn't configured yet
        payBookingWithRazorpay({
          booking: latest,
          onSuccess: () => {
            if (onCreated) onCreated(latest);
            onClose();
          },
          onError: () => {
            // Keep booking saved in Customer Dashboard even if Razorpay keys aren't active yet or cancelled
            if (onCreated) onCreated(latest);
            onClose();
          },
        });
      } else {
        if (onCreated) onCreated(latest);
        onClose();
      }
    } catch (err) {
      setError(err.message || 'Could not submit booking.');
    } finally {
      setBusy(false);
    }
  }

  const ruleExplanation =
    bookingType === 'customized' && category === 'tours'
      ? 'Customized Tour Workflow: Agency reviews & proposes price → You confirm → Pay Advance via Razorpay.'
      : bookingType === 'customized' && category === 'events'
        ? 'Customized Event Workflow: Agency reviews & sends quotation → Both parties accept → Pay Full Amount via Razorpay.'
        : 'Standard Booking / Package: Full payment via Razorpay (UPI, Cards, NetBanking, Wallets).';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Create Booking">
      <div className="modal-card gold-border-glow" style={{ maxWidth: '660px', maxHeight: '92vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div>
            <h2 className="font-display gold-gradient-text" style={{ margin: 0, fontSize: '1.35rem' }}>
              New Booking / Request
            </h2>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              {ruleExplanation}
            </p>
          </div>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {!user && (
          <div className="alert-info" style={{ marginBottom: '1rem' }}>
            Please sign in or register to submit bookings, upload documents, and track Razorpay receipts in your dashboard.{' '}
            <button
              type="button"
              onClick={onNeedAuth}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--gold-light)',
                fontWeight: 700,
                textDecoration: 'underline',
                cursor: 'pointer',
              }}
            >
              Login / Register now
            </button>
          </div>
        )}

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '0.9rem' }}>
          <div className="grid-2">
            <div>
              <label className="field-label">Service</label>
              <select
                className="input-field"
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value)}
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Booking Type</label>
              <select
                className="input-field"
                value={bookingType}
                onChange={(e) => handleTypeChange(e.target.value)}
              >
                {activeCategoryObj.types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {matchingPackages.length > 0 && (
            <div>
              <label className="field-label">Select Package / Preset (Optional)</label>
              <select
                className="input-field"
                value={packageId}
                onChange={(e) => handlePackageSelect(e.target.value)}
              >
                <option value="">-- Custom / Manual Entry --</option>
                {matchingPackages.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.title} {pkg.price > 0 ? `(INR ${pkg.price.toLocaleString('en-IN')})` : '(Quotation)'}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid-2">
            <div>
              <label className="field-label">Category / Sub-Service</label>
              <select
                className="input-field"
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
              >
                {SUB_CAT_DEFAULTS[category].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Preferred Date</label>
              <input
                type="date"
                className="input-field"
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="field-label">Booking Title / Summary</label>
            <input
              className="input-field"
              required
              placeholder="e.g. Kurnool to Hyderabad Flight / Marriage DJ & Lighting"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="grid-3-compact">
            <div>
              <label className="field-label">From / City</label>
              <input
                className="input-field"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label">To / Venue</label>
              <input
                className="input-field"
                placeholder="Destination or Venue"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label">Guests / Qty</label>
              <input
                className="input-field"
                value={passengersOrGuests}
                onChange={(e) => setPassengersOrGuests(e.target.value)}
              />
            </div>
          </div>

          {bookingType !== 'customized' && (
            <div>
              <label className="field-label">Amount (INR) — Leave 0 to Request Agency Quote First</label>
              <input
                type="number"
                min="0"
                step="1"
                className="input-field"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
          )}

          <div>
            <label className="field-label">Detailed Requirements</label>
            <textarea
              rows={3}
              className="input-field"
              placeholder="Passenger names, luggage, stage theme, preferred timings, etc."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div>
            <label className="field-label">
              <Upload size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
              Attach ID / Itinerary / Venue Document (Optional, Max 10 MB)
            </label>
            <input
              type="file"
              className="input-field"
              onChange={(e) => setDocFile(e.target.files?.[0] || null)}
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="btn-gold"
            style={{ width: '100%', padding: '0.88rem', fontSize: '0.94rem' }}
          >
            <ShieldCheck size={17} />
            <span>
              {busy
                ? 'Submitting...'
                : bookingType === 'customized'
                  ? 'Submit Request for Agency Approval'
                  : Number(amount) > 0
                    ? 'Submit & Proceed to Payment'
                    : 'Submit Request for Quote'}
            </span>
            <ArrowRight size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}

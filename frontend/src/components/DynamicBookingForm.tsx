import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { CalendarCheck2, Upload, ShieldCheck } from 'lucide-react';
import { http } from '../services/http';
import { useAuth } from '../contexts/AuthContext';
import { formatPaiseToINR } from '../utils/format';
import type { FormField, ServiceItem, ServicePackage } from '../types';

interface Props {
  service: ServiceItem;
  selectedPackage?: ServicePackage | null;
}

export default function DynamicBookingForm({ service, selectedPackage }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [bookingMode, setBookingMode] = useState<'standard' | 'package' | 'customized' | 'inspection' | 'appointment'>(
    selectedPackage ? (selectedPackage.is_customizable ? 'customized' : 'package') : service.pricing_model === 'inspection' ? 'inspection' : service.pricing_model === 'custom_quote' ? 'customized' : 'standard'
  );
  const [title, setTitle] = useState(selectedPackage ? selectedPackage.name : service.name);
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTimeSlot, setPreferredTimeSlot] = useState('');
  const [slots, setSlots] = useState<{ id: number; slot_label: string; available: boolean }[]>([]);
  const [pinCode, setPinCode] = useState('518001');
  const [areaStatus, setAreaStatus] = useState<string>('Checking Kurnool coverage...');
  const [addressLine, setAddressLine] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [responses, setResponses] = useState<Record<string, unknown>>({});
  const [attachmentFiles, setAttachmentFiles] = useState<Record<string, File>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setTitle(selectedPackage ? selectedPackage.name : service.name);
    if (selectedPackage) {
      setBookingMode(selectedPackage.is_customizable ? 'customized' : 'package');
    }
  }, [selectedPackage, service.name]);

  useEffect(() => {
    if (!preferredDate) {
      setSlots([]);
      return;
    }
    http
      .get('/availability', { params: { date: preferredDate } })
      .then((res) => setSlots(res.data.slots || []))
      .catch(() => setSlots([]));
  }, [preferredDate]);

  useEffect(() => {
    if (pinCode.trim().length < 6) {
      setAreaStatus('');
      return;
    }
    http
      .get('/service-areas', { params: { pin_code: pinCode.trim() } })
      .then((res) => {
        if (res.data.length > 0) {
          setAreaStatus(`Covered: ${res.data[0].city}, ${res.data[0].state}`);
        } else {
          setAreaStatus('Outside standard PIN list — agency will confirm availability.');
        }
      })
      .catch(() => setAreaStatus(''));
  }, [pinCode]);

  function setFieldVal(key: string, val: unknown) {
    setResponses((prev) => ({ ...prev, [key]: val }));
  }

  function toggleMulti(key: string, opt: string) {
    const cur = Array.isArray(responses[key]) ? (responses[key] as string[]) : [];
    const next = cur.includes(opt) ? cur.filter((v) => v !== opt) : [...cur, opt];
    setFieldVal(key, next);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      toast.info('Please log in or register to submit a booking.');
      navigate('/login');
      return;
    }
    if (!user.is_verified) {
      toast.error('Please verify your email address before submitting a booking.');
      navigate('/verify-email');
      return;
    }

    setSubmitting(true);
    try {
      const { data: created } = await http.post('/bookings', {
        service_id: service.id,
        package_id: selectedPackage?.id ?? null,
        booking_mode: bookingMode,
        title,
        preferred_date: preferredDate,
        preferred_time_slot: preferredTimeSlot,
        service_address: { line1: addressLine, pin_code: pinCode, city: 'Kurnool' },
        special_instructions: specialInstructions,
        form_responses: responses,
      });

      for (const [kind, file] of Object.entries(attachmentFiles)) {
        const fd = new FormData();
        fd.append('file', file);
        await http.post(`/bookings/${created.id}/attachments?attachment_kind=${encodeURIComponent(kind)}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }

      toast.success(`Booking ${created.reference_code} submitted!`);
      if (created.booking_status === 'PAYMENT_PENDING' && created.remaining_amount_paise > 0) {
        navigate(`/checkout/${created.id}`);
      } else {
        navigate(`/dashboard/bookings/${created.id}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Booking submission failed');
    } finally {
      setSubmitting(false);
    }
  }

  function renderField(f: FormField) {
    const val = responses[f.field_key];
    if (f.field_type === 'textarea' || f.field_type === 'address') {
      return (
        <textarea
          rows={f.field_type === 'address' ? 2 : 3}
          required={f.is_required}
          placeholder={f.placeholder || f.label}
          className="input-dark"
          value={String(val || '')}
          onChange={(e) => setFieldVal(f.field_key, e.target.value)}
        />
      );
    }
    if (f.field_type === 'dropdown') {
      return (
        <select
          required={f.is_required}
          className="input-dark"
          value={String(val || '')}
          onChange={(e) => setFieldVal(f.field_key, e.target.value)}
        >
          <option value="">Select {f.label}</option>
          {f.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      );
    }
    if (f.field_type === 'radio') {
      return (
        <div className="flex flex-wrap gap-3 pt-1">
          {f.options.map((o) => (
            <label key={o} className="pill-gold-hover flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-sm">
              <input
                type="radio"
                name={f.field_key}
                required={f.is_required}
                checked={val === o}
                onChange={() => setFieldVal(f.field_key, o)}
              />
              <span>{o}</span>
            </label>
          ))}
        </div>
      );
    }
    if (f.field_type === 'multi_select' || f.field_type === 'checkbox') {
      const selected = Array.isArray(val) ? (val as string[]) : [];
      return (
        <div className="flex flex-wrap gap-2 pt-1">
          {f.options.map((o) => (
            <label key={o} className="pill-gold-hover flex cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-sm">
              <input type="checkbox" checked={selected.includes(o)} onChange={() => toggleMulti(f.field_key, o)} />
              <span>{o}</span>
            </label>
          ))}
        </div>
      );
    }
    if (f.field_type === 'file' || f.field_type === 'image') {
      return (
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#D4AF37]/40 bg-[#08111D] px-3 py-2.5 text-sm text-[#F2D58A]">
          <Upload className="h-4 w-4" />
          <span>{attachmentFiles[f.field_key]?.name || `Upload ${f.label} (JPG/PNG/PDF, max 10 MB)`}</span>
          <input
            type="file"
            accept={f.field_type === 'image' ? 'image/*' : '.pdf,.jpg,.jpeg,.png,.webp,.txt'}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                setAttachmentFiles((prev) => ({ ...prev, [f.field_key]: file }));
                setFieldVal(f.field_key, file.name);
              }
            }}
          />
        </label>
      );
    }
    const inputType =
      f.field_type === 'number'
        ? 'number'
        : f.field_type === 'date'
          ? 'date'
          : f.field_type === 'time'
            ? 'time'
            : f.field_type === 'email'
              ? 'email'
              : f.field_type === 'phone'
                ? 'tel'
                : 'text';
    return (
      <input
        type={inputType}
        required={f.is_required}
        placeholder={f.placeholder || f.label}
        className="input-dark"
        value={String(val || '')}
        onChange={(e) => setFieldVal(f.field_key, e.target.value)}
      />
    );
  }

  const displayPrice = selectedPackage ? selectedPackage.price_paise : service.base_price_paise;

  return (
    <form onSubmit={handleSubmit} className="gold-card space-y-4 rounded-2xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D4AF37]/20 pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#D4AF37]">Easy Booking Form</span>
          <h3 className="font-display text-xl font-bold text-[#F2D58A]">{service.name}</h3>
        </div>
        {displayPrice > 0 ? (
          <div className="text-right">
            <div className="text-xs text-[#9CA3AF]">{service.is_demo_price ? 'Sample Estimate' : 'Service Price'}</div>
            <div className="text-lg font-extrabold text-[#F2D58A]">{formatPaiseToINR(displayPrice)}</div>
          </div>
        ) : (
          <span className="rounded-full border border-[#D4AF37]/40 px-3 py-1 text-xs font-semibold text-[#F2D58A]">
            Custom Price Quote
          </span>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="text-xs font-semibold text-[#F2D58A]">How would you like to book?</label>
            <button
              type="button"
              onClick={() => setBookingMode(bookingMode === 'customized' ? (selectedPackage ? 'package' : 'standard') : 'customized')}
              className="text-[11px] font-semibold text-[#D4AF37] underline transition hover:text-white"
            >
              {bookingMode === 'customized' ? 'Use Standard Booking' : 'Customize This Service'}
            </button>
          </div>
          <select className="input-dark" value={bookingMode} onChange={(e) => setBookingMode(e.target.value as typeof bookingMode)}>
            <option value="standard">Standard Booking</option>
            <option value="package">Selected Package</option>
            <option value="customized">Customized Request (Quote Before Paying)</option>
            <option value="inspection">Inspection Visit First</option>
            <option value="appointment">Scheduled Time Slot</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#F2D58A]">Request Title</label>
          <input className="input-dark" required value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
      </div>

      {bookingMode === 'customized' && (
        <div className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 p-3.5 text-xs space-y-2">
          <div className="font-semibold text-[#F2D58A]">Customization Mode Enabled</div>
          <p className="text-[#9CA3AF]">
            Tell us your custom scope, budget, or add-ons below. Our agency reviews your customized details and sends an official quotation for your approval before payment.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              placeholder="Preferred Target Budget (INR, optional)"
              className="input-dark"
              value={String(responses.custom_budget_inr || '')}
              onChange={(e) => setFieldVal('custom_budget_inr', e.target.value)}
            />
            <input
              placeholder="Custom Add-ons / Changes Requested"
              className="input-dark"
              value={String(responses.custom_addons || '')}
              onChange={(e) => setFieldVal('custom_addons', e.target.value)}
            />
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#F2D58A]">Preferred Date</label>
          <input type="date" className="input-dark" value={preferredDate} onChange={(e) => setPreferredDate(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#F2D58A]">Time Slot</label>
          <select className="input-dark" value={preferredTimeSlot} onChange={(e) => setPreferredTimeSlot(e.target.value)}>
            <option value="">Any / Flexible</option>
            {slots.map((s) => (
              <option key={s.id} value={s.slot_label} disabled={!s.available}>
                {s.slot_label} {s.available ? '' : '(Full)'}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#F2D58A]">Service PIN Code</label>
          <input className="input-dark" value={pinCode} onChange={(e) => setPinCode(e.target.value)} />
          {areaStatus && <p className="mt-1 text-[11px] text-[#9CA3AF]">{areaStatus}</p>}
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-[#F2D58A]">Service / Pickup Address</label>
        <input
          className="input-dark"
          placeholder="House no, street, locality in Kurnool..."
          value={addressLine}
          onChange={(e) => setAddressLine(e.target.value)}
        />
      </div>

      {/* Dynamic Service Fields */}
      {service.form_fields && service.form_fields.length > 0 && (
        <div className="space-y-3 border-t border-[#D4AF37]/20 pt-4">
          <div className="text-xs font-bold uppercase tracking-widest text-[#D4AF37]">Service Specific Details</div>
          <div className="grid gap-4 sm:grid-cols-2">
            {service.form_fields.map((f) => (
              <div key={f.id} className={f.field_type === 'textarea' || f.field_type === 'address' || f.field_type === 'multi_select' ? 'sm:col-span-2' : ''}>
                <label className="mb-1 block text-xs font-semibold text-[#F2D58A]">
                  {f.label} {f.is_required && <span className="text-red-400">*</span>}
                </label>
                {renderField(f)}
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <label className="mb-1 block text-xs font-semibold text-[#F2D58A]">Special Instructions</label>
        <textarea
          rows={2}
          className="input-dark"
          placeholder="Any additional notes for our Kurnool team..."
          value={specialInstructions}
          onChange={(e) => setSpecialInstructions(e.target.value)}
        />
      </div>

      <button type="submit" disabled={submitting} className="btn-gold flex w-full items-center justify-center gap-2 py-3 text-sm">
        <CalendarCheck2 className="h-4 w-4" />
        <span>{submitting ? 'Submitting Booking...' : 'Submit Booking Request'}</span>
      </button>

      <p className="flex items-center justify-center gap-1.5 text-xs text-[#9CA3AF]">
        <ShieldCheck className="h-3.5 w-3.5 text-[#D4AF37]" />
        <span>Server-verified pricing • Instant booking reference • Razorpay secured</span>
      </p>
    </form>
  );
}

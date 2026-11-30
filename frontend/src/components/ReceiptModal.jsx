import { X, Printer } from 'lucide-react';
import CompassEmblem from './CompassEmblem.jsx';

export default function ReceiptModal({ receipt, onClose }) {
  if (!receipt) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Payment Receipt">
      <div className="modal-card gold-border-glow" style={{ maxWidth: '540px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <CompassEmblem className="w-9 h-9" />
            <div>
              <div className="font-display gold-gradient-text" style={{ fontWeight: 700 }}>
                {receipt.agency.name}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                {receipt.agency.location}
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            background: 'rgba(212, 175, 55, 0.08)',
            border: '1px solid rgba(212, 175, 55, 0.28)',
            borderRadius: '0.85rem',
            padding: '1rem',
            marginBottom: '1rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>Receipt No</span>
            <strong style={{ color: 'var(--gold-light)' }}>{receipt.receipt_number}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>Booking Code</span>
            <strong>{receipt.booking.booking_code}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>Razorpay Payment ID</span>
            <span style={{ fontSize: '0.85rem' }}>{receipt.razorpay_payment_id || '—'}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>Payment Type / Method</span>
            <span style={{ textTransform: 'uppercase', fontSize: '0.84rem' }}>
              {receipt.payment_type} {receipt.method ? `(${receipt.method})` : ''}
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.65rem', paddingTop: '0.65rem', borderTop: '1px solid rgba(212, 175, 55, 0.2)' }}>
            <span style={{ fontWeight: 700 }}>Amount Paid</span>
            <strong className="gold-gradient-text" style={{ fontSize: '1.25rem' }}>
              INR {Number(receipt.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </strong>
          </div>
        </div>

        <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', display: 'grid', gap: '0.35rem', marginBottom: '1.2rem' }}>
          <div><strong style={{ color: 'var(--text-primary)' }}>Customer:</strong> {receipt.customer.name} ({receipt.customer.phone})</div>
          <div><strong style={{ color: 'var(--text-primary)' }}>Service:</strong> {receipt.booking.title} ({receipt.booking.service_category})</div>
          <div><strong style={{ color: 'var(--text-primary)' }}>Total Order:</strong> INR {Number(receipt.booking.total_amount).toLocaleString('en-IN')}</div>
          <div><strong style={{ color: 'var(--text-primary)' }}>Remaining Balance:</strong> INR {Number(receipt.booking.remaining_amount).toLocaleString('en-IN')}</div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="btn-gold"
          style={{ width: '100%', padding: '0.78rem' }}
        >
          <Printer size={16} />
          <span>Print / Save Receipt PDF</span>
        </button>
      </div>
    </div>
  );
}

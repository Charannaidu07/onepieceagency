import { http } from './http';

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
    };
  }
}

export async function initiateRazorpayPayment(params: {
  bookingId: number;
  paymentType?: 'auto' | 'full' | 'advance' | 'balance' | 'inspection';
  onSuccess: (verified: { receipt_number: string; invoice_id: number; invoice_number: string }) => void;
  onFailure: (message: string) => void;
}) {
  const { bookingId, paymentType = 'auto', onSuccess, onFailure } = params;
  try {
    if (!window.Razorpay) {
      throw new Error('Razorpay Checkout SDK is unavailable. Ensure checkout.razorpay.com is reachable.');
    }

    const { data: order } = await http.post('/payments/create-order', {
      booking_id: bookingId,
      payment_type: paymentType,
    });

    const rzp = new window.Razorpay({
      key: order.key_id,
      amount: order.amount_paise,
      currency: order.currency,
      name: 'ONE PIECE AGENCY',
      description: `${order.booking_reference} • ${String(order.payment_type).toUpperCase()}`,
      order_id: order.order_id,
      prefill: order.customer || {},
      theme: { color: '#D4AF37' },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        try {
          const { data: verified } = await http.post('/payments/verify', {
            booking_id: bookingId,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
          onSuccess(verified);
        } catch (err) {
          onFailure(err instanceof Error ? err.message : 'Payment signature verification failed');
        }
      },
      modal: {
        ondismiss: () => onFailure('Payment cancelled before completion'),
      },
    });

    rzp.on('payment.failed', (resp) => {
      onFailure(resp?.error?.description || 'Razorpay payment failed');
    });
    rzp.open();
  } catch (err) {
    onFailure(err instanceof Error ? err.message : 'Failed to create payment order');
  }
}

import { apiRequest } from './api.js';

export async function payBookingWithRazorpay({
  booking,
  paymentType = 'auto',
  onSuccess,
  onError,
}) {
  try {
    if (!window.Razorpay) {
      throw new Error('Razorpay Checkout SDK is still loading or blocked. Please refresh and try again.');
    }

    const order = await apiRequest('/api/payments/create-order', {
      method: 'POST',
      body: { booking_id: booking.id, payment_type: paymentType },
    });

    const options = {
      key: order.key_id,
      amount: order.amount_paise,
      currency: order.currency,
      name: 'ONE PIECE AGENCY',
      description: `${order.booking_code} • ${order.payment_type.toUpperCase()} payment`,
      order_id: order.order_id,
      prefill: {
        name: order.customer_name,
        email: order.customer_email,
        contact: order.customer_phone,
      },
      notes: {
        booking_code: order.booking_code,
        receipt_number: order.receipt_number,
      },
      theme: {
        color: '#D4AF37',
      },
      handler: async (response) => {
        try {
          const verified = await apiRequest('/api/payments/verify', {
            method: 'POST',
            body: {
              booking_id: booking.id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            },
          });
          if (onSuccess) onSuccess(verified);
        } catch (err) {
          if (onError) onError(err.message || 'Payment verification failed.');
        }
      },
      modal: {
        ondismiss: () => {
          if (onError) onError('Payment cancelled before completion.');
        },
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', (resp) => {
      if (onError) {
        onError(resp?.error?.description || 'Razorpay payment failed.');
      }
    });
    rzp.open();
  } catch (err) {
    if (onError) onError(err.message || 'Could not initiate payment.');
  }
}

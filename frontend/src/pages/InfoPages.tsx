import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import { MapPin, Phone } from 'lucide-react';
import { http } from '../services/http';

const contactSchema = z.object({
  name: z.string().min(2, 'Enter your name'),
  phone: z.string().min(10, 'Enter valid 10-digit phone'),
  email: z.string().email('Enter valid email'),
  subject: z.string().min(3, 'Enter a subject'),
  message: z.string().min(5, 'Enter your message'),
});

type ContactForm = z.infer<typeof contactSchema>;

export function AboutPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">About Us</span>
      <h1 className="font-display mt-2 text-3xl font-bold text-[#F2D58A]">ONE PIECE AGENCY — RUN LAST WIN FIRST</h1>
      <div className="gold-card mt-6 space-y-4 rounded-2xl p-6 text-sm leading-relaxed text-[#9CA3AF]">
        <p>
          Headquartered in <strong className="text-white">Kurnool, Andhra Pradesh (PIN 518001)</strong>, One Piece Agency brings travel, celebration management, logistics relocation, and trusted home care under one accountable roof.
        </p>
        <p>
          Led by proprietors <strong className="text-white">Bommana Praveen Kumar Reddy (+91 9581397831)</strong> and{' '}
          <strong className="text-white">Paladi Yugandhar (+91 7337475787)</strong>, every booking receives end-to-end quotation transparency, Razorpay verified payment protection, and real-time WhatsApp &amp; Email updates.
        </p>
      </div>
    </main>
  );
}

export function ContactPage() {
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ContactForm>({
    resolver: zodResolver(contactSchema),
  });

  async function onSubmit(data: ContactForm) {
    try {
      await http.post('/contact', data);
      toast.success('Enquiry received! Our Kurnool team will reach out shortly.');
      reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send enquiry');
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Support Desk</span>
          <h1 className="font-display mt-2 text-3xl font-bold text-[#F2D58A]">Contact One Piece Agency</h1>
          <div className="gold-card mt-6 space-y-3 rounded-2xl p-6 text-sm text-[#9CA3AF]">
            <div className="flex items-center gap-2 text-white"><MapPin className="h-4 w-4 text-[#D4AF37]" /> Kurnool, Andhra Pradesh — PIN 518001</div>
            <div className="flex items-center gap-2 text-white"><Phone className="h-4 w-4 text-[#D4AF37]" /> Bommana Praveen Kumar Reddy: +91 9581397831</div>
            <div className="flex items-center gap-2 text-white"><Phone className="h-4 w-4 text-[#D4AF37]" /> Paladi Yugandhar: +91 7337475787</div>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="gold-card space-y-4 rounded-2xl p-6">
          <h2 className="font-display text-xl font-bold text-[#F2D58A]">Send a Message</h2>
          <div>
            <input {...register('name')} placeholder="Your Name" className="input-dark" />
            {errors.name && <p className="mt-1 text-xs text-red-400">{errors.name.message}</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <input {...register('phone')} placeholder="Phone Number" className="input-dark" />
              {errors.phone && <p className="mt-1 text-xs text-red-400">{errors.phone.message}</p>}
            </div>
            <div>
              <input {...register('email')} placeholder="Email Address" className="input-dark" />
              {errors.email && <p className="mt-1 text-xs text-red-400">{errors.email.message}</p>}
            </div>
          </div>
          <div>
            <input {...register('subject')} placeholder="Subject" className="input-dark" />
            {errors.subject && <p className="mt-1 text-xs text-red-400">{errors.subject.message}</p>}
          </div>
          <div>
            <textarea {...register('message')} rows={4} placeholder="How can we help?" className="input-dark" />
            {errors.message && <p className="mt-1 text-xs text-red-400">{errors.message.message}</p>}
          </div>
          <button type="submit" disabled={isSubmitting} className="btn-gold w-full py-2.5 text-sm">
            {isSubmitting ? 'Sending...' : 'Submit Enquiry'}
          </button>
        </form>
      </div>
    </main>
  );
}

export function FaqPage() {
  const faqs = [
    ['How do ticket bookings work?', 'Submit route, travel date, and passenger details. Admin checks authorized fares, confirms exact price, collects full payment via Razorpay, and uploads your confirmed PNR/e-ticket.'],
    ['When do I pay for customized tours or events?', 'Customized tours collect a configured advance after quotation approval; customized events require both agency and customer acceptance of the same quotation version before full Razorpay payment.'],
    ['How are invoices and receipts issued?', 'Every verified Razorpay payment generates a server-signed receipt and downloadable PDF invoice in your Customer Dashboard.'],
    ['Which areas do home services & logistics cover?', 'Primary coverage is Kurnool (518001–518004) with pan-India coordination for tours, tickets, and long-distance shifting.'],
  ];
  return (
    <main className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-[#F2D58A]">Frequently Asked Questions</h1>
      <div className="mt-6 space-y-4">
        {faqs.map(([q, a]) => (
          <div key={q} className="gold-card rounded-2xl p-5">
            <h2 className="font-semibold text-white">{q}</h2>
            <p className="mt-2 text-sm text-[#9CA3AF]">{a}</p>
          </div>
        ))}
      </div>
    </main>
  );
}

export function PolicyPage({ title, body }: { title: string; body: string }) {
  return (
    <main className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-[#F2D58A]">{title}</h1>
      <div className="gold-card mt-6 rounded-2xl p-6 text-sm leading-relaxed text-[#9CA3AF]">{body}</div>
    </main>
  );
}

export function NotFoundPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-24 text-center">
      <h1 className="font-display text-5xl font-bold text-[#F2D58A]">404</h1>
      <p className="mt-3 text-sm text-[#9CA3AF]">The page you requested could not be found.</p>
      <Link to="/" className="btn-gold mt-6 inline-block px-6 py-2.5 text-sm">Return Home</Link>
    </main>
  );
}

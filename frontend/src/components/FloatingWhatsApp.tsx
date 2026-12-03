import { MessageCircle } from 'lucide-react';

export default function FloatingWhatsApp() {
  const waNumber = import.meta.env.VITE_AGENCY_WHATSAPP_NUMBER || '919581397831';
  const href = `https://wa.me/${waNumber}?text=${encodeURIComponent('Hello One Piece Agency (Kurnool), I need assistance with a booking.')}`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp with One Piece Agency"
      className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-bold text-[#08111D] shadow-lg transition hover:scale-105"
    >
      <MessageCircle className="h-5 w-5" />
      <span className="hidden sm:inline">WhatsApp Support</span>
    </a>
  );
}

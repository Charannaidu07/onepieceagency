export default function CompassEmblem({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 140 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="One Piece Agency Compass Logo"
    >
      <defs>
        <linearGradient id="goldGradV2" x1="10" y1="10" x2="130" y2="130" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F2D58A" />
          <stop offset="50%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#A67C21" />
        </linearGradient>
      </defs>
      <circle cx="70" cy="70" r="62" stroke="url(#goldGradV2)" strokeWidth="1.4" strokeOpacity="0.6" />
      <circle cx="70" cy="70" r="54" stroke="url(#goldGradV2)" strokeWidth="1" strokeDasharray="4 4" strokeOpacity="0.7" />
      <polygon points="70,12 120,41 120,99 70,128 20,99 20,41" stroke="url(#goldGradV2)" strokeWidth="1.1" strokeOpacity="0.45" />
      <circle cx="70" cy="72" r="32" stroke="url(#goldGradV2)" strokeWidth="5" />
      <circle cx="70" cy="31" r="7" stroke="url(#goldGradV2)" strokeWidth="3.2" fill="#08111D" />
      <path d="M70 46 L77 72 L70 98 L63 72 Z" fill="url(#goldGradV2)" transform="rotate(38 70 72)" />
      <circle cx="70" cy="72" r="5.5" fill="#08111D" stroke="url(#goldGradV2)" strokeWidth="2.4" />
    </svg>
  );
}

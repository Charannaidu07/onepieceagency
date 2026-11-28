export default function CompassEmblem({ className = 'w-14 h-14' }) {
  return (
    <svg
      viewBox="0 0 140 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="One Piece Agency Compass Logo"
    >
      <defs>
        <linearGradient id="goldGrad" x1="10" y1="10" x2="130" y2="130" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FAF0B5" />
          <stop offset="45%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#9B7220" />
        </linearGradient>
      </defs>
      {/* Outer sacred geometry rings */}
      <circle cx="70" cy="70" r="62" stroke="url(#goldGrad)" strokeWidth="1.2" strokeOpacity="0.55" />
      <circle
        cx="70"
        cy="70"
        r="54"
        stroke="url(#goldGrad)"
        strokeWidth="1"
        strokeDasharray="4 4"
        strokeOpacity="0.65"
      />
      <polygon
        points="70,12 120,41 120,99 70,128 20,99 20,41"
        stroke="url(#goldGrad)"
        strokeWidth="1"
        strokeOpacity="0.4"
      />
      <polygon
        points="70,128 20,99 20,41 70,12 120,41 120,99"
        transform="rotate(30 70 70)"
        stroke="url(#goldGrad)"
        strokeWidth="0.9"
        strokeOpacity="0.3"
      />
      {/* Inner compass ring + crown */}
      <circle cx="70" cy="72" r="32" stroke="url(#goldGrad)" strokeWidth="5" />
      <circle cx="70" cy="72" r="24" stroke="url(#goldGrad)" strokeWidth="1.2" strokeOpacity="0.6" />
      <circle cx="70" cy="31" r="7" stroke="url(#goldGrad)" strokeWidth="3.2" fill="#08080B" />
      {/* Gear teeth accents */}
      <path
        d="M70 37V42M70 102V107M35 72H40M100 72H105M45 47L49 51M91 93L95 97M95 47L91 51M49 93L45 97"
        stroke="url(#goldGrad)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Compass needle */}
      <path
        d="M70 46 L77 72 L70 98 L63 72 Z"
        fill="url(#goldGrad)"
        transform="rotate(38 70 72)"
      />
      <circle cx="70" cy="72" r="5.5" fill="#08080B" stroke="url(#goldGrad)" strokeWidth="2.4" />
    </svg>
  );
}

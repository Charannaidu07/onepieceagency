import { LogOut, ShieldCheck, User, Phone, LayoutDashboard, CalendarPlus } from 'lucide-react';
import CompassEmblem from './CompassEmblem.jsx';
import { AGENCY, PROPRIETORS } from '../data/agencyData.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar({ view, setView, onOpenAuth, onOpenBooking }) {
  const { user, logout } = useAuth();

  return (
    <header className="nav-bar">
      <div className="container-max nav-inner">
        <button
          type="button"
          onClick={() => setView('home')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          <CompassEmblem className="w-10 h-10" />
          <div>
            <div
              className="font-display gold-gradient-text"
              style={{ fontSize: '1.02rem', fontWeight: 700, letterSpacing: '0.08em' }}
            >
              {AGENCY.name}
            </div>
            <div
              style={{
                fontSize: '0.66rem',
                letterSpacing: '0.2em',
                color: 'var(--text-muted)',
              }}
            >
              {AGENCY.tagline}
            </div>
          </div>
        </button>

        <nav className="nav-links" aria-label="Primary">
          <button
            type="button"
            className="nav-link"
            style={{ background: 'none', border: 'none', cursor: 'pointer' }}
            onClick={() => setView('home')}
          >
            Home
          </button>
          <a href="#services" onClick={() => setView('home')} className="nav-link">
            Services
          </a>
          <a href="#packages" onClick={() => setView('home')} className="nav-link">
            Packages
          </a>
          {user && (
            <button
              type="button"
              className="nav-link"
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: view === 'customer' ? 'var(--gold-light)' : undefined,
              }}
              onClick={() => setView('customer')}
            >
              My Dashboard
            </button>
          )}
          {user?.role === 'admin' && (
            <button
              type="button"
              className="nav-link"
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: view === 'admin' ? 'var(--gold-light)' : undefined,
              }}
              onClick={() => setView('admin')}
            >
              Admin Portal
            </button>
          )}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => onOpenBooking()}
            className="btn-outline-gold"
            style={{ padding: '0.5rem 0.95rem', fontSize: '0.82rem' }}
          >
            <CalendarPlus size={15} />
            <span>Book Now</span>
          </button>

          {user ? (
            <>
              <button
                type="button"
                onClick={() => setView(user.role === 'admin' ? 'admin' : 'customer')}
                className="btn-gold"
                style={{ padding: '0.5rem 0.95rem', fontSize: '0.82rem' }}
              >
                {user.role === 'admin' ? <ShieldCheck size={15} /> : <LayoutDashboard size={15} />}
                <span>{user.role === 'admin' ? 'Admin' : user.name.split(' ')[0]}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  logout();
                  setView('home');
                }}
                title="Sign out"
                className="btn-outline-gold"
                style={{ padding: '0.5rem 0.7rem', fontSize: '0.82rem' }}
              >
                <LogOut size={15} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="btn-gold"
                style={{ padding: '0.5rem 1rem', fontSize: '0.82rem' }}
              >
                <User size={15} />
                <span>Login / Sign Up</span>
              </button>
              <a
                href={`tel:${PROPRIETORS[0].tel}`}
                className="btn-outline-gold"
                style={{ padding: '0.5rem 0.8rem', fontSize: '0.82rem' }}
                title="Call One Piece Agency"
              >
                <Phone size={15} />
              </a>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

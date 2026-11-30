import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { AGENCY } from './data/agencyData.js';
import { apiRequest } from './services/api.js';
import Navbar from './components/Navbar.jsx';
import AuthModal from './components/AuthModal.jsx';
import BookingModal from './components/BookingModal.jsx';
import LandingPage from './pages/LandingPage.jsx';
import CustomerDashboard from './customer/CustomerDashboard.jsx';
import AdminDashboard from './admin/AdminDashboard.jsx';

function resolveViewFromLocation() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const hash = window.location.hash;
  if (path === '/admin' || hash === '#/admin') return 'admin';
  if (path === '/dashboard' || path === '/customer' || hash === '#/dashboard') return 'customer';
  return 'home';
}

function viewToPath(nextView) {
  if (nextView === 'admin') return '/admin';
  if (nextView === 'customer') return '/dashboard';
  return '/';
}

function AppShell() {
  const { user, loading, verifyEmail } = useAuth();
  const [view, setViewState] = useState(resolveViewFromLocation); // home | customer | admin
  const [packages, setPackages] = useState([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingPreset, setBookingPreset] = useState(null);
  const [bannerNotice, setBannerNotice] = useState('');

  function setView(nextView) {
    setViewState(nextView);
    const targetPath = viewToPath(nextView);
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  }

  useEffect(() => {
    const onPopState = () => setViewState(resolveViewFromLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!loading && (view === 'admin' || view === 'customer') && !user) {
      setAuthMode('login');
      setAuthOpen(true);
    }
  }, [loading, view, user]);

  useEffect(() => {
    apiRequest('/api/catalog/packages')
      .then((list) => setPackages(list))
      .catch(() => {});

    // Handle email verification link query params (?verify_token=...)
    const params = new URLSearchParams(window.location.search);
    const verifyToken = params.get('verify_token');
    if (verifyToken) {
      verifyEmail({ token: verifyToken })
        .then(() => {
          setBannerNotice('Email verified successfully! You can now sign in and manage your bookings.');
          window.history.replaceState({}, '', window.location.pathname);
        })
        .catch(() => {});
    }
  }, []);

  function openAuth(mode = 'login') {
    setAuthMode(mode);
    setAuthOpen(true);
  }

  function openBooking(preset = null) {
    setBookingPreset(preset);
    setBookingOpen(true);
  }

  const effectiveView =
    view === 'admin' && user?.role !== 'admin'
      ? user
        ? 'customer'
        : 'home'
      : view === 'customer' && !user
        ? 'home'
        : view;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar view={effectiveView} setView={setView} onOpenAuth={openAuth} onOpenBooking={openBooking} />

      {bannerNotice && (
        <div className="container-max" style={{ marginTop: '0.85rem' }}>
          <div className="alert-success">{bannerNotice}</div>
        </div>
      )}

      {view === 'admin' && !loading && !user && (
        <div className="container-max" style={{ marginTop: '1rem' }}>
          <div className="alert-info">
            Sign in with your <strong>Admin account</strong> to access the One Piece Agency Admin Portal.
          </div>
        </div>
      )}

      {view === 'admin' && user && user.role !== 'admin' && (
        <div className="container-max" style={{ marginTop: '1rem' }}>
          <div className="alert-error">
            Admin access required. Redirected to your Customer Dashboard.
          </div>
        </div>
      )}

      {effectiveView === 'home' && <LandingPage packages={packages} onOpenBooking={openBooking} />}
      {effectiveView === 'customer' && (
        <CustomerDashboard onOpenBooking={openBooking} onOpenVerify={() => openAuth('verify')} />
      )}
      {effectiveView === 'admin' && <AdminDashboard />}

      <footer
        style={{
          borderTop: '1px solid rgba(212, 175, 55, 0.2)',
          padding: '1.75rem 0',
          background: '#050507',
          marginTop: 'auto',
        }}
      >
        <div
          className="container-max"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            fontSize: '0.85rem',
            color: 'var(--text-muted)',
          }}
        >
          <div>
            <strong className="font-display" style={{ color: 'var(--gold-light)' }}>
              {AGENCY.name}
            </strong>{' '}
            • {AGENCY.tagline}
          </div>
          <div>
            {AGENCY.subTagline} • {AGENCY.domain}
          </div>
        </div>
      </footer>

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
        onSuccess={(loggedInUser) => {
          if (bookingOpen) return;
          setView(loggedInUser.role === 'admin' ? 'admin' : 'customer');
        }}
      />

      <BookingModal
        open={bookingOpen}
        initialPreset={bookingPreset}
        packages={packages}
        onClose={() => setBookingOpen(false)}
        onNeedAuth={() => openAuth('login')}
        onCreated={() => {
          setView(user?.role === 'admin' ? 'admin' : 'customer');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

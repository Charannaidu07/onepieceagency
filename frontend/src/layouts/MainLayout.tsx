import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X, Phone, LayoutDashboard, ShieldCheck, LogOut, User } from 'lucide-react';
import CompassEmblem from '../components/CompassEmblem';
import FloatingWhatsApp from '../components/FloatingWhatsApp';
import { useAuth } from '../contexts/AuthContext';

export default function MainLayout() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-[#08111D] text-white">
      <header className="sticky top-0 z-40 border-b border-[#D4AF37]/20 bg-[#070E18]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="group flex items-center gap-3 transition">
            <div className="rounded-xl border border-[#D4AF37]/25 bg-[#0E1726]/80 p-1 transition group-hover:border-[#F3DA8B]/60 group-hover:shadow-[0_0_20px_-6px_rgba(212,175,55,0.5)]">
              <CompassEmblem className="h-9 w-9 transition-transform duration-500 group-hover:rotate-12 group-hover:scale-105" />
            </div>
            <div>
              <div className="font-display text-sm font-bold tracking-wider text-[#F3DA8B] transition group-hover:text-white sm:text-base">
                ONE PIECE AGENCY
              </div>
              <div className="text-[10px] tracking-[0.24em] text-[#9CA3AF]">RUN LAST WIN FIRST</div>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 rounded-full border border-[#D4AF37]/20 bg-[#0E1726]/80 p-1 text-xs font-semibold lg:flex">
            <NavLink to="/services" end className={({ isActive }) => `nav-pill-link ${isActive ? 'active' : ''}`}>All Services</NavLink>
            <NavLink to="/services/tickets-booking" className={({ isActive }) => `nav-pill-link ${isActive ? 'active' : ''}`}>Tickets</NavLink>
            <NavLink to="/services/tours-and-travels" className={({ isActive }) => `nav-pill-link ${isActive ? 'active' : ''}`}>Tours</NavLink>
            <NavLink to="/services/event-management" className={({ isActive }) => `nav-pill-link ${isActive ? 'active' : ''}`}>Events</NavLink>
            <NavLink to="/services/logistics" className={({ isActive }) => `nav-pill-link ${isActive ? 'active' : ''}`}>Logistics</NavLink>
            <NavLink to="/about" className={({ isActive }) => `nav-pill-link ${isActive ? 'active' : ''}`}>About</NavLink>
            <NavLink to="/help" className={({ isActive }) => `nav-pill-link ${isActive ? 'active' : ''}`}>Help</NavLink>
          </nav>

          <div className="hidden items-center gap-2.5 lg:flex">
            <a href="tel:+919581397831" className="btn-outline-gold flex items-center gap-1.5 px-3.5 py-1.5 text-xs">
              <Phone className="h-3.5 w-3.5" />
              <span>9581397831</span>
            </a>
            {user ? (
              <>
                <Link
                  to={user.role === 'admin' ? '/admin' : '/dashboard'}
                  className="btn-gold flex items-center gap-1.5 px-4 py-1.5 text-xs"
                >
                  {user.role === 'admin' ? <ShieldCheck className="h-3.5 w-3.5" /> : <LayoutDashboard className="h-3.5 w-3.5" />}
                  <span>{user.role === 'admin' ? 'Admin Panel' : 'Dashboard'}</span>
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Logout"
                  className="btn-outline-gold p-2 text-xs"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <Link to="/login" className="btn-gold flex items-center gap-1.5 px-4 py-1.5 text-xs">
                <User className="h-3.5 w-3.5" />
                <span>Login / Register</span>
              </Link>
            )}
          </div>

          <button
            type="button"
            className="rounded-lg border border-[#D4AF37]/30 p-2 text-[#F2D58A] lg:hidden"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle Menu"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {menuOpen && (
          <div className="border-t border-[#D4AF37]/20 bg-[#111827] px-4 py-4 lg:hidden">
            <div className="grid gap-3 text-sm">
              <Link to="/services" onClick={() => setMenuOpen(false)} className="text-white">All Services</Link>
              <Link to="/services/tickets-booking" onClick={() => setMenuOpen(false)} className="text-[#9CA3AF]">Tickets Booking</Link>
              <Link to="/services/tours-and-travels" onClick={() => setMenuOpen(false)} className="text-[#9CA3AF]">Tours &amp; Travels</Link>
              <Link to="/services/event-management" onClick={() => setMenuOpen(false)} className="text-[#9CA3AF]">Event Management</Link>
              <Link to="/services/logistics" onClick={() => setMenuOpen(false)} className="text-[#9CA3AF]">Logistics &amp; Movers</Link>
              <Link to="/faq" onClick={() => setMenuOpen(false)} className="text-[#9CA3AF]">FAQ</Link>
              <Link to="/help" onClick={() => setMenuOpen(false)} className="text-[#9CA3AF]">Help / Contact Us</Link>
              <div className="flex gap-2 pt-2">
                {user ? (
                  <Link
                    to={user.role === 'admin' ? '/admin' : '/dashboard'}
                    onClick={() => setMenuOpen(false)}
                    className="btn-gold px-4 py-2 text-xs"
                  >
                    {user.role === 'admin' ? 'Admin Panel' : 'Customer Dashboard'}
                  </Link>
                ) : (
                  <Link to="/login" onClick={() => setMenuOpen(false)} className="btn-gold px-4 py-2 text-xs">
                    Login / Register
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <div className="flex-1">
        <Outlet />
      </div>

      <footer className="border-t border-[#D4AF37]/20 bg-[#050B14] py-10 text-sm text-[#9CA3AF]">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:grid-cols-2 lg:grid-cols-4 sm:px-6">
          <div>
            <div className="font-display text-base font-bold text-[#F2D58A]">ONE PIECE AGENCY</div>
            <p className="mt-2 text-xs leading-relaxed">
              RUN LAST WIN FIRST • Kurnool, Andhra Pradesh — PIN 518001. Unified platform for travel, events, logistics, and home services.
            </p>
          </div>
          <div>
            <div className="mb-2 font-semibold text-white">Popular Verticals</div>
            <ul className="space-y-1.5 text-xs">
              <li><Link to="/services/tickets-booking" className="inline-block transition hover:translate-x-1 hover:text-[#F2D58A]">Tickets Booking</Link></li>
              <li><Link to="/services/tours-and-travels" className="inline-block transition hover:translate-x-1 hover:text-[#F2D58A]">Tours &amp; Travels</Link></li>
              <li><Link to="/services/event-management" className="inline-block transition hover:translate-x-1 hover:text-[#F2D58A]">Event Management</Link></li>
              <li><Link to="/services/logistics" className="inline-block transition hover:translate-x-1 hover:text-[#F2D58A]">Logistics &amp; Movers</Link></li>
              <li><Link to="/services/home-cleaning" className="inline-block transition hover:translate-x-1 hover:text-[#F2D58A]">Home Cleaning &amp; Repairs</Link></li>
            </ul>
          </div>
          <div>
            <div className="mb-2 font-semibold text-white">Policies &amp; Support</div>
            <ul className="space-y-1.5 text-xs">
              <li><Link to="/about" className="inline-block transition hover:translate-x-1 hover:text-[#F2D58A]">About Us</Link></li>
              <li><Link to="/help" className="inline-block transition hover:translate-x-1 hover:text-[#F2D58A]">Help &amp; Support</Link></li>
              <li><Link to="/faq" className="inline-block transition hover:translate-x-1 hover:text-[#F2D58A]">FAQ</Link></li>
              <li><Link to="/privacy-policy" className="inline-block transition hover:translate-x-1 hover:text-[#F2D58A]">Privacy Policy</Link></li>
              <li><Link to="/terms" className="inline-block transition hover:translate-x-1 hover:text-[#F2D58A]">Terms &amp; Conditions</Link></li>
              <li><Link to="/cancellation-policy" className="inline-block transition hover:translate-x-1 hover:text-[#F2D58A]">Cancellation Policy</Link></li>
              <li><Link to="/refund-policy" className="inline-block transition hover:translate-x-1 hover:text-[#F2D58A]">Refund Policy</Link></li>
            </ul>
          </div>
          <div>
            <div className="mb-2 font-semibold text-white">Proprietors</div>
            <p className="text-xs">Bommana Praveen Kumar Reddy: +91 9581397831</p>
            <p className="text-xs">Paladi Yugandhar: +91 7337475787</p>
            <p className="mt-2 text-xs text-[#D4AF37]">onepieceagency.in</p>
          </div>
        </div>
      </footer>

      <FloatingWhatsApp />
    </div>
  );
}

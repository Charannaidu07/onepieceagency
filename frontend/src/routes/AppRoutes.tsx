import { Navigate, Route, Routes } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';
import HomePage from '../pages/HomePage';
import { ServiceDetailPage, ServicesCatalogPage } from '../pages/ServicesCatalogPage';
import { AboutPage, ContactPage, FaqPage, NotFoundPage, PolicyPage } from '../pages/InfoPages';
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage, VerifyEmailPage } from '../pages/AuthPages';
import {
  BookingDetailsPage,
  CheckoutPage,
  CustomerDashboardPage,
  PaymentFailurePage,
  PaymentSuccessPage,
} from '../features/customer/CustomerDashboardPages';
import AdminPanelPage from '../features/admin/AdminPanelPage';
import { useAuth } from '../contexts/AuthContext';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-12 text-center text-sm text-[#9CA3AF]">Loading session...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-12 text-center text-sm text-[#9CA3AF]">Loading session...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/services" element={<ServicesCatalogPage />} />
        <Route path="/services/:categorySlug" element={<ServicesCatalogPage />} />
        <Route path="/service/:serviceSlug" element={<ServiceDetailPage />} />

        {/* Dedicated SEO service routes */}
        <Route path="/tickets" element={<ServicesCatalogPage forcedCategory="tickets-booking" />} />
        <Route path="/flights" element={<ServicesCatalogPage forcedCategory="tickets-booking" />} />
        <Route path="/trains" element={<ServicesCatalogPage forcedCategory="tickets-booking" />} />
        <Route path="/buses" element={<ServicesCatalogPage forcedCategory="tickets-booking" />} />
        <Route path="/tours" element={<ServicesCatalogPage forcedCategory="tours-and-travels" />} />
        <Route path="/tour-packages" element={<ServicesCatalogPage forcedCategory="tours-and-travels" />} />
        <Route path="/customized-tours" element={<ServicesCatalogPage forcedCategory="tours-and-travels" />} />
        <Route path="/events" element={<ServicesCatalogPage forcedCategory="event-management" />} />
        <Route path="/event-packages" element={<ServicesCatalogPage forcedCategory="event-management" />} />
        <Route path="/customized-events" element={<ServicesCatalogPage forcedCategory="event-management" />} />
        <Route path="/logistics" element={<ServicesCatalogPage forcedCategory="logistics" />} />
        <Route path="/pest-control" element={<ServicesCatalogPage forcedCategory="pest-control" />} />
        <Route path="/home-cleaning" element={<ServicesCatalogPage forcedCategory="home-cleaning" />} />
        <Route path="/home-repairs" element={<ServicesCatalogPage forcedCategory="home-repairs" />} />
        <Route path="/appliance-services" element={<ServicesCatalogPage forcedCategory="appliance-services" />} />
        <Route path="/beauty-services" element={<ServicesCatalogPage forcedCategory="beauty-services" />} />
        <Route path="/makeup" element={<ServicesCatalogPage forcedCategory="beauty-services" />} />
        <Route path="/mehndi" element={<ServicesCatalogPage forcedCategory="beauty-services" />} />
        <Route path="/photography" element={<ServicesCatalogPage forcedCategory="photography" />} />
        <Route path="/catering" element={<ServicesCatalogPage forcedCategory="catering" />} />

        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/help" element={<ContactPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route
          path="/privacy-policy"
          element={
            <PolicyPage
              title="Privacy Policy"
              body="One Piece Agency collects only the contact, address, booking, and attachment details needed to fulfill your requested service. Private documents and payment records are access-controlled and never shared with unauthorized parties."
            />
          }
        />
        <Route
          path="/terms"
          element={
            <PolicyPage
              title="Terms & Conditions"
              body="All bookings are governed by quotation/package terms accepted by the customer and agency. Ticket issuance depends on authorized carrier availability at the time of payment confirmation."
            />
          }
        />
        <Route
          path="/cancellation-policy"
          element={
            <PolicyPage
              title="Cancellation Policy"
              body="Standard home, logistics, and event bookings may be cancelled from your Customer Dashboard at least 24 hours prior to the scheduled slot. Third-party ticket cancellations follow carrier rules."
            />
          }
        />
        <Route
          path="/refund-policy"
          element={
            <PolicyPage
              title="Refund Policy"
              body="Eligible refunds are processed back to the original Razorpay payment instrument and never exceed the captured amount. Refund status is tracked in your Payment History."
            />
          }
        />

        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route path="/dashboard" element={<RequireAuth><CustomerDashboardPage /></RequireAuth>} />
        <Route path="/dashboard/bookings/:bookingId" element={<RequireAuth><BookingDetailsPage /></RequireAuth>} />
        <Route path="/checkout/:bookingId" element={<RequireAuth><CheckoutPage /></RequireAuth>} />
        <Route path="/payment-success" element={<RequireAuth><PaymentSuccessPage /></RequireAuth>} />
        <Route path="/payment-failure" element={<RequireAuth><PaymentFailurePage /></RequireAuth>} />

        <Route path="/admin" element={<RequireAdmin><AdminPanelPage /></RequireAdmin>} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

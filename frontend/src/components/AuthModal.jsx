import { useEffect, useRef, useState } from 'react';
import { X, MailCheck, KeyRound, UserPlus, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../services/api.js';

export default function AuthModal({ open, initialMode = 'login', onClose, onSuccess }) {
  const { login, register, loginWithGoogle, verifyEmail, publicConfig } = useAuth();
  const [mode, setMode] = useState(initialMode); // login | register | verify | forgot | reset
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState('Kurnool');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const googleBtnRef = useRef(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError('');
      setNotice('');
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open || !publicConfig.google_client_id || !window.google?.accounts?.id || !googleBtnRef.current) {
      return;
    }
    try {
      window.google.accounts.id.initialize({
        client_id: publicConfig.google_client_id,
        callback: async (response) => {
          setBusy(true);
          setError('');
          try {
            const u = await loginWithGoogle(response.credential);
            if (onSuccess) onSuccess(u);
            onClose();
          } catch (err) {
            setError(err.message);
          } finally {
            setBusy(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'filled_black',
        size: 'large',
        width: 340,
        shape: 'pill',
      });
    } catch {
      // Ignore GIS render errors if script blocked
    }
  }, [open, mode, publicConfig.google_client_id]);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (mode === 'login') {
        const u = await login(email, password);
        if (onSuccess) onSuccess(u);
        onClose();
      } else if (mode === 'register') {
        const u = await register({ name, phone, email, password, city });
        setNotice(
          'Account created! Enter the 6-digit verification OTP sent to your email (or proceed to your dashboard).'
        );
        setMode('verify');
        if (onSuccess) onSuccess(u);
      } else if (mode === 'verify') {
        await verifyEmail({ email, otp });
        setNotice('Email verified successfully!');
        setTimeout(() => onClose(), 800);
      } else if (mode === 'forgot') {
        await apiRequest('/api/auth/forgot-password', {
          method: 'POST',
          body: { email },
        });
        setNotice('If that email is registered, a password reset code has been sent.');
        setMode('reset');
      } else if (mode === 'reset') {
        await apiRequest('/api/auth/reset-password', {
          method: 'POST',
          body: { email, token_or_otp: otp, new_password: newPassword },
        });
        setNotice('Password reset successful! You can now log in.');
        setMode('login');
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResendOtp() {
    setBusy(true);
    setError('');
    try {
      await apiRequest('/api/auth/resend-otp', {
        method: 'POST',
        body: { email },
      });
      setNotice('A fresh verification OTP has been dispatched to your email.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Account Authentication">
      <div className="modal-card gold-border-glow" style={{ maxWidth: '460px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 className="font-display gold-gradient-text" style={{ margin: 0, fontSize: '1.35rem' }}>
            {mode === 'login' && 'Welcome Back'}
            {mode === 'register' && 'Create Customer Account'}
            {mode === 'verify' && 'Verify Email OTP'}
            {mode === 'forgot' && 'Forgot Password'}
            {mode === 'reset' && 'Reset Password'}
          </h2>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {/* Mode switch tabs */}
        {(mode === 'login' || mode === 'register') && (
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={mode === 'login' ? 'btn-gold' : 'btn-outline-gold'}
              style={{ flex: 1, padding: '0.55rem', fontSize: '0.84rem' }}
            >
              <LogIn size={15} />
              <span>Login</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={mode === 'register' ? 'btn-gold' : 'btn-outline-gold'}
              style={{ flex: 1, padding: '0.55rem', fontSize: '0.84rem' }}
            >
              <UserPlus size={15} />
              <span>Register</span>
            </button>
          </div>
        )}

        {error && <div className="alert-error">{error}</div>}
        {notice && <div className="alert-success">{notice}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '0.85rem' }}>
          {mode === 'register' && (
            <>
              <div>
                <label className="field-label">Full Name</label>
                <input
                  className="input-field"
                  required
                  placeholder="Bommana Praveen"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="grid-2">
                <div>
                  <label className="field-label">Phone Number</label>
                  <input
                    className="input-field"
                    required
                    placeholder="9876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">City</label>
                  <input
                    className="input-field"
                    placeholder="Kurnool"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="field-label">Email Address</label>
            <input
              type="email"
              className="input-field"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          {(mode === 'login' || mode === 'register') && (
            <div>
              <label className="field-label">Password</label>
              <input
                type="password"
                className="input-field"
                required
                minLength={6}
                placeholder="Minimum 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}

          {(mode === 'verify' || mode === 'reset') && (
            <div>
              <label className="field-label">6-Digit OTP Code</label>
              <input
                className="input-field"
                required
                placeholder="Enter 6-digit OTP"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
              />
            </div>
          )}

          {mode === 'reset' && (
            <div>
              <label className="field-label">New Password</label>
              <input
                type="password"
                className="input-field"
                required
                minLength={6}
                placeholder="Enter new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="btn-gold"
            style={{ width: '100%', padding: '0.82rem', fontSize: '0.94rem' }}
          >
            {busy ? 'Please wait...' : (
              <>
                {mode === 'login' && 'Sign In'}
                {mode === 'register' && 'Create Account'}
                {mode === 'verify' && 'Verify Email'}
                {mode === 'forgot' && 'Send Reset Code'}
                {mode === 'reset' && 'Reset Password'}
              </>
            )}
          </button>
        </form>

        {(mode === 'login' || mode === 'register') && (
          <>
            {publicConfig.google_client_id ? (
              <div style={{ marginTop: '1rem', textAlign: 'center' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.6rem' }}>
                  OR CONTINUE WITH
                </div>
                <div ref={googleBtnRef} style={{ display: 'flex', justifyContent: 'center' }} />
              </div>
            ) : (
              <div style={{ marginTop: '0.85rem', fontSize: '0.76rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                Google Sign-In activates automatically once `GOOGLE_CLIENT_ID` is configured.
              </div>
            )}
          </>
        )}

        <div
          style={{
            marginTop: '1rem',
            paddingTop: '0.85rem',
            borderTop: '1px solid rgba(212, 175, 55, 0.16)',
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '0.82rem',
          }}
        >
          {mode === 'login' && (
            <>
              <button
                type="button"
                onClick={() => setMode('forgot')}
                style={{ background: 'none', border: 'none', color: 'var(--gold-light)', cursor: 'pointer' }}
              >
                <KeyRound size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                Forgot password?
              </button>
              <button
                type="button"
                onClick={() => setMode('verify')}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <MailCheck size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                Verify OTP
              </button>
            </>
          )}
          {mode === 'verify' && (
            <>
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={!email || busy}
                style={{ background: 'none', border: 'none', color: 'var(--gold-light)', cursor: 'pointer' }}
              >
                Resend OTP
              </button>
              <button
                type="button"
                onClick={onClose}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                Continue to Dashboard →
              </button>
            </>
          )}
          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              onClick={() => setMode('login')}
              style={{ background: 'none', border: 'none', color: 'var(--gold-light)', cursor: 'pointer' }}
            >
              ← Back to Login
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { http } from '../services/http';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().min(8, 'Enter a valid phone number'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  whatsapp_opt_in: z.boolean().default(true),
});

export function LoginPage() {
  const { login, googleLogin, publicConfig } = useAuth();
  const navigate = useNavigate();
  const googleRef = useRef<HTMLDivElement>(null);
  const [loginError, setLoginError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });

  useEffect(() => {
    if (!publicConfig.google_client_id || !googleRef.current) return;

    const tryRenderGoogle = () => {
      const g = (window as unknown as { google?: { accounts?: { id?: { initialize: (o: unknown) => void; renderButton: (el: HTMLElement, o: unknown) => void } } } }).google;
      if (!g?.accounts?.id || !googleRef.current) return false;
      g.accounts.id.initialize({
        client_id: publicConfig.google_client_id,
        callback: async (resp: { credential: string }) => {
          try {
            const u = await googleLogin(resp.credential);
            toast.success(`Welcome ${u.name}`);
            navigate(u.role === 'admin' ? '/admin' : '/dashboard');
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Google sign-in failed';
            setLoginError(msg);
            toast.error(msg);
          }
        },
      });
      googleRef.current.innerHTML = '';
      g.accounts.id.renderButton(googleRef.current, { theme: 'filled_black', size: 'large', shape: 'pill', width: 320 });
      return true;
    };

    if (tryRenderGoogle()) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (tryRenderGoogle() || attempts >= 20) {
        window.clearInterval(timer);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [publicConfig.google_client_id]);

  async function onSubmit(values: z.infer<typeof loginSchema>) {
    setLoginError('');
    try {
      const u = await login(values.email, values.password);
      toast.success(`Signed in as ${u.name}`);
      navigate(u.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      setLoginError(msg);
      toast.error(msg);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-14">
      <div className="gold-card rounded-2xl p-6">
        <h1 className="font-display text-2xl font-bold text-[#F2D58A]">Sign In</h1>
        {loginError && (
          <div className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {loginError}
          </div>
        )}
        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <div>
            <input {...register('email')} type="email" placeholder="Email address" className="input-dark" />
            {errors.email && <p className="mt-1 text-xs text-red-400">{errors.email.message}</p>}
          </div>
          <div>
            <input {...register('password')} type="password" placeholder="Password" className="input-dark" />
            {errors.password && <p className="mt-1 text-xs text-red-400">{errors.password.message}</p>}
          </div>
          <button type="submit" disabled={isSubmitting} className="btn-gold w-full py-2.5 text-sm">
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
        <div ref={googleRef} className="mt-4 flex justify-center" />
        <div className="mt-4 flex justify-between text-xs text-[#9CA3AF]">
          <Link to="/forgot-password" className="text-[#F2D58A]">Forgot password?</Link>
          <Link to="/register" className="text-[#F2D58A]">Create account →</Link>
        </div>
      </div>
    </main>
  );
}

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { whatsapp_opt_in: true },
  });

  async function onSubmit(values: z.infer<typeof registerSchema>) {
    try {
      await registerUser(values);
      toast.success('Account created! Please verify your email OTP.');
      navigate(`/verify-email?email=${encodeURIComponent(values.email)}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Registration failed');
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-14">
      <div className="gold-card rounded-2xl p-6">
        <h1 className="font-display text-2xl font-bold text-[#F2D58A]">Create Customer Account</h1>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-3.5">
          <input {...register('name')} placeholder="Full Name" className="input-dark" />
          <input {...register('phone')} placeholder="Phone Number" className="input-dark" />
          <input {...register('email')} type="email" placeholder="Email Address" className="input-dark" />
          <input {...register('password')} type="password" placeholder="Password (min 8 chars)" className="input-dark" />
          {errors.password && <p className="text-xs text-red-400">{errors.password.message}</p>}
          <label className="flex items-center gap-2 text-xs text-[#9CA3AF]">
            <input type="checkbox" {...register('whatsapp_opt_in')} />
            <span>Receive booking &amp; receipt updates on WhatsApp</span>
          </label>
          <button type="submit" disabled={isSubmitting} className="btn-gold w-full py-2.5 text-sm">
            {isSubmitting ? 'Creating...' : 'Register'}
          </button>
        </form>
        <p className="mt-4 text-center text-xs text-[#9CA3AF]">
          Already have an account? <Link to="/login" className="text-[#F2D58A]">Login</Link>
        </p>
      </div>
    </main>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const { refreshMe } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState(params.get('email') || '');
  const [otp, setOtp] = useState('');
  const token = params.get('token') || '';

  useEffect(() => {
    if (!token) return;
    http
      .post('/auth/verify-email', { token })
      .then(async () => {
        await refreshMe();
        toast.success('Email verified successfully!');
        navigate('/dashboard');
      })
      .catch((err) => toast.error(err.message));
  }, [token]);

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    try {
      await http.post('/auth/verify-email', { email, otp });
      await refreshMe();
      toast.success('Email verified!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification failed');
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-14">
      <div className="gold-card rounded-2xl p-6">
        <h1 className="font-display text-2xl font-bold text-[#F2D58A]">Verify Email</h1>
        <form onSubmit={handleVerifyOtp} className="mt-4 space-y-3">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="input-dark" />
          <input required value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="6-digit OTP" className="input-dark" />
          <button type="submit" className="btn-gold w-full py-2.5 text-sm">Verify Email</button>
        </form>
        <button
          type="button"
          onClick={() => http.post('/auth/resend-verification', { email }).then(() => toast.success('OTP resent'))}
          className="mt-3 text-xs text-[#F2D58A]"
        >
          Resend verification OTP
        </button>
      </div>
    </main>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const navigate = useNavigate();
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await http.post('/auth/forgot-password', { email });
    toast.success('If registered, a reset code was sent to your email.');
    navigate(`/reset-password?email=${encodeURIComponent(email)}`);
  }
  return (
    <main className="mx-auto max-w-md px-4 py-14">
      <div className="gold-card rounded-2xl p-6">
        <h1 className="font-display text-2xl font-bold text-[#F2D58A]">Forgot Password</h1>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your registered email" className="input-dark" />
          <button type="submit" className="btn-gold w-full py-2.5 text-sm">Send Reset Code</button>
        </form>
      </div>
    </main>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState(params.get('email') || '');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await http.post('/auth/reset-password', { email, token, new_password: newPassword });
      toast.success('Password reset complete!');
      navigate('/login');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Reset failed');
    }
  }
  return (
    <main className="mx-auto max-w-md px-4 py-14">
      <div className="gold-card rounded-2xl p-6">
        <h1 className="font-display text-2xl font-bold text-[#F2D58A]">Reset Password</h1>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="input-dark" />
          <input required value={token} onChange={(e) => setToken(e.target.value)} placeholder="Reset OTP Code" className="input-dark" />
          <input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (min 8 chars)" className="input-dark" />
          <button type="submit" className="btn-gold w-full py-2.5 text-sm">Reset Password</button>
        </form>
      </div>
    </main>
  );
}

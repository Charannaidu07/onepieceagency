import { createContext, useContext, useEffect, useState } from 'react';
import { http, setAccessToken, getAccessToken } from '../services/http';
import type { User } from '../types';

interface PublicConfig {
  google_client_id: string;
  razorpay_key_id: string;
  razorpay_mode: string;
  settings: Record<string, string>;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  publicConfig: PublicConfig;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: { name: string; phone: string; email: string; password: string; whatsapp_opt_in?: boolean }) => Promise<User>;
  googleLogin: (idToken: string, phone?: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [publicConfig, setPublicConfig] = useState<PublicConfig>({
    google_client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
    razorpay_key_id: import.meta.env.VITE_RAZORPAY_KEY_ID || '',
    razorpay_mode: 'test',
    settings: {},
  });

  async function refreshMe() {
    if (!getAccessToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await http.get<User>('/auth/me');
      setUser(res.data);
    } catch {
      setAccessToken('');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshMe();
    http
      .get<PublicConfig>('/public-config')
      .then((res) => {
        setPublicConfig((prev) => ({
          ...prev,
          ...res.data,
          google_client_id: res.data.google_client_id || prev.google_client_id,
          razorpay_key_id: res.data.razorpay_key_id || prev.razorpay_key_id,
        }));
      })
      .catch(() => {});
  }, []);

  async function login(email: string, password: string) {
    const res = await http.post('/auth/login', { email, password });
    setAccessToken(res.data.access_token);
    setUser(res.data.user);
    return res.data.user as User;
  }

  async function register(payload: { name: string; phone: string; email: string; password: string; whatsapp_opt_in?: boolean }) {
    const res = await http.post('/auth/register', payload);
    setAccessToken(res.data.access_token);
    setUser(res.data.user);
    return res.data.user as User;
  }

  async function googleLogin(idToken: string, phone?: string) {
    const res = await http.post('/auth/google', { id_token: idToken, phone });
    setAccessToken(res.data.access_token);
    setUser(res.data.user);
    return res.data.user as User;
  }

  async function logout() {
    try {
      await http.post('/auth/logout');
    } catch {
      // ignore
    }
    setAccessToken('');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, publicConfig, login, register, googleLogin, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

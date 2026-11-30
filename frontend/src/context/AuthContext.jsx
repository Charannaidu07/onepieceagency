import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [publicConfig, setPublicConfig] = useState({
    google_client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
    razorpay_key_id: import.meta.env.VITE_RAZORPAY_KEY_ID || '',
    razorpay_configured: false,
    agency: {},
  });
  const [apiReachable, setApiReachable] = useState(true);

  async function refreshUser() {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiRequest('/api/auth/me', { token });
      setUser(me);
      setApiReachable(true);
    } catch {
      setStoredToken('');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshUser();
    apiRequest('/api/catalog/public-config')
      .then((cfg) => {
        setPublicConfig((prev) => ({
          ...prev,
          ...cfg,
          google_client_id: cfg.google_client_id || prev.google_client_id,
          razorpay_key_id: cfg.razorpay_key_id || prev.razorpay_key_id,
        }));
        setApiReachable(true);
      })
      .catch(() => {
        setApiReachable(false);
      });
  }, []);

  function applyAuthResponse(res) {
    setStoredToken(res.access_token);
    setUser(res.user);
    setApiReachable(true);
    return res.user;
  }

  async function login(email, password) {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    return applyAuthResponse(res);
  }

  async function register(payload) {
    const res = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: payload,
    });
    return applyAuthResponse(res);
  }

  async function loginWithGoogle(idToken, phone) {
    const res = await apiRequest('/api/auth/google', {
      method: 'POST',
      body: { id_token: idToken, phone },
    });
    return applyAuthResponse(res);
  }

  async function verifyEmail(payload) {
    const updated = await apiRequest('/api/auth/verify-email', {
      method: 'POST',
      body: payload,
    });
    if (user && updated.id === user.id) {
      setUser(updated);
    }
    return updated;
  }

  async function updateProfile(payload) {
    const updated = await apiRequest('/api/auth/me', {
      method: 'PUT',
      body: payload,
    });
    setUser(updated);
    return updated;
  }

  function logout() {
    setStoredToken('');
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        publicConfig,
        apiReachable,
        login,
        register,
        loginWithGoogle,
        verifyEmail,
        updateProfile,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

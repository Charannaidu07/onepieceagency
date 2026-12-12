import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { API_BASE_URL } from '../services/http';

interface GoogleAccountsId {
  initialize: (options: {
    client_id: string;
    callback: (resp: { credential?: string }) => void;
    ux_mode?: 'popup' | 'redirect';
    itp_support?: boolean;
  }) => void;
  renderButton: (
    element: HTMLElement,
    options: {
      theme?: string;
      size?: string;
      shape?: string;
      width?: number;
      text?: string;
    }
  ) => void;
}

function getGoogleId(): GoogleAccountsId | undefined {
  return (window as unknown as { google?: { accounts?: { id?: GoogleAccountsId } } }).google?.accounts?.id;
}

let gsiScriptPromise: Promise<void> | null = null;

function ensureGsiScriptLoaded(): Promise<void> {
  if (getGoogleId()) return Promise.resolve();
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src*="accounts.google.com/gsi/client"]');
    const started = Date.now();
    const check = window.setInterval(() => {
      if (getGoogleId()) {
        window.clearInterval(check);
        resolve();
      } else if (Date.now() - started > 8000) {
        window.clearInterval(check);
        gsiScriptPromise = null;
        reject(new Error('Google Sign-In script could not load. Check ad/tracker blockers or network connection.'));
      }
    }, 150);

    if (!existing) {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.defer = true;
      s.onerror = () => {
        window.clearInterval(check);
        gsiScriptPromise = null;
        reject(new Error('Blocked from loading Google Sign-In. Please allow accounts.google.com.'));
      };
      document.head.appendChild(s);
    }
  });

  return gsiScriptPromise;
}

interface Props {
  onError?: (msg: string) => void;
}

export default function GoogleSignInButton({ onError }: Props) {
  const { googleLogin, publicConfig } = useAuth();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const handlerRef = useRef<(credential: string) => Promise<void>>(async () => {});
  const [signingIn, setSigningIn] = useState(false);
  const [scriptError, setScriptError] = useState('');

  handlerRef.current = async (credential: string) => {
    setSigningIn(true);
    onError?.('');
    try {
      const u = await googleLogin(credential);
      toast.success(`Welcome ${u.name}`);
      navigate(u.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed';
      onError?.(msg);
      toast.error(msg);
    } finally {
      setSigningIn(false);
    }
  };

  useEffect(() => {
    // Pre-warm backend on login/register page load so Render free tier wakes before Google callback arrives
    fetch(`${API_BASE_URL}/api/v1/health`, { method: 'GET', mode: 'cors' }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!publicConfig.google_client_id || !containerRef.current) return;
    let cancelled = false;
    setScriptError('');

    ensureGsiScriptLoaded()
      .then(() => {
        if (cancelled || !containerRef.current) return;
        const gId = getGoogleId();
        if (!gId) return;
        gId.initialize({
          client_id: publicConfig.google_client_id,
          ux_mode: 'popup',
          itp_support: true,
          callback: (resp: { credential?: string }) => {
            if (!resp.credential) {
              const msg = 'Google did not return a sign-in credential. Please try again.';
              onError?.(msg);
              toast.error(msg);
              return;
            }
            void handlerRef.current(resp.credential);
          },
        });
        containerRef.current.innerHTML = '';
        const width = Math.min(340, Math.max(240, (containerRef.current.parentElement?.clientWidth || 320) - 8));
        gId.renderButton(containerRef.current, {
          theme: 'filled_black',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          width,
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setScriptError(err instanceof Error ? err.message : 'Google Sign-In unavailable');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [publicConfig.google_client_id]);

  if (!publicConfig.google_client_id) return null;

  return (
    <div className="mt-4 space-y-2">
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-[#D4AF37]/20" />
        <span className="mx-3 flex-shrink text-[11px] uppercase tracking-widest text-[#9CA3AF]">Or</span>
        <div className="flex-grow border-t border-[#D4AF37]/20" />
      </div>

      {signingIn && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/30 bg-[#08111D] px-3 py-2.5 text-xs text-[#F2D58A]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Signing in with Google… please wait</span>
        </div>
      )}

      <div ref={containerRef} className={`flex min-h-[44px] justify-center ${signingIn ? 'pointer-events-none opacity-60' : ''}`} />

      {scriptError && (
        <p className="text-center text-[11px] text-amber-300">{scriptError}</p>
      )}
    </div>
  );
}

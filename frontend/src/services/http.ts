import axios from 'axios';
import { getCookie } from '../utils/format';

const DEFAULT_API =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:8000'
    : 'https://onepiece-api-6y0x.onrender.com';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API).replace(/\/+$/, '');

let accessTokenMemory = typeof window !== 'undefined' ? localStorage.getItem('opa_access_token') || '' : '';

export function setAccessToken(token: string) {
  accessTokenMemory = token;
  if (token) {
    localStorage.setItem('opa_access_token', token);
  } else {
    localStorage.removeItem('opa_access_token');
  }
}

export function getAccessToken(): string {
  return accessTokenMemory;
}

export const http = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  withCredentials: true,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

http.interceptors.request.use((config) => {
  if (accessTokenMemory) {
    config.headers.Authorization = `Bearer ${accessTokenMemory}`;
  }
  const csrf = getCookie('opa_csrf_token');
  if (csrf) {
    config.headers['X-CSRF-Token'] = csrf;
  }
  return config;
});

let refreshingPromise: Promise<string> | null = null;

http.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && original && !original._retry && !original.url?.includes('/auth/')) {
      original._retry = true;
      try {
        if (!refreshingPromise) {
          refreshingPromise = http
            .post('/auth/refresh')
            .then((r) => {
              setAccessToken(r.data.access_token);
              return r.data.access_token as string;
            })
            .finally(() => {
              refreshingPromise = null;
            });
        }
        const nextToken = await refreshingPromise;
        original.headers.Authorization = `Bearer ${nextToken}`;
        return http(original);
      } catch {
        setAccessToken('');
      }
    }
    const detail = error.response?.data?.detail;
    const message =
      typeof detail === 'string'
        ? detail
        : error.code === 'ECONNABORTED' || error.message === 'Network Error'
          ? 'Server is waking up or temporarily unreachable. Please wait a few seconds and try again.'
          : error.message || 'Request failed';
    return Promise.reject(new Error(message));
  }
);

export async function downloadAuthorizedBlob(apiPath: string, filename: string) {
  const res = await http.get(apiPath, { responseType: 'blob' });
  const blobUrl = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(blobUrl);
}

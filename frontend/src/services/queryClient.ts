export type ToastEvent = {
  title: string;
  message?: string;
  type: 'success' | 'error' | 'info';
};

const API_BASE_PATH = (import.meta.env.VITE_API_BASE_PATH || '/api').replace(/\/$/, '');
const API_ORIGIN = (import.meta.env.VITE_API_ORIGIN || '').replace(/\/$/, '');

export function getApiBasePath() {
  return API_BASE_PATH;
}

function emitToast(event: ToastEvent) {
  window.dispatchEvent(new CustomEvent<ToastEvent>('purelis:toast', { detail: event }));
}

function endpoint(path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_ORIGIN}${API_BASE_PATH}/${path.replace(/^\//, '')}`;
}

export async function apirequest<T = unknown>(
  path: string,
  options: RequestInit & { successMessage?: string; suppressToast?: boolean } = {},
): Promise<T> {
  const { successMessage, suppressToast, headers, ...requestOptions } = options;
  const response = await fetch(endpoint(path), {
    ...requestOptions,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(requestOptions.body && !(requestOptions.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    const message = payload.error || payload.message || `Request failed (${response.status})`;
    if (!suppressToast) emitToast({ title: 'Something went wrong', message, type: 'error' });
    throw new Error(message);
  }

  if (successMessage && !suppressToast) emitToast({ title: 'Success', message: successMessage, type: 'success' });
  return (payload.data !== undefined ? payload.data : payload) as T;
}

export const apiRequest = apirequest;
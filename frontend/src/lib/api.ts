const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export function getToken() {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem('token') || '';
}

export async function apiFetch<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: {
      ...(opts.headers || {}),
      Authorization: `Bearer ${getToken()}`,
    },
    cache: 'no-store',
  });
  let data: any = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data as T;
}

// ==== AUTH (déjà utilisé par /login mais je mets pour complétude)
export async function login(email: string, password: string) {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data as { token: string; user?: any };
}

// ==== WHATSAPP CONFIG
export async function saveWhatsAppConfig(payload: {
  businessId: string;
  phoneNumberId: string;
  accessToken: string;
}) {
  return apiFetch<{ success: true; message: string; config: any }>(
    '/api/whatsapp/config',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
}

// ==== MESSAGES
export async function sendTextMessage(to: string, message: string) {
  return apiFetch<{ success: true; data: any }>('/api/messages/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to, message }),
  });
}

export async function sendTemplateMessage(payload: {
  to: string;
  template: string;
  lang: string;
  components?: Array<{ type: 'body'; parameters: Array<{ type: 'text'; text: string }> }>;
}) {
  return apiFetch<{ success: true; data: any }>('/api/whatsapp/send-template', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

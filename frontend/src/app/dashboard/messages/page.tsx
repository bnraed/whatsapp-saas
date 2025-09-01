'use client';

import React, { useState } from 'react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

function getToken() {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem('token') || '';
}

async function apiPost<T>(path: string, body: any): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data as T;
}

export default function MessagesPage() {
  const [to, setTo] = useState('');
  const [country, setCountry] = useState('TN');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [opening, setOpening] = useState(false);

  const onSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await apiPost('/api/messages/send', { to, message: text, country });
      alert('✅ Message envoyé');
      setText('');
    } catch (e: any) {
      alert(e.message || 'Erreur envoi');
    } finally {
      setSending(false);
    }
  };

  const onOpenSession = async () => {
    setOpening(true);
    try {
      // Envoie le template "hello_world" pour ouvrir la fenêtre 24h
      await apiPost('/api/messages/send-template', {
        to,
        template: 'hello_world',
        language: 'en_US',
        country,
      });
      alert('✅ Template envoyé. La fenêtre 24h est ouverte. Tu peux maintenant envoyer du texte libre.');
    } catch (e: any) {
      alert(e.message || 'Erreur template');
    } finally {
      setOpening(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-gray-900">Envoyer un message WhatsApp</h1>
      </header>

      <form onSubmit={onSend} className="bg-white rounded-lg shadow p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700">Téléphone (E.164)</label>
          <input
            className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
            placeholder="+216XXXXXXXX"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Pays (code ISO)</label>
          <input
            className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
            placeholder="TN"
            value={country}
            onChange={(e) => setCountry(e.target.value.toUpperCase())}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Message (texte libre)</label>
          <textarea
            className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
            rows={4}
            placeholder="Ton message…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={sending}
            className="px-4 py-2 rounded-md bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {sending ? 'Envoi…' : 'Envoyer'}
          </button>

          <button
            type="button"
            onClick={onOpenSession}
            disabled={opening || !to}
            className="px-4 py-2 rounded-md border border-emerald-600 text-emerald-700 hover:bg-emerald-50 disabled:opacity-60"
            title="Envoie le template hello_world pour ouvrir la fenêtre 24h"
          >
            {opening ? 'Ouverture…' : 'Ouvrir la session (template)'}
          </button>
        </div>

        <p className="text-xs text-gray-500">
          Astuce : si le destinataire ne t’a pas écrit dans les 24h, envoie d’abord le template pour ouvrir la session.
        </p>
      </form>
    </div>
  );
}

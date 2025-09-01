'use client';

import { useRef, useState } from 'react';
import { saveWhatsAppConfig } from '@/lib/api';

/* --------- Mini toasts (succès / erreur) --------- */
type ToastKind = 'success' | 'error' | 'info';
type Toast = { id: number; kind: ToastKind; text: string };

function ToastStack({ toasts, onClose }: { toasts: Toast[]; onClose: (id: number) => void }) {
  return (
    <div className="fixed z-[9999] top-4 right-4 flex flex-col gap-2">
      {toasts.map(t => (
        <div
          key={t.id}
          className={[
            'w-[320px] rounded-lg px-4 py-3 shadow-lg border text-sm flex items-start gap-2 backdrop-blur bg-white/95',
            t.kind === 'success' && 'border-emerald-200',
            t.kind === 'error' && 'border-red-200',
            t.kind === 'info' && 'border-sky-200',
          ].join(' ')}
        >
          <div className="text-xl leading-none">
            {t.kind === 'success' ? '✅' : t.kind === 'error' ? '⚠️' : 'ℹ️'}
          </div>
          <div className="flex-1 text-gray-800 whitespace-pre-wrap">{t.text}</div>
          <button
            onClick={() => onClose(t.id)}
            className="text-gray-400 hover:text-gray-600 leading-none"
            aria-label="Fermer"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
/* ------------------------------------------------- */

export default function SettingsPage() {
  const [businessId, setBusinessId] = useState('');
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [loading, setLoading] = useState(false);

  // toasts
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);
  const pushToast = (kind: ToastKind, text: string, ttl = 3500) => {
    const id = ++toastId.current;
    setToasts(prev => [...prev, { id, kind, text }]);
    if (ttl > 0) setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), ttl);
  };

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value || '');
      pushToast('info', `${label} copié dans le presse‑papiers`);
    } catch {
      pushToast('error', `Impossible de copier ${label}`);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await saveWhatsAppConfig({ businessId, phoneNumberId, accessToken });
      pushToast('success', 'Configuration WhatsApp enregistrée ✅');
    } catch (e: any) {
      pushToast('error', e?.message || 'Erreur de sauvegarde');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <ToastStack toasts={toasts} onClose={(id) => setToasts(prev => prev.filter(t => t.id !== id))} />

      <div className="max-w-2xl space-y-6">
        <h1 className="text-2xl font-semibold text-gray-900">Paramètres WhatsApp</h1>
        <p className="text-sm text-gray-500">
          Renseigne les identifiants de ton app Meta (<span className="font-medium">Business ID</span>,{' '}
          <span className="font-medium">Phone Number ID</span>, <span className="font-medium">User Access Token</span>).
        </p>

        <form onSubmit={onSubmit} className="bg-white p-6 rounded-xl shadow border border-gray-100 space-y-5">
          {/* Business ID */}
          <div>
            <label className="block text-sm font-medium text-gray-700">Business ID</label>
            <div className="mt-1 flex gap-2">
              <input
                value={businessId}
                onChange={e => setBusinessId(e.target.value)}
                className="flex-1 rounded-md border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="ex: 123456789012345"
                required
              />
              <button
                type="button"
                onClick={() => copy(businessId, 'Business ID')}
                className="px-3 py-2 rounded-md border border-gray-300 hover:bg-gray-50"
                title="Copier"
              >
                Copier
              </button>
            </div>
          </div>

          {/* Phone Number ID */}
          <div>
            <label className="block text-sm font-medium text-gray-700">Phone Number ID</label>
            <div className="mt-1 flex gap-2">
              <input
                value={phoneNumberId}
                onChange={e => setPhoneNumberId(e.target.value)}
                className="flex-1 rounded-md border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="ex: 987654321098765"
                required
              />
              <button
                type="button"
                onClick={() => copy(phoneNumberId, 'Phone Number ID')}
                className="px-3 py-2 rounded-md border border-gray-300 hover:bg-gray-50"
                title="Copier"
              >
                Copier
              </button>
            </div>
          </div>

          {/* Access Token */}
          <div>
            <label className="block text-sm font-medium text-gray-700">Access Token</label>
            <div className="mt-1 flex gap-2">
              <input
                type={showToken ? 'text' : 'password'}
                value={accessToken}
                onChange={e => setAccessToken(e.target.value)}
                className="flex-1 rounded-md border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="EAAG...."
                required
              />
              <button
                type="button"
                onClick={() => setShowToken(s => !s)}
                className="px-3 py-2 rounded-md border border-gray-300 hover:bg-gray-50"
                title={showToken ? 'Masquer' : 'Afficher'}
              >
                {showToken ? 'Masquer' : 'Afficher'}
              </button>
              <button
                type="button"
                onClick={() => copy(accessToken, 'Access Token')}
                className="px-3 py-2 rounded-md border border-gray-300 hover:bg-gray-50"
                title="Copier"
              >
                Copier
              </button>
            </div>
            <p className="mt-1 text-xs text-gray-500">
              Utilise un token à longue durée de vie en production. Ne le partage jamais publiquement.
            </p>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={loading}
              className="bg-emerald-600 text-white px-5 py-2.5 rounded-md hover:bg-emerald-700 disabled:opacity-60"
            >
              {loading ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}

'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

function getToken() {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem('token') || '';
}

async function apiFetch<T>(url: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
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

/* ============================
   Types
============================ */
type Contact = {
  _id: string;
  name?: string;
  phone: string;
  country?: string;
  tags: string[];
  optOut: boolean;
  createdAt: string;
};

type ListResponse = {
  page: number;
  limit: number;
  total: number;
  items: Contact[];
};

type TagsRow = { tag: string; count: number };

/* ============================
   UI Helpers : Toast + Confirm
============================ */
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
          <div className="flex-1 text-gray-800">{t.text}</div>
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

function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onCancel} />
      <div className="relative bg-white rounded-xl shadow-2xl w-[92vw] max-w-md p-5">
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        <p className="mt-2 text-gray-600">{message}</p>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-md border border-gray-300 hover:bg-gray-50"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 rounded-md bg-red-600 text-white hover:bg-red-700"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================
   Page
============================ */
export default function ContactsPage() {
  const [search, setSearch] = useState('');
  const [tag, setTag] = useState<string>('');
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [loading, setLoading] = useState(false);

  const [rows, setRows] = useState<Contact[]>([]);
  const [total, setTotal] = useState(0);
  const [tags, setTags] = useState<TagsRow[]>([]);

  const [addName, setAddName] = useState('');
  const [addPhone, setAddPhone] = useState('');
  const [addCountry, setAddCountry] = useState('TN');
  const [addTags, setAddTags] = useState('');
  const [adding, setAdding] = useState(false);

  // Toast state
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);
  const pushToast = (kind: ToastKind, text: string, ttl = 3500) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev, { id, kind, text }]);
    if (ttl > 0) {
      setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), ttl);
    }
  };

  // Confirm state
  const [confirmOpen, setConfirmOpen] = useState(false);
  const confirmActionRef = useRef<null | (() => void)>(null);
  const askConfirm = (message: string, onYes: () => void) => {
    confirmActionRef.current = onYes;
    setConfirmMessage(message);
    setConfirmOpen(true);
  };
  const [confirmMessage, setConfirmMessage] = useState('Confirmer cette action ?');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pages = useMemo(() => Math.max(1, Math.ceil(total / limit)), [total, limit]);

  // Load tags once
  useEffect(() => {
    const loadTags = async () => {
      try {
        const data = await apiFetch<{ items: TagsRow[] }>(`${API_BASE}/api/contacts/tags`);
        setTags(data.items || []);
      } catch {
        /* ignore */
      }
    };
    loadTags();
  }, []);

  const loadList = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        ...(search ? { search } : {}),
        ...(tag ? { tag } : {}),
      });
      const data = await apiFetch<ListResponse>(`${API_BASE}/api/contacts?${qs.toString()}`);
      setRows(data.items || []);
      setTotal(data.total || 0);
    } catch (e: any) {
      pushToast('error', e.message || 'Erreur chargement');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit, search, tag]);

  const onDelete = async (id: string) => {
    if (!id) return pushToast('error', 'ID manquant');
    askConfirm('Supprimer ce contact ? Cette action est irréversible.', async () => {
      try {
        await apiFetch(`${API_BASE}/api/contacts/${id}`, { method: 'DELETE' });
        setRows((prev) => prev.filter((r) => r._id !== id));
        setTotal((t) => Math.max(0, t - 1));
        pushToast('success', 'Contact supprimé ✅');
      } catch (e: any) {
        pushToast('error', e.message || 'Erreur suppression');
        await loadList();
      }
    });
  };

  const onToggleOptOut = async (c: Contact) => {
    try {
      const body = JSON.stringify({ phone: c.phone, optOut: !c.optOut, country: c.country });
      const data = await apiFetch<{ contact: Contact }>(`${API_BASE}/api/contacts/opt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      setRows((prev) =>
        prev.map((x) => (x._id === c._id ? { ...x, optOut: data.contact?.optOut ?? !c.optOut } : x)),
      );
      pushToast('success', data.contact?.optOut ? 'Contact en opt‑out' : 'Contact en opt‑in');
    } catch (e: any) {
      pushToast('error', e.message || 'Erreur');
    }
  };

  const clearFilters = () => {
    setSearch('');
    setTag('');
    setPage(1);
    pushToast('info', 'Filtres réinitialisés');
  };

  const onUploadClick = () => fileInputRef.current?.click();

  const onFileChange: React.ChangeEventHandler<HTMLInputElement> = async (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = await fetch(`${API_BASE}/api/contacts/import`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
        body: fd,
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data?.error || `HTTP ${r.status}`);

      pushToast(
        'success',
        `Import terminé ✅  Créés: ${data?.summary?.created ?? 0} · MàJ: ${data?.summary?.updated ?? 0} · Invalides: ${data?.summary?.invalid ?? 0}`,
        6000,
      );

      setPage(1);
      setSearch('');
      setTag('');
      await loadList();
    } catch (e: any) {
      pushToast('error', e.message || 'Erreur import');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const onAddContact: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    setAdding(true);
    try {
      const tagsArr = addTags.split(',').map((t) => t.trim()).filter(Boolean);

      const res = await apiFetch<{ contact: Contact }>(`${API_BASE}/api/contacts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: addName || undefined,
          phone: addPhone,
          country: addCountry || undefined,
          tags: tagsArr,
        }),
      });

      setAddName('');
      setAddPhone('');
      setAddCountry('TN');
      setAddTags('');

      setRows((prev) => [res.contact, ...prev]);
      setTotal((t) => t + 1);
      pushToast('success', 'Contact ajouté ✅');
    } catch (e: any) {
      pushToast('error', e.message || 'Erreur ajout');
    } finally {
      setAdding(false);
    }
  };

  return (
    <>
      {/* Toasts & Confirm global */}
      <ToastStack toasts={toasts} onClose={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />
      <ConfirmDialog
        open={confirmOpen}
        title="Confirmation"
        message={confirmMessage}
        confirmLabel="Supprimer"
        onConfirm={() => {
          setConfirmOpen(false);
          confirmActionRef.current?.();
        }}
        onCancel={() => setConfirmOpen(false)}
      />

      <div className="p-6 space-y-6">
        <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Contacts</h1>
            <p className="text-sm text-gray-500">Ajouter, importer, rechercher et segmenter vos contacts.</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onUploadClick} className="px-4 py-2 rounded-md bg-emerald-600 text-white hover:bg-emerald-700">
              Import CSV/XLSX
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
              className="hidden"
              onChange={onFileChange}
            />
          </div>
        </header>

        <section className="bg-white rounded-lg shadow border border-gray-100 p-4">
          <h2 className="text-lg font-semibold text-gray-900 mb-3">Ajouter un contact</h2>
          <form onSubmit={onAddContact} className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <input
              placeholder="Nom (optionnel)"
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
              className="rounded-md border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <input
              placeholder="Téléphone (+E.164 ex: +216...)"
              value={addPhone}
              onChange={(e) => setAddPhone(e.target.value)}
              className="rounded-md border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
            <input
              placeholder="Pays (ex: TN, FR...)"
              value={addCountry}
              onChange={(e) => setAddCountry(e.target.value.toUpperCase())}
              className="rounded-md border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <input
              placeholder="Tags (séparés par ,)"
              value={addTags}
              onChange={(e) => setAddTags(e.target.value)}
              className="rounded-md border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={adding}
              className="bg-emerald-600 text-white px-4 py-2 rounded-md hover:bg-emerald-700 disabled:opacity-60"
            >
              {adding ? 'Ajout…' : 'Ajouter'}
            </button>
          </form>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="col-span-1">
            <label className="text-sm font-medium text-gray-700">Recherche</label>
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Nom ou téléphone…"
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div className="col-span-1">
            <label className="text-sm font-medium text-gray-700">Tag</label>
            <select
              value={tag}
              onChange={(e) => {
                setTag(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
            >
              <option value="">Tous</option>
              {tags.map((t) => (
                <option key={t.tag} value={t.tag}>
                  {t.tag} ({t.count})
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-1 flex items-end">
            <button onClick={clearFilters} className="w-full md:w-auto px-4 py-2 rounded-md border border-gray-300 hover:bg-gray-50">
              Réinitialiser
            </button>
          </div>
        </section>

        <section className="bg-white rounded-lg shadow border border-gray-100">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  <th className="px-4 py-3">Nom</th>
                  <th className="px-4 py-3">Téléphone</th>
                  <th className="px-4 py-3">Pays</th>
                  <th className="px-4 py-3">Tags</th>
                  <th className="px-4 py-3">Opt-out</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                      Chargement…
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-gray-500">
                      Aucun contact
                    </td>
                  </tr>
                ) : (
                  rows.map((c) => (
                    <tr key={c._id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">{c.name || <span className="text-gray-400">—</span>}</td>
                      <td className="px-4 py-3 font-mono">{c.phone}</td>
                      <td className="px-4 py-3">{c.country || <span className="text-gray-400">—</span>}</td>
                      <td className="px-4 py-3">
                        {c.tags?.length ? (
                          <div className="flex flex-wrap gap-1">
                            {c.tags.map((t) => (
                              <span
                                key={t}
                                className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => onToggleOptOut(c)}
                          className={`px-2 py-1 rounded text-xs border ${
                            c.optOut
                              ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          }`}
                          title={c.optOut ? 'Remettre en opt-in' : 'Passer en opt-out'}
                        >
                          {c.optOut ? 'Opt-out' : 'Opt-in'}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => onDelete(c._id)}
                          className="px-3 py-1.5 rounded-md border border-gray-300 hover:bg-gray-50 text-sm"
                        >
                          Supprimer
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between px-4 py-3">
            <div className="text-sm text-gray-500">
              Page <span className="font-medium">{page}</span> / {pages} — {total} contact(s)
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-md border border-gray-300 disabled:opacity-50 hover:bg-gray-50"
              >
                Précédent
              </button>
              <button
                disabled={page >= pages}
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
                className="px-3 py-1.5 rounded-md border border-gray-300 disabled:opacity-50 hover:bg-gray-50"
              >
                Suivant
              </button>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

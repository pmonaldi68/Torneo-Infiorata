import { useState, type FormEvent } from 'react';
import { Pencil, Pin, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useTournamentData } from '../../context/TournamentDataContext';
import { supabase } from '../../lib/supabase';
import { Badge, ErrorBanner } from '../../components/UI';
import { ExportButtons } from '../../components/ExportButtons';
import { ModalDialog } from '../../components/ModalDialog';
import { buildBulletinsExport } from '../../lib/export';
import { BULLETIN_TYPE_META, formatDate, toUpper } from '../../lib/format';
import { buildDisciplinaryDraftText, computeDisciplineSummaries } from '../../lib/tournament';
import type { Bulletin, BulletinType } from '../../types';

export function BulletinsTab({
  onChanged,
  notify,
}: {
  onChanged: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const { categories, bulletins, disciplineEvents, categoryMap, teamMap } = useTournamentData();
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Bulletin | null>(null);
  const [form, setForm] = useState({
    number: '',
    title: '',
    category_id: '',
    bulletin_type: 'official' as BulletinType,
    body: '',
    is_published: false,
    is_pinned: false,
  });

  function nextNumber(): string {
    const year = new Date().getFullYear();
    // Use the highest existing number for the current year, so deletions never create duplicates.
    const highest = bulletins.reduce((max, b) => {
      const m = b.number.match(/CU\s*n\.?\s*(\d+)\s*\/\s*(\d{4})/i);
      if (m && Number(m[2]) === year) return Math.max(max, Number(m[1]));
      return max;
    }, 0);
    return `CU n. ${highest + 1}/${year}`;
  }

  function openNew() {
    setEditing(null);
    setForm({
      number: nextNumber(),
      title: '',
      category_id: '',
      bulletin_type: 'official',
      body: '',
      is_published: false,
      is_pinned: false,
    });
    setModalOpen(true);
  }

  function openDisciplinaryDraft() {
    const catId = '';
    // Use only published events: a draft bulletin must not reveal unpublished discipline records.
    const publicEvents = disciplineEvents.filter((e) => e.published);
    const summaries = computeDisciplineSummaries(publicEvents, categories);
    const draft = buildDisciplinaryDraftText({
      categoryName: null,
      summaries,
      events: publicEvents,
      teamMap,
    });
    setEditing(null);
    setForm({
      number: nextNumber(),
      title: toUpper(draft.title),
      category_id: catId,
      bulletin_type: 'disciplinary',
      body: toUpper(draft.body),
      is_published: false,
      is_pinned: false,
    });
    setModalOpen(true);
  }

  function openEdit(b: Bulletin) {
    setEditing(b);
    setForm({
      number: toUpper(b.number),
      title: toUpper(b.title),
      category_id: b.category_id ?? '',
      bulletin_type: b.bulletin_type,
      body: toUpper(b.body),
      is_published: b.is_published,
      is_pinned: b.is_pinned,
    });
    setModalOpen(true);
  }

  async function saveBulletin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = {
      number: toUpper(form.number.trim()),
      title: toUpper(form.title.trim()),
      category_id: form.category_id || null,
      bulletin_type: form.bulletin_type,
      body: toUpper(form.body.trim()),
      is_published: form.is_published,
      is_pinned: form.is_pinned,
      published_at: form.is_published ? editing?.published_at ?? new Date().toISOString() : null,
    };

    const res = editing
      ? await supabase.from('bulletins').update(payload).eq('id', editing.id)
      : await supabase.from('bulletins').insert(payload);

    if (res.error) {
      setError(res.error.message);
      return;
    }
    setModalOpen(false);
    await onChanged();
    notify(form.is_published ? 'Comunicato pubblicato online!' : 'Bozza comunicato salvata.');
  }

  async function togglePublish(b: Bulletin) {
    setError(null);
    const next = !b.is_published;
    const { error: updErr } = await supabase
      .from('bulletins')
      .update({ is_published: next, published_at: next ? new Date().toISOString() : null })
      .eq('id', b.id);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    await onChanged();
    notify(next ? 'Comunicato pubblicato!' : 'Comunicato riportato in bozza.');
  }

  async function deleteBulletin(b: Bulletin) {
    if (!window.confirm(`Eliminare il comunicato "${b.number} — ${b.title}"?`)) return;
    setError(null);
    const { error: delErr } = await supabase.from('bulletins').delete().eq('id', b.id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    await onChanged();
    notify('Comunicato eliminato.');
  }

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} />}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Comunicati ufficiali ad hoc
          </h2>
          <p className="text-xs text-slate-500">
            Redigi comunicati liberi o genera automaticamente una bozza disciplinare dai cartellini registrati.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ExportButtons
            compact
            getData={() => buildBulletinsExport(bulletins, categoryMap)}
            notify={notify}
          />
          <button
            type="button"
            onClick={openDisciplinaryDraft}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-100 px-4 py-2.5 text-xs font-bold text-rose-900 hover:bg-rose-200 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Genera bozza disciplinare
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-xl bg-pitch-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-pitch-800 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nuovo comunicato
          </button>
        </div>
      </div>

      <div className="grid gap-4">
        {bulletins.map((b) => (
          <article key={b.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-extrabold text-slate-800">
                    {b.number}
                  </span>
                  <Badge className={BULLETIN_TYPE_META[b.bulletin_type].className}>
                    {BULLETIN_TYPE_META[b.bulletin_type].label}
                  </Badge>
                  <Badge
                    className={
                      b.is_published
                        ? 'border-emerald-200 bg-emerald-100 text-emerald-800'
                        : 'border-slate-300 bg-slate-100 text-slate-700'
                    }
                  >
                    {b.is_published ? 'Pubblicato' : 'Bozza'}
                  </Badge>
                  {b.category_id && (
                    <Badge className="border-pitch-200 bg-pitch-50 text-pitch-900">
                      {categoryMap.get(b.category_id)?.short_code}
                    </Badge>
                  )}
                  {b.is_pinned && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-petal-700">
                      <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                      In evidenza
                    </span>
                  )}
                </div>
                <h3 className="mt-2 font-display text-lg font-bold text-slate-900">{b.title}</h3>
                <p className="mt-1 line-clamp-2 whitespace-pre-line text-sm text-slate-600">{b.body}</p>
              </div>
              <span className="text-xs text-slate-500">
                {formatDate(b.published_at ?? b.created_at)}
              </span>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => void togglePublish(b)}
                className="rounded-xl bg-slate-100 px-3.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-200 cursor-pointer"
              >
                {b.is_published ? 'Riporta in bozza' : 'Pubblica ora'}
              </button>
              <button
                type="button"
                onClick={() => openEdit(b)}
                className="inline-flex items-center gap-1 rounded-xl bg-pitch-50 px-3.5 py-1.5 text-xs font-bold text-pitch-900 hover:bg-pitch-100 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Modifica
              </button>
              <button
                type="button"
                aria-label={`Elimina ${b.number}`}
                onClick={() => void deleteBulletin(b)}
                className="ml-auto rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </article>
        ))}
      </div>

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Modifica ${editing.number}` : 'Redigi comunicato ufficiale'}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={saveBulletin} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="bf-num" className="field-label">Numero protocollo *</label>
              <input id="bf-num" required className="field-input" value={form.number} onChange={(e) => setForm({ ...form, number: toUpper(e.target.value) })} placeholder="CU n. 4/2026" />
            </div>
            <div>
              <label htmlFor="bf-type" className="field-label">Tipologia *</label>
              <select id="bf-type" className="field-select" value={form.bulletin_type} onChange={(e) => setForm({ ...form, bulletin_type: e.target.value as BulletinType })}>
                {(Object.keys(BULLETIN_TYPE_META) as BulletinType[]).map((t) => (
                  <option key={t} value={t}>{BULLETIN_TYPE_META[t].label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="bf-cat" className="field-label">Categoria</label>
              <select id="bf-cat" className="field-select" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
                <option value="">Generale (tutte)</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="bf-title" className="field-label">Oggetto / Titolo *</label>
            <input id="bf-title" required className="field-input" value={form.title} onChange={(e) => setForm({ ...form, title: toUpper(e.target.value) })} />
          </div>

          <div>
            <label htmlFor="bf-body" className="field-label">Testo del comunicato *</label>
            <textarea id="bf-body" required rows={10} className="field-textarea min-h-56 font-sans" value={form.body} onChange={(e) => setForm({ ...form, body: toUpper(e.target.value) })} />
          </div>

          <div className="flex flex-wrap gap-5">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800">
              <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} className="h-4 w-4 accent-pitch-800" />
              Pubblica subito online
            </label>
            <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800">
              <input type="checkbox" checked={form.is_pinned} onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })} className="h-4 w-4 accent-petal-600" />
              Metti in evidenza nella Home
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer">Annulla</button>
            <button type="submit" className="rounded-xl bg-pitch-900 px-5 py-2 text-sm font-bold text-white hover:bg-pitch-800 cursor-pointer">
              Salva comunicato
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

import { useState, type FormEvent } from 'react';
import { ExternalLink, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useTournamentData } from '../../context/TournamentDataContext';
import { supabase } from '../../lib/supabase';
import { ErrorBanner } from '../../components/UI';
import { ModalDialog } from '../../components/ModalDialog';
import { toUpper } from '../../lib/format';
import { getPitchMapsUrl, normalizeMapsUrl } from '../../lib/maps';
import type { Category, Pitch } from '../../types';

const CATEGORY_FORMATS = ['CALCIO A 5', 'CALCIO A 11'] as const;

const EMPTY_CAT = {
  name: '',
  short_code: '',
  birth_years: '',
  format: 'CALCIO A 5',
  match_duration_min: 40,
  win_points: 3,
  draw_points: 1,
  loss_points: 0,
  yellow_cards_suspension: 2,
  max_teams: 12,
  sort_order: 1,
  is_active: true,
};

export function CategoriesPitchesTab({
  onChanged,
  notify,
}: {
  onChanged: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const { settings, categories, pitches } = useTournamentData();
  const [error, setError] = useState<string | null>(null);

  // Category modal
  const [catOpen, setCatOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catForm, setCatForm] = useState(EMPTY_CAT);

  // Pitch modal
  const [pitchOpen, setPitchOpen] = useState(false);
  const [pitchError, setPitchError] = useState<string | null>(null);
  const [editingPitch, setEditingPitch] = useState<Pitch | null>(null);
  const [pitchForm, setPitchForm] = useState({ name: '', surface: '', location: '', maps_url: '', notes: '' });

  function openNewCat() {
    setEditingCat(null);
    setCatForm({ ...EMPTY_CAT, sort_order: categories.length + 1 });
    setCatOpen(true);
  }

  function openEditCat(c: Category) {
    const currentFormat = toUpper(c.format.trim());
    setEditingCat(c);
    setCatForm({
      name: toUpper(c.name),
      short_code: toUpper(c.short_code),
      birth_years: toUpper(c.birth_years ?? ''),
      // Legacy formats (e.g. "9 vs 9") must be re-selected from the allowed list.
      format: (CATEGORY_FORMATS as readonly string[]).includes(currentFormat) ? currentFormat : '',
      match_duration_min: c.match_duration_min,
      win_points: c.win_points,
      draw_points: c.draw_points,
      loss_points: c.loss_points,
      yellow_cards_suspension: c.yellow_cards_suspension,
      max_teams: c.max_teams,
      sort_order: c.sort_order,
      is_active: c.is_active,
    });
    setCatOpen(true);
  }

  async function saveCategory(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const format = toUpper(catForm.format.trim());
    if (!(CATEGORY_FORMATS as readonly string[]).includes(format)) {
      setError('Seleziona un formato valido: CALCIO A 5 o CALCIO A 11.');
      return;
    }
    const payload = {
      name: toUpper(catForm.name.trim()),
      short_code: toUpper(catForm.short_code.trim()),
      birth_years: toUpper(catForm.birth_years.trim()) || null,
      format,
      match_duration_min: Number(catForm.match_duration_min),
      win_points: Number(catForm.win_points),
      draw_points: Number(catForm.draw_points),
      loss_points: Number(catForm.loss_points),
      yellow_cards_suspension: Number(catForm.yellow_cards_suspension),
      max_teams: Number(catForm.max_teams),
      sort_order: Number(catForm.sort_order),
      is_active: catForm.is_active,
    };

    const res = editingCat
      ? await supabase.from('categories').update(payload).eq('id', editingCat.id)
      : await supabase.from('categories').insert(payload);

    if (res.error) {
      setError(res.error.message);
      return;
    }
    setCatOpen(false);
    await onChanged();
    notify(editingCat ? 'Categoria aggiornata.' : 'Nuova categoria creata.');
  }

  async function deleteCategory(c: Category) {
    if (!window.confirm(`Eliminare la categoria "${c.name}" e i dati associati?`)) return;
    setError(null);
    const { error: delErr } = await supabase.from('categories').delete().eq('id', c.id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    await onChanged();
    notify('Categoria eliminata.');
  }

  function openNewPitch() {
    setEditingPitch(null);
    setPitchForm({ name: '', surface: 'ERBA SINTETICA', location: '', maps_url: '', notes: '' });
    setPitchError(null);
    setPitchOpen(true);
  }

  function openEditPitch(p: Pitch) {
    setEditingPitch(p);
    setPitchForm({
      name: toUpper(p.name),
      surface: toUpper(p.surface ?? ''),
      location: toUpper(p.location ?? ''),
      maps_url: p.maps_url ?? '',
      notes: toUpper(p.notes ?? ''),
    });
    setPitchError(null);
    setPitchOpen(true);
  }

  async function savePitch(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPitchError(null);
    const rawMapsUrl = pitchForm.maps_url.trim();
    const mapsUrl = rawMapsUrl ? normalizeMapsUrl(rawMapsUrl) : null;
    if (rawMapsUrl && !mapsUrl) {
      setPitchError('Inserisci un link Google Maps valido (es. https://maps.google.com/...).');
      return;
    }
    const payload = {
      name: toUpper(pitchForm.name.trim()),
      surface: toUpper(pitchForm.surface.trim()) || null,
      location: toUpper(pitchForm.location.trim()) || null,
      maps_url: mapsUrl,
      notes: toUpper(pitchForm.notes.trim()) || null,
    };
    const res = editingPitch
      ? await supabase.from('pitches').update(payload).eq('id', editingPitch.id)
      : await supabase.from('pitches').insert(payload);
    if (res.error) {
      setPitchError(res.error.message);
      return;
    }
    setPitchOpen(false);
    await onChanged();
    notify(editingPitch ? 'Campo aggiornato.' : 'Nuovo campo aggiunto.');
  }

  async function deletePitch(p: Pitch) {
    if (!window.confirm(`Eliminare il campo "${p.name}"?`)) return;
    setError(null);
    const { error: delErr } = await supabase.from('pitches').delete().eq('id', p.id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    await onChanged();
    notify('Campo eliminato.');
  }

  return (
    <div className="space-y-8">
      {error && <ErrorBanner message={error} />}

      {/* Categories */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Categorie giovanili</h2>
            <p className="text-xs text-slate-500">
              Imposta formato, durata, punteggi e soglia ammonizioni per squalifica.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewCat}
            className="inline-flex items-center gap-1.5 rounded-xl bg-pitch-900 px-4 py-2 text-xs font-bold text-white hover:bg-pitch-800 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nuova categoria
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded bg-pitch-100 px-2 py-0.5 text-xs font-extrabold text-pitch-900">
                    {c.short_code}
                  </span>
                  {!c.is_active && (
                    <span className="ml-2 rounded bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-600">
                      Disattiva
                    </span>
                  )}
                  <h3 className="mt-2 font-display text-base font-bold text-slate-900">{c.name}</h3>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    aria-label={`Modifica ${c.name}`}
                    onClick={() => openEditCat(c)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Elimina ${c.name}`}
                    onClick={() => void deleteCategory(c)}
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-600">
                <div>Annate: <strong>{c.birth_years ?? '—'}</strong></div>
                <div>Formato: <strong>{toUpper(c.format)}</strong></div>
                <div>Durata: <strong>{c.match_duration_min} min</strong></div>
                <div>Max squadre: <strong>{c.max_teams}</strong></div>
                <div>
                  Diffida:{' '}
                  <strong>
                    {c.yellow_cards_suspension > 0
                      ? `${c.yellow_cards_suspension} gialli`
                      : 'disattivata'}
                  </strong>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </section>

      {/* Pitches */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Campi da gioco</h2>
            <p className="text-xs text-slate-500">Utilizzati nel calendario e nella generazione automatica gare.</p>
          </div>
          <button
            type="button"
            onClick={openNewPitch}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-4 py-2 text-xs font-bold text-white hover:bg-slate-700 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nuovo campo
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {pitches.map((p) => {
            const mapsUrl = getPitchMapsUrl(p, settings?.location);
            return (
              <div key={p.id} className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <MapPin className="h-4 w-4 text-pitch-700" aria-hidden="true" />
                    {p.name}
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {p.surface ?? 'Superficie n/d'}
                    {p.location ? ` · ${p.location}` : ''}
                  </p>
                  {p.notes && <p className="mt-1 text-xs text-slate-500">{p.notes}</p>}
                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-pitch-50 px-2.5 py-1.5 text-xs font-bold text-pitch-900 ring-1 ring-pitch-200 hover:bg-pitch-100"
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {p.maps_url ? 'Apri in Google Maps' : 'Cerca su Google Maps'}
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    aria-label={`Modifica ${p.name}`}
                    onClick={() => openEditPitch(p)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Elimina ${p.name}`}
                    onClick={() => void deletePitch(p)}
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Category Modal */}
      <ModalDialog
        open={catOpen}
        onClose={() => setCatOpen(false)}
        title={editingCat ? 'Modifica categoria' : 'Nuova categoria'}
      >
        <form onSubmit={saveCategory} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="cat-name" className="field-label">Nome categoria *</label>
              <input id="cat-name" required className="field-input" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: toUpper(e.target.value) })} placeholder="Es. Esordienti 2014/15" />
            </div>
            <div>
              <label htmlFor="cat-code" className="field-label">Sigla *</label>
              <input id="cat-code" required maxLength={6} className="field-input uppercase" value={catForm.short_code} onChange={(e) => setCatForm({ ...catForm, short_code: toUpper(e.target.value) })} placeholder="ESO" />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="cat-years" className="field-label">Annate</label>
              <input id="cat-years" className="field-input" value={catForm.birth_years} onChange={(e) => setCatForm({ ...catForm, birth_years: toUpper(e.target.value) })} placeholder="2014-2015" />
            </div>
            <div>
              <label htmlFor="cat-fmt" className="field-label">Formato *</label>
              <select
                id="cat-fmt"
                required
                className="field-select"
                value={catForm.format}
                onChange={(e) => setCatForm({ ...catForm, format: e.target.value })}
              >
                <option value="" disabled>
                  Seleziona formato...
                </option>
                {CATEGORY_FORMATS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cat-dur" className="field-label">Durata (min) *</label>
              <input id="cat-dur" type="number" min={10} required className="field-input" value={catForm.match_duration_min} onChange={(e) => setCatForm({ ...catForm, match_duration_min: Number(e.target.value) })} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label htmlFor="cat-w" className="field-label">Pt Vittoria</label>
              <input id="cat-w" type="number" className="field-input" value={catForm.win_points} onChange={(e) => setCatForm({ ...catForm, win_points: Number(e.target.value) })} />
            </div>
            <div>
              <label htmlFor="cat-d" className="field-label">Pt Pareggio</label>
              <input id="cat-d" type="number" className="field-input" value={catForm.draw_points} onChange={(e) => setCatForm({ ...catForm, draw_points: Number(e.target.value) })} />
            </div>
            <div>
              <label htmlFor="cat-l" className="field-label">Pt Sconfitta</label>
              <input id="cat-l" type="number" className="field-input" value={catForm.loss_points} onChange={(e) => setCatForm({ ...catForm, loss_points: Number(e.target.value) })} />
            </div>
            <div>
              <label htmlFor="cat-yc" className="field-label">Squal. ogni N gialli</label>
              <input
                id="cat-yc"
                type="number"
                min={0}
                className="field-input"
                aria-describedby="cat-yc-hint"
                value={catForm.yellow_cards_suspension}
                onChange={(e) =>
                  setCatForm({ ...catForm, yellow_cards_suspension: Number(e.target.value) })
                }
              />
              <p id="cat-yc-hint" className="mt-1 text-xs text-slate-500">
                0 = nessuna squalifica automatica
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="cat-max" className="field-label">Max squadre</label>
              <input id="cat-max" type="number" min={2} className="field-input" value={catForm.max_teams} onChange={(e) => setCatForm({ ...catForm, max_teams: Number(e.target.value) })} />
            </div>
            <div>
              <label htmlFor="cat-ord" className="field-label">Ordine</label>
              <input id="cat-ord" type="number" className="field-input" value={catForm.sort_order} onChange={(e) => setCatForm({ ...catForm, sort_order: Number(e.target.value) })} />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800">
            <input type="checkbox" checked={catForm.is_active} onChange={(e) => setCatForm({ ...catForm, is_active: e.target.checked })} className="h-4 w-4 accent-pitch-800" />
            Categoria attiva e visibile pubblicamente
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCatOpen(false)} className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer">Annulla</button>
            <button type="submit" className="rounded-xl bg-pitch-900 px-5 py-2 text-sm font-bold text-white hover:bg-pitch-800 cursor-pointer">Salva</button>
          </div>
        </form>
      </ModalDialog>

      {/* Pitch Modal */}
      <ModalDialog
        open={pitchOpen}
        onClose={() => setPitchOpen(false)}
        title={editingPitch ? 'Modifica campo' : 'Nuovo campo da gioco'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={savePitch} className="space-y-4">
          {pitchError && <ErrorBanner message={pitchError} />}
          <div>
            <label htmlFor="p-name" className="field-label">Nome campo *</label>
            <input id="p-name" required className="field-input" value={pitchForm.name} onChange={(e) => setPitchForm({ ...pitchForm, name: toUpper(e.target.value) })} placeholder="Es. Campo 1 - Comunale A" />
          </div>
          <div>
            <label htmlFor="p-surf" className="field-label">Superficie</label>
            <input id="p-surf" className="field-input" value={pitchForm.surface} onChange={(e) => setPitchForm({ ...pitchForm, surface: toUpper(e.target.value) })} placeholder="Erba sintetica / Erba naturale" />
          </div>
          <div>
            <label htmlFor="p-loc" className="field-label">Indirizzo / Impianto</label>
            <input id="p-loc" className="field-input" value={pitchForm.location} onChange={(e) => setPitchForm({ ...pitchForm, location: toUpper(e.target.value) })} />
          </div>
          <div>
            <label htmlFor="p-maps" className="field-label">Link Google Maps</label>
            <input
              id="p-maps"
              type="text"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              data-normal-case="true"
              className="field-input"
              aria-describedby="p-maps-hint"
              value={pitchForm.maps_url}
              onChange={(e) => setPitchForm({ ...pitchForm, maps_url: e.target.value })}
              placeholder="https://maps.google.com/..."
            />
            <p id="p-maps-hint" className="mt-1 text-xs text-slate-500">
              Su Google Maps apri il campo, premi Condividi → Copia link e incollalo qui. Se vuoto, l’app userà una ricerca automatica per nome e indirizzo.
            </p>
            {normalizeMapsUrl(pitchForm.maps_url) && (
              <a
                href={normalizeMapsUrl(pitchForm.maps_url) ?? undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-pitch-800 hover:underline"
              >
                Verifica link su Google Maps
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
          <div>
            <label htmlFor="p-notes" className="field-label">Note</label>
            <textarea id="p-notes" className="field-textarea" value={pitchForm.notes} onChange={(e) => setPitchForm({ ...pitchForm, notes: toUpper(e.target.value) })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPitchOpen(false)} className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 cursor-pointer">Annulla</button>
            <button type="submit" className="rounded-xl bg-pitch-900 px-5 py-2 text-sm font-bold text-white hover:bg-pitch-800 cursor-pointer">Salva</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

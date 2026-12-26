import { useEffect, useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import { useTournamentData } from '../../context/TournamentDataContext';
import { supabase } from '../../lib/supabase';
import { toUpper } from '../../lib/format';
import { ErrorBanner } from '../../components/UI';

export function SettingsTab({
  onChanged,
  notify,
}: {
  onChanged: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const { settings } = useTournamentData();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    edition: '',
    location: '',
    dates_label: '',
    organizer: '',
    contact_email: '',
    contact_phone: '',
    registrations_open: true,
    hero_note: '',
    rules_summary: '',
  });

  useEffect(() => {
    if (!settings) return;
    setForm({
      name: toUpper(settings.name),
      edition: toUpper(settings.edition),
      location: toUpper(settings.location),
      dates_label: toUpper(settings.dates_label),
      organizer: toUpper(settings.organizer),
      contact_email: settings.contact_email,
      contact_phone: settings.contact_phone ?? '',
      registrations_open: settings.registrations_open,
      hero_note: toUpper(settings.hero_note ?? ''),
      rules_summary: toUpper(settings.rules_summary ?? ''),
    });
  }, [settings]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const { error: updErr } = await supabase
      .from('tournament_settings')
      .upsert({
        id: 1,
        name: toUpper(form.name.trim()),
        edition: toUpper(form.edition.trim()),
        location: toUpper(form.location.trim()),
        dates_label: toUpper(form.dates_label.trim()),
        organizer: toUpper(form.organizer.trim()),
        contact_email: form.contact_email.trim(),
        contact_phone: form.contact_phone.trim() || null,
        registrations_open: form.registrations_open,
        hero_note: toUpper(form.hero_note.trim()) || null,
        rules_summary: toUpper(form.rules_summary.trim()) || null,
      });
    setSaving(false);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    await onChanged();
    notify('Impostazioni del torneo salvate.');
  }

  return (
    <form onSubmit={handleSave} className="max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      {error && <ErrorBanner message={error} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="st-name" className="field-label">Nome torneo *</label>
          <input id="st-name" required className="field-input" value={form.name} onChange={(e) => setForm({ ...form, name: toUpper(e.target.value) })} />
        </div>
        <div>
          <label htmlFor="st-ed" className="field-label">Edizione *</label>
          <input id="st-ed" required className="field-input" value={form.edition} onChange={(e) => setForm({ ...form, edition: toUpper(e.target.value) })} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="st-loc" className="field-label">Luogo / Impianto *</label>
          <input id="st-loc" required className="field-input" value={form.location} onChange={(e) => setForm({ ...form, location: toUpper(e.target.value) })} />
        </div>
        <div>
          <label htmlFor="st-dates" className="field-label">Date manifestazione *</label>
          <input id="st-dates" required className="field-input" value={form.dates_label} onChange={(e) => setForm({ ...form, dates_label: toUpper(e.target.value) })} />
        </div>
      </div>

      <div>
        <label htmlFor="st-org" className="field-label">Ente / Società organizzatrice *</label>
        <input id="st-org" required className="field-input" value={form.organizer} onChange={(e) => setForm({ ...form, organizer: toUpper(e.target.value) })} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="st-email" className="field-label">Email contatti *</label>
          <input id="st-email" type="email" required className="field-input" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} />
        </div>
        <div>
          <label htmlFor="st-phone" className="field-label">Telefono contatti</label>
          <input id="st-phone" type="tel" className="field-input" value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} />
        </div>
      </div>

      <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-900">
        <input
          type="checkbox"
          checked={form.registrations_open}
          onChange={(e) => setForm({ ...form, registrations_open: e.target.checked })}
          className="h-5 w-5 accent-pitch-800"
        />
        <span>
          Accetta nuove richieste di iscrizione dal modulo pubblico
          <span className="block text-xs font-normal text-slate-500">
            Se disattivato, il modulo pubblico mostrerà un avviso di iscrizioni chiuse.
          </span>
        </span>
      </label>

      <div>
        <label htmlFor="st-hero" className="field-label">Sottotitolo Home</label>
        <textarea id="st-hero" className="field-textarea" value={form.hero_note} onChange={(e) => setForm({ ...form, hero_note: toUpper(e.target.value) })} />
      </div>

      <div>
        <label htmlFor="st-rules" className="field-label">Sintesi regolamento (mostrata in Home)</label>
        <textarea id="st-rules" className="field-textarea" value={form.rules_summary} onChange={(e) => setForm({ ...form, rules_summary: toUpper(e.target.value) })} />
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-pitch-900 px-6 py-3 text-sm font-bold text-white hover:bg-pitch-800 disabled:opacity-60 cursor-pointer"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          {saving ? 'Salvataggio...' : 'Salva impostazioni'}
        </button>
      </div>
    </form>
  );
}

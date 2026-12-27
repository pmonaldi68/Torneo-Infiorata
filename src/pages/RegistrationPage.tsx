import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ClipboardPen, Lock } from 'lucide-react';
import { useTournamentData } from '../context/TournamentDataContext';
import { ErrorBanner, LoadingState, PageHeader } from '../components/UI';
import { PitchLines } from '../components/PitchLines';
import { Reveal } from '../components/Reveal';
import { TeamLogoField } from '../components/TeamLogoField';
import { supabase } from '../lib/supabase';
import { getErrorMessage, isUniqueViolation } from '../lib/errors';
import { DEFAULT_LOCATION, REGISTRATION_FEE_NOTICE, toUpper } from '../lib/format';
import { uploadTeamLogo } from '../lib/teamLogo';
import { generateReferenceCode } from '../lib/tournament';

export function RegistrationPage() {
  const { settings, categories, teams, loading, error, refresh } = useTournamentData();
  const activeCategories = categories.filter((c) => c.is_active);

  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [clubName, setClubName] = useState('');
  const [city, setCity] = useState('');
  const [colors, setColors] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [playersCount, setPlayersCount] = useState('');
  const [notes, setNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    referenceCode: string;
    clubName: string;
    categoryNames: string[];
  } | null>(null);

  const selectedCategories = activeCategories.filter((c) => selectedCategoryIds.includes(c.id));

  function toggleCategory(id: string) {
    setSelectedCategoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (honeypot.trim() !== '') return; // bot guard

    setSubmitError(null);
    if (selectedCategories.length === 0) {
      setSubmitError('Seleziona almeno una categoria.');
      document.getElementById('reg-cat-0')?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const categoryIds = selectedCategories.map((c) => c.id);
      const rawPlayers = Number(playersCount);
      const parsedPlayers =
        playersCount.trim() !== '' && Number.isFinite(rawPlayers) ? rawPlayers : null;

      let logoUrl: string | null = null;
      if (logoFile) {
        try {
          logoUrl = await uploadTeamLogo(logoFile, 'registrations');
        } catch (uploadErr) {
          throw new Error(
            `Impossibile caricare il logo della squadra: ${getErrorMessage(
              uploadErr,
              'errore di caricamento.',
            )}`,
          );
        }
      }

      // Retry on rare reference-code collisions (unique constraint on reference_code).
      const MAX_ATTEMPTS = 5;
      let referenceCode = '';
      let lastError: unknown = null;
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        referenceCode = generateReferenceCode();
        // IMPORTANT: Use minimal return (no .select()) because anon cannot SELECT registrations (protects PII).
        const { error: insErr } = await supabase.from('registrations').insert({
          reference_code: referenceCode,
          category_id: categoryIds[0],
          category_ids: categoryIds,
          club_name: toUpper(clubName.trim()),
          city: toUpper(city.trim()),
          colors: toUpper(colors.trim()) || null,
          ...(logoUrl ? { logo_url: logoUrl } : {}),
          contact_name: toUpper(contactName.trim()),
          contact_email: contactEmail.trim(),
          contact_phone: contactPhone.trim(),
          players_count: parsedPlayers,
          notes: toUpper(notes.trim()) || null,
          status: 'pending',
          payment_status: 'unpaid',
          admin_notes: null,
        });
        if (!insErr) {
          lastError = null;
          break;
        }
        lastError = insErr;
        const isRefCodeCollision =
          isUniqueViolation(insErr) &&
          (insErr.message ?? '').toLowerCase().includes('reference_code');
        if (!isRefCodeCollision) break;
      }
      if (lastError) throw lastError;

      setReceipt({
        referenceCode,
        clubName: toUpper(clubName.trim()),
        categoryNames: selectedCategories.map((c) => toUpper(c.name)),
      });
      setSelectedCategoryIds([]);
      setClubName('');
      setCity('');
      setColors('');
      setLogoFile(null);
      setContactName('');
      setContactEmail('');
      setContactPhone('');
      setPlayersCount('');
      setNotes('');
    } catch (err) {
      const message = getErrorMessage(
        err,
        'Impossibile inviare la richiesta al momento. Riprova tra qualche minuto.',
      );
      const lower = message.toLowerCase();
      if (
        lower.includes('category_ids') ||
        lower.includes('team_name') ||
        (lower.includes('schema cache') && lower.includes('registrations'))
      ) {
        setSubmitError(
          'Il modulo è stato aggiornato per le iscrizioni multi-categoria: esegui la migration SQL su Supabase e riprova.',
        );
      } else {
        setSubmitError(message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading && activeCategories.length === 0) return <LoadingState />;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Partecipazione"
        title="Richiesta di iscrizione"
        description="Invia la domanda di partecipazione per la tua società, anche per più categorie insieme. Gli organizzatori confermeranno l'iscrizione dopo la verifica dei posti disponibili."
      />

      {error && <ErrorBanner message={error} onRetry={() => void refresh()} />}

      <Reveal
        key={
          settings && !settings.registrations_open ? 'closed' : receipt ? 'receipt' : 'form'
        }
        className="space-y-6"
      >
      {settings && !settings.registrations_open ? (
        <div className="relative flex flex-col items-center overflow-hidden rounded-2xl border border-petal-300 bg-petal-100/60 px-6 py-12 text-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -bottom-12 h-40 w-48 text-pitch-900/5"
          >
            <PitchLines className="h-full w-full" />
          </div>
          <Lock className="relative h-10 w-10 text-petal-700" aria-hidden="true" />
          <h2 className="relative mt-3 font-display text-xl font-bold text-pitch-950">
            Iscrizioni attualmente chiuse
          </h2>
          <p className="relative mt-2 max-w-md text-sm text-slate-700">
            Il termine per l&apos;invio di nuove richieste è al momento chiuso. Per informazioni
            urgente contatta la segreteria all&apos;indirizzo{' '}
            <span className="font-semibold">{settings.contact_email}</span>.
          </p>
        </div>
      ) : receipt ? (
        <div
          role="status"
          aria-live="polite"
          className="relative overflow-hidden rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm"
        >
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 via-pitch-600 to-petal-500"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -bottom-14 h-44 w-52 text-pitch-900/5"
          >
            <PitchLines className="h-full w-full" />
          </div>
          <div className="relative">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden="true" />
            <h2 className="mt-3 font-display text-2xl font-extrabold text-slate-900">
              Richiesta inviata con successo!
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              La domanda per la società <strong>{receipt.clubName}</strong> è stata registrata con
              stato <strong>In attesa di conferma</strong> per{' '}
              {receipt.categoryNames.length === 1 ? 'la categoria' : 'le categorie'}:
            </p>
            <ul className="mt-3 flex flex-wrap justify-center gap-2">
              {receipt.categoryNames.map((name) => (
                <li
                  key={name}
                  className="rounded-full bg-pitch-50 px-3 py-1 text-xs font-bold text-pitch-900 ring-1 ring-pitch-200"
                >
                  {name}
                </li>
              ))}
            </ul>
            <div className="mx-auto mt-5 max-w-xs rounded-xl bg-pitch-50 px-5 py-4 ring-1 ring-pitch-200">
              <div className="text-xs font-bold tracking-wider text-pitch-800 uppercase">
                Codice pratica
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold text-pitch-950 select-all">
                {receipt.referenceCode}
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Conserva questo codice per eventuali comunicazioni con la segreteria del torneo.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="rounded-xl bg-pitch-900 px-5 py-2.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-pitch-800 cursor-pointer"
              >
                Invia un&apos;altra richiesta
              </button>
              <Link
                to="/classifiche"
                className="rounded-xl bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-200"
              >
                Torna al torneo
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          aria-label="Modulo richiesta di iscrizione squadra"
          className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
        >
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-pitch-900 via-pitch-600 to-petal-500"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -bottom-16 h-56 w-64 text-pitch-900/5"
          >
            <PitchLines className="h-full w-full" />
          </div>
          <div className="relative space-y-6">
          {submitError && <ErrorBanner message={submitError} />}

          <div className="relative overflow-hidden rounded-xl border border-petal-300 bg-petal-100/60 p-4 text-pitch-950">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-4 -bottom-8 h-24 w-28 text-pitch-900/10"
            >
              <PitchLines className="h-full w-full" />
            </div>
            <p className="relative font-display text-sm font-bold">Quota di iscrizione</p>
            <p className="relative mt-1 text-xs leading-relaxed text-slate-700 sm:text-sm">
              {REGISTRATION_FEE_NOTICE}
            </p>
          </div>

          {/* Invisible anti-spam honeypot */}
          <div className="visually-hidden" aria-hidden="true">
            <label htmlFor="website-hp">Lascia vuoto</label>
            <input
              id="website-hp"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          <fieldset className="space-y-4">
            <legend className="font-display text-base font-bold text-slate-900">
              1. Categorie e dati società
            </legend>

            <div>
              <div id="reg-cat-label" className="field-label">
                Categorie <span aria-hidden="true" className="text-rose-600">*</span>
              </div>
              <p id="reg-cat-hint" className="text-xs text-slate-500">
                Puoi selezionare una o più categorie: la società verrà iscritta a tutte quelle
                scelte con un&apos;unica richiesta.
              </p>
              {activeCategories.length === 0 ? (
                <p className="mt-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600">
                  Nessuna categoria disponibile al momento.
                </p>
              ) : (
                <div
                  role="group"
                  aria-labelledby="reg-cat-label"
                  aria-describedby="reg-cat-hint"
                  className="mt-2 grid gap-2.5 sm:grid-cols-2"
                >
                  {activeCategories.map((c, index) => {
                    const confirmed = teams.filter((t) => t.category_id === c.id).length;
                    const checked = selectedCategoryIds.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        htmlFor={`reg-cat-${index}`}
                        className={`card-lift flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                          checked
                            ? 'border-pitch-600 bg-pitch-50 ring-1 ring-pitch-300'
                            : 'border-slate-200 bg-white hover:border-pitch-300'
                        }`}
                      >
                        <input
                          id={`reg-cat-${index}`}
                          name="category_ids"
                          type="checkbox"
                          value={c.id}
                          checked={checked}
                          onChange={() => toggleCategory(c.id)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-pitch-900"
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-bold text-slate-900">{c.name}</span>
                          <span className="mt-0.5 block text-xs text-slate-600">
                            Annate: {c.birth_years ?? 'aperte'} · {c.format} ·{' '}
                            {c.match_duration_min} min
                          </span>
                          <span
                            className={`mt-0.5 block text-xs font-semibold ${
                              confirmed >= c.max_teams ? 'text-petal-700' : 'text-slate-500'
                            }`}
                          >
                            {confirmed}/{c.max_teams} squadre confermate
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
              {selectedCategories.length > 0 && (
                <p className="mt-2 text-xs text-slate-600">
                  Selezionate:{' '}
                  <strong>{selectedCategories.map((c) => c.name).join(', ')}</strong>
                </p>
              )}
            </div>

            <div>
              <label htmlFor="reg-club" className="field-label">
                Società sportiva <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <input
                id="reg-club"
                name="club_name"
                type="text"
                required
                minLength={2}
                autoComplete="organization"
                placeholder="Es. ASD Cynthia Genzano"
                className="field-input"
                value={clubName}
                onChange={(e) => setClubName(toUpper(e.target.value))}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <label htmlFor="reg-city" className="field-label">
                  Città / Provincia <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <input
                  id="reg-city"
                  name="city"
                  type="text"
                  required
                  minLength={2}
                  autoComplete="address-level2"
                  placeholder={`Es. ${DEFAULT_LOCATION}`}
                  className="field-input"
                  value={city}
                  onChange={(e) => setCity(toUpper(e.target.value))}
                />
              </div>

              <div>
                <label htmlFor="reg-colors" className="field-label">
                  Colori sociali
                </label>
                <input
                  id="reg-colors"
                  name="colors"
                  type="text"
                  placeholder="Es. Bianco-Azzurro"
                  className="field-input"
                  value={colors}
                  onChange={(e) => setColors(toUpper(e.target.value))}
                />
              </div>

              <div>
                <label htmlFor="reg-players" className="field-label">
                  N° indicativo atleti per squadra
                </label>
                <input
                  id="reg-players"
                  name="players_count"
                  type="number"
                  inputMode="numeric"
                  min={5}
                  max={40}
                  placeholder="Es. 16"
                  className="field-input"
                  value={playersCount}
                  onChange={(e) => setPlayersCount(e.target.value)}
                />
              </div>
            </div>

            <TeamLogoField
              id="reg-logo"
              file={logoFile}
              removedExisting={false}
              onChangeFile={setLogoFile}
              onRemove={() => setLogoFile(null)}
              disabled={submitting}
            />
          </fieldset>

          <fieldset className="space-y-4 border-t border-slate-100 pt-5">
            <legend className="font-display text-base font-bold text-slate-900">
              2. Referente della società
            </legend>
            <p className="text-xs text-slate-500">
              I recapiti email e telefono saranno visibili esclusivamente agli organizzatori
              e non saranno pubblicati online.
            </p>

            <div>
              <label htmlFor="reg-contact" className="field-label">
                Nome e cognome referente <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <input
                id="reg-contact"
                name="contact_name"
                type="text"
                required
                minLength={2}
                autoComplete="name"
                className="field-input"
                value={contactName}
                onChange={(e) => setContactName(toUpper(e.target.value))}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-email" className="field-label">
                  Email <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <input
                  id="reg-email"
                  name="contact_email"
                  type="email"
                  required
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="segreteria@societa.it"
                  className="field-input"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="reg-phone" className="field-label">
                  Telefono / WhatsApp <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <input
                  id="reg-phone"
                  name="contact_phone"
                  type="tel"
                  required
                  minLength={6}
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="333 1234567"
                  className="field-input"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-notes" className="field-label">
                Note o esigenze particolari
              </label>
              <textarea
                id="reg-notes"
                name="notes"
                className="field-textarea"
                placeholder="Es. orari preferiti, presenza di più squadre della stessa società, pullman..."
                value={notes}
                onChange={(e) => setNotes(toUpper(e.target.value))}
              />
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <span className="text-xs text-slate-500">
              I campi contrassegnati con <span className="text-rose-600">*</span> sono obbligatori.
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-pitch-900 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-pitch-800 disabled:opacity-60 cursor-pointer"
            >
              <ClipboardPen className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'Invio in corso...' : 'Invia richiesta di iscrizione'}
            </button>
          </div>
          </div>
        </form>
      )}
      </Reveal>
    </div>
  );
}

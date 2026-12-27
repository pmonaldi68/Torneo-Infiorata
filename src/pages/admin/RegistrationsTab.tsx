import { useMemo, useState } from 'react';
import { Check, CheckCircle2, Clock, Copy, Mail, Phone, Trash2, XCircle } from 'lucide-react';
import { useTournamentData } from '../../context/TournamentDataContext';
import { supabase } from '../../lib/supabase';
import { getErrorMessage, isUniqueViolation } from '../../lib/errors';
import { Badge, EmptyState, ErrorBanner } from '../../components/UI';
import { ExportButtons } from '../../components/ExportButtons';
import { ModalDialog } from '../../components/ModalDialog';
import { TeamLogo } from '../../components/TeamLogo';
import { buildConfirmationEmail } from '../../lib/confirmationEmail';
import { buildRegistrationsExport } from '../../lib/export';
import {
  getRegistrationCategoryIds,
  getRegistrationCategoryNames,
} from '../../lib/registrations';
import {
  formatDate,
  PAYMENT_STATUS_META,
  REGISTRATION_STATUS_META,
  toUpper,
} from '../../lib/format';
import type { PaymentStatus, Registration, RegistrationStatus } from '../../types';

export function RegistrationsTab({
  registrations,
  onChanged,
  notify,
}: {
  registrations: Registration[];
  onChanged: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const { settings, categories, teams, categoryMap } = useTournamentData();
  const [statusFilter, setStatusFilter] = useState<'all' | RegistrationStatus>('all');
  const [catFilter, setCatFilter] = useState('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Registration | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('unpaid');
  const [emailTarget, setEmailTarget] = useState<Registration | null>(null);
  const [copiedField, setCopiedField] = useState<'subject' | 'body' | null>(null);

  const confirmationEmail = useMemo(
    () =>
      emailTarget
        ? buildConfirmationEmail(emailTarget, categoryMap, settings)
        : null,
    [emailTarget, categoryMap, settings],
  );

  async function copyConfirmationField(field: 'subject' | 'body', text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      notify(field === 'subject' ? 'Oggetto email copiato.' : 'Testo email copiato.');
    } catch {
      setError('Impossibile copiare negli appunti: seleziona il testo e copialo manualmente.');
    }
  }

  const filtered = useMemo(
    () =>
      registrations.filter(
        (r) =>
          (statusFilter === 'all' || r.status === statusFilter) &&
          (catFilter === 'all' || getRegistrationCategoryIds(r).includes(catFilter)),
      ),
    [registrations, statusFilter, catFilter],
  );

  // Per ogni richiesta, categorie per cui esiste già una squadra creata dalla conferma.
  const teamCategoriesByRegId = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const t of teams) {
      if (!t.registration_id) continue;
      const set = map.get(t.registration_id) ?? new Set<string>();
      set.add(t.category_id);
      map.set(t.registration_id, set);
    }
    return map;
  }, [teams]);

  async function confirmAndCreateTeam(reg: Registration) {
    setBusyId(reg.id);
    setError(null);
    let created = 0;
    try {
      const categoryIds = getRegistrationCategoryIds(reg);
      if (categoryIds.length === 0) {
        throw new Error('La richiesta non contiene categorie valide.');
      }

      const existingCategories = teamCategoriesByRegId.get(reg.id) ?? new Set<string>();
      const missingCategories = categoryIds.filter((id) => !existingCategories.has(id));

      // Crea prima le squadre mancanti (una per categoria), poi conferma la richiesta:
      // in caso di errore parziale un nuovo clic completa solo quelle mancanti.
      for (const categoryId of missingCategories) {
        const { error: teamErr } = await supabase.from('teams').insert({
          category_id: categoryId,
          registration_id: reg.id,
          name: reg.club_name,
          club_name: reg.club_name,
          city: reg.city,
          colors: reg.colors,
          ...(reg.logo_url ? { logo_url: reg.logo_url } : {}),
        });
        if (teamErr) {
          const msg = (teamErr.message ?? '').toLowerCase();
          if (isUniqueViolation(teamErr) || msg.includes('duplicate')) continue;
          throw teamErr;
        }
        created += 1;
      }

      const { error: updErr } = await supabase
        .from('registrations')
        .update({ status: 'confirmed' })
        .eq('id', reg.id);
      if (updErr) throw updErr;

      await onChanged();
      notify(
        created > 0
          ? `Iscrizione confermata: ${created} ${created === 1 ? 'squadra creata' : 'squadre create'} per "${reg.club_name}".`
          : `Iscrizione di "${reg.club_name}" confermata.`,
      );
    } catch (err) {
      if (created > 0) await onChanged();
      setError(getErrorMessage(err, 'Errore durante la conferma.'));
    } finally {
      setBusyId(null);
    }
  }

  async function updateStatus(reg: Registration, nextStatus: RegistrationStatus) {
    setBusyId(reg.id);
    setError(null);
    try {
      const { error: updErr } = await supabase
        .from('registrations')
        .update({ status: nextStatus })
        .eq('id', reg.id);
      if (updErr) throw updErr;
      await onChanged();
      notify(`Stato aggiornato a "${REGISTRATION_STATUS_META[nextStatus].label}".`);
    } catch (err) {
      setError(getErrorMessage(err, 'Errore aggiornamento stato.'));
    } finally {
      setBusyId(null);
    }
  }

  async function saveDetails() {
    if (!editing) return;
    setBusyId(editing.id);
    setError(null);
    try {
      const { error: updErr } = await supabase
        .from('registrations')
        .update({
          payment_status: paymentStatus,
          admin_notes: toUpper(adminNotes.trim()) || null,
        })
        .eq('id', editing.id);
      if (updErr) throw updErr;
      setEditing(null);
      await onChanged();
      notify('Dettagli richiesta aggiornati.');
    } catch (err) {
      setError(getErrorMessage(err, 'Errore salvataggio dettagli.'));
    } finally {
      setBusyId(null);
    }
  }

  async function deleteRegistration(reg: Registration) {
    const createdCategories = teamCategoriesByRegId.get(reg.id) ?? new Set<string>();
    const linkedTeams = getRegistrationCategoryIds(reg).filter((id) =>
      createdCategories.has(id),
    ).length;
    const message =
      linkedTeams > 0
        ? `Eliminare la richiesta di "${reg.club_name}" (${reg.reference_code})? Le ${linkedTeams} ${linkedTeams === 1 ? 'squadra già creata resterà' : 'squadre già create resteranno'} nell'elenco squadre.`
        : `Eliminare la richiesta di "${reg.club_name}" (${reg.reference_code})?`;
    if (!window.confirm(message)) {
      return;
    }
    setBusyId(reg.id);
    setError(null);
    try {
      const { error: delErr } = await supabase.from('registrations').delete().eq('id', reg.id);
      if (delErr) throw delErr;
      await onChanged();
      notify('Richiesta eliminata.');
    } catch (err) {
      setError(getErrorMessage(err, 'Errore eliminazione.'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} />}

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
        <div>
          <label htmlFor="adm-reg-status" className="field-label">
            Stato richiesta
          </label>
          <select
            id="adm-reg-status"
            className="field-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | RegistrationStatus)}
          >
            <option value="all">Tutte ({registrations.length})</option>
            {(Object.keys(REGISTRATION_STATUS_META) as RegistrationStatus[]).map((st) => (
              <option key={st} value={st}>
                {REGISTRATION_STATUS_META[st].label} (
                {registrations.filter((r) => r.status === st).length})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="adm-reg-cat" className="field-label">
            Categoria
          </label>
          <select
            id="adm-reg-cat"
            className="field-select"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
          >
            <option value="all">Tutte le categorie</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <ExportButtons
          compact
          getData={() => buildRegistrationsExport(filtered, categoryMap)}
          notify={notify}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Clock className="h-6 w-6" aria-hidden="true" />}
          title="Nessuna richiesta trovata"
          description="Le richieste inviate dal modulo pubblico appariranno automaticamente qui."
        />
      ) : (
        <div className="grid gap-4">
          {filtered.map((reg) => {
            const catIds = getRegistrationCategoryIds(reg);
            const teamCatIds = teamCategoriesByRegId.get(reg.id) ?? new Set<string>();
            const teamsCreatedCount = catIds.filter((id) => teamCatIds.has(id)).length;
            const allTeamsExist = catIds.length > 0 && teamsCreatedCount === catIds.length;
            const isBusy = busyId === reg.id;
            return (
              <article
                key={reg.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
                        {reg.reference_code}
                      </span>
                      <Badge className={REGISTRATION_STATUS_META[reg.status].className}>
                        {REGISTRATION_STATUS_META[reg.status].label}
                      </Badge>
                      <Badge className={PAYMENT_STATUS_META[reg.payment_status].className}>
                        {PAYMENT_STATUS_META[reg.payment_status].label}
                      </Badge>
                      {catIds.map((id) => {
                        const cat = categoryMap.get(id);
                        return (
                          <Badge
                            key={id}
                            className="border-pitch-200 bg-pitch-50 text-pitch-900"
                          >
                            {cat?.name ?? 'Categoria rimossa'}
                          </Badge>
                        );
                      })}
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <TeamLogo
                        url={reg.logo_url}
                        alt={`Logo ${reg.club_name}`}
                        className="h-12 w-12 rounded-xl border border-slate-200 bg-white p-1"
                      />
                      <div>
                        <h3 className="font-display text-lg font-bold text-slate-900">
                          {reg.club_name}
                        </h3>
                        <p className="text-sm text-slate-600">
                          {reg.city}
                          {reg.colors ? ` · ${reg.colors}` : ''}
                          {reg.players_count ? ` · ~${reg.players_count} atleti` : ''}
                        </p>
                      </div>
                    </div>
                  </div>
                  <span className="text-xs text-slate-500">
                    Inviata il {formatDate(reg.created_at)}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-700">
                  <span className="font-semibold">Referente: {reg.contact_name}</span>
                  <a
                    href={`mailto:${reg.contact_email}`}
                    className="inline-flex items-center gap-1 text-pitch-800 hover:underline"
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    {reg.contact_email}
                  </a>
                  <a
                    href={`tel:${reg.contact_phone}`}
                    className="inline-flex items-center gap-1 text-pitch-800 hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    {reg.contact_phone}
                  </a>
                </div>

                {reg.notes && (
                  <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    <strong>Note società:</strong> {reg.notes}
                  </p>
                )}
                {reg.admin_notes && (
                  <p className="mt-2 rounded-lg bg-petal-100/60 px-3 py-2 text-xs text-pitch-950 ring-1 ring-petal-200">
                    <strong>Note interne:</strong> {reg.admin_notes}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  {(reg.status !== 'confirmed' || !allTeamsExist) && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void confirmAndCreateTeam(reg)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-60 cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {reg.status !== 'confirmed'
                        ? 'Conferma e crea squadre'
                        : 'Crea squadre mancanti'}
                    </button>
                  )}
                  {reg.status === 'confirmed' && allTeamsExist && (
                    <span className="text-xs font-semibold text-emerald-700">
                      ✓ {teamsCreatedCount === 1 ? 'Squadra presente' : 'Squadre presenti'} in
                      elenco ({teamsCreatedCount}/{catIds.length})
                    </span>
                  )}
                  {reg.status === 'confirmed' && !allTeamsExist && teamsCreatedCount > 0 && (
                    <span className="text-xs font-semibold text-amber-700">
                      Squadre create: {teamsCreatedCount}/{catIds.length}
                    </span>
                  )}
                  {reg.status === 'confirmed' && allTeamsExist && (
                    <button
                      type="button"
                      onClick={() => {
                        setEmailTarget(reg);
                        setCopiedField(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-pitch-50 px-3 py-2 text-xs font-bold text-pitch-900 ring-1 ring-pitch-200 hover:bg-pitch-100 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Prepara email di conferma
                    </button>
                  )}
                  {reg.status !== 'waitlist' && reg.status !== 'confirmed' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void updateStatus(reg, 'waitlist')}
                      className="rounded-xl bg-pitch-100 px-3 py-2 text-xs font-bold text-pitch-900 hover:bg-pitch-200 cursor-pointer"
                    >
                      Lista d&apos;attesa
                    </button>
                  )}
                  {reg.status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void updateStatus(reg, 'rejected')}
                      className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100 cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Rifiuta
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(reg);
                      setPaymentStatus(reg.payment_status);
                      setAdminNotes(reg.admin_notes ?? '');
                    }}
                    className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-200 cursor-pointer"
                  >
                    Pagamento / Note
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void deleteRegistration(reg)}
                    aria-label={`Elimina richiesta ${reg.club_name}`}
                    className="ml-auto inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ModalDialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Gestisci pratica ${editing.reference_code}` : 'Dettagli richiesta'}
        maxWidthClass="max-w-lg"
      >
        {editing && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Società: <strong>{editing.club_name}</strong> ({editing.city})
            </p>
            <p className="text-xs text-slate-500">
              Categorie:{' '}
              <strong>{getRegistrationCategoryNames(editing, categoryMap).join(', ') || '—'}</strong>
            </p>
            <div>
              <label htmlFor="edit-pay" className="field-label">
                Stato pagamento quota
              </label>
              <select
                id="edit-pay"
                className="field-select"
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
              >
                <option value="unpaid">Da saldare</option>
                <option value="partial">Acconto versato</option>
                <option value="paid">Pagata interamente</option>
              </select>
            </div>
            <div>
              <label htmlFor="edit-adm-notes" className="field-label">
                Note interne organizzatore
              </label>
              <textarea
                id="edit-adm-notes"
                className="field-textarea"
                value={adminNotes}
                onChange={(e) => setAdminNotes(toUpper(e.target.value))}
                placeholder="Es. bonifico ricevuto il..., attesa lista atleti..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={() => void saveDetails()}
                className="rounded-xl bg-pitch-900 px-5 py-2 text-sm font-bold text-white hover:bg-pitch-800 cursor-pointer"
              >
                Salva
              </button>
            </div>
          </div>
        )}
      </ModalDialog>

      <ModalDialog
        open={Boolean(emailTarget)}
        onClose={() => {
          setEmailTarget(null);
          setCopiedField(null);
        }}
        title={
          emailTarget ? `Email di conferma — ${emailTarget.club_name}` : 'Email di conferma'
        }
        maxWidthClass="max-w-2xl"
      >
        {emailTarget && confirmationEmail && (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
              <strong>Destinatario:</strong> {emailTarget.contact_name} —{' '}
              <a
                href={`mailto:${emailTarget.contact_email}`}
                className="font-semibold text-pitch-800 hover:underline"
              >
                {emailTarget.contact_email}
              </a>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label htmlFor="confirm-subject" className="field-label mb-0">
                  Oggetto
                </label>
                <button
                  type="button"
                  onClick={() =>
                    void copyConfirmationField('subject', confirmationEmail.subject)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-pitch-50 px-2.5 py-1.5 text-xs font-bold text-pitch-900 ring-1 ring-pitch-200 hover:bg-pitch-100 cursor-pointer"
                >
                  {copiedField === 'subject' ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedField === 'subject' ? 'Copiato' : 'Copia oggetto'}
                </button>
              </div>
              <input
                id="confirm-subject"
                readOnly
                value={confirmationEmail.subject}
                onFocus={(e) => e.currentTarget.select()}
                className="field-input bg-slate-50"
                style={{ textTransform: 'none' }}
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label htmlFor="confirm-body" className="field-label mb-0">
                  Testo email
                </label>
                <button
                  type="button"
                  onClick={() => void copyConfirmationField('body', confirmationEmail.body)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-pitch-50 px-2.5 py-1.5 text-xs font-bold text-pitch-900 ring-1 ring-pitch-200 hover:bg-pitch-100 cursor-pointer"
                >
                  {copiedField === 'body' ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedField === 'body' ? 'Copiato' : 'Copia testo'}
                </button>
              </div>
              <textarea
                id="confirm-body"
                readOnly
                rows={16}
                value={confirmationEmail.body}
                onFocus={(e) => e.currentTarget.select()}
                className="field-textarea bg-slate-50 text-sm leading-relaxed"
                style={{ textTransform: 'none' }}
              />
            </div>

            <p className="text-xs text-slate-500">
              L&apos;app non invia l&apos;email automaticamente: incolla oggetto e testo nel tuo
              client di posta e invia a {emailTarget.contact_email}.
            </p>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}

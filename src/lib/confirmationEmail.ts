import type { Category, Registration, TournamentSettings } from '../types';
import {
  DEFAULT_LOCATION,
  DEFAULT_ORGANIZER,
  REGISTRATION_FEE_NOTICE,
} from './format';
import { getRegistrationCategoryIds } from './registrations';

export interface ConfirmationEmail {
  subject: string;
  body: string;
}

type ConfirmationRegistration = Pick<
  Registration,
  'reference_code' | 'club_name' | 'city' | 'contact_name' | 'category_id' | 'category_ids'
>;

/**
 * Builds a ready-to-paste confirmation email (subject + plain text body) for a confirmed
 * registration. The email is copied manually and sent from an external mail client.
 */
export function buildConfirmationEmail(
  reg: ConfirmationRegistration,
  categoryMap: Map<string, Category>,
  settings: TournamentSettings | null,
): ConfirmationEmail {
  const tournamentName = settings?.name?.trim() || "Torneo dell'Infiorata";
  const edition = settings?.edition?.trim();
  const location = settings?.location?.trim() || DEFAULT_LOCATION;
  const organizer = settings?.organizer?.trim() || DEFAULT_ORGANIZER;
  const dates = settings?.dates_label?.trim();
  const contactEmail = settings?.contact_email?.trim();
  const contactPhone = settings?.contact_phone?.trim();

  const categoryLines = getRegistrationCategoryIds(reg).map((id) => {
    const cat = categoryMap.get(id);
    if (!cat) return '- Categoria non più disponibile';
    const details = [cat.birth_years?.trim(), cat.format?.trim()].filter(Boolean).join(' · ');
    return `- ${cat.name}${details ? ` (${details})` : ''} — squadra: ${reg.club_name}`;
  });

  const subject = `Conferma iscrizione ${tournamentName}${edition ? ` ${edition}` : ''} — ${reg.club_name}`;
  const contactLine = [contactEmail, contactPhone].filter(Boolean).join(' / ');

  const lines = [
    `Gentile ${reg.contact_name},`,
    '',
    `confermiamo l'iscrizione della società ${reg.club_name} al ${tournamentName}${edition ? ` (${edition})` : ''}.`,
    '',
    'Riepilogo iscrizione:',
    `- Codice pratica: ${reg.reference_code}`,
    `- Società: ${reg.club_name}`,
    `- Città: ${reg.city}`,
    '- Categorie confermate:',
    ...categoryLines.map((line) => `  ${line}`),
    dates ? `- Date: ${dates}` : null,
    `- Località: ${location}`,
    `- Organizzazione: ${organizer}`,
    '',
    'Quota di iscrizione:',
    REGISTRATION_FEE_NOTICE,
    '',
    contactLine
      ? `Per qualsiasi informazione è possibile rispondere a questa email oppure contattare ${contactLine}.`
      : 'Per qualsiasi informazione è possibile rispondere a questa email.',
    '',
    'Cordiali saluti,',
    organizer,
  ].filter((line): line is string => line !== null);

  return { subject, body: lines.join('\n') };
}

import { supabase } from './supabase';

export const TEAM_LOGO_BUCKET = 'team-logos';
export const TEAM_LOGO_MAX_BYTES = 2 * 1024 * 1024;
export const TEAM_LOGO_ACCEPT = 'image/png,image/jpeg,image/webp';

const MIME_EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

/** Validates a logo file selected in the registration form or admin panel. */
export function validateTeamLogoFile(file: File): string | null {
  if (!MIME_EXTENSIONS[file.type]) {
    return 'Formato logo non supportato: carica un file PNG, JPG o WEBP.';
  }
  if (file.size > TEAM_LOGO_MAX_BYTES) {
    return 'Il logo non può superare 2 MB.';
  }
  return null;
}

/** Uploads a team logo to the public Supabase Storage bucket and returns its public URL. */
export async function uploadTeamLogo(
  file: File,
  folder: 'registrations' | 'teams',
): Promise<string> {
  const validationError = validateTeamLogoFile(file);
  if (validationError) throw new Error(validationError);

  const extension = MIME_EXTENSIONS[file.type];
  const path = `${folder}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(TEAM_LOGO_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type,
  });
  if (error) throw error;

  const { data } = supabase.storage.from(TEAM_LOGO_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

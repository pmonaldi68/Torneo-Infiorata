import type { Pitch } from '../types';

/** Accepts a pasted Google Maps URL (with or without scheme) and returns a clean http(s) URL. */
export function normalizeMapsUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function buildMapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/**
 * Returns the configured Google Maps link for a pitch, or a Google Maps search fallback
 * based on pitch name/address and tournament location so users can always find the venue.
 */
export function getPitchMapsUrl(
  pitch: Pick<Pitch, 'name' | 'location' | 'maps_url'> | null | undefined,
  fallbackLocation?: string | null,
): string | null {
  if (!pitch) return null;
  const explicit = pitch.maps_url ? normalizeMapsUrl(pitch.maps_url) : null;
  if (explicit) return explicit;
  const query = [pitch.name, pitch.location, fallbackLocation]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(', ');
  return query ? buildMapsSearchUrl(query) : null;
}

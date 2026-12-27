export interface RegulationLinks {
  docId: string;
  /** Link per aprire il documento in Google Docs. */
  openUrl: string;
  /** Link diretto per scaricare il documento in PDF. */
  pdfUrl: string;
  /** Link di anteprima incorporabile. */
  previewUrl: string;
}

const GOOGLE_DOC_ID = /^[a-zA-Z0-9_-]+$/;

/**
 * Estrae l'ID di un documento Google Docs da un link di condivisione.
 * Supporta i formati più comuni:
 *  - https://docs.google.com/document/d/{ID}/edit?usp=sharing
 *  - https://docs.google.com/document/u/0/d/{ID}/edit
 *  - https://docs.google.com/open?id={ID}
 * Restituisce null se il link non è un documento Google Docs valido.
 */
export function extractGoogleDocId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (host !== 'docs.google.com') return null;

  const pathMatch = url.pathname.match(/\/document\/(?:u\/\d+\/)?d\/([^/]+)/);
  if (pathMatch) {
    const id = pathMatch[1];
    // "d/e/..." è il formato "Pubblica sul web": non consente l'export PDF diretto.
    if (id === 'e' || !GOOGLE_DOC_ID.test(id)) return null;
    return id;
  }

  if (url.pathname.includes('/open')) {
    const id = url.searchParams.get('id');
    if (id && GOOGLE_DOC_ID.test(id)) return id;
  }

  return null;
}

/** Normalizza un link Google Docs nel formato canonico di modifica; null se non valido. */
export function normalizeRegulationUrl(raw: string): string | null {
  const docId = extractGoogleDocId(raw);
  return docId ? `https://docs.google.com/document/d/${docId}/edit` : null;
}

/**
 * Restituisce i link pronti all'uso (apertura, download PDF, anteprima) per il regolamento
 * di una categoria. Restituisce null se il link non è configurato o non è un Google Docs valido.
 */
export function getRegulationLinks(raw: string | null | undefined): RegulationLinks | null {
  if (!raw) return null;
  const docId = extractGoogleDocId(raw);
  if (!docId) return null;
  return {
    docId,
    openUrl: `https://docs.google.com/document/d/${docId}/edit`,
    pdfUrl: `https://docs.google.com/document/d/${docId}/export?format=pdf`,
    previewUrl: `https://docs.google.com/document/d/${docId}/preview`,
  };
}

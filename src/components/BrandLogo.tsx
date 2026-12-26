/**
 * Club crest (Cynthia 1920) served from the public folder.
 * The URL is built from Vite BASE_URL so it works on GitHub Pages subpaths.
 */
export const LOGO_URL = `${import.meta.env.BASE_URL}logo-cynthia.png`;

export function BrandLogo({ className = '', alt = 'Stemma Cynthia 1920' }: { className?: string; alt?: string }) {
  return <img src={LOGO_URL} alt={alt} className={className} />;
}

import { useEffect, useState } from 'react';

/** Renders a team logo image when present, hiding it gracefully if it fails to load. */
export function TeamLogo({
  url,
  alt = '',
  className = 'h-8 w-8',
}: {
  url?: string | null;
  alt?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  if (!url || failed) return null;

  return (
    <img
      src={url}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`shrink-0 object-contain ${className}`}
    />
  );
}

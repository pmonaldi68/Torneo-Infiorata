import type { Category, Registration } from '../types';

type RegistrationCategories = Pick<Registration, 'category_id' | 'category_ids'>;

/** Restituisce tutte le categorie della richiesta (multi-categoria con fallback per dati legacy). */
export function getRegistrationCategoryIds(reg: RegistrationCategories): string[] {
  const fromArray = Array.isArray(reg.category_ids)
    ? reg.category_ids.filter((id): id is string => typeof id === 'string' && id.length > 0)
    : [];
  if (fromArray.length > 0) return Array.from(new Set(fromArray));
  return reg.category_id ? [reg.category_id] : [];
}

export function getRegistrationCategoryNames(
  reg: RegistrationCategories,
  categoryMap: Map<string, Category>,
): string[] {
  return getRegistrationCategoryIds(reg).map(
    (id) => categoryMap.get(id)?.name ?? 'Categoria rimossa',
  );
}

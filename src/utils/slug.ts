import { Language, Tour } from '../types';

const GEORGIAN_MAP: Record<string, string> = {
  ა: 'a', ბ: 'b', გ: 'g', დ: 'd', ე: 'e', ვ: 'v', ზ: 'z', თ: 't',
  ი: 'i', კ: 'k', ლ: 'l', მ: 'm', ნ: 'n', ო: 'o', პ: 'p', ჟ: 'zh',
  რ: 'r', ს: 's', ტ: 't', უ: 'u', ფ: 'p', ქ: 'k', ღ: 'gh', ყ: 'q',
  შ: 'sh', ჩ: 'ch', ც: 'ts', ძ: 'dz', წ: 'ts', ჭ: 'ch', ხ: 'kh', ჯ: 'j',
  ჰ: 'h'
};

export function slugify(input: string): string {
  if (!input) return '';
  const transliterated = Array.from(input.trim().toLowerCase())
    .map((ch) => GEORGIAN_MAP[ch] ?? ch)
    .join('');

  return transliterated
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

export function getTourSlug(tour: Pick<Tour, 'id' | 'slug' | 'titleEn' | 'title'>): string {
  if (tour.slug && tour.slug.trim()) {
    const cleaned = slugify(tour.slug);
    if (cleaned) return cleaned;
  }
  const fromTitle = slugify(tour.titleEn || tour.title || '');
  return fromTitle || tour.id;
}

export function ensureUniqueTourSlug(
  tour: Pick<Tour, 'id' | 'slug' | 'titleEn' | 'title'>,
  existingTours: Tour[]
): string {
  const base = getTourSlug(tour);
  const taken = new Set(
    existingTours
      .filter((t) => t.id !== tour.id)
      .map((t) => getTourSlug(t))
  );
  if (!taken.has(base)) return base;
  let counter = 2;
  while (taken.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

export function findTourBySlugOrId(tours: Tour[], slugOrId: string): Tour | undefined {
  if (!slugOrId) return undefined;
  const normalized = decodeURIComponent(slugOrId).trim().toLowerCase();
  return tours.find((t) => {
    if (!t) return false;
    const computedSlug = getTourSlug(t).toLowerCase();
    return (
      computedSlug === normalized ||
      (t.slug && t.slug.toLowerCase() === normalized) ||
      t.id.toLowerCase() === normalized
    );
  });
}

export function buildHomePath(lang: Language): string {
  return lang === 'ka' ? '/ka/' : '/en/';
}

export function buildTourPath(
  tour: Pick<Tour, 'id' | 'slug' | 'titleEn' | 'title'>,
  lang: Language
): string {
  const slug = getTourSlug(tour);
  const prefix = lang === 'ka' ? '/ka' : '/en';
  return `${prefix}/tours/${encodeURIComponent(slug)}`;
}

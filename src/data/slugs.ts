export const SLUGS: Record<string, string> = {
  tour_1789537369367: 'kazbegi-mount-kazbek-tour',
  tour_1789466378332: 'prometheus-sataplia-caves-tour',
  tour_1789463895372: 'martvili-okatse-canyons-tour',
  srv_1788020997081: 'kutaisi-airport-city-center-transfer',
};

export function slugify(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function itemSlug(item: { id: string; slug?: string; titleEn?: string }): string {
  return SLUGS[item.id] || item.slug || slugify(item.titleEn || '') || item.id;
}

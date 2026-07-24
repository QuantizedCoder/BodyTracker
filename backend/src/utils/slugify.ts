/** ASCII slug for subject ids, matching legacy behavior ("María P." → "maria-p"). */
export function slugify(name: string): string {
  const base = String(name)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'subject';
}

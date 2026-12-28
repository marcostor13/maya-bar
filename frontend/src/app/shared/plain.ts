/** Minúsculas y sin tildes, para que «campanas» encuentre «Campañas». */
export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

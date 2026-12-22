import { ContentPage } from './content.model';
import { FUNCTION_PAGES } from './data/funciones';
import { INDUSTRY_PAGES } from './data/industrias';
import { COMPARISON_PAGES } from './data/comparativas';
import { GUIDE_PAGES } from './data/guias';
import { SALES_GUIDE_PAGES } from './data/guias-ventas';
import { ALTERNATIVES_GUIDE_PAGES } from './data/guias-alternativas';
import { MORE_INDUSTRY_PAGES } from './data/industrias-mas';
import { GLOSSARY_PAGES } from './data/glosario';
import { INTEGRATION_PAGES } from './data/integraciones';

/** Todas las páginas de contenido, en el orden en que se listan en `/recursos`. */
export const CONTENT_PAGES: ContentPage[] = [
  ...FUNCTION_PAGES,
  ...INTEGRATION_PAGES,
  ...INDUSTRY_PAGES,
  ...MORE_INDUSTRY_PAGES,
  ...COMPARISON_PAGES,
  ...GUIDE_PAGES,
  ...SALES_GUIDE_PAGES,
  ...ALTERNATIVES_GUIDE_PAGES,
  ...GLOSSARY_PAGES,
];

export function pageBySlug(slug: string): ContentPage | undefined {
  return CONTENT_PAGES.find((p) => p.slug === slug);
}

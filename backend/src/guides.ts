import { catalog } from './catalog';

export function getGuide(id: unknown) {
  return typeof id === 'string' && Object.hasOwn(catalog, id) ? catalog[id] : undefined;
}

export interface Rules {
  hide: boolean;
  places: Record<string, boolean>;
}

export const standard: Rules = { hide: true, places: {} };

export function isHidden({ hide, places }: Rules, path: readonly (string | null | undefined)[]): boolean {
  for (const id of path) if (id && Object.hasOwn(places, id)) return places[id];
  return hide;
}

export function setPlace(rules: Rules, id: string, hidden: boolean | undefined): Rules {
  const { [id]: _, ...others } = rules.places;
  return { ...rules, places: hidden == null ? others : { ...others, [id]: hidden } };
}

export function togglePlace(rules: Rules, path: readonly (string | null | undefined)[]): Rules {
  const [id, ...parents] = path;
  if (!id) return rules;
  const next = !isHidden(rules, path);
  return setPlace(rules, id, next === isHidden(rules, parents) ? undefined : next);
}

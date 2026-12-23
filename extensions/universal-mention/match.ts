export interface Person {
  id: string;
  username: string;
  global_name?: string | null;
}

export function matchPeople<T extends Person>(people: Iterable<T>, text: string, skip: ReadonlySet<string>, limit: number): T[] {
  const query = text.trim().toLowerCase();
  if (!query || limit <= 0) return [];
  const first: T[] = [], second: T[] = [];
  for (const person of people) {
    if (skip.has(person.id)) continue;
    const names = [person.username.toLowerCase(), person.global_name?.toLowerCase() ?? ""];
    if (person.id === query || names.some((name) => name.startsWith(query))) first.push(person);
    else if (names.some((name) => name.includes(query))) second.push(person);
  }
  const byName = (a: T, b: T) => (a.global_name ?? a.username).localeCompare(b.global_name ?? b.username);
  return [...first.sort(byName), ...second.sort(byName)].slice(0, limit);
}

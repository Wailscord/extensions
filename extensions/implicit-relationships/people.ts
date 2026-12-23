export interface Affinity {
  other_user_id: string;
  communication_probability?: number;
  dm_probability?: number;
  vc_probability?: number;
}

const score = ({ communication_probability = 0, dm_probability = 0, vc_probability = 0 }: Affinity) => communication_probability || Math.max(dm_probability, vc_probability);

export function implicitIds(affinities: Affinity[], related: ReadonlySet<string>, byAffinity: boolean, name: (id: string) => string): string[] {
  const found = affinities.filter(({ other_user_id }) => !related.has(other_user_id));
  found.sort((a, b) => byAffinity ? score(b) - score(a) : name(a.other_user_id).localeCompare(name(b.other_user_id)));
  return found.map(({ other_user_id }) => other_user_id);
}

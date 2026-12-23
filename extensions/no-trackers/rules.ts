export interface Provider {
  urlPattern: string;
  rules?: string[];
  rawRules?: string[];
  referralMarketing?: string[];
  exceptions?: string[];
}

export type Rules = [pattern: string, fields: string[], raw?: string[], exceptions?: string[], referrals?: string[]][];

export function compactRules(data: unknown): Rules {
  const { providers } = data as { providers?: Record<string, Provider> };
  if (!providers || typeof providers !== "object") throw new Error("The rule list has an unknown format");
  const rules: Rules = [];
  for (const { urlPattern, rules: fields = [], rawRules, exceptions, referralMarketing } of Object.values(providers)) {
    if (!fields.length && !rawRules?.length && !referralMarketing?.length) continue;
    rules.push([urlPattern, fields, rawRules ?? [], exceptions ?? [], referralMarketing ?? []]);
  }
  if (!rules.length) throw new Error("The rule list is empty");
  return rules;
}

interface Site {
  applies(url: string): boolean;
  fields?: RegExp;
  raw: RegExp[];
}

function pattern(source: string): RegExp | undefined {
  try {
    return new RegExp(source, "i");
  } catch {
    return undefined;
  }
}

function lazySite([address, fields, raw = [], exceptions = [], referrals = []]: Rules[number], keepReferrals: boolean): Site {
  const test = pattern(address);
  let excluded: RegExp[] | undefined, names: RegExp | undefined, parts: RegExp[] | undefined;
  return {
    applies(url) {
      if (!test?.test(url)) return false;
      excluded ??= exceptions.map(pattern).filter((item) => item != null);
      return !excluded.some((item) => item.test(url));
    },
    get fields() {
      const wanted = keepReferrals ? fields.filter((field) => !referrals.includes(field)) : [...fields, ...referrals];
      return wanted.length ? names ??= new RegExp(`^(?:${wanted.filter(pattern).join("|")})$`, "i") : undefined;
    },
    get raw() {
      return parts ??= raw.map(pattern).filter((item) => item != null);
    },
  };
}

function fieldName(field: string): string {
  const name = field.split("=", 1)[0];
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

function dropFields(url: string, names: RegExp): string {
  const [, address, query, fragment] = /^([^?#]*)(?:\?([^#]*))?(?:#(.*))?$/s.exec(url) ?? [];
  if (address == null) return url;
  const kept = (fields: string) => fields.split("&").filter((field) => !names.test(fieldName(field))).join("&");
  const left = query && kept(query), anchor = fragment?.includes("=") ? kept(fragment) : fragment;
  return address + (left || query === "" ? `?${left}` : "") + (anchor || fragment === "" ? `#${anchor}` : "");
}

export function makeCleaner(rules: Rules, keepReferrals: boolean): (url: string) => string {
  const sites = rules.map((rule) => lazySite(rule, keepReferrals));
  return (url) => {
    let clean = url;
    for (const site of sites) {
      if (!site.applies(clean)) continue;
      if (site.fields && /[?#]/.test(clean)) clean = dropFields(clean, site.fields);
      for (const part of site.raw) clean = clean.replace(part, "");
    }
    return URL.canParse(clean) ? clean : url;
  };
}

function linkLength(text: string): number {
  let open = 0, end = text.length;
  for (let i = 0; i < end; i++) {
    if (text[i] === "(") open++;
    else if (text[i] === ")" && --open < 0 || text.startsWith("||", i)) end = i;
  }
  return text.slice(0, end).replace(/[.,:;"'*_~|\]\\!?]+$/, "").length;
}

export function cleanLinks(text: string, clean: (url: string) => string): string {
  return text.replaceAll(/https?:\/\/[^\s<>]+/gi, (found) => {
    const end = linkLength(found);
    return clean(found.slice(0, end)) + found.slice(end);
  });
}

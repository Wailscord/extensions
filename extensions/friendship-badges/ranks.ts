export interface Rank {
  name: string;
  symbol: string;
  after: string;
  days: number;
}

export const RANKS: Rank[] = [
  { name: "Sprout", symbol: "\u{1F331}", after: "Your friendship has just started", days: 0 },
  { name: "Blooming", symbol: "\u{1F338}", after: "Friends for over a month", days: 30 },
  { name: "Burning", symbol: "\u{1F525}", after: "Friends for over 3 months", days: 90 },
  { name: "Fighter", symbol: "\u{1F6E1}\u{FE0F}", after: "Friends for over 6 months", days: 182 },
  { name: "Star", symbol: "\u{2B50}", after: "Friends for over a year", days: 365 },
  { name: "Royal", symbol: "\u{1F451}", after: "Friends for over 2 years", days: 730 },
  { name: "Besties", symbol: "\u{1F48E}", after: "Friends for over 5 years", days: 1826 },
];

export function rankOf(since: string | undefined, now: number): Rank | undefined {
  const start = Date.parse(since ?? "");
  if (Number.isNaN(start)) return;
  const days = (now - start) / 86_400_000;
  return RANKS.findLast((rank) => days >= rank.days);
}

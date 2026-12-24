// Turns a raw filings file into a clean story.
// Plain TypeScript with no Angular, so it can be tested on its own.
// All money is stored in LAKHS. 1 lakh = 1,00,000 rupees. 1 crore = 100 lakhs.

export interface Accounts {
  id: string;
  year: number; // 2018 means FY 2018-19
  filed: string; // YYYY-MM-DD
  unit: string; // the unit as filed
  rawRevenue: number; // the number as filed
  rawProfit: number;
  revenue: number; // cleaned, in lakhs
  profit: number;
  assumed: boolean; // true if we changed the unit
}

export interface Issue {
  key: string;
  title: string;
  found: string;
  action: string;
  years: number[];
}

export interface StoryEvent {
  id: string;
  form: string;
  filed: string;
  text: string;
}

export interface Year {
  year: number;
  accounts: Accounts | null;
  events: StoryEvent[];
  issues: Issue[];
}

export interface Story {
  company: string;
  years: Year[];
  accounts: Accounts[];
  issues: Issue[];
}

export type Result = { ok: true; story: Story } | { ok: false; message: string };

interface Filing {
  id: string;
  form: string;
  date: string;
  data: Record<string, any>;
}

const UNIT_IN_LAKHS: Record<string, number> = { rupees: 0.00001, lakhs: 1, crores: 100 };

export function fyLabel(year: number): string {
  return `FY ${year}-${String((year + 1) % 100).padStart(2, '0')}`;
}

// Short label showing both halves, so 2024 is not mistaken for "FY24" (which means 2023-24)
export function shortFy(year: number): string {
  const two = (n: number) => String(n % 100).padStart(2, '0');
  return `${two(year)}-${two(year + 1)}`;
}

export function formatMoney(lakhs: number): string {
  const sign = lakhs < 0 ? '−' : '';
  const size = Math.abs(lakhs);
  // Small amounts stay in rupees so they never show as "0 lakh"
  if (size < 1) {
    return `${sign}₹${Math.round(size * 100000).toLocaleString('en-IN')}`;
  }
  return `${sign}₹${size.toLocaleString('en-IN', { maximumFractionDigits: 2 })} lakh`;
}

export function formatDate(date: string): string {
  return new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
}

// Accepts 2019-10-29 and 29/10/2019. Returns YYYY-MM-DD, or null if not a real date.
function readDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const slash = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const iso = slash ? `${slash[3]}-${slash[2]}-${slash[1]}` : value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const date = new Date(iso + 'T00:00:00Z');
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return null;
  return iso;
}

// Indian financial years run from April to March
function yearOfDate(date: string): number {
  const year = Number(date.slice(0, 4));
  return Number(date.slice(5, 7)) >= 4 ? year : year - 1;
}

function readYear(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = value.match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const endsCorrectly = Number(match[2]) === (year + 1) % 100;
  return endsCorrectly && year >= 1900 && year <= 2100 ? year : null;
}

export function cleanFilings(text: string, today: Date = new Date()): Result {
  if (!text.trim()) return { ok: false, message: 'This file is empty.' };

  let input: any;
  try {
    input = JSON.parse(text);
  } catch {
    return { ok: false, message: 'This file is not valid JSON. It may be cut off or damaged.' };
  }
  if (!input || !Array.isArray(input.filings)) {
    return { ok: false, message: 'This file has no list of filings.' };
  }
  if (input.filings.length === 0) {
    return { ok: false, message: 'This file has a company but no filings yet.' };
  }

  const issues: Issue[] = [];
  const addIssue = (key: string, title: string, found: string, action: string, years: number[] = []) =>
    issues.push({ key, title, found, action, years });

  // Step 1: read each record, fix date formats, drop repeats
  const filings: Filing[] = [];
  const seen = new Map<string, string>();
  let skipped = 0;

  for (const data of input.filings) {
    const date = readDate(data?.filed);
    if (!data || typeof data.id !== 'string' || typeof data.form !== 'string' || !date) {
      skipped++;
      continue;
    }
    const fingerprint = JSON.stringify({ ...data, filed: date });
    const year = readYear(data.financial_year) ?? yearOfDate(date);

    if (seen.get(data.id) === fingerprint) {
      addIssue(`dup-${data.id}`, 'Same filing listed twice',
        `${data.id} appears more than once, sometimes with the date written differently.`,
        'Counted it once.', [year]);
      continue;
    }
    if (seen.has(data.id)) {
      addIssue(`clash-${data.id}`, 'Two different filings share one ID',
        `${data.id} is used for records that do not match.`,
        'Kept both. Please check the originals.', [year]);
    }
    seen.set(data.id, fingerprint);
    filings.push({ id: data.id, form: data.form, date, data });
  }

  // Step 2: read the accounts and convert every amount to lakhs
  const allAccounts: Accounts[] = [];
  for (const filing of filings.filter((f) => f.form === 'Accounts')) {
    const { unit, revenue, profit, financial_year } = filing.data;
    const year = readYear(financial_year);
    const factor = UNIT_IN_LAKHS[unit];
    if (year === null || !factor || !Number.isFinite(revenue) || !Number.isFinite(profit)) {
      skipped++;
      continue;
    }
    allAccounts.push({
      id: filing.id, year, filed: filing.date, unit,
      rawRevenue: revenue, rawProfit: profit,
      revenue: revenue * factor, profit: profit * factor,
      assumed: false,
    });
  }

  // Step 3: if a year was filed twice, the later filing wins
  allAccounts.sort((a, b) => a.year - b.year || a.filed.localeCompare(b.filed));
  const byYear = new Map<number, Accounts>();
  for (const next of allAccounts) {
    const old = byYear.get(next.year);
    if (old) {
      addIssue(`revised-${next.id}`, 'Accounts were filed again',
        `${fyLabel(next.year)} was first filed as revenue ${formatMoney(old.revenue)}, profit ${formatMoney(old.profit)}.`,
        `Used the later filing: revenue ${formatMoney(next.revenue)}, profit ${formatMoney(next.profit)}.`,
        [next.year]);
    }
    byYear.set(next.year, next);
  }
  const accounts = [...byYear.values()];

  // Step 4: spot a "lakhs" figure that only makes sense as crores
  for (let i = 1; i < accounts.length; i++) {
    const before = accounts[i - 1];
    const now = accounts[i];
    const after = accounts[i + 1];
    const asCrores = now.revenue * 100;
    const looksWrong =
      now.unit === 'lakhs' &&
      before.revenue > now.revenue * 20 &&
      asCrores / before.revenue > 0.5 &&
      asCrores / before.revenue < 3 &&
      (!after || after.revenue > now.revenue * 20);
    if (!looksWrong) continue;

    addIssue(`unit-${now.id}`, 'Unit looks wrong (our assumption)',
      `${fyLabel(now.year)} says revenue ${now.rawRevenue} lakh. That is a fall of over 95% from ${formatMoney(before.revenue)}.`,
      `Read it as ${now.rawRevenue} crore, which is ${formatMoney(asCrores)}. Check the original accounts to confirm.`,
      [now.year]);
    now.revenue = asCrores;
    now.profit = now.profit * 100;
    now.assumed = true;
  }

  // Step 5: missing years
  // Accounts for a year ending in March are normally in by the end of the following November
  const thisYear = today.getUTCFullYear();
  const lastDue = today.getUTCMonth() === 11 ? thisYear - 1 : thisYear - 2;
  if (accounts.length) {
    const first = accounts[0].year;
    const returns = new Set(
      filings.filter((f) => f.form === 'Annual return').map((f) => readYear(f.data['financial_year'])),
    );
    const noAccounts: number[] = [];
    const noReturn: number[] = [];
    for (let year = first; year <= lastDue; year++) {
      if (!byYear.has(year)) noAccounts.push(year);
      if (!returns.has(year)) noReturn.push(year);
    }
    if (noAccounts.length) {
      addIssue('no-accounts', 'Accounts are missing',
        `No accounts in this file for ${noAccounts.map(fyLabel).join(', ')}.`,
        'Left a gap. We did not estimate any numbers. A recent year may be overdue.', noAccounts);
    }
    if (noReturn.length) {
      addIssue('no-returns', 'Annual returns are missing',
        `No annual return in this file for ${noReturn.map(fyLabel).join(', ')}.`,
        'This does not prove they were never filed. Check the official record.', noReturn);
    }
  }

  // Step 6: loans repaid before they were registered
  const loans = filings.filter((f) => f.form === 'Loan registered');
  for (const repaid of filings.filter((f) => f.form === 'Loan repaid')) {
    const loan = loans.find(
      (l) => l.data['lender'] === repaid.data['lender'] && l.data['amount_inr'] === repaid.data['amount_inr'],
    );
    if (loan && repaid.date >= loan.date) continue;

    // IDs usually rise with time, so the neighbouring IDs hint at the real date
    const inOrder = [...filings].sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
    const at = inOrder.indexOf(repaid);
    const previous = inOrder[at - 1];
    const following = inOrder[at + 1];
    const hint = previous && following
      ? ` Its ID sits between filings dated ${formatDate(previous.date)} and ${formatDate(following.date)}, so the date may be mistyped.`
      : '';
    addIssue(`loan-${repaid.id}`,
      loan ? 'Loan repaid before it was taken' : 'Repayment with no matching loan',
      loan
        ? `Repayment is dated ${formatDate(repaid.date)}, but the loan was registered on ${formatDate(loan.date)}.${hint}`
        : `${repaid.id} repays a loan that this file never registers.`,
      'Shown with the date as filed. We did not change it.',
      [yearOfDate(repaid.date)]);
  }

  if (skipped) {
    addIssue('skipped', 'Some records could not be read',
      `${skipped} record(s) had a missing or invalid date, unit, year or amount.`,
      'Left them out of the story.');
  }
  if (!filings.length) return { ok: false, message: 'None of the records in this file could be read.' };

  // Step 7: group everything by financial year
  const years = new Map<number, Year>();
  const getYear = (year: number): Year => {
    let found = years.get(year);
    if (!found) {
      found = { year, accounts: byYear.get(year) ?? null, events: [], issues: issues.filter((i) => i.years.includes(year)) };
      years.set(year, found);
    }
    return found;
  };

  accounts.forEach((a) => getYear(a.year));
  issues.forEach((i) => i.years.forEach(getYear)); // so missing years still appear
  for (const filing of filings) {
    const sentence = describe(filing);
    if (!sentence) continue;
    const year = readYear(filing.data['financial_year']) ?? yearOfDate(filing.date);
    getYear(year).events.push({ id: filing.id, form: filing.form, filed: filing.date, text: sentence });
  }
  years.forEach((y) => y.events.sort((a, b) => a.filed.localeCompare(b.filed)));

  return {
    ok: true,
    story: {
      company: typeof input.company === 'string' && input.company ? input.company : 'Unnamed company',
      years: [...years.values()].sort((a, b) => a.year - b.year),
      accounts,
      issues,
    },
  };
}

// One plain-English sentence for each kind of filing. Accounts are shown separately.
function describe(filing: Filing): string | null {
  const d = filing.data;
  const money = (rupees: unknown) =>
    typeof rupees === 'number' ? formatMoney(rupees / 100000) : 'an unstated amount';

  switch (filing.form) {
    case 'Accounts':
      return null;
    case 'Incorporation': {
      const directors = Array.isArray(d['directors']) ? d['directors'].join(' and ') : 'unnamed directors';
      return `Company started by ${directors} with ${money(d['capital_inr'])} capital.`;
    }
    case 'Share allotment':
      return `Raised ${money(d['raised_inr'])} by issuing ${Number(d['shares']).toLocaleString('en-IN')} new shares.`;
    case 'Loan registered':
      return `Loan of ${money(d['amount_inr'])} from ${d['lender']} registered.`;
    case 'Loan repaid':
      return `Loan of ${money(d['amount_inr'])} from ${d['lender']} repaid.`;
    case 'Director joined':
      return `${d['name']} joined as director.`;
    case 'Director left':
      return `${d['name']} left as director.`;
    case 'Annual return':
      return `Annual return filed, showing ${d['shareholders']} shareholders.`;
    default:
      return `${filing.form} filed.`;
  }
}

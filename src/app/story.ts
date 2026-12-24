// Turns the cleaned data into health answers and story chapters.
// Fixed rules only, so it works for other files and never invents a number.
import { formatMoney, fyLabel, Story, Year } from './clean-filings';

export type Measure = 'Revenue' | 'Profit' | 'Margin';

export interface Answer {
  question: string;
  answer: string;
  detail: string;
  tone: 'good' | 'warn' | 'bad';
  opens: Measure | 'checks';
}

export type Mood = 'good' | 'bad' | 'grey' | 'plain';

export interface Chapter {
  mood: Mood;
  title: string;
  period: string;
  summary: string;
  years: Year[];
}

type Kind = 'start' | 'growth' | 'decline' | 'loss' | 'gap' | 'waiting';

export function healthCheck(story: Story): Answer[] {
  const latest = story.accounts.at(-1);
  const previous = story.accounts.at(-2);

  const growing: Answer = { question: 'Is it growing?', answer: 'Unknown', detail: 'Needs two years of accounts.', tone: 'warn', opens: 'Revenue' };
  if (latest && previous && previous.revenue > 0) {
    const change = Math.round(((latest.revenue - previous.revenue) / previous.revenue) * 100);
    const assumed = latest.assumed || previous.assumed ? ' Uses an assumed figure.' : '';
    growing.answer = change > 0 ? 'Yes' : 'No';
    growing.tone = change > 0 ? 'good' : 'bad';
    growing.detail = `Revenue ${change >= 0 ? 'up' : 'down'} ${Math.abs(change)}% since ${fyLabel(previous.year)}.${assumed}`;
  }

  const profit: Answer = { question: 'Is it profitable?', answer: 'Unknown', detail: 'No accounts in this file.', tone: 'warn', opens: 'Profit' };
  if (latest) {
    const made = latest.profit >= 0;
    profit.answer = made ? 'Yes' : 'No';
    profit.tone = made ? 'good' : 'bad';
    profit.detail = `${formatMoney(Math.abs(latest.profit))} ${made ? 'profit' : 'loss'} in ${fyLabel(latest.year)}.`;
  }

  const missing = (key: string) => story.issues.find((i) => i.key === key)?.years.length ?? 0;
  const accountGaps = missing('no-accounts');
  const returnGaps = missing('no-returns');
  const filings: Answer = accountGaps || returnGaps
    ? { question: 'Are filings complete?', answer: 'Gaps found', detail: `Years not in this file: accounts ${accountGaps}, annual returns ${returnGaps}.`, tone: 'warn', opens: 'checks' }
    : latest
      ? { question: 'Are filings complete?', answer: 'No gaps seen', detail: 'Based only on this file.', tone: 'good', opens: 'checks' }
      : { question: 'Are filings complete?', answer: 'Unknown', detail: 'No accounts in this file.', tone: 'warn', opens: 'checks' };

  const count = story.issues.length;
  const trust: Answer = count
    ? { question: 'Can I trust the numbers?', answer: 'Check first', detail: `${count} ${count === 1 ? 'thing' : 'things'} to confirm.`, tone: 'warn', opens: 'checks' }
    : { question: 'Can I trust the numbers?', answer: 'No problems found', detail: 'This is not an audit.', tone: 'good', opens: 'checks' };

  return [growing, profit, filings, trust];
}

export function makeChapters(story: Story): Chapter[] {
  const accounts = story.accounts;
  const first = accounts[0];
  const last = accounts.at(-1);

  // With no accounts there is no money story, so show one chapter per year
  if (!first || !last) {
    return story.years.map((y) => ({ title: fyLabel(y.year), period: '', summary: 'No accounts in this file.', mood: 'grey', years: [y] }));
  }

  // Step 1: give every year a kind, and group neighbours of the same kind
  const groups: { kind: Kind; years: Year[] }[] = [];
  let previousRevenue = 0;
  for (const year of story.years) {
    const a = year.accounts;
    let kind: Kind;
    if (year.year <= first.year) kind = 'start';
    else if (!a) kind = year.year > last.year ? 'waiting' : 'gap';
    else if (a.profit < 0) kind = 'loss';
    else kind = a.revenue >= previousRevenue ? 'growth' : 'decline';
    if (a) previousRevenue = a.revenue;

    const group = groups.at(-1);
    if (group && group.kind === kind) group.years.push(year);
    else groups.push({ kind, years: [year] });
  }

  // Step 2: give each group a title and one sentence
  let before = first; // latest accounts before the current group
  let hadTrouble = false;
  let grownBefore = false;

  return groups.map(({ kind, years }) => {
    const filed = years.flatMap((y) => (y.accounts ? [y.accounts] : []));
    const end = filed.at(-1);
    const many = years.length > 1;
    let title = '';
    let summary = '';

    if (kind === 'start') {
      title = 'The start';
      summary = `First accounts: revenue ${formatMoney(first.revenue)}, with a ${first.profit < 0 ? 'loss' : 'profit'} of ${formatMoney(Math.abs(first.profit))}.`;
    } else if (kind === 'gap') {
      title = many ? 'The blank years' : 'The blank year';
      summary = 'No accounts in this file, so the numbers for this period are unknown.';
      hadTrouble = true;
    } else if (kind === 'waiting') {
      title = 'Waiting for accounts';
      summary = 'Accounts for this period are not in the file. They may be overdue.';
    } else if (end) {
      const moved = `Revenue went from ${formatMoney(before.revenue)} to ${formatMoney(end.revenue)}.`;
      if (kind === 'growth') {
        title = hadTrouble ? 'Comeback' : grownBefore ? 'Growing again' : 'Taking off';
        summary = `${moved} Latest profit here: ${formatMoney(end.profit)}.`;
        grownBefore = true;
        hadTrouble = false;
      } else if (kind === 'loss') {
        title = many ? 'Loss-making years' : 'Setback';
        summary = `${moved} It ended with a loss of ${formatMoney(Math.abs(end.profit))}.`;
        hadTrouble = true;
      } else {
        title = 'Slowdown';
        summary = `${moved} It stayed profitable.`;
        hadTrouble = true;
      }
    }
    if (end) before = end;

    const start = years[0].year;
    const stop = years[years.length - 1].year;
    const period = many ? `${fyLabel(start)} to ${fyLabel(stop)}` : fyLabel(start);
    const bad = kind === 'loss' || kind === 'decline' || (kind === 'start' && first.profit < 0);
    const mood: Mood = kind === 'gap' || kind === 'waiting' ? 'grey' : bad ? 'bad' : 'good';
    return { title, period, summary, mood, years };
  });
}

// Turns each data problem into something a reader can go and ask for
export function questionsToAsk(story: Story): string[] {
  return story.issues.flatMap((issue) => {
    const years = issue.years.map(fyLabel).join(', ');
    if (issue.key === 'no-accounts') return [`Ask for the accounts for ${years}, or why they are not filed.`];
    if (issue.key === 'no-returns') return [`Check the official record for annual returns for ${years}.`];
    if (issue.key.startsWith('unit-')) return [`Confirm the unit used in the ${years} accounts against the signed copy.`];
    if (issue.key.startsWith('revised-')) return [`Ask why the ${years} accounts were filed again.`];
    if (issue.key.startsWith('loan-')) return [`Confirm the loan repayment date (${years}) and that the loan record is closed.`];
    if (issue.key.startsWith('clash-')) return [`Check which of the two ${years} records with the same ID is correct.`];
    if (issue.key === 'skipped') return ['Get a complete file. Some records could not be read.'];
    return []; // a repeated filing needs no follow-up
  });
}

// Plain text that can be pasted into an email or WhatsApp
export function summaryText(story: Story): string {
  const lines = [story.company, ''];
  for (const item of healthCheck(story)) lines.push(`${item.question} ${item.answer}. ${item.detail}`);
  const questions = questionsToAsk(story);
  if (questions.length) lines.push('', 'What to ask next:', ...questions.map((q, i) => `${i + 1}. ${q}`));
  lines.push('', 'Based only on the filings in this file. Not an audit.');
  return lines.join('\n');
}

// Out of every ₹100 of revenue, how many rupees were kept (negative means overspent)
export function keptPer100(revenue: number, profit: number): number | null {
  return revenue > 0 ? Math.round((profit / revenue) * 1000) / 10 : null;
}

// Which yearly filings are in the file
export function filingRecord(story: Story) {
  return story.years.map((y) => ({
    year: y.year,
    accounts: y.accounts !== null,
    annualReturn: y.events.some((e) => e.form === 'Annual return'),
  }));
}

export interface TourStep {
  target: 'top' | 'filings' | 'next'; // which part of the page to show
  year: number | null; // the year to select, if any
  text: string;
}

// The guided tour: an opening, one step per year, then what to check
export function tourSteps(story: Story): TourStep[] {
  const events = (y: Year) => y.events.filter((e) => e.form !== 'Annual return').map((e) => e.text);
  const steps: TourStep[] = [{
    target: 'top', year: story.years[0]?.year ?? null,
    text: `This is the story of ${story.company}, told from its filings.`,
  }];

  let previous: number | null = null;
  for (const y of story.years) {
    const a = y.accounts;
    const parts = [`${fyLabel(y.year)}.`];
    if (a) {
      parts.push(`Revenue was ${formatMoney(a.revenue)}, with a ${a.profit < 0 ? 'loss' : 'profit'} of ${formatMoney(Math.abs(a.profit))}.`);
      if (previous !== null && previous > 0) {
        const change = Math.round(((a.revenue - previous) / previous) * 100);
        parts.push(`Revenue ${change >= 0 ? 'rose' : 'fell'} ${Math.abs(change)}% from the last accounts.`);
      }
      if (a.assumed) parts.push('This figure is our assumption, so please confirm it.');
      previous = a.revenue;
    } else {
      parts.push('There are no accounts for this year in the file.');
    }
    parts.push(...events(y));
    steps.push({ target: 'top', year: y.year, text: parts.join(' ') });
  }

  const record = filingRecord(story);
  const noAccounts = record.filter((r) => !r.accounts).length;
  const noReturns = record.filter((r) => !r.annualReturn).length;
  steps.push({
    target: 'filings', year: story.accounts.at(-1)?.year ?? null,
    text: `In this file, ${noAccounts} of ${record.length} years have no accounts, and ${noReturns} have no annual return.`,
  });
  const questions = questionsToAsk(story).length;
  steps.push({
    target: 'next', year: null,
    text: questions
      ? `Before relying on these numbers, there are ${questions} things to ask about. They are listed here.`
      : 'Our checks raised no follow-up questions. This is still not an audit.',
  });
  return steps;
}

// Voices are more reliable with one sentence at a time.
// A full stop counts only when a space follows, so 214.7 stays whole.
export function sentences(text: string): string[] {
  return text.split(/(?<=[.?!])\s+/).filter((part) => part.trim() !== '');
}

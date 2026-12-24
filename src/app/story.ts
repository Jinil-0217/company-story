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

export interface Chapter {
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
    return story.years.map((y) => ({ title: fyLabel(y.year), period: '', summary: 'No accounts in this file.', years: [y] }));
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
    return { title, period, summary, years };
  });
}

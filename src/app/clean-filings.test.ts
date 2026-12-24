import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanFilings, formatMoney } from './clean-filings';

const sample = readFileSync('public/filings.json', 'utf8');
const result = cleanFilings(sample, new Date('2026-12-23'));
assert.ok(result.ok);
const story = result.story;
const year = (y: number) => story.accounts.find((a) => a.year === y)!;
const issue = (key: string) => story.issues.find((i) => i.key === key)!;

test('converts rupees and crores to lakhs', () => {
  assert.equal(formatMoney(year(2016).revenue), '₹18.4 lakh');
  assert.equal(formatMoney(year(2022).revenue), '₹638 lakh');
});

test('reads FY 2023-24 as crores and marks it as an assumption', () => {
  assert.equal(formatMoney(year(2023).revenue), '₹891 lakh');
  assert.equal(formatMoney(year(2023).profit), '₹77 lakh');
  assert.equal(year(2023).assumed, true);
  assert.equal(story.accounts.filter((a) => a.assumed).length, 1);
});

test('uses the revised accounts', () => {
  assert.equal(formatMoney(year(2021).revenue), '₹412.9 lakh');
});

test('finds every problem we know about', () => {
  assert.deepEqual(story.issues.map((i) => i.key).sort(), [
    'dup-S1081', 'loan-S1190', 'no-accounts', 'no-returns', 'revised-S1171', 'unit-S1239',
  ]);
  assert.deepEqual(issue('no-accounts').years, [2020, 2025]);
  assert.deepEqual(issue('no-returns').years, [2018, 2019, 2020, 2021, 2023, 2024, 2025]);
});

test('handles empty and wrong input with a message', () => {
  for (const bad of ['', '{', 'null', '[]', '{}', '{"filings":[]}', '{"filings":[null, 5]}']) {
    const output = cleanFilings(bad);
    assert.equal(output.ok, false, bad);
  }
});

test('shows small amounts in rupees', () => {
  assert.equal(formatMoney(0.5), '₹50,000');
  assert.equal(formatMoney(-22.6), '−₹22.6 lakh');
});

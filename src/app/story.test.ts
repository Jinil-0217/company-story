import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanFilings, shortFy } from './clean-filings';
import { filingRecord, healthCheck, keptPer100, makeChapters, questionsToAsk, summaryText, tourSteps, sentences } from './story';

function load(text: string) {
  const result = cleanFilings(text, new Date('2026-12-24'));
  assert.ok(result.ok);
  return result.story;
}
const story = load(readFileSync('public/filings.json', 'utf8'));

test('splits the sample company into chapters', () => {
  assert.deepEqual(makeChapters(story).map((c) => c.title), [
    'The start', 'Taking off', 'Setback', 'The blank year', 'Comeback', 'Waiting for accounts',
  ]);
});

test('answers the four health questions', () => {
  const answers = healthCheck(story);
  assert.deepEqual(answers.map((a) => a.answer), ['Yes', 'Yes', 'Gaps found', 'Check first']);
  assert.match(answers[0].detail, /up 26%/);
});

test('copes with a file that has no accounts', () => {
  const thin = load('{"filings":[{"id":"S1","form":"Incorporation","filed":"2020-05-01"}]}');
  assert.equal(makeChapters(thin).length, 1);
  assert.equal(healthCheck(thin)[0].answer, 'Unknown');
});

test('lists what to ask next', () => {
  const questions = questionsToAsk(story);
  assert.equal(questions.length, 5);
  assert.ok(questions.some((q) => q.includes('FY 2020-21')));
  assert.match(summaryText(story), /What to ask next:\n1\. /);
});

test('gives each chapter a mood', () => {
  assert.deepEqual(makeChapters(story).map((c) => c.mood), ['bad', 'good', 'bad', 'grey', 'good', 'grey']);
});

test('works out what was kept from each 100 rupees', () => {
  assert.equal(keptPer100(1124.6, 102.3), 9.1);
  assert.equal(keptPer100(198.3, -22.6), -11.4);
  assert.equal(keptPer100(0, -5), null);
});

test('records which filings are present', () => {
  const record = filingRecord(story);
  assert.equal(record.filter((r) => !r.accounts).length, 2);
  assert.equal(record.filter((r) => r.annualReturn).length, 3);
});

test('short year labels show both halves', () => {
  assert.equal(shortFy(2024), '24-25');
  assert.equal(shortFy(1999), '99-00');
});

test('builds a tour with one step for each year', () => {
  const steps = tourSteps(story);
  assert.equal(steps.length, story.years.length + 3);
  assert.match(steps[4].text, /FY 2019-20\. Revenue was ₹198\.3 lakh, with a loss of ₹22\.6 lakh/);
  assert.match(steps[5].text, /no accounts/);
});

test('splits a step into sentences without breaking decimals', () => {
  assert.deepEqual(sentences('FY 2019-20. Revenue was ₹198.3 lakh. Done.'), [
    'FY 2019-20.', 'Revenue was ₹198.3 lakh.', 'Done.',
  ]);
});

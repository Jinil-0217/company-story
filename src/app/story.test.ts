import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanFilings } from './clean-filings';
import { healthCheck, makeChapters, questionsToAsk, summaryText } from './story';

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

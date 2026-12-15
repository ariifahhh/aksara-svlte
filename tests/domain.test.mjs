import test from 'node:test';
import assert from 'node:assert/strict';
import { validateQuestion, parseContext, parseAnswer } from '../src/lib/domain.mjs';

test('validates external input without coercing booleans or source count', () => {
  assert.deepEqual(validateQuestion({ question: '  Maksud budi?  ' }), { question: 'Maksud budi?', topK: 5, extraction: true, lora: false });
  for (const value of [{}, {question:' '}, {question:'a'.repeat(601)}, {question:'a',topK:6}, {question:'a',topK:'3'}, {question:'a',extraction:'false'}, null]) assert.throws(()=>validateQuestion(value));
});
test('retains retrieval ranks, scores and multiline source content', () => {
  const sources = parseContext('1. (0.8765)  Bagai aur dengan tebing — Saling membantu\nBaris kedua\n2. (-0.03)  <script>alert(1)</script>');
  assert.equal(sources[0].meaning,'Saling membantu\nBaris kedua');
  assert.equal(sources[1].score,-0.03);
  // UI renders source strings through Svelte escaping, never raw HTML.
  assert.equal(sources[1].proverb,'<script>alert(1)</script>');
});
test('rejects remote schema changes and empty answers', () => {
  assert.throws(()=>parseAnswer(['question','context']));
  assert.throws(()=>parseAnswer(['question','context','', '1s','model']));
  const result=parseAnswer(['q','1. (0.8) P — M','Meaning','1.2s','Qwen']);
  assert.equal(result.answer,'Meaning');
  assert.equal(result.sources[0].proverb,'P');
});

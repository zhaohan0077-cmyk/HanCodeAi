import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateWorkflowReadiness } from '../server/jobs/readiness.js';

const complete = {
  ai: { baseUrl: 'https://ai.invalid/v1', apiKey: 'key', recordFixModel: 'fix', plagiarismModel: 'review' },
  credentials: { luoguClientId: 'client', luoguUid: '1', vjudgeJsessionId: 'vj', atcoderRevelSession: 'at' },
};

test('readiness reports AI, model, and platform requirements without secret values', () => {
  assert.equal(evaluateWorkflowReadiness('luogu-record-fix', complete).ready, true);
  const noAi = evaluateWorkflowReadiness('luogu-record-fix', { ai: {}, credentials: {} });
  assert.equal(noAi.ready, false);
  assert.deepEqual(noAi.missing, ['aiBaseUrl', 'aiApiKey', 'recordFixModel', 'luoguCookie']);
  assert.doesNotMatch(JSON.stringify(noAi), /https:\/\/ai\.invalid|client|key/);
  assert.deepEqual(
    evaluateWorkflowReadiness('vjudge-plagiarism-check', { ...complete, credentials: { ...complete.credentials, vjudgeJsessionId: '' } }).missing,
    ['vjudgeCookie'],
  );
  assert.deepEqual(
    evaluateWorkflowReadiness('atcoder-record-fix', { ...complete, credentials: { ...complete.credentials, atcoderRevelSession: '' } }).missing,
    ['atcoderCookie'],
  );
});

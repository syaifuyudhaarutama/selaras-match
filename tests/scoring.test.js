import test from 'node:test';
import assert from 'node:assert/strict';
import { scorePair, computeCompatibilityReport } from '../src/scoring.js';
import { getPackageStatements } from '../src/questions.js';
import { encodeSharePayload, decodeSharePayload } from '../public/shared-game.js';

test('scorePair computes 100, 50, and 0 tiers accurately', () => {
  assert.deepEqual(scorePair('agree', 'agree'), { score: 100, tier: 'match', label: 'Sependapat' });
  assert.deepEqual(scorePair('disagree', 'disagree'), { score: 100, tier: 'match', label: 'Sependapat' });
  assert.deepEqual(scorePair('agree', 'undecided'), { score: 50, tier: 'partial', label: 'Satu Langkah' });
  assert.deepEqual(scorePair('undecided', 'disagree'), { score: 50, tier: 'partial', label: 'Satu Langkah' });
  assert.deepEqual(scorePair('agree', 'disagree'), { score: 0, tier: 'mismatch', label: 'Beda Kutub' });
  assert.equal(scorePair('agree', 'invalid'), null);
});

test('computeCompatibilityReport returns null when incomplete and accurate totals when complete', () => {
  const stmts = getPackageStatements('kilat');
  const p1Answers = {};
  const p2Answers = {};

  stmts.forEach((s, idx) => {
    p1Answers[s.id] = 'agree';
    if (idx < 6) {
      p2Answers[s.id] = 'agree'; // 100%
    } else if (idx < 9) {
      p2Answers[s.id] = 'undecided'; // 50%
    } else {
      p2Answers[s.id] = 'disagree'; // 0%
    }
  });

  const incompleteRoom = {
    packageId: 'kilat',
    players: {
      p1: { name: 'Nin', answers: p1Answers, completed: true },
      p2: { name: 'Raka', answers: p2Answers, completed: false }
    }
  };
  assert.equal(computeCompatibilityReport(incompleteRoom), null);

  const completeRoom = {
    packageId: 'kilat',
    players: {
      p1: { name: 'Nin', answers: p1Answers, completed: true },
      p2: { name: 'Raka', answers: p2Answers, completed: true }
    }
  };
  const report = computeCompatibilityReport(completeRoom);
  // (6*100 + 3*50 + 3*0) / 12 = 750 / 12 = 62.5 -> 63
  assert.equal(report.overallPct, 63);
  assert.equal(report.totalPieces, 12);
  assert.deepEqual(report.counts, { match: 6, partial: 3, mismatch: 3 });
  assert.equal(report.dimensions.length, 6);
  assert.equal(report.items.length, 12);
});

test('encodeSharePayload and decodeSharePayload roundtrip for P1 invite and full result', () => {
  const stmts = getPackageStatements('kilat');
  const p1Answers = {};
  const p2Answers = {};
  stmts.forEach((s, idx) => {
    p1Answers[s.id] = idx % 2 === 0 ? 'agree' : 'disagree';
    p2Answers[s.id] = idx % 3 === 0 ? 'undecided' : 'agree';
  });

  const inviteToken = encodeSharePayload({
    code: 'SLR-TEST12',
    packageId: 'kilat',
    p1Name: 'Nin',
    p1Answers
  });
  const decodedInvite = decodeSharePayload(inviteToken);
  assert.equal(decodedInvite.code, 'SLR-TEST12');
  assert.equal(decodedInvite.packageId, 'kilat');
  assert.equal(decodedInvite.p1Name, 'Nin');
  assert.deepEqual(decodedInvite.p1Answers, p1Answers);
  assert.equal(decodedInvite.p2Answers, null);

  const resultToken = encodeSharePayload({
    code: 'SLR-TEST12',
    packageId: 'kilat',
    p1Name: 'Nin',
    p1Answers,
    p2Name: 'Raka',
    p2Answers
  });
  const decodedResult = decodeSharePayload(resultToken);
  assert.equal(decodedResult.p2Name, 'Raka');
  assert.deepEqual(decodedResult.p2Answers, p2Answers);
});

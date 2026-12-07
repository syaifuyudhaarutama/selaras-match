import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createAppServer } from '../src/server.js';

async function startTempServer() {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'selaras-test-'));
  const dataFilePath = path.join(tmpDir, 'rooms.json');
  const { server } = await createAppServer({ dataFilePath });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return {
    baseUrl,
    close: async () => {
      await new Promise((resolve) => server.close(resolve));
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  };
}

test('full 2-player online flow via API', async () => {
  const ctx = await startTempServer();
  try {
    // 1. Create room as Player 1
    const createRes = await fetch(`${ctx.baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Nin', packageId: 'kilat' })
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.match(created.room.code, /^SLR-[2-9A-Z]{6}$/);
    assert.equal(created.role, 'p1');
    assert.equal(created.room.totalStatements, 12);

    const code = created.room.code;
    const p1Id = created.playerId;

    // 2. P1 answers first statement
    const ans1 = await fetch(`${ctx.baseUrl}/api/rooms/${code}/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: p1Id,
        statementId: created.room.statements[0].id,
        answer: 'agree'
      })
    });
    assert.equal(ans1.status, 200);
    const ans1Data = await ans1.json();
    assert.equal(ans1Data.room.p1.answeredCount, 1);

    // 3. Guest checks room: P1 answer value must remain private before P2 joins & answers
    const guestRes = await fetch(`${ctx.baseUrl}/api/rooms/${code}`);
    assert.equal(guestRes.status, 200);
    const guestData = await guestRes.json();
    assert.equal(guestData.room.viewerRole, 'guest');
    assert.equal(guestData.room.canJoinAsP2, true);
    assert.equal(guestData.room.report, null);
    assert.equal(guestData.room.pieces[0].status, 'p1-filled');

    // 4. Join as Player 2
    const joinRes = await fetch(`${ctx.baseUrl}/api/rooms/${code}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Raka' })
    });
    assert.equal(joinRes.status, 200);
    const joined = await joinRes.json();
    assert.equal(joined.role, 'p2');
    const p2Id = joined.playerId;

    // 5. Third player cannot join same room
    const thirdRes = await fetch(`${ctx.baseUrl}/api/rooms/${code}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Budi' })
    });
    assert.equal(thirdRes.status, 409);

    // 6. Both finish all 12 statements
    for (let i = 0; i < created.room.statements.length; i += 1) {
      const stmt = created.room.statements[i];
      if (i > 0) {
        await fetch(`${ctx.baseUrl}/api/rooms/${code}/answer`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playerId: p1Id, statementId: stmt.id, answer: 'agree' })
        });
      }
      const p2Res = await fetch(`${ctx.baseUrl}/api/rooms/${code}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: p2Id,
          statementId: stmt.id,
          answer: i < 9 ? 'agree' : 'disagree'
        })
      });
      const p2Json = await p2Res.json();
      if (i === 0) {
        // Piece 0 lights up immediately for P2 as 'match'
        assert.equal(p2Json.room.pieces[0].status, 'match');
      }
      if (i === created.room.statements.length - 1) {
        assert.equal(p2Json.room.bothCompleted, true);
        assert.equal(p2Json.room.report.overallPct, 75);
        assert.equal(p2Json.room.report.counts.match, 9);
        assert.equal(p2Json.room.report.counts.mismatch, 3);
      }
    }

    // 7. Unknown room returns 404
    const missingRes = await fetch(`${ctx.baseUrl}/api/rooms/SLR-NOTFND`);
    assert.equal(missingRes.status, 404);
  } finally {
    await ctx.close();
  }
});

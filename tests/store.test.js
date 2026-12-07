import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { RoomStore, ConflictError, NotFoundError } from '../src/store.js';

test('RoomStore persists rooms and computes views across both players', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'selaras-store-'));
  const dataFile = path.join(tmpDir, 'rooms.json');

  try {
    const store = new RoomStore(dataFile);
    await store.init();

    const { room, playerId: p1Id } = await store.createRoom({ name: 'Nin', packageId: 'kilat' });
    assert.match(room.code, /^SLR-/);

    const { playerId: p2Id } = await store.joinRoom(room.code, { name: 'Raka' });
    await assert.rejects(() => store.joinRoom(room.code, { name: 'Extra' }), ConflictError);
    await assert.rejects(() => store.joinRoom('SLR-000000', { name: 'Nobody' }), NotFoundError);

    const viewBefore = store.buildPublicRoomView(store.getRoom(room.code), p2Id);
    assert.equal(viewBefore.bothCompleted, false);

    for (const stmt of viewBefore.statements) {
      await store.submitAnswer(room.code, { playerId: p1Id, statementId: stmt.id, answer: 'agree' });
      await store.submitAnswer(room.code, { playerId: p2Id, statementId: stmt.id, answer: 'agree' });
    }

    // Reload from disk to verify persistence
    const reloaded = new RoomStore(dataFile);
    await reloaded.init();
    const persisted = reloaded.getRoom(room.code);
    const finalView = reloaded.buildPublicRoomView(persisted, p1Id);
    assert.equal(finalView.bothCompleted, true);
    assert.equal(finalView.report.overallPct, 100);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

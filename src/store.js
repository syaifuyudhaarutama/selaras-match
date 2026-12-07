import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getPackageStatements, PACKAGES } from './questions.js';
import { computeCompatibilityReport, isValidAnswer, scorePair } from './scoring.js';

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export class RoomStore {
  constructor(dataFilePath) {
    this.dataFilePath = dataFilePath;
    this.rooms = new Map();
    this.subscribers = new Map(); // code -> Set<{ res, playerId }>
    this.writeQueue = Promise.resolve();
  }

  async init() {
    await fs.mkdir(path.dirname(this.dataFilePath), { recursive: true });
    try {
      const raw = await fs.readFile(this.dataFilePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.rooms)) {
        for (const room of parsed.rooms) {
          if (room && room.code) {
            this.rooms.set(room.code, room);
          }
        }
      }
    } catch (err) {
      if (err.code !== 'ENOENT') {
        throw err;
      }
      await this.persist();
    }
  }

  persist() {
    const payload = JSON.stringify({ rooms: Array.from(this.rooms.values()) }, null, 2);
    this.writeQueue = this.writeQueue.then(async () => {
      const tmpPath = `${this.dataFilePath}.tmp`;
      await fs.writeFile(tmpPath, payload, 'utf8');
      await fs.rename(tmpPath, this.dataFilePath);
    });
    return this.writeQueue;
  }

  generateCode() {
    let suffix = '';
    for (let i = 0; i < 6; i += 1) {
      const idx = crypto.randomInt(0, CODE_ALPHABET.length);
      suffix += CODE_ALPHABET[idx];
    }
    const code = `SLR-${suffix}`;
    return this.rooms.has(code) ? this.generateCode() : code;
  }

  normalizeCode(rawCode) {
    return String(rawCode || '').trim().toUpperCase();
  }

  sanitizeName(rawName) {
    return String(rawName || '').trim().replace(/\s+/g, ' ').slice(0, 32);
  }

  async createRoom({ name, packageId }) {
    const cleanName = this.sanitizeName(name);
    if (!cleanName) {
      throw new ValidationError('Nama panggilan wajib diisi.');
    }
    const resolvedPackage = PACKAGES[packageId] ? packageId : 'lengkap';
    const now = new Date().toISOString();
    const code = this.generateCode();
    const playerId = crypto.randomUUID();

    const room = {
      code,
      packageId: resolvedPackage,
      createdAt: now,
      updatedAt: now,
      players: {
        p1: {
          id: playerId,
          name: cleanName,
          answers: {},
          completed: false,
          completedAt: null
        },
        p2: null
      }
    };

    this.rooms.set(code, room);
    await this.persist();
    return { room, playerId, role: 'p1' };
  }

  getRoom(rawCode) {
    const code = this.normalizeCode(rawCode);
    return this.rooms.get(code) || null;
  }

  async joinRoom(rawCode, { name }) {
    const room = this.getRoom(rawCode);
    if (!room) {
      throw new NotFoundError('Kode room tidak ditemukan. Periksa kembali kode dari pasanganmu.');
    }
    const cleanName = this.sanitizeName(name);
    if (!cleanName) {
      throw new ValidationError('Nama panggilan wajib diisi.');
    }

    if (room.players.p2) {
      throw new ConflictError(`Room ini sudah diisi oleh ${room.players.p1.name} dan ${room.players.p2.name}.`);
    }

    const playerId = crypto.randomUUID();
    room.players.p2 = {
      id: playerId,
      name: cleanName,
      answers: {},
      completed: false,
      completedAt: null
    };
    room.updatedAt = new Date().toISOString();
    await this.persist();
    this.notifySubscribers(room.code);
    return { room, playerId, role: 'p2' };
  }

  async submitAnswer(rawCode, { playerId, statementId, answer }) {
    const room = this.getRoom(rawCode);
    if (!room) {
      throw new NotFoundError('Room tidak ditemukan.');
    }
    if (!isValidAnswer(answer)) {
      throw new ValidationError('Pilihan jawaban tidak valid.');
    }

    const statements = getPackageStatements(room.packageId);
    const validIds = new Set(statements.map((s) => s.id));
    if (!validIds.has(statementId)) {
      throw new ValidationError('Pernyataan tidak ditemukan dalam paket ini.');
    }

    let role = null;
    let player = null;
    if (room.players.p1?.id === playerId) {
      role = 'p1';
      player = room.players.p1;
    } else if (room.players.p2?.id === playerId) {
      role = 'p2';
      player = room.players.p2;
    } else {
      throw new ForbiddenError('Sesi pemain tidak dikenali di room ini.');
    }

    player.answers[statementId] = answer;
    const answeredCount = statements.filter((s) => isValidAnswer(player.answers[s.id])).length;
    if (answeredCount === statements.length && !player.completed) {
      player.completed = true;
      player.completedAt = new Date().toISOString();
    }
    room.updatedAt = new Date().toISOString();

    await this.persist();
    this.notifySubscribers(room.code);
    return { room, role };
  }

  buildPublicRoomView(room, viewerPlayerId = null) {
    const statements = getPackageStatements(room.packageId);
    const pkg = PACKAGES[room.packageId] || PACKAGES.lengkap;
    const p1 = room.players.p1;
    const p2 = room.players.p2;

    let viewerRole = 'guest';
    if (viewerPlayerId && p1?.id === viewerPlayerId) {
      viewerRole = 'p1';
    } else if (viewerPlayerId && p2?.id === viewerPlayerId) {
      viewerRole = 'p2';
    }

    const bothCompleted = Boolean(p1?.completed && p2?.completed);
    const viewerPlayer = viewerRole === 'p1' ? p1 : viewerRole === 'p2' ? p2 : null;

    const pieces = statements.map((stmt, index) => {
      const a1 = p1?.answers?.[stmt.id] || null;
      const a2 = p2?.answers?.[stmt.id] || null;
      const viewerAnswered = viewerPlayer ? Boolean(viewerPlayer.answers?.[stmt.id]) : false;

      let status = 'empty';
      if (a1 && a2 && (bothCompleted || viewerAnswered)) {
        const scored = scorePair(a1, a2);
        status = scored ? scored.tier : 'empty';
      } else if (viewerRole === 'p1' && a1) {
        status = 'waiting-partner';
      } else if (viewerRole === 'p2' && a2) {
        status = 'waiting-partner';
      } else if (viewerRole === 'guest' && a1 && !a2) {
        status = 'p1-filled';
      }

      return {
        index,
        number: index + 1,
        id: stmt.id,
        status
      };
    });

    const p1AnsweredCount = statements.filter((s) => isValidAnswer(p1?.answers?.[s.id])).length;
    const p2AnsweredCount = p2
      ? statements.filter((s) => isValidAnswer(p2.answers?.[s.id])).length
      : 0;

    return {
      code: room.code,
      packageId: pkg.id,
      packageTitle: pkg.title,
      totalStatements: statements.length,
      createdAt: room.createdAt,
      updatedAt: room.updatedAt,
      viewerRole,
      bothCompleted,
      canJoinAsP2: !p2,
      viewerAnswers: viewerPlayer ? { ...viewerPlayer.answers } : {},
      p1: {
        name: p1.name,
        answeredCount: p1AnsweredCount,
        completed: Boolean(p1.completed)
      },
      p2: p2
        ? {
            name: p2.name,
            answeredCount: p2AnsweredCount,
            completed: Boolean(p2.completed)
          }
        : null,
      pieces,
      statements: statements.map((s, index) => ({
        index,
        number: index + 1,
        id: s.id,
        dimension: s.dimension,
        text: s.text
      })),
      report: bothCompleted ? computeCompatibilityReport(room) : null
    };
  }

  subscribe(rawCode, res, playerId) {
    const code = this.normalizeCode(rawCode);
    if (!this.subscribers.has(code)) {
      this.subscribers.set(code, new Set());
    }
    const entry = { res, playerId };
    this.subscribers.get(code).add(entry);

    return () => {
      const set = this.subscribers.get(code);
      if (set) {
        set.delete(entry);
        if (set.size === 0) {
          this.subscribers.delete(code);
        }
      }
    };
  }

  notifySubscribers(rawCode) {
    const code = this.normalizeCode(rawCode);
    const room = this.rooms.get(code);
    const subs = this.subscribers.get(code);
    if (!room || !subs) return;

    for (const sub of subs) {
      const view = this.buildPublicRoomView(room, sub.playerId);
      const data = `event: room_update\ndata: ${JSON.stringify(view)}\n\n`;
      try {
        sub.res.write(data);
      } catch {
        subs.delete(sub);
      }
    }
  }
}

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.statusCode = 400;
  }
}

export class NotFoundError extends Error {
  constructor(message) {
    super(message);
    this.statusCode = 404;
  }
}

export class ConflictError extends Error {
  constructor(message) {
    super(message);
    this.statusCode = 409;
  }
}

export class ForbiddenError extends Error {
  constructor(message) {
    super(message);
    this.statusCode = 403;
  }
}

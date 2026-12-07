import { renderHeartPuzzleSvg, generateHeartPieceGeometry } from './heart-puzzle.js';
import {
  PACKAGES,
  ANSWER_OPTIONS,
  DIMENSIONS,
  getPackageStatements,
  scorePair,
  computeCompatibilityReport,
  encodeSharePayload,
  decodeSharePayload
} from './shared-game.js';

const STORAGE_SESSIONS_KEY = 'selaras_sessions_v1';
const STORAGE_THEME_KEY = 'selaras_theme_v1';

const CHOICE_OPTIONS = ANSWER_OPTIONS.map((o) => ({ id: o.id, label: o.label }));

const appRoot = document.getElementById('app-root');
const announcer = document.getElementById('live-announcer');
const toastRegion = document.getElementById('toast-region');
const themeToggleBtn = document.getElementById('theme-toggle');
const mobileThemeToggleBtn = document.getElementById('mobile-theme-toggle');
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileDrawer = document.getElementById('mobile-drawer');

const state = {
  view: 'landing', // landing | how | create | join | quiz | waiting | result | loading | error
  backendOnline: false,
  meta: null,
  selectedPackageId: 'lengkap',
  room: null,
  playerId: null,
  prefillCode: '',
  inviterName: '',
  currentIndex: 0,
  selectedPieceIndex: null,
  resultFilter: 'all',
  errorMessage: '',
  errorActionLabel: 'Kembali ke Beranda',
  sse: null,
  sseConnected: false
};

// ---------- Helpers ----------

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, val] of Object.entries(attrs)) {
    if (val === undefined || val === null || val === false) continue;
    if (key === 'className') {
      node.className = val;
    } else if (key === 'textContent') {
      node.textContent = val;
    } else if (key.startsWith('on') && typeof val === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), val);
    } else if (key === 'dataset' && typeof val === 'object') {
      for (const [dk, dv] of Object.entries(val)) {
        node.dataset[dk] = dv;
      }
    } else {
      node.setAttribute(key, val === true ? '' : String(val));
    }
  }
  const childList = Array.isArray(children) ? children : [children];
  for (const child of childList) {
    if (child === null || child === undefined || child === false) continue;
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

function announce(msg) {
  announcer.textContent = '';
  requestAnimationFrame(() => {
    announcer.textContent = msg;
  });
}

function showToast(message) {
  const item = el('div', { className: 'toast-item', role: 'status', textContent: message });
  toastRegion.appendChild(item);
  announce(message);
  setTimeout(() => {
    item.remove();
  }, 3200);
}

function loadSessions() {
  try {
    const raw = localStorage.getItem(STORAGE_SESSIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveSession(code, info) {
  try {
    const all = loadSessions();
    all[code] = {
      ...all[code],
      ...info,
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_SESSIONS_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota issues
  }
}

function getSession(code) {
  const all = loadSessions();
  return all[String(code || '').toUpperCase()] || null;
}

function getRecentSessions() {
  const all = loadSessions();
  return Object.entries(all)
    .map(([code, data]) => ({ code, ...data }))
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
    .slice(0, 5);
}

function basePageUrl() {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  return url;
}

function generateLocalCode() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SLR-${out}`;
}

function buildStaticRoom({
  code,
  packageId,
  p1Name,
  p1Answers = {},
  p1Completed = false,
  p2Name = null,
  p2Answers = {},
  p2Completed = false,
  viewerRole = 'p1'
}) {
  const pkg = PACKAGES[packageId] || PACKAGES.lengkap;
  const statements = getPackageStatements(pkg.id);
  const bothCompleted = Boolean(p1Completed && p2Completed);
  const viewerAnswers = viewerRole === 'p1' ? { ...p1Answers } : viewerRole === 'p2' ? { ...p2Answers } : {};

  const pieces = statements.map((stmt, index) => {
    const a1 = p1Answers[stmt.id] || null;
    const a2 = p2Answers[stmt.id] || null;
    const viewerAnswered = Boolean(viewerAnswers[stmt.id]);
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
    return { index, number: index + 1, id: stmt.id, status };
  });

  const report = bothCompleted
    ? computeCompatibilityReport({
        packageId: pkg.id,
        players: {
          p1: { name: p1Name, answers: p1Answers, completed: true },
          p2: { name: p2Name, answers: p2Answers, completed: true }
        }
      })
    : null;

  return {
    mode: 'static',
    code,
    packageId: pkg.id,
    packageTitle: pkg.title,
    totalStatements: statements.length,
    viewerRole,
    bothCompleted,
    canJoinAsP2: !p2Name,
    viewerAnswers,
    p1: {
      name: p1Name,
      answers: { ...p1Answers },
      answeredCount: statements.filter((s) => Boolean(p1Answers[s.id])).length,
      completed: p1Completed
    },
    p2: p2Name
      ? {
          name: p2Name,
          answers: { ...p2Answers },
          answeredCount: statements.filter((s) => Boolean(p2Answers[s.id])).length,
          completed: p2Completed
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
    report
  };
}

function buildShareUrl(room) {
  const url = basePageUrl();
  if (room?.mode === 'static') {
    const token = encodeSharePayload({
      code: room.code,
      packageId: room.packageId,
      p1Name: room.p1.name,
      p1Answers: room.p1.answers,
      p2Name: room.bothCompleted ? room.p2?.name : '',
      p2Answers: room.bothCompleted ? room.p2?.answers : null
    });
    url.searchParams.set('d', token);
    return url.toString();
  }
  url.searchParams.set('k', room.code);
  if (room.p1?.name) {
    url.searchParams.set('n', room.p1.name);
  }
  return url.toString();
}

async function copyText(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
  } catch {
    const input = document.createElement('input');
    input.value = text;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    input.remove();
    showToast(successMsg);
  }
}

// ---------- Theme ----------

function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  const isDark = next === 'dark';
  themeToggleBtn.setAttribute('aria-pressed', String(isDark));
  themeToggleBtn.setAttribute(
    'aria-label',
    isDark ? 'Ganti ke mode terang' : 'Ganti ke mode malam'
  );
  const labelSpan = themeToggleBtn.querySelector('.theme-label');
  if (labelSpan) {
    labelSpan.textContent = isDark ? 'Terang' : 'Malam';
  }
  mobileThemeToggleBtn.textContent = isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Malam';
  try {
    localStorage.setItem(STORAGE_THEME_KEY, next);
  } catch {
    // Ignore
  }
}

function toggleTheme() {
  const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

function closeMobileDrawer(restoreFocus = false) {
  if (!mobileDrawer.hidden) {
    mobileDrawer.hidden = true;
    mobileMenuBtn.setAttribute('aria-expanded', 'false');
    if (restoreFocus) {
      mobileMenuBtn.focus();
    }
  }
}

// ---------- API & SSE ----------

async function apiRequest(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Terjadi gangguan koneksi ke server.');
  }
  return data;
}

function closeSse() {
  if (state.sse) {
    state.sse.close();
    state.sse = null;
  }
  state.sseConnected = false;
}

function connectRoomSse(code, playerId) {
  if (!state.backendOnline) return;
  closeSse();
  const url = new URL(`api/rooms/${encodeURIComponent(code)}/events`, basePageUrl());
  if (playerId) {
    url.searchParams.set('playerId', playerId);
  }
  const source = new EventSource(url.toString());
  state.sse = source;

  source.addEventListener('open', () => {
    state.sseConnected = true;
    updateLiveBarOnly();
  });

  source.addEventListener('room_update', (event) => {
    try {
      const updatedRoom = JSON.parse(event.data);
      const prevBoth = state.room?.bothCompleted;
      state.room = updatedRoom;
      state.sseConnected = true;

      if (updatedRoom.bothCompleted && !prevBoth && (state.view === 'waiting' || state.view === 'quiz')) {
        state.view = 'result';
        state.selectedPieceIndex = 0;
        showToast('Kedua pemain selesai. Rapor kecocokan siap dilihat.');
        render();
        return;
      }

      if (state.view === 'waiting' || state.view === 'quiz') {
        updateLiveBarOnly();
        updateQuizHeartOnly();
      }
    } catch {
      // Ignore malformed frame
    }
  });

  source.addEventListener('error', () => {
    state.sseConnected = false;
    updateLiveBarOnly();
  });
}

function getPartnerProgressText(room) {
  if (!room) return '';
  if (room.mode === 'static') {
    if (room.viewerRole === 'p1') {
      return 'Mode link online: setelah selesai menjawab, kamu akan mendapat tautan untuk dikirim ke pasanganmu.';
    }
    return `${room.p1.name} sudah menyelesaikan semua pernyataan.`;
  }
  if (room.viewerRole === 'p1') {
    if (!room.p2) {
      return 'Menunggu pasangan masuk lewat kode atau link undangan.';
    }
    if (room.p2.completed) {
      return `${room.p2.name} sudah selesai mengisi semua pernyataan.`;
    }
    return `${room.p2.name} sudah bergabung (${room.p2.answeredCount}/${room.totalStatements} terjawab).`;
  }
  if (room.viewerRole === 'p2') {
    if (room.p1.completed) {
      return `${room.p1.name} sudah menyelesaikan semua pernyataan.`;
    }
    return `${room.p1.name} sedang mengisi (${room.p1.answeredCount}/${room.totalStatements} terjawab).`;
  }
  return '';
}

function updateLiveBarOnly() {
  const bar = document.getElementById('live-partner-status');
  const dot = document.getElementById('live-status-dot');
  if (bar && state.room) {
    bar.textContent = getPartnerProgressText(state.room);
  }
  if (dot) {
    dot.className = `status-dot${state.sseConnected || state.room?.mode === 'static' ? ' is-online' : ''}`;
  }
}

function updateQuizHeartOnly() {
  const slot = document.getElementById('quiz-heart-slot');
  if (!slot || !state.room) return;
  slot.innerHTML = '';
  slot.appendChild(
    renderHeartPuzzleSvg({
      pieces: state.room.pieces,
      size: 'sm',
      interactive: false
    })
  );
}

// ---------- Navigation & Room Entry ----------

function syncUrlRoom(roomOrNull) {
  const url = basePageUrl();
  if (roomOrNull) {
    if (roomOrNull.mode === 'static') {
      if (roomOrNull.p1?.completed) {
        url.searchParams.set(
          'd',
          encodeSharePayload({
            code: roomOrNull.code,
            packageId: roomOrNull.packageId,
            p1Name: roomOrNull.p1.name,
            p1Answers: roomOrNull.p1.answers,
            p2Name: roomOrNull.bothCompleted ? roomOrNull.p2?.name : '',
            p2Answers: roomOrNull.bothCompleted ? roomOrNull.p2?.answers : null
          })
        );
      }
    } else {
      url.searchParams.set('k', roomOrNull.code);
      if (roomOrNull.p1?.name) {
        url.searchParams.set('n', roomOrNull.p1.name);
      }
    }
  }
  history.replaceState(null, '', url.toString());
}

async function navigateTo(nextView, opts = {}) {
  closeMobileDrawer(false);
  if (nextView !== 'quiz' && nextView !== 'waiting' && nextView !== 'result') {
    closeSse();
  }
  if (opts.clearUrl) {
    syncUrlRoom(null);
  }
  state.view = nextView;
  if (opts.packageId) {
    state.selectedPackageId = opts.packageId;
  }
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function openStaticToken(token) {
  const decoded = decodeSharePayload(token);
  if (!decoded) {
    state.view = 'error';
    state.errorMessage = 'Tautan undangan tidak lengkap atau sudah berubah. Minta pasanganmu mengirim ulang link dari aplikasi.';
    state.errorActionLabel = 'Tempel Link atau Kode Lain';
    render();
    return;
  }

  state.inviterName = decoded.p1Name;
  state.prefillCode = decoded.code;

  if (decoded.p2Name && decoded.p2Answers) {
    const room = buildStaticRoom({
      code: decoded.code,
      packageId: decoded.packageId,
      p1Name: decoded.p1Name,
      p1Answers: decoded.p1Answers,
      p1Completed: true,
      p2Name: decoded.p2Name,
      p2Answers: decoded.p2Answers,
      p2Completed: true,
      viewerRole: 'p2'
    });
    state.room = room;
    state.selectedPieceIndex = 0;
    saveSession(room.code, {
      mode: 'static',
      p1Name: room.p1.name,
      p2Name: room.p2.name,
      shareToken: token
    });
    syncUrlRoom(room);
    state.view = 'result';
    render();
    return;
  }

  const room = buildStaticRoom({
    code: decoded.code,
    packageId: decoded.packageId,
    p1Name: decoded.p1Name,
    p1Answers: decoded.p1Answers,
    p1Completed: true,
    viewerRole: 'guest'
  });
  state.room = room;
  state.view = 'join';
  render();
}

async function openRoomByCode(rawInput, inviterHint = '') {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    state.view = 'join';
    state.prefillCode = '';
    render();
    return;
  }

  // Support pasting a full invite URL or raw token directly
  if (trimmed.includes('d=')) {
    try {
      const parsed = new URL(trimmed, window.location.origin);
      const token = parsed.searchParams.get('d');
      if (token) {
        openStaticToken(token);
        return;
      }
    } catch {
      // Fall through
    }
  }
  if (trimmed.length > 24 && !trimmed.toUpperCase().startsWith('SLR-')) {
    const maybe = decodeSharePayload(trimmed);
    if (maybe) {
      openStaticToken(trimmed);
      return;
    }
  }

  const code = trimmed.toUpperCase();
  const saved = getSession(code);

  if (!state.backendOnline) {
    if (saved?.shareToken) {
      openStaticToken(saved.shareToken);
      return;
    }
    state.view = 'error';
    state.errorMessage =
      'Kode room saja tidak tersimpan lintas perangkat di mode link online. Minta pasanganmu mengirim link undangan lengkap (yang berawalan alamat halaman dan parameter ?d=...).';
    state.errorActionLabel = 'Tempel Link Undangan';
    render();
    return;
  }

  state.view = 'loading';
  state.prefillCode = code;
  state.inviterName = inviterHint;
  render();

  const playerId = saved?.playerId || null;

  try {
    const query = playerId ? `?playerId=${encodeURIComponent(playerId)}` : '';
    const data = await apiRequest(`api/rooms/${encodeURIComponent(code)}${query}`);
    const room = data.room;
    state.room = room;
    state.playerId = room.viewerRole !== 'guest' ? playerId : null;
    state.inviterName = inviterHint || room.p1.name;
    syncUrlRoom(room);

    if (room.bothCompleted) {
      state.view = 'result';
      state.selectedPieceIndex = 0;
      connectRoomSse(room.code, state.playerId);
      render();
      return;
    }

    if (room.viewerRole === 'p1' || room.viewerRole === 'p2') {
      const me = room.viewerRole === 'p1' ? room.p1 : room.p2;
      saveSession(room.code, {
        playerId: state.playerId,
        role: room.viewerRole,
        myName: me.name,
        p1Name: room.p1.name,
        p2Name: room.p2?.name || ''
      });
      connectRoomSse(room.code, state.playerId);
      if (me.completed) {
        state.view = 'waiting';
      } else {
        const firstUnanswered = room.statements.findIndex((s) => !room.viewerAnswers[s.id]);
        state.currentIndex = firstUnanswered >= 0 ? firstUnanswered : 0;
        state.view = 'quiz';
      }
      render();
      return;
    }

    state.view = 'join';
    render();
  } catch (err) {
    state.view = 'error';
    state.errorMessage = err.message || 'Gagal membuka room.';
    state.errorActionLabel = 'Masukkan Kode Lain';
    render();
  }
}

// ---------- PNG Result Card Exporter ----------

function downloadResultCardPng(room) {
  const report = room.report;
  if (!report) return;

  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 1140;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#FAF5F0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E4CFD5';
  ctx.lineWidth = 3;
  roundRect(ctx, 48, 48, 864, 1044, 32, true, true);

  ctx.fillStyle = '#7C1D3A';
  ctx.font = '700 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Selaras | Rapor Kecocokan', 480, 118);

  ctx.fillStyle = '#6B4F56';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(`${room.p1.name} & ${room.p2.name}  |  Kode ${room.code}`, 480, 158);

  const geoms = generateHeartPieceGeometry(report.totalPieces);
  const colorByTier = {
    match: '#E5486F',
    partial: '#7D4DBA',
    mismatch: '#3B73A8'
  };

  ctx.save();
  ctx.translate(324, 185);
  ctx.scale(1.3, 1.3);
  const heartClip = new Path2D(
    'M120 205 C115 201 22 142 22 76 C22 40 49 16 80 16 C100 16 114 27 120 40 C126 27 140 16 160 16 C191 16 218 40 218 76 C218 142 125 201 120 205 Z'
  );
  ctx.save();
  ctx.clip(heartClip);
  geoms.forEach((g, idx) => {
    const item = report.items[idx];
    const p = new Path2D(g.d);
    ctx.fillStyle = colorByTier[item?.tier] || '#F4E7E4';
    ctx.fill(p);
    ctx.strokeStyle = '#FAF5F0';
    ctx.lineWidth = 1.6;
    ctx.stroke(p);
  });
  ctx.restore();
  ctx.strokeStyle = '#7C1D3A';
  ctx.lineWidth = 2.6;
  ctx.stroke(heartClip);
  ctx.restore();

  ctx.fillStyle = '#7C1D3A';
  ctx.font = '700 88px Georgia, serif';
  ctx.fillText(`${report.overallPct}%`, 480, 560);

  ctx.fillStyle = '#2A1A1D';
  ctx.font = '700 32px Georgia, serif';
  ctx.fillText(report.profile.title, 480, 610);

  const tiers = [
    { label: `Sependapat: ${report.counts.match}`, bg: '#FCE8EE', fg: '#9E1F46', x: 112 },
    { label: `Satu Langkah: ${report.counts.partial}`, bg: '#F2EBFB', fg: '#5B3480', x: 368 },
    { label: `Beda Kutub: ${report.counts.mismatch}`, bg: '#E9F1FA', fg: '#28527A', x: 624 }
  ];
  tiers.forEach((t) => {
    ctx.fillStyle = t.bg;
    roundRect(ctx, t.x, 650, 224, 56, 14, true, false);
    ctx.fillStyle = t.fg;
    ctx.font = '700 20px sans-serif';
    ctx.fillText(t.label, t.x + 112, 685);
  });

  ctx.textAlign = 'left';
  ctx.fillStyle = '#2A1A1D';
  ctx.font = '700 22px sans-serif';
  ctx.fillText('Skor per Dimensi', 112, 760);

  report.dimensions.slice(0, 6).forEach((dim, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 112 + col * 384;
    const y = 795 + row * 78;

    ctx.fillStyle = '#2A1A1D';
    ctx.font = '600 18px sans-serif';
    ctx.fillText(dim.label, x, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#7C1D3A';
    ctx.font = '700 18px monospace';
    ctx.fillText(`${dim.percentage}%`, x + 352, y);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#F2E4E0';
    roundRect(ctx, x, y + 12, 352, 14, 7, true, false);
    ctx.fillStyle = '#7C1D3A';
    const fillW = Math.max(12, Math.round((352 * dim.percentage) / 100));
    roundRect(ctx, x, y + 12, fillW, 14, 7, true, false);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#6B4F56';
  ctx.font = '500 18px sans-serif';
  ctx.fillText('Dibuat di Selaras (Tes Kecocokan Berdua)', 480, 1052);

  const link = document.createElement('a');
  link.download = `selaras-${room.code}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  showToast('Kartu hasil berhasil diunduh.');
}

function roundRect(ctx, x, y, width, height, radius, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

// ---------- Views ----------

function renderLanding() {
  const samplePieces = Array.from({ length: 24 }, (_, idx) => {
    const pattern = ['match', 'match', 'partial', 'match', 'mismatch', 'match', 'partial', 'match'];
    return { index: idx, number: idx + 1, status: pattern[idx % pattern.length] };
  });

  const packages = state.meta?.packages || Object.values(PACKAGES).map((p) => ({
    id: p.id,
    title: p.title,
    subtitle: p.subtitle,
    count: p.statementIds.length
  }));

  const recent = getRecentSessions();

  const heroSection = el('section', { className: 'landing-hero' }, [
    el('div', { className: 'hero-copy' }, [
      el('p', {
        className: 'hand-note',
        textContent: 'Main berdua dari jarak jauh atau sambil duduk berdampingan'
      }),
      el('h1', {
        className: 'hero-title',
        textContent: 'Seberapa nyambung isi kepala kalian berdua?'
      }),
      el('p', {
        className: 'hero-desc',
        textContent:
          'Jawab pernyataan yang sama dari perangkat masing-masing. Setiap jawaban mengisi satu keping puzzle hati, lalu lihat persentase kecocokan, perbedaan pandangan, dan topik deep talk kalian.'
      }),
      el('div', { className: 'hero-actions' }, [
        el('button', {
          type: 'button',
          className: 'btn-primary',
          textContent: 'Buat Room & Mulai Main',
          onClick: () => navigateTo('create', { clearUrl: true })
        }),
        el('button', {
          type: 'button',
          className: 'btn-secondary',
          textContent: state.backendOnline ? 'Punya Kode Pasangan?' : 'Buka Link Undangan',
          onClick: () => navigateTo('join')
        })
      ])
    ]),
    el('div', { className: 'hero-visual' }, [
      renderHeartPuzzleSvg({ pieces: samplePieces, size: 'md', interactive: false }),
      el('p', {
        className: 'hand-note',
        textContent: 'Hati kalian terbentuk keping demi keping'
      }),
      el('div', { className: 'puzzle-legend' }, [
        el('span', { className: 'legend-item' }, [
          el('span', { className: 'legend-swatch legend-swatch--match', 'aria-hidden': 'true' }),
          '100% Sependapat'
        ]),
        el('span', { className: 'legend-item' }, [
          el('span', { className: 'legend-swatch legend-swatch--partial', 'aria-hidden': 'true' }),
          '50% Satu Langkah'
        ]),
        el('span', { className: 'legend-item' }, [
          el('span', { className: 'legend-swatch legend-swatch--mismatch', 'aria-hidden': 'true' }),
          '0% Beda Kutub'
        ])
      ])
    ])
  ]);

  const packagesCard = el('section', { className: 'panel-card' }, [
    el('h2', { className: 'section-title', textContent: 'Pilih paket permainan' }),
    el('p', {
      className: 'field-hint',
      textContent: 'Semua hasil, detail kecocokan per dimensi, dan kartu rapor langsung terbuka penuh untuk kalian berdua.'
    }),
    el(
      'div',
      { className: 'mode-list' },
      packages.map((pkg) =>
        el('article', { className: 'mode-item' }, [
          el('div', { className: 'mode-item-head' }, [
            el('h3', { className: 'mode-item-title', textContent: pkg.title }),
            el('span', {
              className: 'mode-item-tag',
              textContent: `${pkg.count || (pkg.id === 'kilat' ? 12 : 24)} pernyataan`
            })
          ]),
          el('p', { className: 'mode-item-desc', textContent: pkg.subtitle }),
          el('div', { style: 'margin-top: 8px;' }, [
            el('button', {
              type: 'button',
              className: 'btn-secondary',
              textContent: `Mainkan ${pkg.id === 'kilat' ? 'Mode Kilat' : 'Paket Lengkap'}`,
              onClick: () => navigateTo('create', { packageId: pkg.id, clearUrl: true })
            })
          ])
        ])
      )
    )
  ]);

  const recentCard = el('section', { className: 'panel-card panel-card--flat' }, [
    el('h2', { className: 'section-title', textContent: 'Riwayat room di perangkat ini' }),
    recent.length === 0
      ? el('div', { style: 'margin-top: 12px;' }, [
          el('p', {
            className: 'field-hint',
            textContent:
              'Belum ada sesi yang tersimpan di peramban ini. Buat room baru atau buka tautan dari pasanganmu untuk mulai.'
          }),
          el('div', { style: 'margin-top: 14px;' }, [
            el('button', {
              type: 'button',
              className: 'btn-ghost',
              textContent: 'Lihat Cara Bermain',
              onClick: () => navigateTo('how')
            })
          ])
        ])
      : el(
          'div',
          { className: 'recent-list' },
          recent.map((item) =>
            el('div', { className: 'recent-row' }, [
              el('div', { className: 'recent-meta' }, [
                el('span', { className: 'recent-code', textContent: item.code }),
                el('span', {
                  className: 'recent-names',
                  textContent: item.p2Name
                    ? `${item.p1Name || 'Pemain 1'} & ${item.p2Name}`
                    : `${item.myName || item.p1Name || 'Room'} (menunggu pasangan)`
                })
              ]),
              el('button', {
                type: 'button',
                className: 'btn-secondary',
                textContent: 'Buka',
                onClick: () => (item.shareToken ? openStaticToken(item.shareToken) : openRoomByCode(item.code))
              })
            ])
          )
        )
  ]);

  return el('div', {}, [heroSection, el('div', { className: 'landing-split' }, [packagesCard, recentCard])]);
}

function renderHowToPlay() {
  const steps = [
    {
      num: '1',
      title: 'Pemain 1 membuat sesi dan menjawab pernyataan',
      desc: 'Masukkan nama panggilan dan pilih paket 24 atau 12 pernyataan. Setiap jawaban mengisi satu keping puzzle hati.'
    },
    {
      num: '2',
      title: 'Bagikan link undangan ke pasangan',
      desc: 'Kirim link undangan lewat chat (WhatsApp, Telegram, atau DM) agar pasanganmu bisa membuka dari perangkatnya sendiri.'
    },
    {
      num: '3',
      title: 'Pemain 2 menjawab pernyataan yang sama',
      desc: 'Setiap jawaban menyalakan keping puzzle hati dengan warna kecocokan: pink (100%), ungu (50%), atau biru (0%).'
    },
    {
      num: '4',
      title: 'Buka rapor kecocokan dan kirim balik hasilnya',
      desc: 'Begitu selesai, rapor langsung muncul: skor total, skor 6 dimensi, perbandingan jawaban, kartu PNG, serta link hasil untuk dikirim balik.'
    }
  ];

  return el('div', { className: 'narrow-stage' }, [
    el('div', { className: 'topbar-back' }, [
      el('button', {
        type: 'button',
        className: 'btn-ghost',
        textContent: '< Kembali',
        onClick: () => navigateTo('landing', { clearUrl: true })
      })
    ]),
    el('h1', { className: 'section-title', textContent: 'Cara bermain berdua' }),
    el('p', {
      className: 'field-hint',
      style: 'margin-top: 6px;',
      textContent: 'Dirancang untuk dimainkan berdua dari HP atau laptop masing-masing tanpa perlu daftar akun.'
    }),
    el(
      'div',
      { className: 'steps-grid' },
      steps.map((s) =>
        el('div', { className: 'step-card' }, [
          el('span', { className: 'step-num', textContent: s.num }),
          el('div', {}, [
            el('h2', { style: 'font-size: 1.05rem; margin-bottom: 4px;', textContent: s.title }),
            el('p', { className: 'field-hint', textContent: s.desc })
          ])
        ])
      )
    ),
    el('div', { className: 'hero-actions', style: 'margin-top: 22px;' }, [
      el('button', {
        type: 'button',
        className: 'btn-primary',
        textContent: 'Mulai sebagai Pemain 1',
        onClick: () => navigateTo('create', { clearUrl: true })
      }),
      el('button', {
        type: 'button',
        className: 'btn-secondary',
        textContent: 'Gabung sebagai Pemain 2',
        onClick: () => navigateTo('join')
      })
    ])
  ]);
}

function renderCreateRoom() {
  const packages = state.meta?.packages || Object.values(PACKAGES).map((p) => ({
    id: p.id,
    title: p.title,
    subtitle: p.subtitle
  }));

  const errorBox = el('div', { className: 'form-error', role: 'alert', hidden: true });
  const nameInput = el('input', {
    id: 'p1-name-input',
    type: 'text',
    className: 'text-input',
    maxlength: 32,
    autocomplete: 'nickname',
    placeholder: 'Nama panggilanmu'
  });
  const submitBtn = el('button', {
    type: 'submit',
    className: 'btn-primary btn-block',
    textContent: 'Buat Room & Mulai Menjawab'
  });

  const form = el(
    'form',
    {
      className: 'form-stack',
      novalidate: true,
      onSubmit: async (e) => {
        e.preventDefault();
        errorBox.hidden = true;
        nameInput.removeAttribute('aria-invalid');
        const name = nameInput.value.trim();
        if (!name) {
          errorBox.textContent = 'Isi nama panggilanmu terlebih dahulu agar pasanganmu mengenali undangannya.';
          errorBox.hidden = false;
          nameInput.setAttribute('aria-invalid', 'true');
          nameInput.focus();
          return;
        }
        const checkedPkg = form.querySelector('input[name="pkg"]:checked');
        const packageId = checkedPkg ? checkedPkg.value : state.selectedPackageId;

        if (!state.backendOnline) {
          const code = generateLocalCode();
          state.room = buildStaticRoom({
            code,
            packageId,
            p1Name: name,
            p1Answers: {},
            p1Completed: false,
            viewerRole: 'p1'
          });
          state.playerId = 'local-p1';
          state.currentIndex = 0;
          state.view = 'quiz';
          showToast(`Sesi ${code} dimulai.`);
          render();
          return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = 'Membuat room...';
        try {
          const data = await apiRequest('api/rooms', {
            method: 'POST',
            body: JSON.stringify({ name, packageId })
          });
          state.room = data.room;
          state.playerId = data.playerId;
          state.currentIndex = 0;
          saveSession(data.room.code, {
            playerId: data.playerId,
            role: 'p1',
            myName: name,
            p1Name: name
          });
          syncUrlRoom(data.room);
          connectRoomSse(data.room.code, data.playerId);
          state.view = 'quiz';
          showToast(`Room ${data.room.code} dibuat.`);
          render();
        } catch (err) {
          errorBox.textContent = err.message;
          errorBox.hidden = false;
          submitBtn.disabled = false;
          submitBtn.textContent = 'Buat Room & Mulai Menjawab';
        }
      }
    },
    [
      errorBox,
      el('div', { className: 'field-group' }, [
        el('label', { className: 'field-label', for: 'p1-name-input', textContent: 'Nama panggilanmu (Pemain 1)' }),
        nameInput,
        el('p', {
          className: 'field-hint',
          textContent: 'Nama ini akan muncul pada tautan undangan dan rapor hasil berdua.'
        })
      ]),
      el('div', { className: 'field-group' }, [
        el('span', { className: 'field-label', textContent: 'Pilih jumlah keping hati' }),
        el(
          'div',
          { className: 'package-picker' },
          packages.map((pkg) => {
            const checked = pkg.id === state.selectedPackageId;
            return el('label', { className: 'package-radio' }, [
              el('input', {
                type: 'radio',
                name: 'pkg',
                value: pkg.id,
                checked
              }),
              el('span', {}, [
                el('span', { className: 'package-title', textContent: pkg.title }),
                el('span', { className: 'package-sub', textContent: pkg.subtitle })
              ])
            ]);
          })
        )
      ]),
      submitBtn
    ]
  );

  return el('div', { className: 'narrow-stage' }, [
    el('div', { className: 'topbar-back' }, [
      el('button', {
        type: 'button',
        className: 'btn-ghost',
        textContent: '< Kembali',
        onClick: () => navigateTo('landing', { clearUrl: true })
      })
    ]),
    el('div', { className: 'panel-card' }, [
      el('h1', { className: 'section-title', textContent: 'Buat room permainan berdua' }),
      el('p', {
        className: 'field-hint',
        style: 'margin-top: 6px;',
        textContent: state.backendOnline
          ? 'Setelah room dibuat, kamu bisa langsung membagikan kode atau menjawab lebih dulu.'
          : 'Jawab pernyataanmu lebih dulu, lalu dapatkan tautan undangan online untuk dikirim ke pasanganmu.'
      }),
      form
    ])
  ]);
}

function renderJoinRoom() {
  const prefilledRoom = state.room && state.room.code === state.prefillCode ? state.room : null;
  const isStaticInvite = Boolean(prefilledRoom && prefilledRoom.mode === 'static' && !prefilledRoom.bothCompleted);
  const inviterDisplay = state.inviterName || prefilledRoom?.p1?.name || '';
  const alreadyFull = Boolean(prefilledRoom && !prefilledRoom.canJoinAsP2);

  const errorBox = el('div', { className: 'form-error', role: 'alert', hidden: !alreadyFull });
  if (alreadyFull) {
    errorBox.textContent = `Room ${prefilledRoom.code} sudah penuh (${prefilledRoom.p1.name} & ${prefilledRoom.p2.name}). Kamu bisa melihat progres atau memasukkan kode lain.`;
  }

  const codeInput = el('input', {
    id: 'join-code-input',
    type: 'text',
    className: 'text-input text-input--code',
    autocomplete: 'off',
    placeholder: state.backendOnline ? 'SLR-XXXXXX' : 'Tempel link undangan (?d=...) atau kode',
    value: state.prefillCode || '',
    readonly: isStaticInvite
  });

  const nameInput = el('input', {
    id: 'join-name-input',
    type: 'text',
    className: 'text-input',
    maxlength: 32,
    autocomplete: 'nickname',
    placeholder: 'Nama panggilanmu'
  });

  const submitBtn = el('button', {
    type: 'submit',
    className: 'btn-primary btn-block',
    textContent: 'Masuk & Mulai Jawab',
    disabled: alreadyFull
  });

  const form = el(
    'form',
    {
      className: 'form-stack',
      novalidate: true,
      onSubmit: async (e) => {
        e.preventDefault();
        errorBox.hidden = true;
        codeInput.removeAttribute('aria-invalid');
        nameInput.removeAttribute('aria-invalid');

        const rawCodeVal = codeInput.value.trim();
        const name = nameInput.value.trim();

        if (!rawCodeVal) {
          errorBox.textContent = 'Masukkan kode unik atau tempel link undangan dari pasanganmu.';
          errorBox.hidden = false;
          codeInput.setAttribute('aria-invalid', 'true');
          codeInput.focus();
          return;
        }
        if (!name) {
          errorBox.textContent = 'Masukkan nama panggilanmu terlebih dahulu.';
          errorBox.hidden = false;
          nameInput.setAttribute('aria-invalid', 'true');
          nameInput.focus();
          return;
        }

        // Static invite already loaded via ?d= token
        if (isStaticInvite && prefilledRoom) {
          state.room = buildStaticRoom({
            code: prefilledRoom.code,
            packageId: prefilledRoom.packageId,
            p1Name: prefilledRoom.p1.name,
            p1Answers: prefilledRoom.p1.answers,
            p1Completed: true,
            p2Name: name,
            p2Answers: {},
            p2Completed: false,
            viewerRole: 'p2'
          });
          state.playerId = 'local-p2';
          state.currentIndex = 0;
          state.view = 'quiz';
          showToast(`Mulai menjawab bersama ${prefilledRoom.p1.name}.`);
          render();
          return;
        }

        // If user pasted a static URL or token in the input box
        if (!state.backendOnline || rawCodeVal.includes('d=')) {
          let token = rawCodeVal;
          if (rawCodeVal.includes('d=')) {
            try {
              const parsedUrl = new URL(rawCodeVal, window.location.origin);
              token = parsedUrl.searchParams.get('d') || rawCodeVal;
            } catch {
              // Ignore
            }
          }
          const decoded = decodeSharePayload(token);
          if (decoded) {
            state.room = buildStaticRoom({
              code: decoded.code,
              packageId: decoded.packageId,
              p1Name: decoded.p1Name,
              p1Answers: decoded.p1Answers,
              p1Completed: true,
              p2Name: decoded.p2Answers ? decoded.p2Name : name,
              p2Answers: decoded.p2Answers || {},
              p2Completed: Boolean(decoded.p2Answers),
              viewerRole: 'p2'
            });
            state.playerId = 'local-p2';
            state.currentIndex = 0;
            if (decoded.p2Answers) {
              state.view = 'result';
              state.selectedPieceIndex = 0;
            } else {
              state.view = 'quiz';
            }
            render();
            return;
          }
          if (!state.backendOnline) {
            const saved = getSession(rawCodeVal.toUpperCase());
            if (saved?.shareToken) {
              openStaticToken(saved.shareToken);
              return;
            }
            errorBox.textContent = 'Tempel link undangan lengkap dari pasanganmu (yang memiliki ?d=...) agar jawabanmu bisa dicocokkan.';
            errorBox.hidden = false;
            codeInput.setAttribute('aria-invalid', 'true');
            return;
          }
        }

        const code = rawCodeVal.toUpperCase();
        const existing = getSession(code);
        if (existing?.playerId) {
          openRoomByCode(code);
          return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = 'Memeriksa kode...';
        try {
          const data = await apiRequest(`api/rooms/${encodeURIComponent(code)}/join`, {
            method: 'POST',
            body: JSON.stringify({ name })
          });
          state.room = data.room;
          state.playerId = data.playerId;
          state.currentIndex = 0;
          saveSession(data.room.code, {
            playerId: data.playerId,
            role: 'p2',
            myName: name,
            p1Name: data.room.p1.name,
            p2Name: name
          });
          syncUrlRoom(data.room);
          connectRoomSse(data.room.code, data.playerId);
          state.view = 'quiz';
          showToast(`Berhasil bergabung ke room ${data.room.code}.`);
          render();
        } catch (err) {
          errorBox.textContent = err.message;
          errorBox.hidden = false;
          submitBtn.disabled = false;
          submitBtn.textContent = 'Masuk & Mulai Jawab';
        }
      }
    },
    [
      errorBox,
      el('div', { className: 'field-group' }, [
        el('label', {
          className: 'field-label',
          for: 'join-code-input',
          textContent: state.backendOnline || isStaticInvite ? 'Kode unik room' : 'Link undangan atau kode room'
        }),
        codeInput
      ]),
      el('div', { className: 'field-group' }, [
        el('label', { className: 'field-label', for: 'join-name-input', textContent: 'Nama panggilanmu (Pemain 2)' }),
        nameInput
      ]),
      submitBtn
    ]
  );

  return el('div', { className: 'narrow-stage' }, [
    el('div', { className: 'topbar-back' }, [
      el('button', {
        type: 'button',
        className: 'btn-ghost',
        textContent: '< Kembali',
        onClick: () => navigateTo('landing', { clearUrl: true })
      })
    ]),
    el('div', { className: 'panel-card' }, [
      inviterDisplay
        ? el('p', {
            className: 'hand-note',
            style: 'margin-bottom: 6px;',
            textContent: `${inviterDisplay} mengajakmu menyusun puzzle hati bersama`
          })
        : null,
      el('h1', {
        className: 'section-title',
        textContent: isStaticInvite ? `Undangan dari ${inviterDisplay}` : 'Masukkan kode dari pasanganmu'
      }),
      el('p', {
        className: 'field-hint',
        style: 'margin-top: 6px;',
        textContent: isStaticInvite
          ? `${inviterDisplay} sudah mengisi ${prefilledRoom.totalStatements} pernyataan. Masukkan namamu untuk menjawab dan melihat hati kalian menyala.`
          : 'Masukkan kode room atau tempel tautan dari pasanganmu untuk menjawab pernyataan yang sama.'
      }),
      form
    ])
  ]);
}

function renderQuiz() {
  const room = state.room;
  if (!room) return renderLanding();

  const total = room.totalStatements;
  const idx = Math.max(0, Math.min(state.currentIndex, total - 1));
  const stmt = room.statements[idx];
  const currentAnswer = room.viewerAnswers[stmt.id] || null;
  const progressPct = Math.round(((idx + 1) / total) * 100);
  const myName = room.viewerRole === 'p1' ? room.p1.name : room.p2?.name || 'Kamu';

  const shareUrl = room.mode !== 'static' ? buildShareUrl(room) : null;

  const liveBar = el('div', { className: 'live-partner-bar' }, [
    el('div', { className: 'live-status-text' }, [
      el('span', {
        id: 'live-status-dot',
        className: `status-dot${state.sseConnected || room.mode === 'static' ? ' is-online' : ''}`,
        'aria-hidden': 'true'
      }),
      el('span', { id: 'live-partner-status', textContent: getPartnerProgressText(room) })
    ]),
    room.viewerRole === 'p1' && shareUrl
      ? el('button', {
          type: 'button',
          className: 'btn-ghost',
          textContent: `Salin Link (${room.code})`,
          onClick: () => copyText(shareUrl, 'Link undangan disalin.')
        })
      : null
  ]);

  let selectedChoice = currentAnswer;
  const nextBtn = el('button', {
    type: 'button',
    className: 'btn-primary',
    style: 'flex: 1;',
    disabled: !selectedChoice,
    textContent: idx === total - 1 ? 'Selesai & Lihat Hasil' : 'Lanjut'
  });

  const choiceButtons = CHOICE_OPTIONS.map((opt, optIdx) => {
    const btn = el(
      'button',
      {
        type: 'button',
        className: 'choice-btn',
        'aria-pressed': String(selectedChoice === opt.id),
        onClick: () => {
          selectedChoice = opt.id;
          choiceButtons.forEach((b, bIdx) => {
            b.setAttribute('aria-pressed', String(bIdx === optIdx));
          });
          nextBtn.disabled = false;
        }
      },
      [
        el('span', { className: 'choice-circle', 'aria-hidden': 'true' }),
        el('span', { textContent: opt.label })
      ]
    );
    return btn;
  });

  nextBtn.addEventListener('click', async () => {
    if (!selectedChoice) return;

    if (room.mode === 'static') {
      const nextP1Answers = { ...room.p1.answers };
      const nextP2Answers = { ...(room.p2?.answers || {}) };
      if (room.viewerRole === 'p1') {
        nextP1Answers[stmt.id] = selectedChoice;
      } else {
        nextP2Answers[stmt.id] = selectedChoice;
      }

      const isP1Done = room.viewerRole === 'p1'
        ? room.statements.every((s) => Boolean(nextP1Answers[s.id]))
        : true;
      const isP2Done = room.viewerRole === 'p2'
        ? room.statements.every((s) => Boolean(nextP2Answers[s.id]))
        : false;

      const updatedRoom = buildStaticRoom({
        code: room.code,
        packageId: room.packageId,
        p1Name: room.p1.name,
        p1Answers: nextP1Answers,
        p1Completed: isP1Done,
        p2Name: room.p2?.name || null,
        p2Answers: nextP2Answers,
        p2Completed: isP2Done,
        viewerRole: room.viewerRole
      });
      state.room = updatedRoom;

      if (updatedRoom.bothCompleted) {
        const token = encodeSharePayload({
          code: updatedRoom.code,
          packageId: updatedRoom.packageId,
          p1Name: updatedRoom.p1.name,
          p1Answers: updatedRoom.p1.answers,
          p2Name: updatedRoom.p2.name,
          p2Answers: updatedRoom.p2.answers
        });
        saveSession(updatedRoom.code, {
          mode: 'static',
          p1Name: updatedRoom.p1.name,
          p2Name: updatedRoom.p2.name,
          shareToken: token
        });
        syncUrlRoom(updatedRoom);
        state.view = 'result';
        state.selectedPieceIndex = 0;
        showToast('Puzzle hati selesai. Ini hasil kecocokan kalian.');
        render();
        return;
      }

      if (idx + 1 < total) {
        state.currentIndex = idx + 1;
        render();
      } else {
        const token = encodeSharePayload({
          code: updatedRoom.code,
          packageId: updatedRoom.packageId,
          p1Name: updatedRoom.p1.name,
          p1Answers: updatedRoom.p1.answers
        });
        saveSession(updatedRoom.code, {
          mode: 'static',
          myName: updatedRoom.p1.name,
          p1Name: updatedRoom.p1.name,
          shareToken: token
        });
        syncUrlRoom(updatedRoom);
        state.view = 'waiting';
        render();
      }
      return;
    }

    nextBtn.disabled = true;
    const prevLabel = nextBtn.textContent;
    nextBtn.textContent = 'Menyimpan...';

    try {
      const data = await apiRequest(`api/rooms/${encodeURIComponent(room.code)}/answer`, {
        method: 'POST',
        body: JSON.stringify({
          playerId: state.playerId,
          statementId: stmt.id,
          answer: selectedChoice
        })
      });
      state.room = data.room;

      if (data.room.bothCompleted) {
        state.view = 'result';
        state.selectedPieceIndex = 0;
        showToast('Puzzle hati selesai. Ini hasil kecocokan kalian.');
        render();
        return;
      }

      if (idx + 1 < total) {
        state.currentIndex = idx + 1;
        render();
      } else {
        state.view = 'waiting';
        render();
      }
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan jawaban.');
      nextBtn.disabled = false;
      nextBtn.textContent = prevLabel;
    }
  });

  const captionText =
    room.viewerRole === 'p2'
      ? 'Setiap jawaban langsung mengungkap warna kecocokan keping hatimu.'
      : 'Setiap jawaban mengisi satu keping puzzle hati kalian.';

  return el('div', { className: 'narrow-stage' }, [
    el('div', { className: 'topbar-back' }, [
      el('button', {
        type: 'button',
        className: 'btn-ghost',
        textContent: '< Beranda',
        onClick: () => navigateTo('landing', { clearUrl: true })
      }),
      el('span', { className: 'step-counter', textContent: `${idx + 1}/${total}` })
    ]),
    el('div', { className: 'progress-track', role: 'progressbar', 'aria-valuenow': idx + 1, 'aria-valuemin': 1, 'aria-valuemax': total }, [
      el('div', { className: 'progress-fill', style: `width: ${progressPct}%` })
    ]),
    liveBar,
    el('div', { className: 'quiz-heart-box' }, [
      el('div', { id: 'quiz-heart-slot' }, [
        renderHeartPuzzleSvg({ pieces: room.pieces, size: 'sm', interactive: false })
      ]),
      el('p', { className: 'quiz-heart-caption', textContent: captionText })
    ]),
    el('section', { className: 'panel-card' }, [
      el('div', { className: 'statement-meta' }, [
        el('span', { textContent: `Pernyataan #${idx + 1}` }),
        el('span', { textContent: `Pemain: ${myName}` })
      ]),
      el('h1', { className: 'statement-text', textContent: stmt.text }),
      el('div', { className: 'choices-stack', role: 'group', 'aria-label': 'Pilihan jawaban' }, choiceButtons),
      el('div', { className: 'quiz-footer-actions' }, [
        idx > 0
          ? el('button', {
              type: 'button',
              className: 'btn-secondary',
              textContent: 'Sebelumnya',
              onClick: () => {
                state.currentIndex = idx - 1;
                render();
              }
            })
          : null,
        nextBtn
      ])
    ])
  ]);
}

function renderWaitingRoom() {
  const room = state.room;
  if (!room) return renderLanding();
  const shareUrl = buildShareUrl(room);
  const partnerName = room.viewerRole === 'p1' ? room.p2?.name : room.p1.name;
  const isStatic = room.mode === 'static';
  const waText = encodeURIComponent(
    `${room.p1.name} mengajakmu main puzzle hati Selaras! Buka tautan ini untuk menjawab ${room.totalStatements} pernyataan dan lihat seberapa cocok kita:\n${shareUrl}`
  );

  return el('div', { className: 'narrow-stage' }, [
    el('div', { className: 'topbar-back' }, [
      el('button', {
        type: 'button',
        className: 'btn-ghost',
        textContent: '< Beranda',
        onClick: () => navigateTo('landing', { clearUrl: true })
      }),
      el('span', { className: 'step-counter', textContent: room.code })
    ]),
    el('section', { className: 'panel-card' }, [
      el('div', { className: 'quiz-heart-box' }, [
        el('div', { id: 'quiz-heart-slot' }, [
          renderHeartPuzzleSvg({ pieces: room.pieces, size: 'md', interactive: false })
        ])
      ]),
      el('h1', {
        className: 'section-title',
        style: 'text-align: center;',
        textContent: isStatic
          ? 'Kirim tautan undangan ke pasanganmu'
          : partnerName
            ? `Menunggu ${partnerName} menyelesaikan jawabannya`
            : 'Kirim kode ini ke pasanganmu'
      }),
      el('p', {
        className: 'field-hint',
        style: 'text-align: center; margin-top: 8px;',
        textContent: isStatic
          ? 'Pasanganmu tinggal membuka tautan di bawah dari HP-nya dan menjawab pernyataan yang sama. Setelah selesai, ia langsung melihat skor kecocokan dan bisa mengirim balik link hasilnya ke kamu.'
          : 'Halaman ini terhubung langsung secara online. Begitu pasanganmu selesai menjawab, hasil kecocokan kalian akan langsung terbuka otomatis.'
      }),
      !isStatic
        ? el('div', { className: 'live-partner-bar', style: 'margin-top: 18px;' }, [
            el('div', { className: 'live-status-text' }, [
              el('span', {
                id: 'live-status-dot',
                className: `status-dot${state.sseConnected ? ' is-online' : ''}`,
                'aria-hidden': 'true'
              }),
              el('span', { id: 'live-partner-status', textContent: getPartnerProgressText(room) })
            ])
          ])
        : null,
      el('div', { style: 'margin-top: 16px;' }, [
        el('div', { className: 'code-pill', textContent: room.code }),
        el('div', { className: 'copy-actions' }, [
          el('button', {
            type: 'button',
            className: 'btn-primary',
            textContent: 'Salin Link Undangan',
            onClick: () => copyText(shareUrl, 'Link undangan berhasil disalin.')
          }),
          isStatic
            ? el('a', {
                href: `https://wa.me/?text=${waText}`,
                target: '_blank',
                rel: 'noopener noreferrer',
                className: 'btn-secondary',
                textContent: 'Kirim via WhatsApp'
              })
            : el('button', {
                type: 'button',
                className: 'btn-secondary',
                textContent: 'Salin Kode Saja',
                onClick: () => copyText(room.code, `Kode ${room.code} disalin.`)
              })
        ])
      ]),
      !isStatic
        ? el('div', { style: 'margin-top: 16px; display: flex; justify-content: center;' }, [
            el('button', {
              type: 'button',
              className: 'btn-ghost',
              textContent: 'Periksa Pembaruan Sekarang',
              onClick: () => openRoomByCode(room.code)
            })
          ])
        : el('div', { style: 'margin-top: 16px; display: flex; justify-content: center;' }, [
            el('button', {
              type: 'button',
              className: 'btn-ghost',
              textContent: 'Buka Link Hasil dari Pasangan',
              onClick: () => navigateTo('join')
            })
          ])
    ])
  ]);
}

function renderResult() {
  const room = state.room;
  const report = room?.report;
  if (!room || !report) return renderWaitingRoom();

  const selectedIdx =
    state.selectedPieceIndex !== null && report.items[state.selectedPieceIndex]
      ? state.selectedPieceIndex
      : 0;
  const selectedItem = report.items[selectedIdx];

  const filteredItems =
    state.resultFilter === 'all'
      ? report.items
      : report.items.filter((item) => item.tier === state.resultFilter);

  const shareUrl = buildShareUrl(room);

  const headerGrid = el('section', { className: 'result-header-grid' }, [
    el('div', { className: 'result-heart-panel' }, [
      renderHeartPuzzleSvg({
        pieces: room.pieces,
        size: 'lg',
        interactive: true,
        selectedIndex: selectedIdx,
        onSelectPiece: (idx) => {
          state.selectedPieceIndex = idx;
          render();
        }
      }),
      el('p', {
        className: 'field-hint',
        style: 'text-align: center;',
        textContent: 'Ketuk keping mana saja di hati untuk melihat detail pernyataannya.'
      })
    ]),
    el('div', { className: 'panel-card' }, [
      el('p', {
        className: 'hand-note',
        textContent: `Rapor Kecocokan ${room.p1.name} & ${room.p2.name}`
      }),
      el('div', { className: 'score-number', textContent: `${report.overallPct}%` }),
      el('h1', { className: 'section-title', style: 'margin-top: 6px;', textContent: report.profile.title }),
      el('p', { className: 'field-hint', style: 'margin-top: 8px; font-size: 0.96rem;', textContent: report.profile.summary }),
      el('div', { className: 'tier-summary-grid' }, [
        el('div', { className: 'tier-box tier-box--match' }, [
          el('span', { className: 'tier-count', textContent: String(report.counts.match) }),
          el('span', { className: 'tier-label', textContent: 'Sependapat' })
        ]),
        el('div', { className: 'tier-box tier-box--partial' }, [
          el('span', { className: 'tier-count', textContent: String(report.counts.partial) }),
          el('span', { className: 'tier-label', textContent: 'Satu Langkah' })
        ]),
        el('div', { className: 'tier-box tier-box--mismatch' }, [
          el('span', { className: 'tier-count', textContent: String(report.counts.mismatch) }),
          el('span', { className: 'tier-label', textContent: 'Beda Kutub' })
        ])
      ]),
      el('div', { className: 'hero-actions', style: 'margin-top: 18px;' }, [
        el('button', {
          type: 'button',
          className: 'btn-primary',
          textContent: 'Unduh Kartu Hasil (PNG)',
          onClick: () => downloadResultCardPng(room)
        }),
        el('button', {
          type: 'button',
          className: 'btn-secondary',
          textContent: room.mode === 'static' ? `Salin Link Hasil untuk ${room.p1.name}` : 'Salin Link Rapor',
          onClick: () => copyText(shareUrl, 'Link rapor disalin.')
        }),
        el('button', {
          type: 'button',
          className: 'btn-ghost',
          textContent: 'Main Lagi (Room Baru)',
          onClick: () => navigateTo('create', { clearUrl: true })
        })
      ])
    ])
  ]);

  const inspectorSection = selectedItem
    ? el('section', { className: 'piece-inspector', 'aria-live': 'polite' }, [
        el('div', { className: 'comparison-head' }, [
          el('strong', {
            textContent: `Keping #${selectedItem.number} (${selectedItem.dimensionLabel})`
          }),
          el('span', {
            className: `tier-pill tier-pill--${selectedItem.tier}`,
            textContent: `${selectedItem.tierLabel} (${selectedItem.score}%)`
          })
        ]),
        el('p', { style: 'font-weight: 600; font-size: 1.02rem;', textContent: selectedItem.text }),
        el('div', { className: 'answers-row' }, [
          el('div', { className: 'answer-chip' }, [
            el('span', { className: 'answer-who', textContent: room.p1.name }),
            el('span', { className: 'answer-val', textContent: selectedItem.p1Label })
          ]),
          el('div', { className: 'answer-chip' }, [
            el('span', { className: 'answer-who', textContent: room.p2.name }),
            el('span', { className: 'answer-val', textContent: selectedItem.p2Label })
          ])
        ]),
        el('div', { className: 'deeptalk-box' }, [
          el('strong', { textContent: 'Pemantik obrolan: ' }),
          selectedItem.deepTalkPrompt
        ])
      ])
    : null;

  const dimensionsSection = el('section', { style: 'margin-top: 32px;' }, [
    el('h2', { className: 'section-title', textContent: 'Kecocokan per dimensi' }),
    el(
      'div',
      { className: 'dimension-grid' },
      report.dimensions.map((dim) =>
        el('article', { className: 'dim-card' }, [
          el('div', { className: 'dim-head' }, [
            el('h3', { className: 'dim-title', textContent: dim.label }),
            el('span', { className: 'dim-pct', textContent: `${dim.percentage}%` })
          ]),
          el('div', { className: 'dim-bar-track' }, [
            el('div', { className: 'dim-bar-fill', style: `width: ${dim.percentage}%` })
          ]),
          el('p', { className: 'field-hint', textContent: dim.description })
        ])
      )
    )
  ]);

  const filterDefs = [
    { id: 'all', label: `Semua (${report.totalPieces})` },
    { id: 'match', label: `Sependapat (${report.counts.match})` },
    { id: 'partial', label: `Satu Langkah (${report.counts.partial})` },
    { id: 'mismatch', label: `Beda Kutub (${report.counts.mismatch})` }
  ];

  const comparisonSection = el('section', { style: 'margin-top: 32px;' }, [
    el('h2', { className: 'section-title', textContent: 'Perbandingan seluruh jawaban' }),
    el(
      'div',
      { className: 'filter-tabs', role: 'tablist', 'aria-label': 'Filter kategori kecocokan' },
      filterDefs.map((f) =>
        el('button', {
          type: 'button',
          role: 'tab',
          className: 'filter-tab',
          'aria-selected': String(state.resultFilter === f.id),
          textContent: f.label,
          onClick: () => {
            state.resultFilter = f.id;
            render();
          }
        })
      )
    ),
    filteredItems.length === 0
      ? el('div', { className: 'state-card' }, [
          el('p', { className: 'state-title', textContent: 'Tidak ada pernyataan di filter ini' }),
          el('p', {
            className: 'state-desc',
            textContent: 'Pilih tab Semua untuk melihat kembali seluruh perbandingan jawaban kalian.'
          })
        ])
      : el(
          'div',
          { className: 'comparison-list' },
          filteredItems.map((item) =>
            el('article', { className: 'comparison-card' }, [
              el('div', { className: 'comparison-head' }, [
                el('span', {
                  className: 'field-hint',
                  style: 'font-weight: 700;',
                  textContent: `#${item.number} | ${item.dimensionLabel}`
                }),
                el('span', {
                  className: `tier-pill tier-pill--${item.tier}`,
                  textContent: `${item.tierLabel} (${item.score}%)`
                })
              ]),
              el('p', { style: 'font-weight: 600;', textContent: item.text }),
              el('div', { className: 'answers-row' }, [
                el('div', { className: 'answer-chip' }, [
                  el('span', { className: 'answer-who', textContent: room.p1.name }),
                  el('span', { className: 'answer-val', textContent: item.p1Label })
                ]),
                el('div', { className: 'answer-chip' }, [
                  el('span', { className: 'answer-who', textContent: room.p2.name }),
                  el('span', { className: 'answer-val', textContent: item.p2Label })
                ])
              ]),
              item.tier !== 'match'
                ? el('div', { className: 'deeptalk-box' }, [
                    el('strong', { textContent: 'Bahan obrolan: ' }),
                    item.deepTalkPrompt
                  ])
                : null
            ])
          )
        )
  ]);

  return el('div', {}, [headerGrid, inspectorSection, dimensionsSection, comparisonSection]);
}

function renderLoading() {
  return el('section', { className: 'state-card', 'aria-busy': 'true' }, [
    el('h1', { className: 'state-title', textContent: 'Memeriksa kode room...' }),
    el('p', {
      className: 'state-desc',
      textContent: 'Menghubungkan ke server dan mengambil status terbaru.'
    })
  ]);
}

function renderError() {
  return el('section', { className: 'state-card', role: 'alert' }, [
    el('h1', { className: 'state-title', textContent: 'Room tidak dapat dibuka' }),
    el('p', { className: 'state-desc', textContent: state.errorMessage }),
    el('div', { className: 'hero-actions' }, [
      el('button', {
        type: 'button',
        className: 'btn-primary',
        textContent: state.errorActionLabel,
        onClick: () => navigateTo('join')
      }),
      el('button', {
        type: 'button',
        className: 'btn-secondary',
        textContent: 'Ke Beranda',
        onClick: () => navigateTo('landing', { clearUrl: true })
      })
    ])
  ]);
}

function render() {
  appRoot.innerHTML = '';
  let node = null;
  switch (state.view) {
    case 'how':
      node = renderHowToPlay();
      break;
    case 'create':
      node = renderCreateRoom();
      break;
    case 'join':
      node = renderJoinRoom();
      break;
    case 'quiz':
      node = renderQuiz();
      break;
    case 'waiting':
      node = renderWaitingRoom();
      break;
    case 'result':
      node = renderResult();
      break;
    case 'loading':
      node = renderLoading();
      break;
    case 'error':
      node = renderError();
      break;
    default:
      node = renderLanding();
  }
  appRoot.appendChild(node);
}

// ---------- Global Event Wiring ----------

function wireGlobalControls() {
  themeToggleBtn.addEventListener('click', toggleTheme);
  mobileThemeToggleBtn.addEventListener('click', () => {
    toggleTheme();
    closeMobileDrawer(false);
  });

  mobileMenuBtn.addEventListener('click', () => {
    const isOpen = !mobileDrawer.hidden;
    mobileDrawer.hidden = isOpen;
    mobileMenuBtn.setAttribute('aria-expanded', String(!isOpen));
  });

  document.getElementById('nav-home-link').addEventListener('click', (e) => {
    e.preventDefault();
    navigateTo('landing', { clearUrl: true });
  });

  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dest = btn.dataset.nav;
      navigateTo(dest === 'home' ? 'landing' : dest, { clearUrl: dest === 'home' || dest === 'create' });
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMobileDrawer(true);
    }
  });
}

async function bootstrap() {
  const savedTheme = (() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) || 'light';
    } catch {
      return 'light';
    }
  })();
  applyTheme(savedTheme);
  wireGlobalControls();

  try {
    await apiRequest('api/health');
    state.backendOnline = true;
    state.meta = await apiRequest('api/meta');
  } catch {
    state.backendOnline = false;
    state.meta = {
      packages: Object.values(PACKAGES).map((p) => ({
        id: p.id,
        title: p.title,
        subtitle: p.subtitle,
        count: p.statementIds.length
      })),
      answerOptions: ANSWER_OPTIONS,
      dimensions: Object.values(DIMENSIONS)
    };
  }

  const params = new URLSearchParams(window.location.search);
  const dataToken = params.get('d');
  const codeParam = params.get('k');
  const inviterParam = params.get('n') || '';

  if (dataToken) {
    openStaticToken(dataToken);
  } else if (codeParam) {
    await openRoomByCode(codeParam, inviterParam);
  } else {
    state.view = 'landing';
    render();
  }
}

bootstrap();

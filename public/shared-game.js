export const DIMENSIONS = {
  kepercayaan: {
    id: 'kepercayaan',
    label: 'Kepercayaan & Privasi',
    description: 'Cara kalian memandang keterbukaan, ruang pribadi, dan rasa aman.'
  },
  komunikasi: {
    id: 'komunikasi',
    label: 'Komunikasi & Konflik',
    description: 'Cara kalian menyelesaikan perbedaan pendapat dan menyampaikan perasaan.'
  },
  keuangan: {
    id: 'keuangan',
    label: 'Keuangan & Gaya Hidup',
    description: 'Kebiasaan mengatur uang, prioritas belanja, dan rencana finansial.'
  },
  afeksi: {
    id: 'afeksi',
    label: 'Kasih Sayang & Waktu',
    description: 'Bentuk perhatian yang membuat kalian merasa dicintai dan diprioritaskan.'
  },
  komitmen: {
    id: 'komitmen',
    label: 'Masa Depan & Komitmen',
    description: 'Arah hubungan, nilai keluarga, dan ekspektasi jangka panjang.'
  },
  batasan: {
    id: 'batasan',
    label: 'Batasan & Kemandirian',
    description: 'Keseimbangan antara kehidupan berdua dan kehidupan masing-masing.'
  }
};

export const ANSWER_OPTIONS = [
  { id: 'agree', label: 'Setuju', value: 2, code: '2' },
  { id: 'undecided', label: 'Belum Memutuskan', value: 1, code: '1' },
  { id: 'disagree', label: 'Tidak Setuju', value: 0, code: '0' }
];

export const STATEMENTS = [
  {
    id: 'q1',
    dimension: 'kepercayaan',
    text: 'Pasangan sebaiknya saling mengetahui kata sandi HP atau media sosial sebagai bentuk keterbukaan.',
    deepTalkPrompt: 'Batas privasi digital seperti apa yang membuat kamu tetap merasa nyaman dan dipercaya?'
  },
  {
    id: 'q2',
    dimension: 'kepercayaan',
    text: 'Tetap berteman dekat dengan mantan kekasih bukan masalah selama batasannya jelas.',
    deepTalkPrompt: 'Batasan apa yang perlu disepakati jika salah satu masih berkomunikasi dengan orang dari masa lalu?'
  },
  {
    id: 'q3',
    dimension: 'kepercayaan',
    text: 'Kebohongan kecil demi menjaga perasaan pasangan lebih baik daripada jujur tapi menyakitkan.',
    deepTalkPrompt: 'Dalam situasi apa kejujuran penuh terasa penting, dan kapan cara menyampaikannya yang perlu dijaga?'
  },
  {
    id: 'q4',
    dimension: 'kepercayaan',
    text: 'Pasangan berhak mengetahui alasan di balik perubahan suasana hati, meski jawabannya hanya butuh waktu sendiri.',
    deepTalkPrompt: 'Saat sedang tidak baik-baik saja, kamu lebih suka ditanya langsung atau diberi sinyal singkat dulu?'
  },
  {
    id: 'q5',
    dimension: 'komunikasi',
    text: 'Konflik sebaiknya langsung dibahas sampai tuntas di hari yang sama sebelum tidur.',
    deepTalkPrompt: 'Saat emosi memuncak, apakah kamu tipe yang perlu jeda tenang dulu atau langsung menyelesaikan masalah?'
  },
  {
    id: 'q6',
    dimension: 'komunikasi',
    text: 'Dalam berdiskusi soal masalah serius, diam sejenak lebih baik daripada mengucapkan kalimat yang bisa disesali.',
    deepTalkPrompt: 'Berapa lama jeda yang sehat menurutmu saat bertengkar agar tidak terasa seperti mengabaikan pasangan?'
  },
  {
    id: 'q7',
    dimension: 'komunikasi',
    text: 'Pasangan seharusnya bisa membaca kode atau sikap tanpa harus selalu dijelaskan secara eksplisit.',
    deepTalkPrompt: 'Hal apa yang paling sering kamu harapkan dimengerti pasangan tanpa perlu diminta?'
  },
  {
    id: 'q8',
    dimension: 'komunikasi',
    text: 'Meminta maaf lebih dulu saat situasi memanas lebih penting daripada membuktikan siapa yang benar.',
    deepTalkPrompt: 'Menurutmu, permintaan maaf yang tulus itu perlu disertai penjelasan atau cukup pengakuan perasaan dulu?'
  },
  {
    id: 'q9',
    dimension: 'keuangan',
    text: 'Pasangan yang serius perlu terbuka soal jumlah penghasilan, tabungan, dan tanggungan masing-masing.',
    deepTalkPrompt: 'Sejauh mana keterbukaan finansial yang menurutmu ideal sebelum melangkah ke komitmen lebih jauh?'
  },
  {
    id: 'q10',
    dimension: 'keuangan',
    text: 'Saat berkencan, biaya sebaiknya dibagi adil atau bergantian, bukan selalu ditanggung satu pihak.',
    deepTalkPrompt: 'Bagaimana pembagian pengeluaran saat jalan bersama yang paling terasa adil dan nyaman buatmu?'
  },
  {
    id: 'q11',
    dimension: 'keuangan',
    text: 'Menikmati hasil kerja untuk pengalaman atau liburan sekarang sama pentingnya dengan menabung untuk masa depan.',
    deepTalkPrompt: 'Seberapa besar porsi menabung dibanding menikmati hidup yang menurutmu seimbang?'
  },
  {
    id: 'q12',
    dimension: 'keuangan',
    text: 'Setelah berkomitmen jangka panjang, rekening bersama lebih ideal daripada mengelola keuangan secara terpisah total.',
    deepTalkPrompt: 'Model pengelolaan uang apa yang paling masuk akal buatmu: gabung penuh, terpisah, atau kombinasi keduanya?'
  },
  {
    id: 'q13',
    dimension: 'afeksi',
    text: 'Memberi kabar singkat secara rutin di tengah kesibukan adalah bentuk perhatian yang wajib dijaga.',
    deepTalkPrompt: 'Seberapa sering bertukar kabar harian yang membuatmu merasa tetap terhubung tanpa merasa terkekang?'
  },
  {
    id: 'q14',
    dimension: 'afeksi',
    text: 'Waktu berkualitas berdua tanpa gangguan ponsel jauh lebih bermakna daripada hadiah mahal.',
    deepTalkPrompt: 'Aktivitas sederhana berdua apa yang paling cepat membuatmu merasa disayang?'
  },
  {
    id: 'q15',
    dimension: 'afeksi',
    text: 'Mengunggah momen bersama di media sosial adalah salah satu tanda kebanggaan terhadap pasangan.',
    deepTalkPrompt: 'Bagaimana sikapmu soal menampilkan hubungan di media sosial: terbuka, sesekali, atau privat?'
  },
  {
    id: 'q16',
    dimension: 'afeksi',
    text: 'Sentuhan fisik sederhana seperti menggenggam tangan atau pelukan lebih menenangkan daripada kata-kata.',
    deepTalkPrompt: 'Bahasa cinta apa yang paling mudah kamu tangkap dan paling sering kamu berikan?'
  },
  {
    id: 'q17',
    dimension: 'komitmen',
    text: 'Restu dan kecocokan dengan keluarga besar adalah syarat penting sebelum melangkah ke jenjang serius.',
    deepTalkPrompt: 'Jika muncul perbedaan pendapat antara pasangan dan keluarga, bagaimana cara terbaik menjembataninya?'
  },
  {
    id: 'q18',
    dimension: 'komitmen',
    text: 'Kesamaan visi tentang tempat tinggal dan gaya hidup masa depan lebih menentukan daripada sekadar perasaan cocok saat ini.',
    deepTalkPrompt: 'Bayangan kehidupan lima tahun ke depan seperti apa yang paling ingin kamu wujudkan?'
  },
  {
    id: 'q19',
    dimension: 'komitmen',
    text: 'Dalam hubungan jangka panjang, salah satu pihak wajar menyesuaikan karier demi mendukung langkah besar bersama.',
    deepTalkPrompt: 'Sejauh mana kamu bersedia berkompromi soal pekerjaan atau lokasi tinggal demi hubungan?'
  },
  {
    id: 'q20',
    dimension: 'komitmen',
    text: 'Memiliki target waktu yang jelas untuk melangkah ke tahap berikutnya penting agar hubungan tidak berjalan tanpa arah.',
    deepTalkPrompt: 'Apakah kamu lebih nyaman dengan rencana bertahap yang terukur atau mengalir sambil mengevaluasi kesiapan?'
  },
  {
    id: 'q21',
    dimension: 'batasan',
    text: 'Tetap punya waktu khusus untuk hobi dan teman masing-masing tanpa pasangan justru membuat hubungan lebih sehat.',
    deepTalkPrompt: 'Berapa banyak waktu pribadi dalam seminggu yang kamu butuhkan untuk mengisi ulang energi?'
  },
  {
    id: 'q22',
    dimension: 'batasan',
    text: 'Membagikan masalah internal hubungan kepada sahabat dekat sebaiknya dihindari agar privasi pasangan terjaga.',
    deepTalkPrompt: 'Kepada siapa dan sebatas apa kamu merasa wajar meminta masukan saat hubungan sedang diuji?'
  },
  {
    id: 'q23',
    dimension: 'batasan',
    text: 'Pasangan berhak memberi masukan tegas soal lingkaran pertemanan jika dirasa membawa pengaruh buruk.',
    deepTalkPrompt: 'Bagaimana cara menyampaikan kekhawatiran soal teman pasangan tanpa terkesan mengatur?'
  },
  {
    id: 'q24',
    dimension: 'batasan',
    text: 'Tidak masalah jika pasangan memilih tidak merayakan hari jadi atau tanggal spesial dengan acara besar.',
    deepTalkPrompt: 'Momen atau perayaan kecil apa yang tetap berarti buatmu untuk diingat bersama?'
  }
];

export const PACKAGES = {
  lengkap: {
    id: 'lengkap',
    title: 'Paket Lengkap (24 Keping)',
    subtitle: 'Menjelajahi 6 dimensi hubungan secara menyeluruh: kepercayaan, komunikasi, keuangan, afeksi, masa depan, dan batasan.',
    statementIds: STATEMENTS.map((s) => s.id)
  },
  kilat: {
    id: 'kilat',
    title: 'Mode Kilat (12 Keping)',
    subtitle: 'Pilihan 12 pernyataan inti dari 6 dimensi untuk sesi main cepat berdua.',
    statementIds: [
      'q1', 'q3',
      'q5', 'q8',
      'q9', 'q11',
      'q13', 'q14',
      'q17', 'q20',
      'q21', 'q22'
    ]
  }
};

export function getPackageStatements(packageId) {
  const pkg = PACKAGES[packageId] || PACKAGES.lengkap;
  const byId = new Map(STATEMENTS.map((s) => [s.id, s]));
  return pkg.statementIds.map((id) => byId.get(id)).filter(Boolean);
}

const VALUE_BY_ANSWER = Object.fromEntries(ANSWER_OPTIONS.map((opt) => [opt.id, opt.value]));
const LABEL_BY_ANSWER = Object.fromEntries(ANSWER_OPTIONS.map((opt) => [opt.id, opt.label]));
const CODE_BY_ANSWER = Object.fromEntries(ANSWER_OPTIONS.map((opt) => [opt.id, opt.code]));
const ANSWER_BY_CODE = Object.fromEntries(ANSWER_OPTIONS.map((opt) => [opt.code, opt.id]));

export function isValidAnswer(answerId) {
  return Object.prototype.hasOwnProperty.call(VALUE_BY_ANSWER, answerId);
}

export function scorePair(answer1, answer2) {
  if (!isValidAnswer(answer1) || !isValidAnswer(answer2)) {
    return null;
  }
  const diff = Math.abs(VALUE_BY_ANSWER[answer1] - VALUE_BY_ANSWER[answer2]);
  if (diff === 0) {
    return { score: 100, tier: 'match', label: 'Sependapat' };
  }
  if (diff === 1) {
    return { score: 50, tier: 'partial', label: 'Satu Langkah' };
  }
  return { score: 0, tier: 'mismatch', label: 'Beda Kutub' };
}

export function getCompatibilityProfile(overallPct) {
  if (overallPct >= 85) {
    return {
      title: 'Sangat Selaras',
      summary: 'Cara pandang kalian sejalan di sebagian besar hal penting. Perbedaan yang ada justru jadi pelengkap yang sehat.'
    };
  }
  if (overallPct >= 65) {
    return {
      title: 'Harmonis & Terbuka',
      summary: 'Kalian punya fondasi nilai yang kuat bersama, sambil tetap membawa warna dan perspektif yang berbeda di beberapa topik.'
    };
  }
  if (overallPct >= 45) {
    return {
      title: 'Dinamis Penuh Diskusi',
      summary: 'Banyak titik temu menarik, tapi juga ada beberapa prinsip yang perlu dibicarakan lebih jujur agar ekspektasi tetap searah.'
    };
  }
  return {
    title: 'Eksplorasi Dua Kutub',
    summary: 'Cara berpikir kalian cukup kontras. Ini bukan vonis, melainkan peta topik paling penting untuk didiskusikan berdua.'
  };
}

export function computeCompatibilityReport(room) {
  const statements = getPackageStatements(room.packageId);
  const p1 = room.players.p1;
  const p2 = room.players.p2;

  if (!p1?.completed || !p2?.completed) {
    return null;
  }

  let totalScore = 0;
  const counts = { match: 0, partial: 0, mismatch: 0 };
  const dimAccum = {};

  for (const dimKey of Object.keys(DIMENSIONS)) {
    dimAccum[dimKey] = {
      ...DIMENSIONS[dimKey],
      total: 0,
      count: 0,
      match: 0,
      partial: 0,
      mismatch: 0
    };
  }

  const items = statements.map((stmt, index) => {
    const a1 = p1.answers[stmt.id];
    const a2 = p2.answers[stmt.id];
    const result = scorePair(a1, a2) || { score: 0, tier: 'mismatch', label: 'Beda Kutub' };

    totalScore += result.score;
    counts[result.tier] += 1;

    const bucket = dimAccum[stmt.dimension];
    if (bucket) {
      bucket.total += result.score;
      bucket.count += 1;
      bucket[result.tier] += 1;
    }

    return {
      index,
      number: index + 1,
      id: stmt.id,
      dimension: stmt.dimension,
      dimensionLabel: DIMENSIONS[stmt.dimension]?.label || stmt.dimension,
      text: stmt.text,
      deepTalkPrompt: stmt.deepTalkPrompt,
      p1Answer: a1,
      p1Label: LABEL_BY_ANSWER[a1] || a1,
      p2Answer: a2,
      p2Label: LABEL_BY_ANSWER[a2] || a2,
      score: result.score,
      tier: result.tier,
      tierLabel: result.label
    };
  });

  const overallPct = statements.length > 0 ? Math.round(totalScore / statements.length) : 0;
  const dimensions = Object.values(dimAccum)
    .filter((d) => d.count > 0)
    .map((d) => ({
      id: d.id,
      label: d.label,
      description: d.description,
      percentage: Math.round(d.total / d.count),
      count: d.count,
      match: d.match,
      partial: d.partial,
      mismatch: d.mismatch
    }));

  const profile = getCompatibilityProfile(overallPct);

  return {
    overallPct,
    profile,
    counts,
    totalPieces: statements.length,
    dimensions,
    items
  };
}

// Compact UTF-8 safe base64url helpers for serverless static hosting (GitHub Pages)
function bytesToBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export function encodeAnswersString(packageId, answersMap) {
  const stmts = getPackageStatements(packageId);
  return stmts.map((s) => CODE_BY_ANSWER[answersMap?.[s.id]] || '_').join('');
}

export function decodeAnswersString(packageId, encoded) {
  const stmts = getPackageStatements(packageId);
  if (typeof encoded !== 'string' || encoded.length !== stmts.length) {
    return null;
  }
  const result = {};
  for (let i = 0; i < stmts.length; i += 1) {
    const answerId = ANSWER_BY_CODE[encoded[i]];
    if (!answerId) return null;
    result[stmts[i].id] = answerId;
  }
  return result;
}

export function encodeSharePayload({ code, packageId, p1Name, p1Answers, p2Name = '', p2Answers = null }) {
  const payload = {
    v: 1,
    c: code,
    p: packageId === 'kilat' ? 'k' : 'l',
    n1: String(p1Name || '').slice(0, 32),
    a1: encodeAnswersString(packageId, p1Answers)
  };
  if (p2Name && p2Answers) {
    payload.n2 = String(p2Name).slice(0, 32);
    payload.a2 = encodeAnswersString(packageId, p2Answers);
  }
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return bytesToBase64Url(bytes);
}

export function decodeSharePayload(token) {
  try {
    const bytes = base64UrlToBytes(String(token || '').trim());
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || parsed.v !== 1 || !parsed.n1 || !parsed.a1) {
      return null;
    }
    const packageId = parsed.p === 'k' ? 'kilat' : 'lengkap';
    const p1Answers = decodeAnswersString(packageId, parsed.a1);
    if (!p1Answers) return null;

    let p2Answers = null;
    if (parsed.n2 && parsed.a2) {
      p2Answers = decodeAnswersString(packageId, parsed.a2);
      if (!p2Answers) return null;
    }

    return {
      code: String(parsed.c || 'SLR-ONLINE').toUpperCase(),
      packageId,
      p1Name: String(parsed.n1).slice(0, 32),
      p1Answers,
      p2Name: p2Answers ? String(parsed.n2).slice(0, 32) : null,
      p2Answers
    };
  } catch {
    return null;
  }
}

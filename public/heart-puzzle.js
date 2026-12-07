const HEART_PATH =
  'M120 205 C115 201 22 142 22 76 C22 40 49 16 80 16 C100 16 114 27 120 40 C126 27 140 16 160 16 C191 16 218 40 218 76 C218 142 125 201 120 205 Z';

// Row definitions tailored to the heart silhouette inside 240x220 viewBox.
const LAYOUTS = {
  24: [
    { y0: 14, y1: 62, x0: 24, x1: 216, cols: 4 },
    { y0: 62, y1: 100, x0: 18, x1: 222, cols: 6 },
    { y0: 100, y1: 136, x0: 26, x1: 214, cols: 6 },
    { y0: 136, y1: 170, x0: 46, x1: 194, cols: 5 },
    { y0: 170, y1: 208, x0: 76, x1: 164, cols: 3 }
  ],
  12: [
    { y0: 14, y1: 74, x0: 22, x1: 218, cols: 4 },
    { y0: 74, y1: 138, x0: 22, x1: 218, cols: 5 },
    { y0: 138, y1: 208, x0: 50, x1: 190, cols: 3 }
  ]
};

function buildPiecePath(x0, y0, x1, y1, rowIdx, colIdx, cols, rows) {
  const w = x1 - x0;
  const h = y1 - y0;
  const tabX = Math.min(6.5, w * 0.22);
  const tabY = Math.min(6.5, h * 0.22);

  const prevRow = rowIdx > 0 ? rows[rowIdx - 1] : null;
  const nextRow = rowIdx < rows.length - 1 ? rows[rowIdx + 1] : null;
  const samePrev = Boolean(prevRow && prevRow.cols === cols && prevRow.x0 === rows[rowIdx].x0 && prevRow.x1 === rows[rowIdx].x1);
  const sameNext = Boolean(nextRow && nextRow.cols === cols && nextRow.x0 === rows[rowIdx].x0 && nextRow.x1 === rows[rowIdx].x1);

  // Only add tabs along edges shared identically by two adjacent pieces so there are zero gaps.
  const topDir = !samePrev ? 0 : (rowIdx + colIdx) % 2 === 0 ? -1 : 1;
  const rightDir = colIdx === cols - 1 ? 0 : (rowIdx + colIdx) % 2 === 0 ? 1 : -1;
  const bottomDir = !sameNext ? 0 : (rowIdx + 1 + colIdx) % 2 === 0 ? -1 : 1;
  const leftDir = colIdx === 0 ? 0 : (rowIdx + colIdx - 1) % 2 === 0 ? 1 : -1;

  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  const n = (v) => v.toFixed(1);

  let d = `M ${n(x0)} ${n(y0)}`;

  // Top edge (left to right)
  if (topDir === 0) {
    d += ` L ${n(x1)} ${n(y0)}`;
  } else {
    const k = topDir * tabY;
    d += ` L ${n(mx - w * 0.16)} ${n(y0)}`;
    d += ` C ${n(mx - w * 0.18)} ${n(y0 + k)}, ${n(mx + w * 0.18)} ${n(y0 + k)}, ${n(mx + w * 0.16)} ${n(y0)}`;
    d += ` L ${n(x1)} ${n(y0)}`;
  }

  // Right edge (top to bottom)
  if (rightDir === 0) {
    d += ` L ${n(x1)} ${n(y1)}`;
  } else {
    const k = rightDir * tabX;
    d += ` L ${n(x1)} ${n(my - h * 0.16)}`;
    d += ` C ${n(x1 + k)} ${n(my - h * 0.18)}, ${n(x1 + k)} ${n(my + h * 0.18)}, ${n(x1)} ${n(my + h * 0.16)}`;
    d += ` L ${n(x1)} ${n(y1)}`;
  }

  // Bottom edge (right to left)
  if (bottomDir === 0) {
    d += ` L ${n(x0)} ${n(y1)}`;
  } else {
    const k = bottomDir * tabY;
    d += ` L ${n(mx + w * 0.16)} ${n(y1)}`;
    d += ` C ${n(mx + w * 0.18)} ${n(y1 + k)}, ${n(mx - w * 0.18)} ${n(y1 + k)}, ${n(mx - w * 0.16)} ${n(y1)}`;
    d += ` L ${n(x0)} ${n(y1)}`;
  }

  // Left edge (bottom to top)
  if (leftDir === 0) {
    d += ` L ${n(x0)} ${n(y0)}`;
  } else {
    const k = leftDir * tabX;
    d += ` L ${n(x0)} ${n(my + h * 0.16)}`;
    d += ` C ${n(x0 + k)} ${n(my + h * 0.18)}, ${n(x0 + k)} ${n(my - h * 0.18)}, ${n(x0)} ${n(my - h * 0.16)}`;
    d += ` L ${n(x0)} ${n(y0)}`;
  }

  return `${d} Z`;
}

export function generateHeartPieceGeometry(totalCount) {
  const rows = LAYOUTS[totalCount] || LAYOUTS[24];
  const geometries = [];
  let index = 0;

  rows.forEach((row, rIdx) => {
    const step = (row.x1 - row.x0) / row.cols;
    for (let c = 0; c < row.cols; c += 1) {
      const px0 = row.x0 + c * step;
      const px1 = px0 + step;
      geometries.push({
        index,
        d: buildPiecePath(px0, row.y0, px1, row.y1, rIdx, c, row.cols, rows),
        cx: (px0 + px1) / 2,
        cy: (row.y0 + row.y1) / 2
      });
      index += 1;
    }
  });

  return geometries;
}

const STATUS_LABEL = {
  empty: 'Belum diisi',
  'p1-filled': 'Sudah diisi pasanganmu',
  'waiting-partner': 'Sudah kamu jawab, menunggu pasangan',
  match: 'Sependapat (100% cocok)',
  partial: 'Satu langkah (50% mirip)',
  mismatch: 'Beda kutub (0%)'
};

let clipCounter = 0;

export function renderHeartPuzzleSvg({
  pieces = [],
  size = 'md',
  interactive = false,
  selectedIndex = null,
  onSelectPiece = null
}) {
  clipCounter += 1;
  const clipId = `heart-clip-${clipCounter}`;
  const total = pieces.length === 12 ? 12 : 24;
  const geometries = generateHeartPieceGeometry(total);

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 240 220');
  svg.setAttribute('class', `heart-puzzle heart-puzzle--${size}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Puzzle hati berisi ${total} keping`);

  const defs = document.createElementNS(svgNS, 'defs');
  const clipPath = document.createElementNS(svgNS, 'clipPath');
  clipPath.setAttribute('id', clipId);
  const clipShape = document.createElementNS(svgNS, 'path');
  clipShape.setAttribute('d', HEART_PATH);
  clipPath.appendChild(clipShape);
  defs.appendChild(clipPath);
  svg.appendChild(defs);

  // Subtle base silhouette
  const baseBg = document.createElementNS(svgNS, 'path');
  baseBg.setAttribute('d', HEART_PATH);
  baseBg.setAttribute('class', 'heart-puzzle__bg');
  svg.appendChild(baseBg);

  const group = document.createElementNS(svgNS, 'g');
  group.setAttribute('clip-path', `url(#${clipId})`);

  geometries.forEach((geom, idx) => {
    const pieceData = pieces[idx] || { index: idx, number: idx + 1, status: 'empty' };
    const status = pieceData.status || 'empty';
    const pathEl = document.createElementNS(svgNS, 'path');
    pathEl.setAttribute('d', geom.d);
    pathEl.setAttribute(
      'class',
      `heart-piece heart-piece--${status}${selectedIndex === idx ? ' is-selected' : ''}${
        interactive ? ' is-interactive' : ''
      }`
    );

    if (interactive) {
      pathEl.setAttribute('role', 'button');
      pathEl.setAttribute('tabindex', '0');
      pathEl.setAttribute(
        'aria-label',
        `Keping ${pieceData.number}: ${STATUS_LABEL[status] || status}`
      );
      const handleActivate = () => {
        if (onSelectPiece) onSelectPiece(idx);
      };
      pathEl.addEventListener('click', handleActivate);
      pathEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleActivate();
        }
      });
    }

    group.appendChild(pathEl);
  });

  // Raise selected piece above siblings so its selection stroke is never clipped by neighbors.
  if (selectedIndex !== null && selectedIndex >= 0 && selectedIndex < group.children.length) {
    const selectedEl = group.children[selectedIndex];
    if (selectedEl) {
      group.appendChild(selectedEl);
    }
  }

  svg.appendChild(group);

  // Crisp heart outline on top
  const outline = document.createElementNS(svgNS, 'path');
  outline.setAttribute('d', HEART_PATH);
  outline.setAttribute('class', 'heart-puzzle__outline');
  svg.appendChild(outline);

  return svg;
}

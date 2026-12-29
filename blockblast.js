/* SEXYSIX Block Blast — self-contained 8×8 polyomino puzzle module. */
(() => {
  'use strict';

  const SIZE = 8;
  const PALETTE = {
    void: '#081826', surface: '#111C2B', cream: '#F4F4F0', sage: '#3D6B5E',
    slate: '#223348', gold: '#B8924A', tray: 'rgba(242,234,217,.06)',
    crimson: '#8C3B3B'
  };
  const STORAGE_BASE = 'sexysix_blockblast_stats_v1';
  const TOKENS = [PALETTE.sage, PALETTE.slate, PALETTE.gold, PALETTE.cream];

  const rotate = matrix => {
    const h = matrix.length, w = matrix[0].length;
    return Array.from({ length: w }, (_, r) => Array.from({ length: h }, (_, c) => matrix[h - 1 - c][r]));
  };
  const cloneMatrix = matrix => matrix.map(row => row.slice());
  const bitmaskOf = matrix => {
    let mask = 0n;
    matrix.forEach((row, r) => row.forEach((value, c) => { if (value) mask |= 1n << BigInt(r * SIZE + c); }));
    return mask;
  };
  const shape = (id, matrix, weight = 1, colorTheme = PALETTE.sage) => ({
    id, matrix: cloneMatrix(matrix), rows: matrix.length, cols: matrix[0].length,
    cellCount: matrix.flat().reduce((sum, v) => sum + (v ? 1 : 0), 0),
    bitmask: bitmaskOf(matrix), weight, colorTheme
  });
  const rotateVariants = (id, matrix, weight, colorTheme, count = 4) => {
    const result = [];
    let current = cloneMatrix(matrix);
    for (let i = 0; i < count; i += 1) {
      result.push(shape(`${id}-${i + 1}`, current, weight, colorTheme));
      current = rotate(current);
    }
    return result;
  };

  const POLYOMINO_CATALOG = [
    shape('mono', [[1]], 1.2, PALETTE.cream),
    shape('domino-h', [[1, 1]], 1.1, PALETTE.slate),
    shape('domino-v', [[1], [1]], 1.1, PALETTE.slate),
    shape('trio-h', [[1, 1, 1]], .95, PALETTE.sage),
    shape('trio-v', [[1], [1], [1]], .95, PALETTE.sage),
    ...rotateVariants('trio-l', [[1, 0], [1, 1]], .8, PALETTE.sage),
    shape('square-2', [[1, 1], [1, 1]], .85, PALETTE.gold),
    shape('line-4h', [[1, 1, 1, 1]], .7, PALETTE.slate),
    shape('line-4v', [[1], [1], [1], [1]], .7, PALETTE.slate),
    ...rotateVariants('tetra-lj', [[1, 0], [1, 0], [1, 1]], .65, PALETTE.sage),
    shape('tetra-t-up', [[1, 1, 1], [0, 1, 0]], .65, PALETTE.gold),
    shape('tetra-t-down', [[0, 1, 0], [1, 1, 1]], .65, PALETTE.gold),
    shape('tetra-s', [[0, 1, 1], [1, 1, 0]], .65, PALETTE.slate),
    shape('tetra-z', [[1, 1, 0], [0, 1, 1]], .65, PALETTE.slate),
    shape('line-5h', [[1, 1, 1, 1, 1]], .4, PALETTE.slate),
    shape('line-5v', [[1], [1], [1], [1], [1]], .4, PALETTE.slate),
    shape('square-3', [[1, 1, 1], [1, 1, 1], [1, 1, 1]], .22, PALETTE.gold),
    shape('rect-2x3', [[1, 1, 1], [1, 1, 1]], .36, PALETTE.sage),
    shape('rect-3x2', [[1, 1], [1, 1], [1, 1]], .36, PALETTE.sage),
    ...rotateVariants('penta-corner-l', [[1, 0, 0], [1, 0, 0], [1, 1, 1]], .33, PALETTE.gold)
  ];

  const $ = id => document.getElementById(id);
  const storageKey = () => `${STORAGE_BASE}:${document.body.dataset.memberId || 'guest'}`;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const shuffle = items => {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  class BoardEngine {
    constructor() {
      this.occupied = new Uint8Array(SIZE * SIZE);
      this.metadata = Array(SIZE * SIZE).fill(null);
    }
    index(row, col) { return row * SIZE + col; }
    occupancyMask(board = this.occupied) {
      let mask = 0n;
      board.forEach((value, index) => { if (value) mask |= 1n << BigInt(index); });
      return mask;
    }
    density(board = this.occupied) { return board.reduce((sum, value) => sum + value, 0) / (SIZE * SIZE); }
    isValid(piece, row, col, board = this.occupied) {
      if (row < 0 || col < 0 || row + piece.rows > SIZE || col + piece.cols > SIZE) return false;
      const shifted = piece.bitmask << BigInt(row * SIZE + col);
      return (this.occupancyMask(board) & shifted) === 0n;
    }
    validPlacements(piece, board = this.occupied) {
      const placements = [];
      for (let row = 0; row <= SIZE - piece.rows; row += 1) {
        for (let col = 0; col <= SIZE - piece.cols; col += 1) {
          if (this.isValid(piece, row, col, board)) placements.push({ row, col });
        }
      }
      return placements;
    }
    linesAfter(board) {
      const rows = [], cols = [];
      for (let r = 0; r < SIZE; r += 1) {
        let full = true;
        for (let c = 0; c < SIZE; c += 1) if (!board[this.index(r, c)]) { full = false; break; }
        if (full) rows.push(r);
      }
      for (let c = 0; c < SIZE; c += 1) {
        let full = true;
        for (let r = 0; r < SIZE; r += 1) if (!board[this.index(r, c)]) { full = false; break; }
        if (full) cols.push(c);
      }
      return { rows, cols };
    }
    simulate(board, piece, row, col) {
      const next = board.slice();
      piece.matrix.forEach((line, r) => line.forEach((value, c) => {
        if (value) next[this.index(row + r, col + c)] = 1;
      }));
      const lines = this.linesAfter(next);
      const rowSet = new Set(lines.rows), colSet = new Set(lines.cols);
      for (let r = 0; r < SIZE; r += 1) for (let c = 0; c < SIZE; c += 1) {
        if (rowSet.has(r) || colSet.has(c)) next[this.index(r, c)] = 0;
      }
      return { board: next, lines };
    }
    place(piece, row, col) {
      if (!this.isValid(piece, row, col)) return null;
      piece.matrix.forEach((line, r) => line.forEach((value, c) => {
        if (!value) return;
        const index = this.index(row + r, col + c);
        this.occupied[index] = 1;
        this.metadata[index] = { colorToken: piece.colorTheme, fillProgress: 0, clearProgress: 0, placedTimestamp: performance.now() };
      }));
      const lines = this.linesAfter(this.occupied);
      const rowSet = new Set(lines.rows), colSet = new Set(lines.cols);
      const cleared = [];
      for (let r = 0; r < SIZE; r += 1) for (let c = 0; c < SIZE; c += 1) {
        if (rowSet.has(r) || colSet.has(c)) {
          const index = this.index(r, c);
          if (this.occupied[index]) cleared.push({ row: r, col: c, color: this.metadata[index]?.colorToken || PALETTE.gold });
          this.occupied[index] = 0;
          this.metadata[index] = null;
        }
      }
      return { lines, cleared, allClear: this.occupied.every(value => value === 0) };
    }
    reset() { this.occupied.fill(0); this.metadata.fill(null); }
  }

  class PieceGenerator {
    constructor(boardEngine) { this.board = boardEngine; }
    weightedPool() {
      const density = this.board.density();
      return POLYOMINO_CATALOG.map(piece => {
        let weight = piece.weight;
        const large = piece.cellCount >= 5 || piece.id === 'square-3';
        const small = piece.cellCount <= 3 || piece.id.startsWith('trio-l');
        if (density < .35 && large) weight *= 1.4;
        if (density > .65) {
          if (piece.id === 'square-3' || piece.cellCount >= 5) weight *= .15;
          if (piece.id === 'mono' || piece.id.startsWith('domino') || piece.id.startsWith('trio-l')) weight *= 2.5;
        }
        return { piece, weight };
      }).filter(item => item.weight > 0);
    }
    weightedPick(pool) {
      const total = pool.reduce((sum, item) => sum + item.weight, 0);
      let target = Math.random() * total;
      for (const item of pool) { target -= item.weight; if (target <= 0) return item.piece; }
      return pool[pool.length - 1].piece;
    }
    batchHasPath(batch) {
      let nodes = 0;
      const budget = 25000;
      const visit = (board, usedMask) => {
        if (usedMask === 7) return true;
        if (nodes++ > budget) return false;
        for (let i = 0; i < 3; i += 1) {
          if (usedMask & (1 << i)) continue;
          const piece = batch[i];
          const placements = this.board.validPlacements(piece, board);
          for (const placement of placements) {
            const result = this.board.simulate(board, piece, placement.row, placement.col);
            if (visit(result.board, usedMask | (1 << i))) return true;
          }
        }
        return false;
      };
      return visit(this.board.occupied.slice(), 0);
    }
    generateBatch() {
      const pool = this.weightedPool();
      for (let attempt = 0; attempt < 25; attempt += 1) {
        const candidate = [this.weightedPick(pool), this.weightedPick(pool), this.weightedPick(pool)];
        if (this.batchHasPath(candidate)) return candidate;
      }
      const fitting = POLYOMINO_CATALOG.filter(piece => this.board.validPlacements(piece).length > 0)
        .sort((a, b) => a.cellCount - b.cellCount);
      if (!fitting.length) return null;
      const safe = fitting.slice(0, Math.min(5, fitting.length));
      const candidate = [safe[0], safe[0], safe[0]];
      if (this.batchHasPath(candidate)) return candidate;
      const fallback = [POLYOMINO_CATALOG[0], POLYOMINO_CATALOG[0], POLYOMINO_CATALOG[0]];
      return this.batchHasPath(fallback) ? fallback : null;
    }
  }

  class SoundEngine {
    constructor() { this.context = null; this.muted = false; }
    ensure() {
      if (this.muted) return null;
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return null;
      if (!this.context) this.context = new Audio();
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
      return this.context;
    }
    tone(frequency, duration, type = 'triangle', gain = .08, endFrequency = null, delay = 0) {
      const ctx = this.ensure(); if (!ctx) return;
      const start = ctx.currentTime + delay, oscillator = ctx.createOscillator(), volume = ctx.createGain();
      oscillator.type = type; oscillator.frequency.setValueAtTime(frequency, start);
      if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
      volume.gain.setValueAtTime(gain, start); volume.gain.exponentialRampToValueAtTime(.001, start + duration);
      oscillator.connect(volume); volume.connect(ctx.destination); oscillator.start(start); oscillator.stop(start + duration + .02);
    }
    playPickup() { this.tone(220, .045, 'triangle', .045, 330); }
    playTick() {
      const ctx = this.ensure(); if (!ctx) return;
      const length = Math.max(1, Math.floor(ctx.sampleRate * .012));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      source.buffer = buffer; filter.type = 'bandpass'; filter.frequency.value = 1200; gain.gain.value = .04;
      source.connect(filter); filter.connect(gain); gain.connect(ctx.destination); source.start();
    }
    playDrop() { this.tone(140, .09, 'sine', .09, 55); this.tone(440, .08, 'triangle', .025, 330, .015); }
    playClear(lineCount, streak) {
      const notes = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25];
      const shift = Math.max(0, streak - 1) * .5;
      notes.slice(0, Math.min(3 + lineCount, notes.length)).forEach((freq, index) => this.tone(freq * Math.pow(2, shift / 12), .32, 'triangle', .045, null, index * .055));
    }
    playGameOver() { this.tone(330, .65, 'triangle', .06, 110); }
    toggle() { this.muted = !this.muted; return this.muted; }
  }

  class ParticleSystem {
    constructor() { this.items = []; this.texts = []; this.beams = []; }
    burst(cells, cellSize) {
      cells.forEach(cell => {
        const shardCount = 12 + Math.floor(Math.random() * 5);
        for (let i = 0; i < shardCount; i += 1) {
          const angle = Math.random() * Math.PI * 2, speed = 40 + Math.random() * 150;
          this.items.push({ x: (cell.col + .5) * cellSize, y: (cell.row + .5) * cellSize, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 25, size: 2 + Math.random() * 4, rotation: Math.random() * 6, spin: (Math.random() - .5) * 9, alpha: 1, color: cell.color });
        }
      });
    }
    float(text, x, y, color = PALETTE.cream) { this.texts.push({ text, x, y, vy: -42, alpha: 1, color }); }
    beam(axis, line, cellSize) { this.beams.push({ axis, line, progress: 0, duration: .24, cellSize }); }
    update(dt) {
      this.items.forEach(p => { p.vy += 980 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rotation += p.spin * dt; p.alpha -= dt * 1.65; });
      this.items = this.items.filter(p => p.alpha > 0);
      this.texts.forEach(t => { t.y += t.vy * dt; t.vy *= .92; t.alpha -= dt * .72; });
      this.texts = this.texts.filter(t => t.alpha > 0);
      this.beams.forEach(b => { b.progress += dt / b.duration; });
      this.beams = this.beams.filter(b => b.progress < 1);
    }
    draw(ctx, boardSize) {
      this.beams.forEach(b => {
        ctx.save(); ctx.globalAlpha = (1 - b.progress) * .75; ctx.fillStyle = PALETTE.gold;
        if (b.axis === 'row') { const y = (b.line + .5) * b.cellSize; ctx.fillRect(0, y - 3, boardSize, 6); }
        else { const x = (b.line + .5) * b.cellSize; ctx.fillRect(x - 3, 0, 6, boardSize); }
        ctx.restore();
      });
      this.items.forEach(p => {
        ctx.save(); ctx.globalAlpha = clamp(p.alpha, 0, 1); ctx.translate(p.x, p.y); ctx.rotate(p.rotation); ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size); ctx.restore();
      });
      this.texts.forEach(t => {
        ctx.save(); ctx.globalAlpha = clamp(t.alpha, 0, 1); ctx.fillStyle = t.color; ctx.textAlign = 'center'; ctx.font = '700 18px "JetBrains Mono", monospace'; ctx.fillText(t.text, t.x, t.y); ctx.restore();
      });
    }
  }

  let engine = null, generator = null, sound = null, particles = null, state = null;
  let animationFrame = 0, gameOverRevealFrame = 0, resizeObserver = null, pointerHandlers = null, keyHandler = null;

  function readStats() {
    try { return JSON.parse(localStorage.getItem(storageKey()) || '{}'); }
    catch { return {}; }
  }
  function saveStats() {
    const old = readStats();
    try { localStorage.setItem(storageKey(), JSON.stringify({ highScore: Math.max(Number(old.highScore || 0), state.highScore), bestStreak: Math.max(Number(old.bestStreak || 0), state.bestStreak), gamesPlayed: Number(old.gamesPlayed || 0) + (state.countedGame ? 0 : 1) })); } catch (error) { console.warn('Block Blast stats could not be saved:', error); }
    state.countedGame = true;
  }
  function loadStats() {
    const data = readStats();
    state.highScore = Number(data.highScore || 0);
    state.bestStreak = Number(data.bestStreak || 0);
    state.gamesPlayed = Number(data.gamesPlayed || 0);
  }
  function piecePreview(piece, index) {
    const cells = piece.matrix.flat().map(value => value ? `<i style="background:${piece.colorTheme}"></i>` : '<i class="empty"></i>').join('');
    const unavailable = engine ? engine.validPlacements(piece).length === 0 : false;
    const disabled = state.used[index] || unavailable ? ' disabled' : '';
    return `<button class="bb-piece ${state.selectedIndex === index ? 'selected' : ''}" type="button" data-bb-piece="${index}"${disabled} aria-label="Select piece ${index + 1}"><span class="bb-piece-grid" style="--piece-cols:${piece.cols};--piece-rows:${piece.rows}">${cells}</span><small>${piece.cellCount} BLOCK${piece.cellCount === 1 ? '' : 'S'}</small></button>`;
  }
  function renderTray() {
    const tray = $('bbTray'); if (!tray) return;
    tray.innerHTML = state.batch ? state.batch.map((piece, index) => piecePreview(piece, index)).join('') : '<p class="bb-no-pieces">No pieces fit this board.</p>';
    tray.querySelectorAll('[data-bb-piece]').forEach(button => {
      button.addEventListener('pointerdown', event => beginDrag(event, Number(button.dataset.bbPiece), button));
      button.addEventListener('click', () => { state.selectedIndex = Number(button.dataset.bbPiece); renderTray(); });
    });
  }
  function updateHud() {
    if (!$('bbScore')) return;
    $('bbScore').textContent = state.score.toLocaleString();
    $('bbHighScore').textContent = state.highScore.toLocaleString();
    $('bbStreak').textContent = `×${(1 + Math.max(0, state.streak - 1) * .5).toFixed(1)}`;
    $('bbBestStreak').textContent = String(state.bestStreak);
    $('bbGamesPlayed').textContent = String(state.gamesPlayed);
    $('bbBestStreakSide') && ($('bbBestStreakSide').textContent = String(state.bestStreak));
    $('bbGamesPlayedSide') && ($('bbGamesPlayedSide').textContent = String(state.gamesPlayed));
  }
  function validPlacementAt(piece, row, col) { return engine.isValid(piece, row, col); }
  function fullLinesFor(piece, row, col) {
    const board = engine.occupied.slice();
    piece.matrix.forEach((line, r) => line.forEach((value, c) => { if (value) board[engine.index(row + r, col + c)] = 1; }));
    return engine.linesAfter(board);
  }
  function anchorFromPointer(clientX, clientY, piece, applyLift = true) {
    const rect = $('bbCanvas').getBoundingClientRect();
    const size = state.boardSize, pitch = size / SIZE;
    const lift = applyLift ? (window.matchMedia('(pointer: coarse)').matches ? pitch * 1.65 : pitch * .45) : 0;
    const rawCol = (clientX - rect.left - (piece.cols * pitch) / 2) / pitch;
    const rawRow = (clientY - rect.top - lift - (piece.rows * pitch) / 2) / pitch;
    let row = Math.round(rawRow), col = Math.round(rawCol);
    if (validPlacementAt(piece, row, col)) return { row, col };
    let best = null, bestDistance = Infinity;
    for (let dr = -1; dr <= 1; dr += 1) for (let dc = -1; dc <= 1; dc += 1) {
      const r = row + dr, c = col + dc;
      const distance = Math.hypot(rawRow - r, rawCol - c);
      if (distance <= .38 && distance < bestDistance && validPlacementAt(piece, r, c)) { best = { row: r, col: c }; bestDistance = distance; }
    }
    return best || { row, col };
  }
  function beginDrag(event, index, button) {
    if (!state || state.over || state.used[index] || !state.batch?.[index]) return;
    event.preventDefault(); sound.playPickup(); state.selectedIndex = index;
    state.drag = { index, piece: state.batch[index], pointerX: event.clientX, pointerY: event.clientY, anchor: null, valid: false };
    try { button.setPointerCapture(event.pointerId); } catch (_) {}
    updateGhost(event.clientX, event.clientY);
    updateTraySelection();
  }
  function updateTraySelection() {
    document.querySelectorAll('.bb-piece[data-bb-piece]').forEach(button => button.classList.toggle('selected', Number(button.dataset.bbPiece) === state?.selectedIndex));
  }
  function updateGhost(clientX, clientY) {
    if (!state?.drag) return;
    state.drag.pointerX = clientX; state.drag.pointerY = clientY;
    const anchor = anchorFromPointer(clientX, clientY, state.drag.piece);
    state.drag.anchor = anchor;
    state.drag.valid = validPlacementAt(state.drag.piece, anchor.row, anchor.col);
    if (state.drag.valid) {
      const lines = fullLinesFor(state.drag.piece, anchor.row, anchor.col);
      const key = `${anchor.row}:${anchor.col}:${lines.rows.join(',')}:${lines.cols.join(',')}`;
      if (key !== state.lastGhostKey) sound.playTick();
      state.lastGhostKey = key;
      state.drag.lines = lines;
    } else { state.drag.lines = { rows: [], cols: [] }; state.lastGhostKey = ''; }
  }
  function finishDrag(clientX, clientY) {
    if (!state?.drag) return;
    updateGhost(clientX, clientY);
    const { index, piece, anchor, valid } = state.drag;
    state.drag = null; state.lastGhostKey = '';
    if (valid && anchor) { placePiece(index, piece, anchor.row, anchor.col); renderTray(); }
    else { state.selectedIndex = index; updateTraySelection(); }
  }
  function placePiece(index, piece, row, col) {
    const result = engine.place(piece, row, col);
    if (!result) return;
    state.used[index] = true;
    state.score += 10 * piece.cellCount;
    const lineCount = result.lines.rows.length + result.lines.cols.length;
    if (lineCount > 0) {
      state.streak += 1; state.movesSinceClear = 0;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      const points = lineCount === 1 ? 100 : lineCount === 2 ? 300 : lineCount === 3 ? 600 : lineCount === 4 ? 1000 : 1500 + 500 * (lineCount - 5);
      const multiplier = 1 + .5 * (state.streak - 1);
      state.score += Math.round(points * multiplier);
      result.cleared.length && particles.burst(result.cleared, state.boardSize / SIZE);
      result.lines.rows.forEach(r => particles.beam('row', r, state.boardSize / SIZE));
      result.lines.cols.forEach(c => particles.beam('col', c, state.boardSize / SIZE));
      particles.float(`+${Math.round(points * multiplier)}`, state.boardSize / 2, state.boardSize / 2, PALETTE.gold);
      if (state.streak > 1) particles.float(`STREAK ×${multiplier.toFixed(1)}`, state.boardSize / 2, state.boardSize / 2 + 25, PALETTE.cream);
      sound.playClear(lineCount, state.streak);
    } else {
      state.movesSinceClear += 1;
      if (state.movesSinceClear >= 3) state.streak = 0;
      sound.playDrop();
      particles.float(`+${10 * piece.cellCount}`, (col + piece.cols / 2) * state.boardSize / SIZE, (row + piece.rows / 2) * state.boardSize / SIZE, PALETTE.cream);
    }
    if (result.allClear) {
      state.score += 3000; state.allClearPulse = 1;
      particles.float('ALL CLEAR +3000!', state.boardSize / 2, state.boardSize / 2, PALETTE.gold);
    }
    state.highScore = Math.max(state.highScore, state.score);
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    updateHud(); saveStats();
    if (state.used.every(Boolean)) {
      const nextBatch = generator.generateBatch();
      if (!nextBatch) { gameOver(); return; }
      state.batch = nextBatch; state.used = [false, false, false]; state.selectedIndex = 0; renderTray();
    } else {
      const remaining = state.batch.filter((_, i) => !state.used[i]);
      if (!remaining.some(candidate => engine.validPlacements(candidate).length > 0)) { gameOver(); return; }
    }
  }
  function gameOver() {
    if (state.over) return;
    state.over = true; sound.playGameOver(); saveStats();
    const overlay = $('bbGameOver');
    overlay.classList.add('hidden');
    state.flash = .9;
    cancelAnimationFrame(gameOverRevealFrame);
    const startedAt = performance.now();
    let previousAt = startedAt;
    const reveal = now => {
      const dt = Math.min(.05, Math.max(0, (now - previousAt) / 1000));
      previousAt = now;
      particles.update(dt);
      state.flash = Math.max(0, .9 - (now - startedAt) / 1000);
      drawBoard();
      if (now - startedAt < 900) {
        gameOverRevealFrame = requestAnimationFrame(reveal);
        return;
      }
      $('bbGameOverScore').textContent = state.score.toLocaleString();
      $('bbGameOverHigh').textContent = state.highScore.toLocaleString();
      $('bbGameOverStreak').textContent = String(state.bestStreak);
      overlay.classList.remove('hidden');
      gameOverRevealFrame = 0;
    };
    gameOverRevealFrame = requestAnimationFrame(reveal);
  }
  function newGame() {
    cancelAnimationFrame(gameOverRevealFrame); gameOverRevealFrame = 0;
    engine.reset(); particles = new ParticleSystem();
    state.score = 0; state.streak = 0; state.movesSinceClear = 0; state.over = false;
    state.used = [false, false, false]; state.selectedIndex = 0; state.drag = null; state.flash = 0; state.countedGame = false;
    state.batch = generator.generateBatch();
    if (!state.batch) { gameOver(); return; }
    $('bbGameOver').classList.add('hidden'); updateHud(); renderTray();
    state.gamesPlayed += 1; saveStats();
  }
  function drawCell(ctx, x, y, size, color, progress = 1, ghost = false) {
    const inset = size * .08, radius = size * .16, w = size - inset * 2, h = size - inset * 2;
    const scale = clamp(progress, 0, 1);
    const drawSize = w * scale, offset = (w - drawSize) / 2;
    ctx.save(); ctx.globalAlpha = ghost ? .25 : 1;
    ctx.fillStyle = color; roundedRect(ctx, x + inset + offset, y + inset + offset, drawSize, drawSize, radius * scale); ctx.fill();
    if (!ghost) {
      ctx.fillStyle = 'rgba(244,244,240,.14)'; roundedRect(ctx, x + inset + offset + 2, y + inset + offset + 2, Math.max(0, drawSize - 4), Math.max(2, drawSize * .22), Math.max(1, radius * .5)); ctx.fill();
      ctx.fillStyle = 'rgba(8,24,38,.35)'; roundedRect(ctx, x + inset + offset + 2, y + inset + offset + drawSize * .82, Math.max(0, drawSize - 4), Math.max(2, drawSize * .12), Math.max(1, radius * .45)); ctx.fill();
    }
    ctx.restore();
  }
  function roundedRect(ctx, x, y, width, height, radius) {
    if (width <= 0 || height <= 0) return;
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + width, y, x + width, y + height, r); ctx.arcTo(x + width, y + height, x, y + height, r); ctx.arcTo(x, y + height, x, y, r); ctx.arcTo(x, y, x + width, y, r); ctx.closePath();
  }
  function resizeCanvas() {
    const canvas = $('bbCanvas'), host = $('bbBoardHost'); if (!canvas || !host || !state) return;
    const size = Math.floor(Math.min(host.clientWidth, window.innerHeight * .62, 560));
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    state.boardSize = size;
    canvas.style.width = `${size}px`; canvas.style.height = `${size}px`;
    canvas.width = Math.round(size * dpr); canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function drawBoard() {
    const canvas = $('bbCanvas'); if (!canvas || !state) return;
    const ctx = canvas.getContext('2d'), size = state.boardSize, cell = size / SIZE;
    ctx.clearRect(0, 0, size, size); ctx.fillStyle = PALETTE.void; ctx.fillRect(0, 0, size, size);
    for (let r = 0; r < SIZE; r += 1) for (let c = 0; c < SIZE; c += 1) {
      const x = c * cell, y = r * cell, index = engine.index(r, c);
      ctx.fillStyle = 'rgba(244,244,240,.045)'; roundedRect(ctx, x + cell * .06, y + cell * .06, cell * .88, cell * .88, cell * .14); ctx.fill();
      if (engine.occupied[index]) {
        const meta = engine.metadata[index] || { colorToken: PALETTE.sage, fillProgress: 1 };
        meta.fillProgress = clamp((meta.fillProgress || 0) + .13, 0, 1); engine.metadata[index] = meta;
        drawCell(ctx, x, y, cell, meta.colorToken, meta.fillProgress);
      }
    }
    state.batch?.forEach((piece, index) => {
      if (state.used[index]) return;
      if (state.drag && state.drag.index === index) return;
    });
    if (state.drag?.anchor && state.drag.valid) {
      const { piece, anchor, lines } = state.drag;
      for (let r = 0; r < SIZE; r += 1) for (let c = 0; c < SIZE; c += 1) {
        if (lines.rows.includes(r) || lines.cols.includes(c)) {
          if (engine.occupied[engine.index(r, c)]) drawCell(ctx, c * cell, r * cell, cell, PALETTE.gold, 1, true);
        }
      }
      piece.matrix.forEach((line, r) => line.forEach((value, c) => {
        if (value) drawCell(ctx, (anchor.col + c) * cell, (anchor.row + r) * cell, cell, PALETTE.cream, 1, true);
      }));
      ctx.save(); ctx.strokeStyle = PALETTE.cream; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]);
      roundedRect(ctx, anchor.col * cell + 2, anchor.row * cell + 2, piece.cols * cell - 4, piece.rows * cell - 4, 6); ctx.stroke(); ctx.restore();
    } else if (state.drag?.anchor && !state.drag.valid) {
      const { piece, anchor } = state.drag;
      piece.matrix.forEach((line, r) => line.forEach((value, c) => {
        if (!value) return;
        const row = anchor.row + r, col = anchor.col + c;
        if (row >= 0 && row < SIZE && col >= 0 && col < SIZE) drawCell(ctx, col * cell, row * cell, cell, PALETTE.crimson, 1, true);
      }));
    }
    particles.draw(ctx, size);
    if (state.flash > 0) { ctx.save(); ctx.fillStyle = `rgba(140,59,59,${state.flash * .16})`; ctx.fillRect(0, 0, size, size); ctx.restore(); }
    if (state.allClearPulse > 0) { ctx.save(); ctx.strokeStyle = PALETTE.gold; ctx.globalAlpha = clamp(state.allClearPulse, 0, 1); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(size / 2, size / 2, (1 - state.allClearPulse) * size * .72, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
  }
  function frame(timestamp) {
    if (!state || state.over) { drawBoard(); return; }
    const dt = Math.min(.05, Math.max(0, (timestamp - (state.lastFrame || timestamp)) / 1000));
    state.lastFrame = timestamp;
    particles.update(dt);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.3);
    state.allClearPulse = Math.max(0, (state.allClearPulse || 0) - dt * 1.2);
    drawBoard(); animationFrame = requestAnimationFrame(frame);
  }
  function startAnimation() { cancelAnimationFrame(animationFrame); state.lastFrame = 0; animationFrame = requestAnimationFrame(frame); }
  function showHelp() {
    $('bbHelpModal').classList.remove('hidden');
  }
  function handleBoardTap(clientX, clientY) {
    if (!state || state.over || state.selectedIndex < 0) return;
    const piece = state.batch[state.selectedIndex]; if (!piece || state.used[state.selectedIndex]) return;
    const anchor = anchorFromPointer(clientX, clientY, piece, false);
    if (validPlacementAt(piece, anchor.row, anchor.col)) placePiece(state.selectedIndex, piece, anchor.row, anchor.col);
  }
  function keyControl(event) {
    if (event.key === '?' || (event.shiftKey && event.key === '/')) { event.preventDefault(); showHelp(); return; }
    if (!state || state.over) {
      if (state?.over && (event.code === 'Space' || event.key === 'Enter')) { event.preventDefault(); newGame(); }
      return;
    }
    if (event.target && /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
    if (['1', '2', '3'].includes(event.key)) { state.selectedIndex = Number(event.key) - 1; renderTray(); event.preventDefault(); return; }
    const directions = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
    if (directions[event.key]) {
      event.preventDefault(); const [dc, dr] = directions[event.key];
      if (!state.keyboardAnchor) state.keyboardAnchor = { row: 2, col: 2 };
      state.keyboardAnchor.row = clamp(state.keyboardAnchor.row + dr, 0, 7);
      state.keyboardAnchor.col = clamp(state.keyboardAnchor.col + dc, 0, 7);
      const piece = state.batch[state.selectedIndex];
      if (piece) { state.drag = { index: state.selectedIndex, piece, anchor: { ...state.keyboardAnchor }, valid: engine.isValid(piece, state.keyboardAnchor.row, state.keyboardAnchor.col), lines: { rows: [], cols: [] }, keyboard: true }; if (state.drag.valid) state.drag.lines = fullLinesFor(piece, state.keyboardAnchor.row, state.keyboardAnchor.col); }
      return;
    }
    if (event.code === 'Space' || event.key === 'Enter') {
      if (state.drag?.keyboard && state.drag.valid) { event.preventDefault(); placePiece(state.drag.index, state.drag.piece, state.drag.anchor.row, state.drag.anchor.col); state.drag = null; }
    }
  }

  function render() {
    destroy();
    const root = $('viewRoot'); if (!root) return;
    root.innerHTML = `
      <section class="bb-page">
        <header class="bb-heading"><div><div class="bb-eyebrow">THE ARCADE · PUZZLE MODE</div><h1>Block Blast</h1><p>Place the pieces. Clear rows and columns. Keep the board alive.</p></div><div class="bb-heading-actions"><button type="button" id="bbHelp" class="bb-icon-button" aria-label="How to play">?</button><button type="button" id="bbSound" class="bb-icon-button" aria-label="Toggle sound">♫</button><button type="button" id="bbNewGame" class="bb-button bb-button-quiet">New Game ↻</button></div></header>
        <div class="bb-hud"><div class="bb-stat"><span>SCORE</span><b id="bbScore">0</b></div><div class="bb-stat"><span>HIGH SCORE</span><b id="bbHighScore">0</b></div><div class="bb-stat"><span>STREAK</span><b id="bbStreak">×1.0</b></div><div class="bb-stat"><span>BEST STREAK</span><b id="bbBestStreak">0</b></div><div class="bb-stat"><span>GAMES</span><b id="bbGamesPlayed">0</b></div></div>
        <div class="bb-game-layout"><div class="bb-board-card"><div class="bb-board-topline"><span>8 × 8 BOARD</span><span>DRAG OR TAP A PIECE, THEN PLACE</span></div><div id="bbBoardHost" class="bb-board-host"><canvas id="bbCanvas" aria-label="Block Blast 8 by 8 board"></canvas></div><div class="bb-board-foot"><span>Clear full rows or columns</span><span>All clear bonus +3,000</span></div></div>
          <aside class="bb-side-card"><div class="bb-tray-heading"><div><span class="bb-panel-kicker">YOUR PIECES</span><h2>Next three</h2></div><span class="bb-batch-mark">03</span></div><div id="bbTray" class="bb-tray"></div><div class="bb-side-divider"></div><div class="bb-quick-stats"><div><span>BEST STREAK</span><b id="bbBestStreakSide">0</b></div><div><span>GAMES PLAYED</span><b id="bbGamesPlayedSide">0</b></div></div><p class="bb-side-hint">There are no rotations. Plan ahead, and try to clear more than one line at a time.</p><button type="button" class="bb-button bb-button-primary" id="bbRestart">Restart board</button></aside>
        </div>
        <section id="bbGameOver" class="bb-overlay hidden"><div class="bb-result-card"><span class="bb-panel-kicker">THAT'S THE BOARD</span><h2>Game Over</h2><p>There isn't a spot for the remaining pieces.</p><div class="bb-result-stats"><div><span>FINAL SCORE</span><b id="bbGameOverScore">0</b></div><div><span>HIGH SCORE</span><b id="bbGameOverHigh">0</b></div><div><span>BEST STREAK</span><b id="bbGameOverStreak">0</b></div></div><button type="button" id="bbPlayAgain" class="bb-button bb-button-primary">Play again ↗</button></div></section>
        <section id="bbHelpModal" class="bb-overlay hidden"><div class="bb-result-card bb-help-card"><button type="button" id="bbHelpClose" class="bb-help-close" aria-label="Close">×</button><span class="bb-panel-kicker">HOW TO PLAY</span><h2>Make space.</h2><p>Drag a piece from the tray onto the board. You can also tap a piece, then tap the cell area to place it.</p><ul><li>Fill a complete row or column to clear it.</li><li>All three pieces must be used before the next batch arrives.</li><li>Each block gives 10 points. Line clears earn bonus points.</li><li>Clear lines in a row to build a streak multiplier.</li><li>Clear the entire board for a +3,000 All Clear bonus.</li></ul><p class="bb-controls-hint">Keyboard: 1 / 2 / 3 selects a piece · Arrow keys or WASD move · Space / Enter places · ? opens help.</p><button type="button" id="bbHelpDone" class="bb-button bb-button-primary">Got it</button></div></section>
      </section>`;
    engine = new BoardEngine(); generator = new PieceGenerator(engine); sound = new SoundEngine(); particles = new ParticleSystem();
    state = { boardSize: 480, batch: [], used: [false, false, false], selectedIndex: 0, score: 0, highScore: 0, streak: 0, bestStreak: 0, gamesPlayed: 0, movesSinceClear: 0, over: false, drag: null, flash: 0, allClearPulse: 0, countedGame: false, keyboardAnchor: { row: 2, col: 2 } };
    loadStats(); resizeCanvas(); newGame();
    $('bbNewGame').addEventListener('click', newGame); $('bbRestart').addEventListener('click', newGame); $('bbPlayAgain').addEventListener('click', newGame);
    $('bbHelp').addEventListener('click', showHelp); $('bbHelpClose').addEventListener('click', () => $('bbHelpModal').classList.add('hidden')); $('bbHelpDone').addEventListener('click', () => $('bbHelpModal').classList.add('hidden'));
    $('bbSound').addEventListener('click', () => { const muted = sound.toggle(); $('bbSound').textContent = muted ? '♫̸' : '♫'; $('bbSound').classList.toggle('is-muted', muted); });
    $('bbCanvas').addEventListener('pointerdown', event => { if (!state.drag) handleBoardTap(event.clientX, event.clientY); });
    pointerHandlers = {
      move: event => { if (state?.drag && !state.drag.keyboard) updateGhost(event.clientX, event.clientY); },
      up: event => { if (state?.drag && !state.drag.keyboard) finishDrag(event.clientX, event.clientY); },
      cancel: () => { if (state?.drag && !state.drag.keyboard) { state.drag = null; renderTray(); } }
    };
    document.addEventListener('pointermove', pointerHandlers.move);
    document.addEventListener('pointerup', pointerHandlers.up);
    document.addEventListener('pointercancel', pointerHandlers.cancel);
    keyHandler = keyControl; document.addEventListener('keydown', keyHandler);
    resizeObserver = new ResizeObserver(resizeCanvas); resizeObserver.observe($('bbBoardHost'));
    window.addEventListener('resize', resizeCanvas);
    renderTray(); updateHud(); startAnimation();
  }

  function destroy() {
    cancelAnimationFrame(animationFrame); animationFrame = 0;
    cancelAnimationFrame(gameOverRevealFrame); gameOverRevealFrame = 0;
    if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = null; }
    window.removeEventListener('resize', resizeCanvas);
    if (pointerHandlers) {
      document.removeEventListener('pointermove', pointerHandlers.move);
      document.removeEventListener('pointerup', pointerHandlers.up);
      document.removeEventListener('pointercancel', pointerHandlers.cancel);
      pointerHandlers = null;
    }
    if (keyHandler) { document.removeEventListener('keydown', keyHandler); keyHandler = null; }
    engine = null; generator = null; state = null; particles = null;
  }

  window.SexySixBlockBlast = { render, destroy, catalog: POLYOMINO_CATALOG };
})();

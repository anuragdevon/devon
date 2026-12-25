/* Conway's Game of Life on a small wrap-around board: draw cells, step, play. "In place" shows the
   classic bug (writing into the board you are still reading) and marks every cell it gets wrong. */
Demo('game-of-life', function (k) {
  'use strict';
  var COLS = 14, ROWS = 9, SIZE = 24, X = 12, Y = 4;
  var PATTERNS = [
    { cells: [[1, 2], [2, 3], [3, 1], [3, 2], [3, 3]], say: 'A glider: five cells that walk. Press Play.' },
    { cells: [[4, 5], [4, 6], [4, 7]], say: 'A blinker: three in a row. Press Step.' },
    { cells: [[3, 6], [3, 7], [4, 6], [4, 7]], say: 'A block: every cell has 3 neighbours, so nothing changes.' }
  ];
  var board, seen, generation, inPlace = false, timer = null, cursor = { r: 4, c: 6 };
  k.height(Y + ROWS * SIZE + 28);
  k.svg.setAttribute('role', 'application');
  k.svg.setAttribute('aria-label', 'Game of Life board. Arrow keys move, Space toggles a cell.');
  k.svg.setAttribute('tabindex', '0');

  var cells = [];
  for (var i = 0; i < ROWS * COLS; i++) {
    var g = k.el('g', { class: 'd-cell', transform: 'translate(' + (X + (i % COLS + 0.5) * SIZE) + ' ' + (Y + (Math.floor(i / COLS) + 0.5) * SIZE) + ')' });
    k.el('rect', { x: -11, y: -11, width: 22, height: 22, rx: 6, class: 'd-cell-bed' }, g);
    var pal = k.el('g', { class: 'd-cell-pal' }, g);
    k.el('rect', { x: -10, y: -10, width: 20, height: 20, rx: 7, class: 'd-cell-body' }, pal);
    k.el('path', { d: 'M-4-2h.01M4-2h.01', class: 'd-cell-eyes' }, pal);
    k.el('path', { d: 'M-3 3.500Q0 6 3 3.500', class: 'd-cell-smile' }, pal);
    cells.push(g);
  }
  var ring = k.el('rect', { width: SIZE, height: SIZE, rx: 7, class: 'd-cell-ring' });
  var info = k.text(180, Y + ROWS * SIZE + 19, '', { size: 12, cls: 'd-mono d-dim' });

  function neighbours(b, i) {
    var r = Math.floor(i / COLS), c = i % COLS, n = 0;
    for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
      if (dr || dc) n += b[(r + dr + ROWS) % ROWS * COLS + (c + dc + COLS) % COLS];
    }
    return n;
  }
  // With same = true it writes into the board it is reading, which is the bug.
  function next(b, same) {
    var from = b.slice(), to = same ? from : b.slice();
    for (var i = 0; i < b.length; i++) { var n = neighbours(from, i); to[i] = n === 3 || (from[i] && n === 2) ? 1 : 0; }
    return to;
  }
  function population() { return board.reduce(function (a, b) { return a + b; }, 0); }
  function draw(right) {
    cells.forEach(function (g, i) {
      g.classList.toggle('is-on', !!board[i]);
      g.classList.toggle('is-wrong', !!right && right[i] !== board[i]);
    });
    info.textContent = 'generation ' + generation + ' · ' + population() + ' alive';
  }
  function restart() { generation = 0; seen = {}; seen[board.join('')] = 0; draw(); }
  function stop() { clearTimeout(timer); timer = null; play.textContent = 'Play'; }
  function step() {
    var right = next(board), before = board.join('');
    board = inPlace ? next(board, true) : right;
    generation++;
    draw(right);
    var key = board.join(''), wrong = board.filter(function (v, i) { return v !== right[i]; }).length;
    if (wrong) k.status('In place: ' + wrong + (wrong === 1 ? ' cell is' : ' cells are') + ' wrong. Later cells counted neighbours that had already changed.', 'bad');
    else if (!population()) { k.status('Everyone is gone. Tap the board to draw some cells.'); stop(); }
    else if (key === before) { k.status('Still life: nothing will ever change again.', 'good'); stop(); }
    else if (key in seen) k.status('Seen this board before: it repeats every ' + (generation - seen[key]) + ' generations.', 'good');
    else k.status(inPlace ? 'In place, and right this time by luck.' : 'Every cell read the old board, then all changed together.');
    if (!(key in seen)) seen[key] = generation;
  }
  function tick() {
    timer = setTimeout(function () { if (k.visible !== false) step(); if (timer) tick(); }, k.calm() ? 900 : 380);
  }
  function load(i) { stop(); board = new Array(ROWS * COLS).fill(0); PATTERNS[i].cells.forEach(function (p) { board[p[0] * COLS + p[1]] = 1; }); restart(); k.status(PATTERNS[i].say); }
  function toggle(r, c) {
    var i = r * COLS + c;
    board[i] = board[i] ? 0 : 1; restart();
    var n = neighbours(board, i);
    k.status((board[i] ? 'Alive' : 'Dead') + ' with ' + n + (n === 1 ? ' neighbour' : ' neighbours') + ': next turn it ' +
      (board[i] ? (n < 2 ? 'dies, too lonely.' : n > 3 ? 'dies, too crowded.' : 'lives on.') : (n === 3 ? 'is born.' : 'stays empty.')));
  }
  function aim(r, c) { cursor.r = (r + ROWS) % ROWS; cursor.c = (c + COLS) % COLS; ring.setAttribute('x', X + cursor.c * SIZE); ring.setAttribute('y', Y + cursor.r * SIZE); }

  k.svg.addEventListener('click', function (e) {
    var m = k.svg.getScreenCTM(); if (!m) return;
    var c = Math.floor(((e.clientX - m.e) / m.a - X) / SIZE), r = Math.floor(((e.clientY - m.f) / m.d - Y) / SIZE);
    if (r >= 0 && c >= 0 && r < ROWS && c < COLS) { aim(r, c); toggle(r, c); }
  });
  k.svg.addEventListener('keydown', function (e) {
    var d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (d) aim(cursor.r + d[0], cursor.c + d[1]);
    else if (e.key === ' ' || e.key === 'Enter') toggle(cursor.r, cursor.c);
    else return;
    e.preventDefault();
  });

  k.choice('Pattern', ['Glider', 'Blinker', 'Block'], load);
  k.choice('How it updates', ['Two boards', 'In place'], function (i) { inPlace = !!i; k.status(i ? 'Now each cell overwrites the board while others still read it. Press Step.' : 'Now each step reads the old board and writes a new one.'); });
  k.button('Step', function () { stop(); step(); }, { live: true });
  var play = k.button('Play', function () { if (timer) stop(); else { play.textContent = 'Pause'; tick(); } }, { live: true, primary: true });
  aim(cursor.r, cursor.c);
  load(0);
});

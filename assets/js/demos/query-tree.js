/* A small working query language: type a query, see the tree, watch the log lines light up. */
Demo('query-tree', function (k) {
  'use strict';
  var LOGS = [{ level: 'error', service: 'payments', status: 504 }, { level: 'info', service: 'orders', status: 200 }, { level: 'error', service: 'search', status: 500 }, { level: 'warn', service: 'payments', status: 429 }];
  k.height(270);
  var tree = k.el('g');
  var rows = LOGS.map(function (l, i) {
    var y = 172 + i * 24, r = k.el('rect', { x: 52, y: y - 10, width: 296, height: 21, rx: 6, class: 'd-panel' });
    var t = k.text(62, y + 4.5, l.level.padEnd(6) + l.service.padEnd(9) + 'status=' + l.status, { anchor: 'start', size: 11, cls: 'd-mono' });
    t.style.whiteSpace = 'pre'; return { r: r, t: t };
  });
  var pet = k.critter({ x: 25, y: 214, color: 'mauve', scale: 0.78 });

  function lex(s) {
    var out = [], re = /\s*(?:(!=|<=|>=|[=<>()])|"([^"]*)"|([\w.-]+)|(\S))/g, m;
    s = s.trim();
    while (re.lastIndex < s.length && (m = re.exec(s))) {
      if (m[4]) throw new Error('I don’t know “' + m[4] + '”');
      out.push(m[1] ? { op: m[1] } : m[2] !== undefined ? { word: m[2] } : /^(and|or|not)$/i.test(m[3]) ? { key: m[3].toUpperCase() } : { word: m[3] });
    }
    return out;
  }
  function parse(s) {
    var t = lex(s), i = 0;
    function key(w) { return t[i] && t[i].key === w; }
    function or() { var l = and(); while (key('OR')) { i++; l = { t: 'OR', kids: [l, and()] }; } return l; }
    function and() { var l = not(); while (key('AND')) { i++; l = { t: 'AND', kids: [l, not()] }; } return l; }
    function not() { if (key('NOT')) { i++; return { t: 'NOT', kids: [not()] }; } return leaf(); }
    function leaf() {
      if (t[i] && t[i].op === '(') { i++; var e = or(); if (!t[i] || t[i].op !== ')') throw new Error('I’m missing a “)”'); i++; return e; }
      var f = t[i++], o = t[i++], v = t[i++];
      if (!f || f.word === undefined) throw new Error('I need a field name');
      if (!o || !o.op || /[()]/.test(o.op)) throw new Error('What about “' + f.word + '”? Try =');
      if (!v || v.word === undefined) throw new Error('I need a value');
      return { t: f.word + o.op + v.word, f: f.word, o: o.op, v: v.word };
    }
    var e = or(); if (i < t.length) throw new Error('Unexpected “' + (t[i].op || t[i].key || t[i].word) + '”'); return e;
  }
  function match(e, l) {
    if (e.t === 'OR' && e.kids) return match(e.kids[0], l) || match(e.kids[1], l);
    if (e.t === 'AND' && e.kids) return match(e.kids[0], l) && match(e.kids[1], l);
    if (e.t === 'NOT' && e.kids) return !match(e.kids[0], l);
    var a = Object.prototype.hasOwnProperty.call(l, e.f) ? l[e.f] : undefined, b = e.v;
    if (a === undefined) return false;
    if (typeof a === 'number' && b !== '' && !isNaN(b)) b = +b; else { a = String(a).toLowerCase(); b = b.toLowerCase(); }
    return { '=': a === b, '!=': a !== b, '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b }[e.o];
  }
  function draw(e, x, y, w, depth) {
    if (depth > 3) return;
    var kids = e.kids || [];
    kids.forEach(function (c, i) { var cx = kids.length === 1 ? x : x + (i ? 1 : -1) * w / 4; k.el('path', { d: 'M' + x + ' ' + y + 'L' + cx + ' ' + (y + 40), class: 'd-line' }, tree); draw(c, cx, y + 40, w / 2, depth + 1); });
    var size = depth < 2 ? 11 : 8.5, max = Math.max(6, Math.floor(w / (size * 0.61)) - 2);
    var c = k.chip({ x: x, y: y, parent: tree, size: size, color: e.kids ? { AND: 'green', OR: 'blue', NOT: 'pink' }[e.t] : 'peach', text: e.t.length > max ? e.t.slice(0, max - 1) + '…' : e.t });
    k.wait(depth * 130).then(c.pop); c.s = 0.01; c.draw();
  }
  function run(q) {
    tree.textContent = ''; var e, n = 0;
    try { e = q.trim() ? parse(q) : null; } catch (err) {
      rows.forEach(function (r) { r.r.style.fill = ''; r.t.style.opacity = 0.35; }); pet.mood('sad'); k.status(err.message + '.', 'bad'); return;
    }
    if (e) draw(e, 180, 20, 344, 0);
    rows.forEach(function (r, i) { var ok = !e || match(e, LOGS[i]); n += ok; r.r.style.stroke = ok && e ? 'var(--green)' : ''; r.t.style.opacity = ok ? 1 : 0.3; });
    pet.mood(n ? 'grin' : 'flat'); pet.hop(8); k.status(n + ' of 4 lines match.', n ? 'good' : '');
  }
  var input = k.input('Query', 'level = error AND status >= 504', run);
  ['level = error OR status = 429 AND service = payments', '(level = error OR status = 429) AND service = payments', 'NOT level = info'].forEach(function (q, i) {
    k.button(['Without brackets', 'With brackets', 'NOT'][i], function () { input.value = q; run(q); });
  });
  run(input.value);
});

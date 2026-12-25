/* The animation kit behind the interactive figures in blog posts (<figure class="demo" data-demo="…">).
   Each demo is one file next to this one: Demo('name', function (k) { … }). It draws on a 360×220 SVG
   stage with little characters that blink, watch the pointer and hop when tapped.
   With "reduce motion" on, moves jump to their end and nothing idles. No dependencies. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var W = 360;

  function el(tag, attrs, parent, text) {
    var e = document.createElementNS(NS, tag);
    for (var a in attrs || {}) if (attrs[a] != null) e.setAttribute(a, attrs[a]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, calm.matches ? Math.min(ms, 60) : ms); }); }
  var ease = {
    io: function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    back: function (t) { var c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    lin: function (t) { return t; }
  };
  function tween(ms, fn, e) {
    if (calm.matches) { fn(1); return Promise.resolve(); }
    return new Promise(function (done) {
      var t0 = null;
      requestAnimationFrame(function f(now) {
        if (t0 === null) t0 = now;
        var t = Math.min(1, (now - t0) / ms);
        fn((e || ease.io)(t));
        if (t < 1) requestAnimationFrame(f); else done();
      });
    });
  }

  var BODY = {
    blob: 'M-24 8C-26-14-14-24 0-24S26-14 24 8C23 20 12 22 0 22S-23 20-24 8Z',
    box: 'M-15-22H15a9 9 0 0 1 9 9V13a9 9 0 0 1-9 9H-15a9 9 0 0 1-9-9V-13a9 9 0 0 1 9-9Z',
    cloud: 'M-19 21a13 13 0 0 1-4-25a17 17 0 0 1 30-11a14 14 0 0 1 18 14a11.500 11.500 0 0 1-3 22Z',
    ghost: 'M-22 22V-2a22 22 0 0 1 44 0V22l-7-6-7.500 6-7.500-6-7.500 6-7.500-6Z',
    page: 'M-18-26H8L20-14V20a4 4 0 0 1-4 4H-18a4 4 0 0 1-4-4V-22a4 4 0 0 1 4-4Z',
    phone: 'M-12-30H12a8 8 0 0 1 8 8V16a8 8 0 0 1-8 8H-12a8 8 0 0 1-8-8V-22a8 8 0 0 1 8-8Z',
    wide: 'M-26-20H26a7 7 0 0 1 7 7V13a7 7 0 0 1-7 7H-26a7 7 0 0 1-7-7V-13a7 7 0 0 1 7-7Z'
  };
  var MOUTH = {
    happy: 'M-6 6Q0 13 6 6', sad: 'M-6 11Q0 4 6 11', flat: 'M-5 9H5', wow: 'M0 5a3.500 4 0 1 0 .01 0Z',
    grin: 'M-7 5H7Q5 14 0 14T-7 5Z', sleep: 'M-3 9Q0 11 3 9', dizzy: 'M-6 9Q-3 6 0 9T6 9'
  };

  function Kit(fig) {
    var k = this;
    k.fig = fig;
    k.stage = fig.querySelector('.demo-stage');
    k.controls = fig.querySelector('.demo-controls');
    k.statusEl = fig.querySelector('.demo-status');
    k.svg = el('svg', { viewBox: '0 0 ' + W + ' 220', role: 'img', 'aria-label': 'Interactive animation. ' + fig.querySelector('figcaption').textContent }, k.stage);
    k.cast = [];
    k.busy = false;
    k.el = function (tag, attrs, parent, text) { return el(tag, attrs, parent || k.svg, text); };
    k.wait = wait; k.tween = tween; k.ease = ease;
    k.calm = function () { return calm.matches; };
    k.svg.addEventListener('pointermove', function (e) {
      var m = k.svg.getScreenCTM(); if (!m) return;
      k.look((e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d);
    });
    k.svg.addEventListener('pointerleave', function () { k.look(null); });
    // Idle life runs only while the figure is on screen.
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        k.visible = es[es.length - 1].isIntersecting;
        fig.classList.toggle('is-live', k.visible);
      }).observe(fig);
    } else { k.visible = true; fig.classList.add('is-live'); }
  }
  Kit.prototype.height = function (h) { this.svg.setAttribute('viewBox', '0 0 ' + W + ' ' + h); };
  Kit.prototype.look = function (x, y) {
    this.cast.forEach(function (c) {
      var dx = 0, dy = 0;
      if (x !== null) { var a = x - c.x, b = y - c.y, d = Math.hypot(a, b) || 1, r = Math.min(2.4, d / 14); dx = a / d * r; dy = b / d * r; }
      c.pupils.setAttribute('transform', 'translate(' + dx.toFixed(2) + ' ' + dy.toFixed(2) + ')');
    });
  };
  Kit.prototype.status = function (t, tone) { this.statusEl.textContent = t; this.statusEl.dataset.tone = tone || ''; };
  Kit.prototype.text = function (x, y, t, o) {
    o = o || {};
    return this.el('text', { x: x, y: y, 'text-anchor': o.anchor || 'middle', class: 'd-text ' + (o.cls || ''), 'font-size': o.size || 12 }, o.parent, t);
  };
  Kit.prototype.ground = function (y) { return this.el('path', { d: 'M14 ' + y + 'H346', class: 'd-ground' }); };

  /* A character. o: x, y, shape, color (a CSS variable name), scale, label, mood. */
  Kit.prototype.critter = function (o) {
    var k = this, c = { x: o.x, y: o.y, s: o.scale || 1, r: 0 };
    c.g = k.el('g', { class: 'd-critter' }, o.parent);
    c.bob = el('g', { class: 'd-bob', style: 'animation-delay:-' + (Math.random() * 3).toFixed(2) + 's' }, c.g);
    if (o.shape !== 'cloud' && o.shape !== 'ghost') {
      el('path', { d: 'M-10 20v6M10 20v6', class: 'd-legs', style: 'stroke:var(--' + o.color + ')' }, c.bob);
    }
    c.body = el('path', { d: BODY[o.shape || 'blob'], class: 'd-body', style: 'fill:var(--' + o.color + ')' }, c.bob);
    if (o.antenna) { el('path', { d: 'M0-22V-31', class: 'd-legs', style: 'stroke:var(--' + o.color + ')' }, c.bob); el('circle', { cy: -33, r: 3.5, class: 'd-lamp' }, c.bob); }
    el('path', { d: 'M-15 6h.01M15 6h.01', class: 'd-cheek' }, c.bob);
    var eyes = el('g', { class: 'd-eyes', style: 'animation-delay:-' + (Math.random() * 5).toFixed(2) + 's' }, c.bob);
    el('path', { d: 'M-8.500-3h.01M8.500-3h.01', class: 'd-white' }, eyes);
    c.pupils = el('g', {}, eyes);
    el('path', { d: 'M-8.500-3h.01M8.500-3h.01', class: 'd-pupil' }, c.pupils);
    el('path', { d: 'M-7.500-4.500h.01M9.500-4.500h.01', class: 'd-glint' }, c.pupils);
    c.shut = el('path', { d: 'M-12-3q3.500 3 7 0M5-3q3.500 3 7 0', class: 'd-mouth' }, c.bob);
    c.cross = el('path', { d: 'M-11-6l5 6M-6-6l-5 6M6-6l5 6M11-6l-5 6', class: 'd-mouth' }, c.bob);
    var mouth = el('path', { class: 'd-mouth' }, c.bob);
    if (o.label) c.label = el('text', { y: (o.labelY || 51) / c.s, class: 'd-text d-label', 'text-anchor': 'middle', 'font-size': 11 / c.s }, c.g, o.label); // same size at any scale
    c.draw = function () { c.g.setAttribute('transform', 'translate(' + c.x.toFixed(2) + ' ' + c.y.toFixed(2) + ') rotate(' + c.r.toFixed(2) + ') scale(' + c.s.toFixed(3) + ')'); return c; };
    c.mood = function (m) {
      mouth.setAttribute('d', MOUTH[m] || MOUTH.happy);
      mouth.classList.toggle('is-open', m === 'wow' || m === 'grin');
      eyes.style.display = m === 'sleep' || m === 'dizzy' ? 'none' : '';
      c.shut.style.display = m === 'sleep' ? '' : 'none';
      c.cross.style.display = m === 'dizzy' ? '' : 'none';
      return c;
    };
    c.color = function (v) { c.body.style.fill = 'var(--' + v + ')'; c.bob.querySelectorAll('.d-legs').forEach(function (l) { l.style.stroke = 'var(--' + v + ')'; }); return c; };
    c.at = function (x, y) { c.x = x; c.y = y; return c.draw(); };
    // Walks in little hops (o.hops) or glides there.
    c.to = function (x, y, ms, hops) {
      var x0 = c.x, y0 = c.y;
      return tween(ms || 600, function (t) {
        c.x = x0 + (x - x0) * t;
        c.y = y0 + (y - y0) * t - (hops ? Math.abs(Math.sin(t * Math.PI * hops)) * 9 : 0);
        c.draw();
      }, hops ? ease.lin : ease.io);
    };
    c.hop = function (h) {
      if (c.hopping) return Promise.resolve();
      c.hopping = true;
      var y = c.y;
      return tween(420, function (t) { c.y = y - Math.sin(t * Math.PI) * (h || 14); c.draw(); }, ease.lin).then(function () { c.y = y; c.hopping = false; c.draw(); });
    };
    c.shake = function () {
      return tween(420, function (t) { c.r = Math.sin(t * Math.PI * 6) * 9 * (1 - t); c.draw(); }, ease.lin).then(function () { c.r = 0; c.draw(); });
    };
    c.scale = function (s, ms) { var a = c.s; return tween(ms || 350, function (t) { c.s = Math.max(0.001, a + (s - a) * t); c.draw(); }, s ? ease.back : ease.io); };
    // A speech bubble above the head; '' removes it. c.lift raises it over a hat.
    var head = o.antenna ? 38 : o.shape === 'phone' ? 30 : o.shape === 'page' ? 26 : 24;
    c.say = function (t) {
      if (c.bubble) { c.bubble.remove(); c.bubble = null; }
      if (!t) return c;
      var w = t.length * 6.3 + 16, by = -(head * c.s + (c.lift || 0) + 30);
      var shift = Math.max(6 - (c.x - w / 2), 0) - Math.max(c.x + w / 2 - (W - 6), 0);
      c.bubble = el('g', { class: 'd-bubble', transform: 'scale(' + 1 / c.s + ')' }, c.g);
      el('rect', { x: shift - w / 2, y: by, width: w, height: 21, rx: 10 }, c.bubble);
      el('path', { d: 'M-5 ' + (by + 20) + 'L0 ' + (by + 27) + 'L5 ' + (by + 20) + 'Z' }, c.bubble);
      el('text', { x: shift, y: by + 14.5, 'text-anchor': 'middle', 'font-size': 11, class: 'd-text' }, c.bubble, t);
      return c;
    };
    c.remove = function () { k.cast.splice(k.cast.indexOf(c), 1); c.g.remove(); };
    c.g.addEventListener('click', function () { if (!k.busy) c.hop(); });
    c.mood(o.mood || 'happy');
    k.cast.push(c);
    return c.draw();
  };

  /* A small labelled card that can travel. o: x, y, text, color. */
  Kit.prototype.chip = function (o) {
    var k = this, c = { x: o.x, y: o.y, s: 1, o: 1 };
    c.g = k.el('g', { class: 'd-chip' }, o.parent);
    var r = el('rect', { height: 21, y: -10.5, rx: 6 }, c.g);
    var t = el('text', { y: 4, 'text-anchor': 'middle', 'font-size': o.size || 11, class: 'd-text d-mono' }, c.g);
    c.draw = function () { c.g.setAttribute('transform', 'translate(' + c.x.toFixed(2) + ' ' + c.y.toFixed(2) + ') scale(' + c.s.toFixed(3) + ')'); c.g.style.opacity = c.o; return c; };
    c.text = function (s) { var w = Math.max(18, s.length * (o.size || 11) * 0.61 + 14); t.textContent = s; r.setAttribute('width', w); r.setAttribute('x', -w / 2); c.w = w; return c; };
    c.color = function (v) { c.g.style.setProperty('--c', 'var(--' + v + ')'); return c; };
    c.at = function (x, y) { c.x = x; c.y = y; return c.draw(); };
    c.to = function (x, y, ms, arc) {
      var x0 = c.x, y0 = c.y;
      return tween(ms || 600, function (p) { c.x = x0 + (x - x0) * p; c.y = y0 + (y - y0) * p - Math.sin(p * Math.PI) * (arc || 0); c.draw(); });
    };
    c.fade = function (to, ms) { var a = c.o; return tween(ms || 300, function (p) { c.o = a + (to - a) * p; c.draw(); }); };
    c.pop = function () { return tween(320, function (p) { c.s = p; c.draw(); }, ease.back); };
    c.remove = function () { c.g.remove(); };
    return c.text(o.text || '').color(o.color || 'blue').draw();
  };

  // Confetti, for the happy endings.
  Kit.prototype.party = function (x, y) {
    if (calm.matches) return;
    var k = this, cols = ['blue', 'pink', 'yellow', 'green', 'mauve', 'peach'];
    for (var i = 0; i < 16; i++) (function (i) {
      var a = Math.PI * 2 * i / 16, v = 26 + Math.random() * 30;
      var p = k.el('rect', { width: 5, height: 5, rx: 1.5, style: 'fill:var(--' + cols[i % 6] + ')' });
      tween(850, function (t) {
        p.setAttribute('transform', 'translate(' + (x + Math.cos(a) * v * t) + ' ' + (y + Math.sin(a) * v * t + 34 * t * t) + ') rotate(' + t * 300 + ')');
        p.style.opacity = 1 - t * t;
      }, ease.out).then(function () { p.remove(); });
    }(i));
  };

  // Buttons: one sequence at a time, unless o.live (it may interrupt).
  Kit.prototype.button = function (label, fn, o) {
    var k = this, b = document.createElement('button');
    b.type = 'button'; b.className = 'demo-btn' + (o && o.primary ? ' demo-btn--primary' : ''); b.textContent = label;
    b.addEventListener('click', function () {
      if (o && o.live) { fn(); return; }
      if (k.busy) return;
      k.lock(true);
      Promise.resolve(fn()).catch(function (e) { console.error('[demo]', e); }).then(function () { k.lock(false); });
    });
    if (o && o.live) b.dataset.live = '';
    k.controls.appendChild(b);
    return b;
  };
  Kit.prototype.lock = function (on) {
    this.busy = on;
    this.controls.querySelectorAll('button:not([data-live])').forEach(function (b) { b.setAttribute('aria-disabled', on); });
  };
  // A pick-one group. fn(index) runs on every change.
  Kit.prototype.choice = function (label, options, fn, start) {
    var k = this, box = document.createElement('div'), bs;
    box.className = 'demo-choice'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', label);
    function set(i) { bs.forEach(function (b, j) { b.setAttribute('aria-pressed', i === j); }); }
    bs = options.map(function (t, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = t;
      b.addEventListener('click', function () { if (k.busy) return; set(i); fn(i); });
      box.appendChild(b);
      return b;
    });
    set(start || 0);
    k.controls.appendChild(box);
    return { set: set };
  };
  Kit.prototype.range = function (label, o, fn) {
    var l = document.createElement('label'), n = document.createElement('span'), i = document.createElement('input');
    l.className = 'demo-range'; n.textContent = label; i.type = 'range';
    i.min = o.min; i.max = o.max; i.step = o.step || 1; i.value = o.value;
    i.addEventListener('input', function () { fn(+i.value); });
    l.append(n, i);
    this.controls.appendChild(l);
    return i;
  };
  Kit.prototype.input = function (label, value, fn) {
    var l = document.createElement('label'), n = document.createElement('span'), i = document.createElement('input');
    l.className = 'demo-input'; n.textContent = label; i.type = 'text'; i.value = value; i.maxLength = 90;
    i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('autocapitalize', 'off');
    i.addEventListener('input', function () { fn(i.value); });
    l.append(n, i);
    this.controls.appendChild(l);
    return i;
  };
  // Calls fn(dt) every frame while the figure is on screen.
  Kit.prototype.loop = function (fn) {
    var k = this, last = 0;
    requestAnimationFrame(function f(now) {
      var dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
      if (k.visible) fn(dt);
      requestAnimationFrame(f);
    });
  };

  window.Demo = function (name, build) {
    document.querySelectorAll('.demo[data-demo="' + name + '"]').forEach(function (fig) {
      build(new Kit(fig));
      fig.dataset.ready = '';
    });
  };
}());

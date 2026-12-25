/* The clutch model from Auragika Drive, first gear only. Same equations and numbers as the game. */
Demo('clutch', function (k) {
  'use strict';
  var PI = Math.PI, RATIO = 3.727 * 4.067, RW = 0.315, MASS = 1100, IE = 0.17;
  var rpm = 850, v = 0, pedal = 1, gas = 0, on = true, x = 0, stalls = 0, best = false, spin = 0, bump = 0;
  function clamp(a, b, c) { return Math.max(b, Math.min(c, a)); }
  function torque(r) { return r < 1500 ? 55 + 65 * (r / 1500) : r < 4200 ? 120 + 40 * Math.min(1, (r - 1500) / 600) : Math.max(30, 160 - (r - 4200) * 0.06); }
  function grip(p) { var t = clamp((0.72 - p) / 0.44, 0, 1); return t * t * (3 - 2 * t); }
  function step(dt) {
    for (var n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; n--;) {
      var we = rpm * PI / 30, ww = v / RW * RATIO, te = 0;
      if (on) te = (rpm > 6150 ? 0 : gas) * torque(rpm) + (rpm < 850 ? clamp((850 - rpm) * 0.3, 0, 90) : 0);
      if (rpm > 1) te -= 8 + rpm * 0.0045;
      var cap = 170 * grip(pedal), tc = clamp(25 * (we - ww), -cap, cap);
      we = Math.max(0, we + (te - tc) / IE * h); rpm = we * 30 / PI;
      v = Math.max(0, v + (tc * RATIO / RW * 0.92 - (v > 0.03 ? 140 : 0) - 0.42 * v * v) / MASS * h);
      if (on && rpm < 380) { on = false; stalls++; bump = 1; face(); k.status('Stalled! The clutch grabbed faster than the engine could cope. Restart and lift slower.', 'bad'); return; }
    }
  }
  var hills = k.el('g'), road;
  for (var i = 0; i < 9; i++) { k.el('path', { d: 'M' + (i * 60 - 10) + ' 150q26-' + (34 + (i * 13) % 26) + ' 60 0Z', style: 'fill:var(--green);opacity:.28' }, hills); }
  k.el('path', { d: 'M0 150H360V178H0Z', style: 'fill:var(--surface2)' }); road = k.el('path', { d: 'M-40 164H440', class: 'd-line', style: 'stroke-dasharray:18 22;stroke:var(--bg);stroke-width:3' });
  var car = k.el('g');
  k.el('path', { d: 'M-52 14V0q0-9 10-10l10-2 12-17q3-4 9-4H14q6 0 9 4l11 16 12 3q8 2 8 10V14Z', style: 'fill:var(--blue);stroke:rgba(0,0,0,.15)' }, car);
  k.el('path', { d: 'M-24-13l9-12q1-2 4-2H-3V-13ZM3-27H12q3 0 5 3l8 11H3Z', style: 'fill:var(--bg);opacity:.85' }, car);
  var wheels = [-29, 31].map(function (wx) { var g = k.el('g', { transform: 'translate(' + wx + ' 15)' }, car); k.el('circle', { r: 11, style: 'fill:#1f2937' }, g); var s = k.el('g', {}, g); k.el('path', { d: 'M-6 0H6M0-6V6', class: 'd-line', style: 'stroke:#cbd5e1' }, s); return s; });
  k.el('circle', { cx: 44, cy: 0, r: 4, style: 'fill:#fff' }, car); k.el('circle', { cx: 45, cy: 0, r: 2, style: 'fill:#1a202c' }, car);
  var mouth = k.el('path', { class: 'd-mouth' }, car);
  function face() { mouth.setAttribute('d', on ? 'M40 7q5 5 10 0' : 'M40 10q5-5 10 0'); }
  k.el('path', { d: 'M40 62A36 36 0 0 1 112 62', class: 'd-line', style: 'stroke-width:7;opacity:.35' });
  var dial = k.el('path', { d: 'M76 62V34', class: 'd-line', style: 'stroke:var(--pink);stroke-width:3' }), rt = k.text(76, 80, '', { size: 11, cls: 'd-mono' });
  var kmh = k.text(292, 54, '0', { size: 30 }); k.text(292, 72, 'km/h', { size: 11, cls: 'd-dim' });
  var bite = k.text(184, 34, '', { size: 12 }); bite.style.fill = 'var(--peach)';
  var pr = k.range('Clutch (right = down)', { min: 0, max: 100, value: 100 }, function (n) { pedal = n / 100; });
  var gr = k.range('Accelerator', { min: 0, max: 100, value: 0 }, function (n) { gas = n / 100; });
  function restart() { rpm = 1000; v = 0; pedal = 1; gas = 0; pr.value = 100; gr.value = 0; on = true; best = false; face(); }
  var auto = 0;
  k.button('Restart', function () { auto++; restart(); k.status('Clutch pressed, first gear, engine running. Lift the clutch slowly.'); }, { live: true });
  function lift(sec, msg) { return function () { auto++; restart(); k.status(msg); var me = auto, t0 = performance.now(); (function f() { if (me !== auto || !on) return; var t = Math.min(1, (performance.now() - t0) / 1000 / sec); pedal = 1 - t; pr.value = 100 * pedal; if (t < 1) requestAnimationFrame(f); }()); }; }
  k.button('Lift it slowly', lift(4, 'Four seconds, no accelerator…'), { primary: true, live: true });
  k.button('Dump it', lift(0.12, 'Foot off the clutch at once…'), { live: true });
  pr.addEventListener('pointerdown', function () { auto++; });
  pr.addEventListener('keydown', function () { auto++; });
  k.loop(function (dt) {
    if (on || rpm > 1 || v > 0) step(dt);
    if (!on) { rpm *= Math.pow(0.02, dt); v *= Math.pow(0.1, dt); if (v < 0.02) v = 0; }
    x += v * dt * 26; spin += v * dt * 130; bump = Math.max(0, bump - dt * 1.6);
    hills.setAttribute('transform', 'translate(' + -(x * 0.25 % 60) + ' 0)'); road.setAttribute('stroke-dashoffset', 0); road.setAttribute('transform', 'translate(' + -(x % 40) + ' 0)');
    var jig = k.calm() ? 0 : (on ? Math.sin(performance.now() / 34) * 0.5 : 0) + Math.sin(bump * 30) * bump * 5;
    car.setAttribute('transform', 'translate(' + (170 + (k.calm() ? 0 : Math.sin(bump * 24) * bump * 8)).toFixed(2) + ' ' + (140 + jig).toFixed(2) + ')');
    wheels.forEach(function (w) { w.setAttribute('transform', 'rotate(' + (spin % 360).toFixed(1) + ')'); });
    dial.setAttribute('transform', 'rotate(' + clamp(-90 + rpm / 6500 * 180, -90, 90) + ' 76 62)'); rt.textContent = Math.round(rpm / 10) * 10 + ' rpm';
    kmh.textContent = Math.round(v * 3.6);
    var g = grip(pedal), slip = Math.abs(rpm * PI / 30 - v / RW * RATIO) > 3;
    bite.textContent = on && g > 0.02 && slip ? 'biting…' : '';
    if (on && !best && g > 0.99 && !slip && v > 1) { best = true; k.party(210, 110); k.status('Locked and rolling at ' + (v * 3.6).toFixed(0) + ' km/h. That is a clean start.', 'good'); }
  });
  face(); k.status('Lift the clutch slowly. Feel for the bite.');
});

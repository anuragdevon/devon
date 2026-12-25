/* Local date against toISOString(), for a phone in India (UTC+5:30). */
Demo('two-calendars', function (k) {
  'use strict';
  var clip = k.el('clipPath', { id: 'tc-sky' }); k.el('rect', { x: 8, y: 6, width: 344, height: 88, rx: 16 }, clip);
  var sky = k.el('g', { 'clip-path': 'url(#tc-sky)' });
  var bg = k.el('rect', { x: 8, y: 6, width: 344, height: 88 }, sky);
  var stars = k.el('g', {}, sky);
  for (var i = 0; i < 22; i++) k.el('circle', { cx: 16 + (i * 61) % 330, cy: 12 + (i * 37) % 70, r: i % 3 ? 1 : 1.7, fill: '#fff' }, stars);
  var sun = k.el('circle', { r: 13, fill: '#fbbf24' }, sky), moon = k.el('path', { d: 'M5-12A13 13 0 1 0 12 6A10 10 0 0 1 5-12Z', fill: '#e2e8f0' }, sky);
  var clock = k.text(180, 84, '', { size: 15, cls: 'd-mono' }); clock.style.fill = '#fff';
  k.ground(200); k.height(232);
  function cal(x, color, label) {
    var c = k.critter({ x: x, y: 160, shape: 'box', color: color, scale: 1.35, label: label, labelY: 58 });
    c.chip = k.chip({ x: x, y: 112, text: '', color: color, size: 13 }); return c;
  }
  var local = cal(96, 'green', 'local date'), utc = cal(264, 'peach', 'toISOString()');
  var last = null;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function paint(m) {
    var h = m / 60, day = Math.max(0, Math.sin((h - 6) / 12 * Math.PI));
    bg.setAttribute('fill', 'rgb(' + [20 + 70 * day, 28 + 130 * day, 66 + 150 * day].map(Math.round).join() + ')');
    stars.style.opacity = 1 - Math.min(1, day * 3);
    function arc(o, t) { o.setAttribute('transform', 'translate(' + (30 + 300 * t) + ' ' + (92 - Math.sin(t * Math.PI) * 62) + ')'); o.style.display = t >= 0 && t <= 1 ? '' : 'none'; }
    arc(sun, (h - 6) / 12); arc(moon, ((h + 6) % 24) / 12);
    clock.textContent = pad(h | 0) + ':' + pad(m % 60) + ' in India';
    var wrong = m < 330;
    local.chip.text('1 Oct'); utc.chip.text(wrong ? '30 Sep' : '1 Oct').color(wrong ? 'maroon' : 'peach');
    if (wrong !== last) { utc.mood(wrong ? 'dizzy' : 'grin'); local.mood(wrong ? 'wow' : 'grin'); utc.hop(8); last = wrong; }
    k.status(wrong ? 'London still has yesterday. An expense added now lands in September.' : 'Both agree. This is when you tested it, so it looked fine.', wrong ? 'bad' : 'good');
  }
  var r = k.range('Time on 1 October', { min: 0, max: 1439, step: 10, value: 60 }, paint);
  k.button('Play the day', async function () {
    if (k.calm()) { r.value = 720; paint(720); return; }
    await k.tween(7000, function (t) { var m = Math.round(t * 143) * 10; r.value = m; paint(m); }, k.ease.lin);
  }, { primary: true });
  paint(60);
});

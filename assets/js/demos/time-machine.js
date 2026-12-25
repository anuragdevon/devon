/* Recover an overwritten document: drag the clock back past the bad write, then restore. */
Demo('time-machine', function (k) {
  'use strict';
  var WROTE = 20, LIMIT = 60; // the blank write happened 20 minutes ago; old versions last an hour
  var ago = 0, fixed = false, items = [];
  k.ground(178);
  var doc = k.critter({ x: 180, y: 118, shape: 'page', color: 'blue', scale: 2.1, mood: 'sad' });
  var clock = k.el('g', { transform: 'translate(306 60)' });
  k.el('circle', { r: 24, class: 'd-panel' }, clock);
  k.el('path', { d: 'M0-19v3M0 19v-3M-19 0h3M19 0h-3', class: 'd-line' }, clock);
  var hand = k.el('path', { d: 'M0 0V-13', class: 'd-line', style: 'stroke:var(--pink)' }, clock);
  var when = k.text(306, 102, 'now', { size: 12 });
  ['3 to-dos', '2 notes', '9 coins'].forEach(function (t, i) {
    items.push(k.chip({ x: [70, 58, 74][i], y: 70 + i * 34, text: t, color: ['green', 'peach', 'mauve'][i] }));
  });
  function show(full, gone) {
    items.forEach(function (c) { c.o = full ? 1 : 0.12; c.draw(); });
    doc.mood(gone ? 'dizzy' : full ? 'happy' : 'sad').color(gone ? 'overlay0' : full ? 'blue' : 'surface2');
  }
  function paint() {
    hand.setAttribute('transform', 'rotate(' + -ago * 6 + ')');
    when.textContent = ago ? ago + ' min ago' : 'now';
    if (fixed) return;
    show(ago > WROTE && ago < LIMIT, ago >= LIMIT);
    if (ago >= LIMIT) k.status('Over an hour back: that version is gone, and the read is refused.', 'bad');
    else if (ago > WROTE) k.status('There it is. This is the document before the bad write. Save it!', 'good');
    else k.status('Blank. The bad write happened 20 minutes ago. Look further back.');
  }
  var range = k.range('Read it as it was', { min: 0, max: 75, value: 0 }, function (v) { ago = v; fixed = false; paint(); });
  k.button('Restore this version', async function () {
    if (ago >= LIMIT) { await doc.shake(); return; }
    if (ago <= WROTE) { doc.say('still blank!'); await doc.shake(); doc.say(''); return; }
    fixed = true;
    for (var i = 0; i < 3; i++) { var x = items[i].x, y = items[i].y; await items[i].to(180, 118, 260, 20); items[i].at(x, y); }
    doc.mood('grin'); k.party(180, 90); await doc.hop(20);
    ago = 0; range.value = 0; paint();
    k.status('Restored. The clock is back to now, and everything is here.', 'good');
  }, { primary: true });
  paint();
});

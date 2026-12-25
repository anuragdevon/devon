/* Rules tests: break a rule and see which check catches it before the merge. */
Demo('rules-lab', function (k) {
  'use strict';
  var bug = 0;
  var T = [
    ['owner reads own doc', 1, 1, 0, 1], ['stranger reads it', 0, 1, 0, 0], ['owner saves a note', 1, 1, 0, 1], ['extra field is refused', 0, 1, 0, 0]
  ]; // name, should pass, then allowed? under: open rules, closed rules, correct rules
  k.height(230); k.ground(206);
  var rows = T.map(function (t, i) {
    k.el('rect', { x: 14, y: 14 + i * 36, width: 206, height: 29, rx: 9, class: 'd-panel' });
    k.text(44, 33 + i * 36, t[0], { anchor: 'start', size: 12 });
    return { lamp: k.el('circle', { cx: 29, cy: 28.5 + i * 36, r: 7, style: 'fill:var(--surface2)' }), y: 28.5 + i * 36 };
  });
  var bot = k.critter({ x: 262, y: 40, shape: 'box', color: 'teal', antenna: 1, scale: 0.95 });
  k.el('path', { d: 'M292 204V120', class: 'd-line' });
  var arm = k.el('path', { d: 'M292 138H350', class: 'd-line', style: 'stroke:var(--maroon);stroke-width:6' });
  k.text(318, 112, 'merge', { size: 11, cls: 'd-dim' });
  var pr = k.critter({ x: 40, y: 182, color: 'peach', scale: 0.8 });
  function reset() { rows.forEach(function (r) { r.lamp.style.fill = 'var(--surface2)'; }); arm.setAttribute('transform', ''); pr.at(40, 182).mood('happy').say(''); bot.at(262, 40).mood('happy').say(''); }
  k.choice('Rules under test', ['Correct', 'Too open', 'Too strict'], function (i) {
    bug = i; reset(); k.status(['Rules that do what the app needs.', 'Someone wrote “allow if signed in”.', 'Someone locked everything while tidying up.'][i]);
  });
  k.button('Run the tests', async function () {
    reset(); k.status('Running against the emulator…'); var bad = 0;
    for (var i = 0; i < 4; i++) {
      await bot.to(246, rows[i].y + 6, 300);
      var allowed = T[i][[4, 2, 3][bug]], ok = allowed === T[i][1];
      rows[i].lamp.style.fill = ok ? 'var(--green)' : 'var(--maroon)';
      if (!ok) { bad++; bot.mood('wow'); await bot.shake(); } else { bot.mood('happy'); await k.wait(160); }
    }
    await pr.to(256, 182, 900, 5);
    if (bad) {
      pr.mood('sad'); await pr.shake();
      k.status(bad + ' tests failed, so the change stays out. ' + (bug === 1 ? 'Only the “must be refused” tests caught this one.' : 'Only the “must be allowed” tests caught this one.'), 'bad');
    } else {
      await k.tween(400, function (t) { arm.setAttribute('transform', 'rotate(' + -80 * t + ' 292 138)'); });
      await pr.to(326, 182, 500, 3); pr.mood('grin'); k.party(320, 150); k.status('All green. The gate opens.', 'good');
    }
  }, { primary: true });
  k.status('Pick a set of rules, then run the tests.');
});

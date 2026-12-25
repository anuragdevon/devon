/* A browser without a head, and why a fixed sleep is a coin toss. */
Demo('headless', function (k) {
  'use strict';
  var smart = false, pass = 0, fail = 0;
  k.ground(182);
  k.el('rect', { x: 188, y: 34, width: 156, height: 112, rx: 12, class: 'd-panel' });
  k.el('path', { d: 'M188 54H344', class: 'd-line', style: 'stroke-width:1.500' });
  ['pink', 'yellow', 'green'].forEach(function (c, i) { k.el('circle', { cx: 201 + i * 12, cy: 44, r: 3.5, style: 'fill:var(--' + c + ')' }); });
  var bar = k.el('rect', { x: 206, y: 128, width: 0, height: 6, rx: 3, style: 'fill:var(--blue)' });
  var btn = k.chip({ x: 266, y: 92, text: 'Save', color: 'green', size: 13 }); btn.o = 0; btn.draw();
  var spin = k.text(266, 96, 'loading…', { size: 12, cls: 'd-dim' });
  var bot = k.critter({ x: 80, y: 142, shape: 'wide', color: 'blue', scale: 1.15 });
  bot.lift = 20;
  var score = k.text(266, 170, '', { size: 12, cls: 'd-mono' });
  var head = k.el('g', { transform: 'translate(80 119)' });
  k.el('path', { d: 'M-22 4Q-20-14 0-14T22 4Z', style: 'fill:var(--yellow)' }, head); k.el('path', { d: 'M-28 5H28', class: 'd-line', style: 'stroke:var(--peach);stroke-width:5' }, head);
  k.button('Take its head off', async function () {
    if (!head) { bot.say('already headless'); await bot.hop(); bot.say(''); return; }
    var h = head; head = null; bot.lift = 0; bot.mood('wow');
    await k.tween(800, function (t) { h.setAttribute('transform', 'translate(' + (80 - 90 * t) + ' ' + (119 - Math.sin(t * Math.PI) * 60 + 90 * t * t) + ') rotate(' + -260 * t + ')'); });
    h.remove(); bot.mood('grin').say('still works!'); await bot.hop(20); bot.say('');
    k.status('No window, same browser. Now run a test.', 'good');
  });
  k.choice('How to wait', ['sleep(500)', 'waitFor(button)'], function (i) { smart = i === 1; pass = fail = 0; score.textContent = ''; k.status(smart ? 'Check until the button is there.' : 'Wait half a second and hope.'); });
  k.button('Run the test', async function () {
    var load = 250 + Math.random() * 600, at = smart ? load + 60 : 500;
    btn.o = 0; btn.draw(); spin.style.display = ''; bot.mood('flat').say(smart ? 'ready yet?' : 'zzz');
    if (!smart) bot.mood('sleep');
    var full = Math.max(load, at), shown = false, pressed = false, ok = false;
    // Three times slower than real life, so you can see it.
    await k.tween(full * 3, function (t) {
      var now = t * full;
      bar.setAttribute('width', 120 * Math.min(1, now / load));
      if (!shown && now >= load) { shown = true; spin.style.display = 'none'; btn.o = 1; btn.pop(); }
      if (!pressed && now >= at) { pressed = true; ok = shown; bot.say('click!').mood(ok ? 'grin' : 'wow'); }
    }, k.ease.lin);
    if (ok) { pass++; k.party(266, 90); } else { fail++; bot.shake(); }
    score.textContent = pass + ' passed · ' + fail + ' failed';
    k.status(ok ? 'Loaded in ' + Math.round(load) + ' ms, clicked at ' + Math.round(at) + ' ms. Pass.' : 'Loaded in ' + Math.round(load) + ' ms, but clicked at 500 ms. Same code, failed test.', ok ? 'good' : 'bad');
    bot.say('');
  }, { primary: true });
  k.status('Run the test a few times. Loading time changes on every run.');
});

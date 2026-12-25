/* A journal lets a killed agent carry on from its last saved step. */
Demo('stair-robot', function (k) {
  'use strict';
  var STEPS = ['read alert', 'read logs', 'read metrics', 'find deploy', 'report'], saved = 0, running = false, dead = false, gen = 0, journal = true, calls = 0, marks = [];
  k.height(232);
  function X(i) { return 40 + i * 52; } function Y(i) { return 186 - i * 24; }
  for (var i = 0; i <= 5; i++) k.el('rect', { x: X(i) - 26, y: Y(i), width: 52, height: 226 - Y(i), class: 'd-panel' });
  STEPS.forEach(function (s, i) { var t = k.text(X(i + 1), Y(i + 1) + 15, s.split(' ')[0], { size: 10, cls: 'd-dim' }), u = k.text(X(i + 1), Y(i + 1) + 27, s.split(' ')[1] || '', { size: 10, cls: 'd-dim' }); marks.push([t, u]); });
  var flag = k.text(X(5) + 2, Y(5) - 46, '⚑', { size: 26 }); flag.style.fill = 'var(--green)';
  var note = k.text(14, 22, '', { anchor: 'start', size: 12, cls: 'd-mono' });
  var bot = k.critter({ x: X(0), y: Y(0) - 20, shape: 'box', color: 'teal', antenna: 1, scale: 0.75 });
  function paint() { note.textContent = (journal ? 'journal: ' + saved + ' saved' : 'no journal') + ' · calls: ' + calls; marks.forEach(function (m, i) { m.forEach(function (t) { t.style.fill = journal && i < saved ? 'var(--green)' : ''; }); }); }
  async function run() {
    var me = ++gen; running = true; dead = false;
    for (var i = saved; i < 5; i++) {
      bot.mood('flat'); calls++; paint();
      k.status('Step ' + (i + 1) + ': ' + STEPS[i] + '…');
      await bot.to(X(i + 1), Y(i + 1) - 20, 800, 1); if (me !== gen) return;
      await new Promise(function (r) { setTimeout(r, 650); }); if (me !== gen) return;
      saved = i + 1; paint(); bot.mood('happy');
    }
    running = false; bot.mood('grin'); k.party(bot.x, bot.y); k.status('Report written after ' + calls + ' model calls.' + (calls > 5 ? (journal ? ' The kill cost only the unfinished step.' : ' Every kill started again from zero.') : ''), 'good');
  }
  function reset() { gen++; running = dead = false; saved = calls = 0; bot.at(X(0), Y(0) - 20).mood('happy').scale(0.75, 10); bot.color('teal'); paint(); }
  k.choice('Memory', ['With a journal', 'Without'], function (i) { journal = i === 0; reset(); k.status(journal ? 'Each step is saved before the next begins.' : 'Progress lives only in memory.'); });
  var go = k.button('Start', function () {
    if (running) return;
    if (saved === 5) reset();
    if (dead) { bot.color('teal').at(X(saved), Y(saved) - 20).mood('wow'); bot.scale(0.75, 300); }
    go.textContent = 'Start'; run();
  }, { primary: true, live: true });
  k.button('kill -9', async function () {
    if (!running) { k.status(dead ? 'Already dead. Restart it.' : 'Nothing is running yet.'); return; }
    gen++; running = false; dead = true; if (!journal) saved = 0; paint();
    bot.mood('dizzy').color('overlay0'); go.textContent = 'Restart'; await bot.shake();
    k.status(journal ? 'Killed. The journal still has ' + saved + (saved === 1 ? ' step.' : ' steps.') + ' Restart it.' : 'Killed, and everything it knew is gone. Restart it.', 'bad');
  }, { live: true });
  paint(); k.status('Start the agent, then kill it halfway.');
});

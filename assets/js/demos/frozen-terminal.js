/* Bubble Tea's loop: slow work inside Update freezes the screen; a command doesn't. */
Demo('frozen-terminal', function (k) {
  'use strict';
  var cmd = false, row = 0, frozen = false, loading = false, TOPICS = ['orders', 'payments', 'user-events', 'audit-log'], spin = 0;
  k.height(228); k.ground(210);
  k.el('rect', { x: 12, y: 10, width: 204, height: 150, rx: 12, style: 'fill:#11151f;stroke:var(--border-strong)' });
  function line(y, t, c) { var e = k.text(26, y, t, { anchor: 'start', size: 12, cls: 'd-mono' }); e.style.fill = c || '#cbd5e1'; return e; }
  line(32, 'kafkatui', '#5ec8f0');
  var rows = TOPICS.map(function (t, i) { return line(56 + i * 20, t); }), foot = line(146, 'ready', '#94a3b8');
  var ice = k.el('rect', { x: 12, y: 10, width: 204, height: 150, rx: 12, style: 'fill:#7dd3fc;opacity:0' });
  var loop = k.critter({ x: 282, y: 84, color: 'mauve', scale: 1.2, label: 'Update', labelY: 46 });
  var help = k.critter({ x: 282, y: 176, shape: 'box', color: 'teal', scale: 0.85, label: '', mood: 'sleep' });
  k.text(328, 184, 'Cmd', { size: 11, cls: 'd-dim' });
  function paint() { rows.forEach(function (r, i) { r.textContent = (i === row ? '▶ ' : '  ') + TOPICS[i]; r.style.whiteSpace = 'pre'; r.style.fill = i === row ? '#f9e2af' : '#cbd5e1'; }); }
  k.loop(function (dt) { if (!loading || frozen) return; spin += dt * 10; foot.textContent = '⠋⠙⠹⠸⠼⠴⠦⠧'[(spin | 0) % 8] + ' loading messages'; });
  k.choice('Where the slow call runs', ['Inside Update', 'In a Cmd'], function (i) { if (loading) return; cmd = i === 1; k.status(cmd ? 'Update hands the work to a command and returns at once.' : 'Update makes the Kafka call itself.'); });
  k.button('↓ Move down', function () {
    if (frozen) { loop.shake(); k.status('Key pressed… nothing. Update is still busy.', 'bad'); return; }
    row = (row + 1) % 4; paint(); loop.hop(8);
    if (loading) k.status('Still loading, and the cursor still moves.', 'good');
  }, { live: true });
  k.button('Load messages', async function () {
    loading = true;
    if (cmd) {
      var c = k.chip({ x: 282, y: 110, text: 'load', color: 'blue' }); await c.to(282, 160, 300); c.remove();
      help.mood('flat'); k.status('Working in the background. Press ↓ while you wait.'); var j = setInterval(function () { help.hop(6); }, 600);
      await new Promise(function (r) { setTimeout(r, 3600); }); clearInterval(j); help.mood('grin');
      var m = k.chip({ x: 282, y: 150, text: 'done', color: 'green' }); await m.to(282, 100, 350); m.remove(); loop.mood('grin'); loop.hop();
      k.status('The result came back as one more message.', 'good');
    } else {
      frozen = true; foot.textContent = '⠋ loading messages'; loop.mood('dizzy').say('busy…'); ice.style.opacity = 0.28;
      k.status('Press ↓ now. The whole screen is stuck.', 'bad');
      await new Promise(function (r) { setTimeout(r, 3600); }); ice.style.opacity = 0; loop.mood('happy').say(''); frozen = false;
      k.status('Thawed. For those seconds no key, spinner or resize worked.');
    }
    loading = false; foot.textContent = '100 messages'; help.mood('sleep');
  }, { primary: true });
  paint(); k.status('Load messages, then press ↓ while it loads.');
});

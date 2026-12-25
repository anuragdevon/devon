/* An approval covers one exact change on one system. If the world moves on, it no longer fits. */
Demo('exact-approval', function (k) {
  'use strict';
  var bound = true, live = '3.8.0', prev = '3.7.3', signed = null, bits = [];
  k.height(226); k.ground(184);
  var bot = k.critter({ x: 56, y: 150, shape: 'box', color: 'teal', antenna: 1, label: 'agent' });
  var me = k.critter({ x: 168, y: 150, color: 'peach', label: 'you', scale: 1.05 });
  var shop = k.critter({ x: 298, y: 146, shape: 'wide', color: 'pink', label: 'the shop', scale: 1.15, mood: 'dizzy' });
  var ver = k.chip({ x: 298, y: 94, text: 'v3.8.0', color: 'maroon', size: 12 });
  var card = null;
  function reset() { live = '3.8.0'; prev = '3.7.3'; signed = null; if (card) card.remove(); card = null; bits.forEach(function (b) { b.remove(); }); bits = []; ver.text('v3.8.0').color('maroon'); shop.mood('dizzy').color('pink').say(''); bot.mood('happy').say(''); me.mood('happy').say(''); }
  k.choice('What the approval covers', ['“roll back”', 'The exact change'], function (i) { bound = i === 1; reset(); k.status(bound ? 'You sign one change: 3.8.0 → 3.7.3, on this shop.' : 'You sign the words “roll back”.'); }, 1);
  k.button('Approve the fix', async function () {
    reset(); bot.say('may I?'); card = k.chip({ x: 56, y: 60, text: bound ? '3.8.0 → 3.7.3' : 'roll back', color: 'blue', size: 12 }); await card.pop(); await card.to(150, 60, 600);
    me.mood('flat'); await k.wait(400); signed = bound ? '3.8.0>3.7.3' : 'any'; card.color('green').text((bound ? '3.8.0 → 3.7.3' : 'roll back') + ' ✓'); me.mood('grin'); bot.say(''); await me.hop();
    k.status('Approved. Run it now, or let someone ship a release first.');
  }, { primary: true });
  k.button('Someone ships 3.9.0', async function () {
    if (live === '3.7.3' || live === '3.8.0 again') reset();
    var b = k.chip({ x: 390, y: 40, text: 'v3.9.0', color: 'yellow', size: 12 }); await b.to(298, 94, 600); b.remove();
    live = '3.9.0'; prev = '3.8.0'; ver.text('v3.9.0').color('green'); shop.mood('happy').color('green'); await shop.hop();
    k.status('3.9.0 fixes the bug. “Roll back” now means going back to the broken 3.8.0.');
  });
  k.button('Run the fix', async function () {
    if (!signed) { bot.say('not approved yet'); await bot.shake(); bot.say(''); return; }
    var c = card; card = null; await c.to(286, 60, 600);
    if (signed !== 'any' && signed !== live + '>' + prev) { shop.say('that’s not my version'); c.color('maroon'); await shop.shake(); await c.to(286, 240, 500); c.remove(); signed = null; k.status('Refused. The shop runs 3.9.0, and the approval was for 3.8.0. Ask again.', 'good'); await k.wait(700); shop.say(''); return; }
    c.remove(); signed = null; var was = live, to = prev; ver.text('v' + to);
    if (was === '3.9.0') { live = '3.8.0 again'; ver.color('maroon'); shop.mood('dizzy').color('pink'); await shop.shake(); k.status('It ran, and brought the outage back. The approval was real; the change wasn’t the one you meant.', 'bad'); }
    else {
      live = '3.7.3'; ver.color('green'); shop.mood('flat').color('yellow');
      var bar = k.el('rect', { x: 258, y: 112, width: 0, height: 5, rx: 2.5, style: 'fill:var(--green)' }); bits.push(bar);
      k.status('Fixed? Wait for 40 clear seconds before saying so (sped up here).'); await k.tween(2200, function (t) { bar.setAttribute('width', 80 * t); }, k.ease.lin);
      shop.mood('grin').color('green'); k.party(298, 110); k.status('Healthy for 40 seconds in a row. Now it counts as recovered.', 'good');
    }
  });
  k.status('The shop is down. The agent has a fix and needs your approval.');
});

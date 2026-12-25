/* The device that wrote the data looks fine; the other one is empty, and nobody says why. */
Demo('missing-index', function (k) {
  'use strict';
  var loud = false, index = false;
  k.ground(182);
  var laptop = k.critter({ x: 62, y: 148, shape: 'wide', color: 'green', label: 'laptop (wrote it)', scale: 1.05, mood: 'grin' });
  var phone = k.critter({ x: 298, y: 146, shape: 'phone', color: 'pink', label: 'phone', scale: 1.1, mood: 'flat' });
  var db = k.critter({ x: 180, y: 62, shape: 'cloud', color: 'sapphire', scale: 1.35 });
  k.text(180, 108, 'Firestore', { cls: 'd-dim', size: 11 });
  var cards = [0, 1, 2].map(function (i) { return k.el('rect', { x: 26 + i * 25, y: 92, width: 21, height: 15, rx: 4, style: 'fill:var(--yellow)' }); });
  k.text(62, 84, 'own cache', { cls: 'd-dim', size: 11 });
  var got = [];
  function reset() { got.forEach(function (r) { r.remove(); }); got = []; phone.mood('flat').say(''); }
  k.choice('Error handling', ['() => {}', 'console.error'], function (i) { loud = i === 1; reset(); k.status(loud ? 'Errors are now printed.' : 'Errors are swallowed.'); });
  k.button('Open on the phone', async function () {
    reset(); k.status('The phone asks for the newest notes…');
    var q = k.chip({ x: 286, y: 112, text: 'query', color: 'pink' });
    await q.to(206, 66, 600, 14); db.hop(6);
    if (!index) {
      q.text('needs an index').color('maroon'); db.mood('flat');
      await q.to(268, 98, 700, 14);
      if (loud) { phone.mood('wow').say('failed-precondition!'); k.status('Now you can see it: the query needs an index, and the error even links to it.', 'bad'); q.remove(); laptop.hop(); }
      else { await q.to(276, 208, 420); q.remove(); phone.mood('sad'); k.status('Empty screen, no message. The laptop still looks perfect, because it reads its own cache.', 'bad'); }
      db.mood('happy'); return;
    }
    q.text('3 notes').color('green'); await q.to(286, 104, 650, 14); q.remove();
    for (var i = 0; i < 3; i++) { got.push(k.el('rect', { x: 262 + i * 25, y: 92, width: 21, height: 15, rx: 4, style: 'fill:var(--yellow)' })); await k.wait(120); }
    phone.mood('grin'); k.party(298, 110); k.status('Same notes on both devices.', 'good');
  }, { primary: true });
  var b = k.button('Create the index', async function () {
    index = !index; b.textContent = index ? 'Delete the index' : 'Create the index';
    reset(); await db.hop(8); k.status(index ? 'Index built. Open the phone again.' : 'Index removed.');
  });
  k.status('The laptop is happy. Open the same notes on the phone.');
});

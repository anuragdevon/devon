/* Two quick edits, and an old echo that wipes the second one, unless the listener ignores echoes. */
Demo('snapshot-echo', function (k) {
  'use strict';
  var guard = false, list = [], n = 0, NAMES = ['milk', 'bread', 'eggs', 'tea', 'rice'];
  k.ground(178);
  var phone = k.critter({ x: 84, y: 146, shape: 'phone', color: 'mauve', scale: 1.15, label: 'your phone' });
  var cloud = k.critter({ x: 288, y: 74, shape: 'cloud', color: 'sapphire', scale: 1.35, label: 'Firestore', labelY: 46 });
  k.text(180, 20, 'on screen', { cls: 'd-dim', size: 11 });
  var slots = [];
  function add(t) { var c = k.chip({ x: 156 + slots.length * 58, y: 40, text: t, color: 'green' }); c.x = 150 + slots.length * 58; c.draw(); slots.push(c); return c.pop(); }
  function clear() { slots.forEach(function (c) { c.remove(); }); slots = []; list = []; }
  k.choice('Listener', ['Apply every snapshot', 'Ignore my own echoes'], function (i) {
    guard = i === 1; clear(); phone.mood('happy').say('');
    k.status(guard ? 'The listener now skips snapshots while a save is still in flight.' : 'The listener applies whatever arrives.');
  });
  k.button('Add two items fast', async function () {
    clear(); phone.mood('happy').say('');
    var a = NAMES[n++ % 5], b = NAMES[n++ % 5];
    k.status('Adding “' + a + '”, then “' + b + '” a moment later…');
    phone.hop(); await add(a);
    var s1 = k.chip({ x: 110, y: 124, text: a, color: 'blue' });
    var trip = s1.to(262, 84, 700, 20);
    await k.wait(250); phone.hop(); await add(b);
    await trip; cloud.hop(6);
    s1.text('echo: ' + a).color('peach');
    k.status('An echo of the first save comes back. It only knows about “' + a + '”.');
    await s1.to(112, 132, 900, -16);
    if (guard) {
      phone.say('not now'); await s1.to(112, 176, 260); await s1.fade(0); s1.remove();
      phone.mood('grin').say('');
      var s2 = k.chip({ x: 110, y: 124, text: a + ' + ' + b, color: 'blue' });
      await s2.to(262, 84, 700, 20); cloud.mood('grin'); s2.remove(); k.party(180, 50);
      k.status('Echo skipped. Both items are saved.', 'good');
    } else {
      s1.remove(); phone.mood('wow');
      await slots[1].to(slots[1].x, 100, 380); await slots[1].fade(0);
      phone.mood('sad'); phone.shake();
      k.status('The old echo replaced the list. “' + b + '” is gone, and the next save makes that permanent.', 'bad');
    }
  }, { primary: true });
  k.status('Press the button and watch the second item.');
});

/* An install prompt that fits the device: a button, instructions, or nothing. */
Demo('home-screen', function (k) {
  'use strict';
  var dev = 0, bits = [];
  k.height(236);
  k.el('rect', { x: 112, y: 6, width: 136, height: 222, rx: 22, class: 'd-panel', style: 'stroke-width:3' });
  k.el('path', { d: 'M168 16H192', class: 'd-line' });
  ['pink', 'yellow', 'green', 'mauve', 'peach'].forEach(function (c, i) { k.el('rect', { x: 126 + (i % 3) * 38, y: 30 + (i / 3 | 0) * 38, width: 30, height: 30, rx: 9, style: 'opacity:.55;fill:var(--' + c + ')' }); });
  var slot = k.el('rect', { x: 202, y: 68, width: 30, height: 30, rx: 9, class: 'd-line', style: 'stroke-dasharray:4 4' });
  var app = k.critter({ x: 52, y: 176, shape: 'box', color: 'blue', scale: 1.15, label: 'your app', labelY: 46 });
  function strip(a, b) {
    var g = k.el('g', { transform: 'translate(180 240)' }); bits.push(g);
    k.el('rect', { x: -60, y: -20, width: 120, height: 44, rx: 11, style: 'fill:var(--surface2)' }, g);
    k.text(0, -2, a, { parent: g, size: 11 }); k.text(0, 14, b, { parent: g, size: 11, cls: 'd-dim' });
    return k.tween(450, function (t) { g.setAttribute('transform', 'translate(180 ' + (260 - 68 * t) + ')'); }, k.ease.back).then(function () { return g; });
  }
  function reset() { bits.forEach(function (b) { b.remove(); }); bits = []; app.at(52, 176).mood('happy').say('').scale(1.15, 10); slot.style.display = ''; }
  async function land() { await app.scale(0.62, 250); await app.to(217, 83, 900, 3); slot.style.display = 'none'; app.mood('grin'); k.party(217, 83); }
  var NAMES = ['Chrome on Android', 'Safari on iPhone', 'Already installed'];
  k.choice('Device', NAMES, function (i) { dev = i; reset(); k.status(NAMES[i] + '. Open the site.'); });
  k.button('Open the site', async function () {
    reset();
    if (dev === 2) { app.say('already home'); await land(); app.say(''); k.status('Running as an app: ask for nothing.', 'good'); return; }
    if (dev === 0) {
      k.status('beforeinstallprompt fires. Keep the event, and show your own button.');
      var g = await strip('Add to home screen', '[ Install ]'); await k.wait(1100); g.remove(); await land();
      k.status('One tap calls prompt(), and the app moves in.', 'good');
    } else {
      k.status('No event will ever fire here, so show the steps instead.');
      await strip('Tap Share, then', 'Add to Home Screen');
      var s = k.chip({ x: 180, y: 140, text: '⬆ Share', color: 'blue' }); bits.push(s); await s.pop(); await k.wait(1100); s.remove(); bits[0].remove(); await land();
      k.status('The user does it by hand. Your part is telling them how.', 'good');
    }
  }, { primary: true });
  k.status('Chrome on Android. Open the site.');
});

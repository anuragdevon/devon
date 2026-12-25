/* A strict Content-Security-Policy as a castle gate. */
Demo('castle-gate', function (k) {
  'use strict';
  var on = true;
  k.ground(182);
  k.el('path', { d: 'M214 180V66h14v12h16V66h16v12h16V66h16v12h16V66h16v12h12V180Z', class: 'd-panel' });
  k.el('path', { d: 'M252 180V134a24 24 0 0 1 48 0V180', style: 'fill:var(--surface2)' });
  k.text(276, 52, 'your page', { size: 11, cls: 'd-dim' });
  var gate = k.el('g'); k.el('path', { d: 'M256 114V178M266 110V178M276 109V178M286 110V178M296 114V178M253 134H299M253 156H299', class: 'd-line', style: 'stroke-width:3' }, gate);
  var guard = k.critter({ x: 206, y: 150, color: 'teal', scale: 0.95, mood: 'flat' });
  function open(up) { return k.tween(350, function (t) { gate.style.opacity = up ? 1 - t : t; gate.setAttribute('transform', 'translate(0 ' + (up ? -t : t - 1) * 34 + ')'); }); }
  k.choice('Policy', ['No policy', "script-src 'self'"], function (i) {
    on = i === 1; gate.style.display = on ? '' : 'none'; guard.mood(on ? 'flat' : 'sleep').say('');
    k.status(on ? 'Only script files from your own site may run.' : 'No policy: any script on the page runs.');
  }, 1);
  [
    ['Your app.js', 'blue', 'happy', 'app.js', 'Your own file, from your own site. Welcome.', 1],
    ['An onclick="…"', 'yellow', 'happy', 'onclick', 'Inline handlers are blocked too, even yours. Move them into a file.'],
    ['An injected <script>', 'pink', 'grin', '<script>', 'A script hidden in user text. This is the attack the policy is for.'],
    ['A script from a CDN', 'peach', 'happy', 'cdn.js', 'Another host needs its own entry. Hosting the file yourself is simpler.']
  ].forEach(function (s) {
    k.button(s[0], async function () {
      guard.say('');
      var v = k.critter({ x: -30, y: 156, color: s[1], mood: s[2], scale: 0.8 });
      k.chip({ x: 0, y: -34, text: s[3], color: s[1], parent: v.g });
      await v.to(150, 156, 850, 5);
      if (on && !s[5]) { guard.say('blocked'); v.mood('sad'); await guard.shake(); await v.to(-44, 156, 650, 4); v.remove(); guard.say(''); k.status(s[4], 'good'); return; }
      if (on) { guard.say('come in'); await open(true); }
      await v.to(276, 158, 650, 3); await v.scale(0, 250); v.remove(); guard.say('');
      if (on) await open(false);
      var bad = s[3] === '<script>';
      k.status(on ? s[4] : bad ? 'It ran, with full access to the page and the signed-in user.' : 'It ran. So would anything else.', on ? 'good' : bad ? 'bad' : '');
    }, { primary: !!s[5] });
  });
  k.status('Send some scripts at the gate.');
});

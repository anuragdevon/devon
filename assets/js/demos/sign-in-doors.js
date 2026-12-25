/* Popup or redirect: where does the sign-in end up? */
Demo('sign-in-doors', function (k) {
  'use strict';
  var way = 0, extra = [];
  k.ground(182);
  k.el('rect', { x: 22, y: 34, width: 112, height: 146, rx: 16, class: 'd-panel' });
  k.text(78, 53, 'your installed app', { size: 11, cls: 'd-dim' });
  k.el('rect', { x: 232, y: 34, width: 108, height: 146, rx: 16, class: 'd-panel', style: 'stroke-dasharray:5 5' });
  k.text(286, 53, 'Safari', { size: 11, cls: 'd-dim' });
  var app = k.critter({ x: 78, y: 148, shape: 'phone', color: 'mauve', scale: 0.95 });
  var user = k.critter({ x: 180, y: 154, color: 'peach', scale: 0.9, label: '' });
  function clean() { extra.forEach(function (e) { e.remove(); }); extra = []; }
  async function reset() { clean(); app.mood('happy').say(''); user.mood('happy').say('').at(180, 154); }
  k.choice('Sign-in method', ['Redirect', 'Popup'], function (i) { way = i; reset(); k.status(i ? 'A popup opens on top of the app.' : 'A redirect leaves the app to sign in.'); });
  k.button('Sign in', async function () {
    await reset();
    if (way === 0) {
      k.status('The app sends you to Google…'); app.say('off you go');
      await user.to(286, 154, 900, 4); app.say('');
      var ok = k.chip({ x: 286, y: 76, text: 'signed in ✓', color: 'green' }); extra.push(ok); await ok.pop();
      user.mood('grin').say('done!'); await k.wait(700); user.say('');
      app.mood('flat').say('hello?'); await k.wait(800); user.mood('wow').say('how do I get back?');
      await user.shake(); app.mood('sad');
      k.status('Sign-in finished in Safari. The installed app never heard about it.', 'bad');
    } else {
      k.status('A window opens inside the app…');
      var g = k.el('g', { transform: 'translate(78 98) scale(0.01)' }); extra.push(g);
      k.el('rect', { x: -42, y: -30, width: 84, height: 52, rx: 9, class: 'd-panel', style: 'stroke:var(--blue)' }, g);
      k.text(0, -8, 'Google', { parent: g, size: 13 });
      var t = k.text(0, 11, 'choose account', { parent: g, size: 10, cls: 'd-dim' });
      await k.tween(350, function (p) { g.setAttribute('transform', 'translate(78 98) scale(' + p + ')'); }, k.ease.back);
      await user.to(108, 158, 500, 2); t.textContent = 'signed in ✓'; await k.wait(550);
      await k.tween(250, function (p) { g.setAttribute('transform', 'translate(78 98) scale(' + (1 - p) + ')'); });
      app.mood('grin').say('welcome!'); user.mood('grin'); k.party(90, 90); await user.hop();
      k.status('The popup closes, and the app gets the result.', 'good');
    }
  }, { primary: true });
  k.status('An app on an iPhone home screen. Try both ways in.');
});

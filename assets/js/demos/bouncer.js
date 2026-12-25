/* Security rules as a door: send writes at it and see which get in. */
Demo('bouncer', function (k) {
  'use strict';
  var strict = true, inside = 0;
  k.ground(180);
  k.el('path', { d: 'M236 178V74a40 40 0 0 1 80 0V178', class: 'd-panel' });
  k.text(276, 26, 'your database', { size: 11, cls: 'd-dim' });
  var count = k.text(276, 98, '0 docs', { size: 13 });
  var guard = k.critter({ x: 204, y: 140, shape: 'box', color: 'mauve', scale: 1.45, mood: 'flat' });
  var rope = k.el('path', { d: 'M228 146Q250 162 272 146', class: 'd-line', style: 'stroke:var(--maroon);stroke-width:4' });
  var WRITES = [
    ['2026-11', 'blue', 'grin', '', 'A real month, the right fields, your own data. In it goes.'],
    ['9999-99', 'yellow', 'happy', 'not a month', 'If any text can be a month, one user can create endless documents.'],
    ['+ junk: 900 KB', 'peach', 'happy', 'unknown field', 'hasOnly([...]) refuses fields the app never writes.'],
    ['someone else’s', 'pink', 'happy', 'not yours', 'The path must match the signed-in user.']
  ];
  k.choice('Rules', ['Signed in is enough', 'Checks every field'], function (i) {
    strict = i === 1; inside = 0; count.textContent = '0 docs'; guard.color(strict ? 'mauve' : 'overlay0').mood(strict ? 'flat' : 'sleep').say('');
    rope.style.display = strict ? '' : 'none';
    k.status(strict ? 'The guard reads every write.' : 'The guard only checks that you are signed in. Then he naps.');
  }, 1);
  WRITES.forEach(function (w, i) {
    k.button(['A normal write', 'A fake month', 'A huge extra field', 'Another user’s doc'][i], async function () {
      guard.say('');
      var v = k.critter({ x: -30, y: 154, color: w[1], scale: 0.8, mood: w[2] });
      var c = k.chip({ x: 0, y: -34, text: w[0], color: w[1], parent: v.g });
      await v.to(140, 154, 900, 5);
      if (strict && i) {
        guard.say(w[3]); v.mood('sad'); await guard.shake();
        k.status('Denied. ' + w[4], 'good'); await v.to(-40, 154, 700, 4); v.remove(); guard.say(''); return;
      }
      if (strict) { guard.say('welcome'); rope.style.display = 'none'; }
      v.g.parentNode.appendChild(v.g);
      await v.to(276, 150, 650, 3); await v.scale(0, 260); v.remove(); c.remove();
      inside += i === 1 ? 1000 : 1; count.textContent = inside + (inside === 1 ? ' doc' : ' docs');
      if (strict) rope.style.display = '';
      guard.say('');
      k.status(i ? 'It got in. ' + w[4] : w[4], i ? 'bad' : 'good');
    }, { primary: i === 0 });
  });
  k.status('Send some writes at the door.');
});

/* Middleware order: does the timeout reply get its CORS headers? */
Demo('raincoat', function (k) {
  'use strict';
  var good = false, slow = true, tags = [];
  k.ground(182);
  var web = k.critter({ x: 48, y: 146, shape: 'wide', color: 'blue', label: 'browser' });
  var go = k.critter({ x: 316, y: 146, shape: 'box', color: 'teal', label: 'handler' });
  function wall(x, color) { var g = k.el('g', { transform: 'translate(' + x + ' 0)' }); k.el('rect', { x: -9, y: 46, width: 18, height: 134, rx: 7, style: 'opacity:.75;fill:var(--' + color + ')' }, g); var t = k.text(0, 36, '', { parent: g, size: 11 }); return { x: x, t: t, r: g.firstChild }; }
  var outer = wall(134, 'surface2'), inner = wall(222, 'surface2');
  function label() {
    var a = good ? inner : outer, b = good ? outer : inner;
    a.t.textContent = 'timeout'; a.r.style.fill = 'var(--peach)'; b.t.textContent = 'CORS'; b.r.style.fill = 'var(--green)';
  }
  function reset() { tags.forEach(function (t) { t.remove(); }); tags = []; web.mood('happy').say(''); go.mood('happy').say(''); }
  k.choice('Outermost layer', ['Timeout outside', 'CORS outside'], function (i) { good = i === 1; label(); reset(); k.status(good ? 'CORS now wraps everything, the timeout included.' : 'The timeout wraps everything, CORS included.'); });
  k.choice('Handler', ['Slow', 'Fast'], function (i) { slow = i === 0; reset(); k.status(slow ? 'The handler takes too long.' : 'The handler answers in time.'); });
  k.button('Send a request', async function () {
    reset();
    var q = k.critter({ x: 84, y: 158, color: 'yellow', scale: 0.62 });
    tags.push(q);
    await q.to(282, 158, 1000, 6); go.mood(slow ? 'sleep' : 'happy').say(slow ? 'thinking…' : 'here!'); await k.wait(slow ? 1000 : 300);
    var from = slow ? (good ? inner.x : outer.x) : 282, coat = !slow || good;
    q.at(from - (slow ? 14 : 0), 158).color(slow ? 'maroon' : 'yellow').mood(slow ? 'flat' : 'grin'); q.say(slow ? '503' : '200');
    k.status(slow ? 'Time is up. The timeout layer replies by itself.' : 'The answer walks back through both layers.');
    await k.wait(600);
    var cors = good ? outer.x : inner.x;
    if (coat) {
      await q.to(cors, 158, 450, 3);
      k.el('path', { d: 'M-25 6Q-26-27 0-28T25 6L30 20H-30Z', style: 'fill:var(--green);opacity:.55' }, q.g); await q.hop(10);
    }
    await q.to(84, 158, 600, 3); q.say('');
    if (coat) { web.mood(slow ? 'flat' : 'grin').say(slow ? '503: timed out' : 'thanks!'); k.status(slow ? 'With its CORS coat on, the browser can read the real reason: a timeout.' : 'A normal reply passes CORS on its way out.', 'good'); }
    else { web.mood('dizzy').say('CORS error?!'); await web.shake(); k.status('No CORS headers, so the browser hides the 503 and blames CORS.', 'bad'); }
  }, { primary: true });
  label(); k.status('Send a request to a slow handler.');
});

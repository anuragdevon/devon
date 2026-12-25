/* A response body can be read once: the page and the cache both want the same juice. */
Demo('one-straw', function (k) {
  'use strict';
  var first = false, bits = [];
  k.ground(182);
  var page = k.critter({ x: 82, y: 148, shape: 'wide', color: 'blue', label: 'the page', scale: 1.05 });
  var cache = k.critter({ x: 278, y: 148, shape: 'box', color: 'peach', label: 'the cache', scale: 1.1 });
  function glass(x) {
    var g = k.el('g', { transform: 'translate(' + x + ' -40)' });
    k.el('path', { d: 'M8-34L14-58', class: 'd-line', style: 'stroke:var(--pink);stroke-width:4' }, g);
    var juice = k.el('rect', { x: -14, y: -34, width: 28, height: 40, rx: 4, style: 'fill:var(--yellow)' }, g);
    k.el('path', { d: 'M-17-42L-14 4a4 4 0 0 0 4 4H10a4 4 0 0 0 4-4L17-42', class: 'd-line' }, g);
    var o = { x: x, y: -40, g: g };
    o.to = function (nx, ny, ms) { var x0 = o.x, y0 = o.y; return k.tween(ms || 500, function (t) { o.x = x0 + (nx - x0) * t; o.y = y0 + (ny - y0) * t; g.setAttribute('transform', 'translate(' + o.x + ' ' + o.y + ')'); }); };
    o.drink = function () { return k.tween(900, function (t) { juice.setAttribute('height', 40 * (1 - t)); juice.setAttribute('y', -34 + 40 * t); }, k.ease.lin); };
    bits.push(g); return o;
  }
  function reset() { bits.forEach(function (g) { g.remove(); }); bits = []; page.mood('happy').say(''); cache.mood('happy').say(''); }
  k.choice('When to clone', ['Clone inside .then()', 'Clone first'], function (i) { first = i === 1; reset(); k.status(first ? 'Copy the response before anyone touches it.' : 'Open the cache, then copy the response.'); });
  k.button('Fetch app.js', async function () {
    reset(); k.status('The response arrives.');
    var a = glass(180); await a.to(180, 100);
    if (first) {
      k.status('clone(): two full glasses.'); var b = glass(180); b.y = 100; await Promise.all([a.to(150, 92, 400), b.to(210, 92, 400)]);
      await Promise.all([a.to(122, 120), b.to(238, 120)]);
      page.mood('wow'); cache.mood('wow'); await Promise.all([a.drink(), b.drink()]);
      page.mood('grin'); cache.mood('grin').say('saved!'); k.party(278, 100); k.status('The page renders, and the cache keeps a copy for offline.', 'good');
    } else {
      cache.say('opening…'); await a.to(122, 120); page.mood('wow'); await a.drink(); page.mood('grin');
      cache.say(''); await a.to(238, 120); cache.mood('sad').say('already used'); await cache.shake();
      k.status('By the time the cache opened, the body was read. clone() throws, and nothing is saved.', 'bad');
    }
  }, { primary: true });
  k.status('One response, two thirsty readers.');
});

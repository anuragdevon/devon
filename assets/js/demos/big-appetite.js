/* Measured cost and accuracy: a step-by-step agent against one big prompt. */
Demo('big-appetite', function (k) {
  'use strict';
  var D = [
    { n: 5, a: 0.016, p: 0.004, as: '33 of 36', ps: '31 of 36', t: 'Small system: about as accurate, and one prompt costs a quarter as much.' },
    { n: 20, a: 0.016, p: 0.010, as: '11 of 12', ps: '12 of 12', t: 'Four times the services. One prompt is still cheaper.' },
    { n: 35, a: 0.016, p: 0.084, as: '11 of 12', ps: '10 of 12', t: 'Now the prompt costs five times as much as the agent. Accuracy is still too close to call.' }
  ], at = 0;
  k.height(236); k.ground(176);
  var agent = k.critter({ x: 100, y: 146, shape: 'box', color: 'teal', antenna: 1, label: 'agent', labelY: 48 });
  var glass = k.el('g', { transform: 'translate(30 6)' }, agent.g); k.el('circle', { r: 8, class: 'd-line', style: 'stroke-width:3' }, glass); k.el('path', { d: 'M5 6L12 14', class: 'd-line', style: 'stroke-width:4' }, glass);
  var eater = k.critter({ x: 252, y: 146, color: 'pink' }); k.text(252, 194, 'one prompt', { size: 11, cls: 'd-dim' });
  var svc = k.el('g'), cost = [k.text(100, 216, '', { size: 13, cls: 'd-mono' }), k.text(252, 216, '', { size: 13, cls: 'd-mono' })], ok = [k.text(100, 231, '', { size: 11, cls: 'd-dim' }), k.text(252, 231, '', { size: 11, cls: 'd-dim' })];
  function services() { svc.textContent = ''; for (var i = 0; i < D[at].n; i++) k.el('rect', { x: 13 + (i % 18) * 18.8, y: 8 + (i / 18 | 0) * 16, width: 13, height: 11, rx: 3, style: 'fill:var(--' + ['blue', 'mauve', 'peach', 'green', 'yellow'][i % 5] + ');opacity:.7' }, svc); }
  function show() { [D[at].a, D[at].p].forEach(function (c, i) { cost[i].textContent = '$' + c.toFixed(3); }); ok[0].textContent = 'solved ' + D[at].as; ok[1].textContent = 'solved ' + D[at].ps; }
  function blank() { cost[0].textContent = cost[1].textContent = '…'; ok[0].textContent = ok[1].textContent = ''; }
  function size(s) { var y = 146 + 24 - 24 * s; return Promise.all([eater.scale(s, 500), eater.to(252, y, 400)]); }
  k.choice('Services', ['5 services', '20 services', '35 services'], function (i) { at = i; services(); blank(); agent.mood('happy'); eater.mood('happy'); size(1); k.status(D[i].n + ' services, one outage hidden among them.'); });
  k.button('Find the cause', async function () {
    blank(); k.status('The agent picks what to read. The prompt gets everything.');
    var picks = [1, 3, 4].map(function (i) { return svc.children[i]; });
    var look = (async function () { for (var i = 0; i < 3; i++) { picks[i].style.stroke = 'var(--text)'; picks[i].style.strokeWidth = 2; await agent.hop(8); await k.wait(150); } }());
    eater.mood('wow');
    var food = Array.prototype.slice.call(svc.children), jobs = food.map(function (r, i) {
      var c = r.cloneNode(); svc.parentNode.appendChild(c); var x = +r.getAttribute('x'), y = +r.getAttribute('y');
      return k.wait(i * 45).then(function () { return k.tween(420, function (t) { c.setAttribute('x', x + (246 - x) * t); c.setAttribute('y', y + (146 - y) * t); }); }).then(function () { c.remove(); });
    });
    await Promise.all(jobs.concat(look)); await size([1.05, 1.35, 1.95][at]);
    agent.mood('grin'); eater.mood(at === 2 ? 'dizzy' : 'grin'); show(); k.status(D[at].t, '');
  }, { primary: true });
  services(); k.status('Same outage, two approaches. Pick a system size.');
});

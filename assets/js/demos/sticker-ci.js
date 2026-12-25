/* CI on every push, or only when someone puts the label on. */
Demo('sticker-ci', function (k) {
  'use strict';
  var label = false, mins = 0, commits = 0, sticker = null;
  k.ground(182);
  var pr = k.critter({ x: 84, y: 146, color: 'peach', scale: 1.3, label: 'pull request' });
  k.el('rect', { x: 206, y: 66, width: 128, height: 114, rx: 14, class: 'd-panel' });
  k.text(270, 86, 'CI', { size: 12, cls: 'd-dim' });
  var gears = [[246, 118, 17], [286, 130, 13]].map(function (a) {
    var g = k.el('g', { transform: 'translate(' + a[0] + ' ' + a[1] + ')' }), i = k.el('g', {}, g);
    k.el('circle', { r: a[2], class: 'd-line', style: 'stroke-width:7;stroke-dasharray:' + (a[2] * 0.52).toFixed(1) + ' ' + (a[2] * 0.527).toFixed(1) }, i);
    k.el('circle', { r: a[2] - 4, class: 'd-line' }, i); return i;
  });
  var lamp = k.el('circle', { cx: 318, cy: 82, r: 6, style: 'fill:var(--surface2)' });
  var meter = k.text(270, 168, '0 CI minutes', { size: 12, cls: 'd-mono' });
  var dots = k.el('g');
  function reset() { mins = commits = 0; meter.textContent = '0 CI minutes'; dots.textContent = ''; lamp.style.fill = 'var(--surface2)'; if (sticker) sticker.remove(); sticker = null; pr.mood('happy').say(''); }
  async function run() {
    lamp.style.fill = 'var(--yellow)'; var m0 = mins;
    await k.tween(1100, function (t) { gears[0].setAttribute('transform', 'rotate(' + 360 * t + ')'); gears[1].setAttribute('transform', 'rotate(' + -470 * t + ')'); meter.textContent = Math.round(m0 + 6 * t) + ' CI minutes'; }, k.ease.lin);
    mins += 6; lamp.style.fill = 'var(--green)';
  }
  k.choice('When CI runs', ['On every push', 'On the run-ci label'], function (i) { label = i === 1; reset(); k.status(label ? 'Pushes are free now. CI waits for the label.' : 'Every push starts a full run.'); });
  k.button('Push a commit', async function () {
    if (commits >= 8) { pr.say('enough!'); await pr.shake(); pr.say(''); return; }
    commits++; k.el('circle', { cx: 30 + (commits - 1) * 15, cy: 40, r: 5, style: 'fill:var(--mauve)' }, dots); pr.hop();
    if (label) { lamp.style.fill = 'var(--surface2)'; k.status(commits + (commits === 1 ? ' commit' : ' commits') + ', no run. The merge stays blocked until this exact commit is tested.'); await k.wait(250); return; }
    k.status('Typo fix? Full run anyway.'); await run(); k.status(commits + (commits === 1 ? ' push, ' : ' pushes, ') + mins + ' minutes used.', commits > 2 ? 'bad' : '');
  }, { primary: true });
  k.button('Add the run-ci label', async function () {
    if (!label) { pr.say('CI ignores labels here'); await k.wait(1100); pr.say(''); return; }
    if (!commits) { pr.say('push something first'); await k.wait(1100); pr.say(''); return; }
    sticker = k.chip({ x: 84, y: -20, text: 'run-ci', color: 'green' }); await sticker.to(84, 112, 420); await pr.shake();
    k.status('Label on: one run, and the label comes off again.'); var s = sticker; sticker = null; s.fade(0, 600).then(s.remove); await run();
    pr.mood('grin'); k.party(84, 130); k.status(commits + (commits === 1 ? ' commit, ' : ' commits, ') + mins + ' minutes. This commit can merge.', 'good');
  });
  k.status('Push a few commits and watch the minutes.');
});

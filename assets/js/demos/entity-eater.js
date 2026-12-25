/* escapeHtml inside onclick: the HTML parser undoes the escaping before the JavaScript runs.
   Everything typed here is only ever shown as text. */
Demo('entity-eater', function (k) {
  'use strict';
  var MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  k.height(250); 
  var L = [['1. what escapeHtml writes', 30], ['2. what the HTML parser hands to JavaScript', 188]].map(function (a) {
    k.text(16, a[1] - 9, a[0], { anchor: 'start', size: 11, cls: 'd-dim' });
    k.el('rect', { x: 12, y: a[1], width: 336, height: 34, rx: 9, class: 'd-panel' });
    return k.text(22, a[1] + 22, '', { anchor: 'start', size: 11, cls: 'd-mono' });
  });
  var bug = k.critter({ x: 180, y: 130, color: 'green', scale: 1.2 });
  k.text(262, 140, 'HTML parser', { size: 12, cls: 'd-dim' });
  var name = '';
  function esc(s) { return s.replace(/[&<>"']/g, function (c) { return MAP[c]; }); }
  function clip(s) { return s.length > 47 ? s.slice(0, 46) + '…' : s; }
  function broken() { return /'/.test(name); }
  function paint(v) {
    name = v; L[0].textContent = clip("open('" + esc(v) + "')"); L[1].textContent = '…';
    L[1].style.fill = ''; bug.mood('happy').say('');
  }
  var input = k.input('Note name', "Mum's list", function (v) { paint(v); k.status('Now feed it to the parser.'); });
  k.button('Click the note', async function () {
    var crumbs = (esc(name).match(/&[#a-z0-9]+;/g) || []).slice(0, 5);
    for (var i = 0; i < crumbs.length; i++) {
      var c = k.chip({ x: 90 + i * 45, y: 50, text: crumbs[i], color: 'peach' });
      bug.mood('wow'); await c.to(180, 126, 420, 12); c.remove(); bug.mood('grin'); await k.wait(120);
    }
    bug.say(crumbs.length ? 'yum, decoded!' : 'nothing to decode');
    L[1].textContent = clip("open('" + name + "')");
    if (/'\s*\)/.test(name)) { L[1].style.fill = 'var(--maroon)'; bug.mood('dizzy'); k.status('The quote closed the string early, so the rest runs as code. That is an attack.', 'bad'); }
    else if (broken()) { L[1].style.fill = 'var(--maroon)'; bug.mood('dizzy'); await bug.shake(); k.status('A syntax error: one apostrophe breaks the button.', 'bad'); }
    else k.status('Works, but only because this name has no quote in it.', '');
  }, { primary: true });
  k.button('Try a nasty name', async function () { input.value = "x'); alert('hi"; paint(input.value); k.status('Escaped, so it must be safe. Right? Click the note.'); });
  paint(input.value); k.status('A note with an ordinary apostrophe. Click it.');
});

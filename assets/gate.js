// Entry screen behaviour. The site's main script lets the visitor in when any [data-enter]
// element is clicked (value "sound" or "mute"), so this keeps the Enter button's value in step
// with the sound switch, and turns the main script's stepped load progress into a smooth one.
(function () {
  var loader = document.getElementById('loader');
  if (!loader) return;
  var go = loader.querySelector('.gate-go');
  var sw = loader.querySelector('.gate-switch');
  var state = loader.querySelector('.gate-state');
  var fill = document.getElementById('loader-fill');
  var num = document.getElementById('gate-num');
  var pct = document.getElementById('gate-pct');
  var chapters = loader.querySelectorAll('.gate-index li');

  // ---------- sound switch ----------
  var saved = null;
  try { saved = localStorage.getItem('ot-sound'); } catch (e) {}
  setSound(saved !== 'off');
  function setSound(on) {
    sw.setAttribute('aria-checked', on ? 'true' : 'false');
    state.textContent = on ? 'Sound on' : 'Sound off';
    go.dataset.enter = on ? 'sound' : 'mute';
    go.setAttribute('aria-label', on ? 'Enter the site with sound' : 'Enter the site muted');
  }
  sw.addEventListener('click', function () { setSound(sw.getAttribute('aria-checked') !== 'true'); });

  // keyboard: Enter goes in, M switches sound (no on-screen hint, just a convenience)
  document.addEventListener('keydown', function (e) {
    if (!loader.classList.contains('shown') || loader.classList.contains('done')) return;
    if (e.key === 'Enter') { e.preventDefault(); go.click(); }
    else if (e.key === 'm' || e.key === 'M') setSound(sw.getAttribute('aria-checked') !== 'true');
  });

  // ---------- smooth progress ----------
  // target: what the main script reports (it jumps in steps); shown: eased value on screen
  var target = 0, shown = 0, last = performance.now();
  function readTarget() {
    var m = /scaleX\(([\d.]+)\)/.exec(fill.style.transform || '');
    target = Math.max(target, m ? Math.min(1, parseFloat(m[1])) : 0);
    if (loader.classList.contains('ready')) target = 1;
  }
  new MutationObserver(readTarget).observe(fill, { attributes: true, attributeFilter: ['style'] });
  var failsafe = 0;
  new MutationObserver(function () {
    readTarget();
    // never leave the visitor waiting: show the Enter screen at most 1.6s after loading ends
    if (loader.classList.contains('ready') && !failsafe) failsafe = setTimeout(function () { shown = 1; frame(performance.now()); }, 1600);
  }).observe(loader, { attributes: true, attributeFilter: ['class'] });
  readTarget();

  // tick on animation frames, with a timer as backup for tabs where frames are paused
  var queued = false, rafId = 0, timerId = 0;
  function schedule() {
    if (queued) return; queued = true;
    rafId = requestAnimationFrame(run); timerId = setTimeout(run, 80);
  }
  function run() {
    if (!queued) return; queued = false;
    cancelAnimationFrame(rafId); clearTimeout(timerId);
    frame(performance.now());
  }

  function frame(now) {
    var dt = Math.min(0.1, (now - last) / 1000); last = now;
    // ease toward the target, always creeping a little so it never looks stuck
    var ready = loader.classList.contains('ready');
    var ease = 1 - Math.exp(-dt * (ready ? 5 : 2.2));
    var creep = dt * 0.02;
    var ceiling = ready ? 1 : Math.min(0.97, target + 0.06);
    shown = Math.min(ceiling, shown + Math.max((target - shown) * ease, creep));
    if (ready && 1 - shown < 0.002) shown = 1;

    loader.style.setProperty('--ps', shown.toFixed(4));
    var n = Math.round(shown * 100);
    num.textContent = String(n).padStart(3, '0');
    pct.textContent = String(n).padStart(2, '0');
    for (var i = 0; i < chapters.length; i++) chapters[i].classList.toggle('lit', shown >= (i + 1) / (chapters.length + 0.5));

    // switch to the ready view only once the counter has reached 100
    if (shown === 1 && ready && !loader.classList.contains('shown')) loader.classList.add('shown');
    if (!loader.classList.contains('shown')) schedule();
  }
  schedule();
})();

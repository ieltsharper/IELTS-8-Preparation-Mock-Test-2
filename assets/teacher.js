/* IELTS 8 Preparation Mock Test 2: Teacher mode (Reading now; the Listening code is ready for later).
 * For the teacher going over the answers in class. Listening: free play, pause, rewind and part choice.
 * Reading: all three passages, no timer. Nothing is saved or sent.
 * The page opens only for a signed-in teacher or admin of the portal. */
(function () {
  'use strict';

  var API_URL = 'https://script.google.com/macros/s/AKfycbwKm1zvqca2-WO20f49M4mNW2qn9Aq4uxJZ3_bnQrErWPL5TN4jHycXZUQBDJ1W7wWg/exec';
  var PORTAL = 'https://ieltsharper.github.io/portal/';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function token() { try { return localStorage.getItem('portal.session'); } catch (e) { return null; } }

  var body = document.body, gate = $('#gate'), msg = $('#gate-msg'), aud = $('#aud');
  var srcs = aud ? (aud.getAttribute('data-parts') || '').split(',') : [];
  var curPart = 0, loaded = -1;

  function denied(text) {
    msg.textContent = text;
    var box = $('.name-actions', gate);
    if (!$('#t-portal')) {
      var a = document.createElement('a');
      a.className = 'btn btn-primary'; a.id = 't-portal'; a.href = PORTAL; a.textContent = 'Open the portal';
      box.insertBefore(a, box.firstChild);
    }
  }

  var tok = token();
  if (!tok) { denied('Sign in to the IELTS Harper Portal as a teacher first, then open this page again.'); return; }
  fetch(API_URL, {
    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', credentials: 'omit',
    body: JSON.stringify({ action: 'auth.me', token: tok, payload: {} })
  }).then(function (r) { return r.json(); }).then(function (env) {
    var role = env && env.ok && env.data && env.data.user && env.data.user.role;
    if (role === 'TEACHER' || role === 'ADMIN') start();
    else if (env && env.ok) denied('Teacher mode is only for teachers.');
    else denied('Your portal session has ended. Sign in to the portal again, then open this page again.');
  }).catch(function () { denied('No connection. Check your internet and open this page again.'); });

  function fmt(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function showTime() { if (aud) $('#t-time').textContent = fmt(aud.currentTime) + ' / ' + fmt(aud.duration); }
  function note() {
    if (aud) $('#audio-state').textContent = 'Part ' + (curPart + 1) + ' of ' + srcs.length + (aud.paused ? ' · paused' : ' · playing');
  }

  function showPart(p, noScroll) {
    $$('.part').forEach(function (d) { d.hidden = d.getAttribute('data-part') !== String(p); });
    $$('.part-tab').forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-part') === String(p)); });
    if (!noScroll) $$('.pane').forEach(function (x) { x.scrollTop = 0; });
    window.scrollTo(0, 0);
  }
  // Shows a part or passage; in Listening it also loads that recording (paused) unless it is already loaded.
  function loadPart(i, autoplay) {
    curPart = i;
    showPart(i + 1);
    if (!aud) return;
    if (loaded !== i) {
      var rate = aud.playbackRate;
      aud.src = srcs[i]; loaded = i;
      aud.playbackRate = rate;
    }
    if (autoplay) { var pr = aud.play(); if (pr && pr.catch) pr.catch(function () { /* press play */ }); }
    note();
  }
  function jump(d) {
    var t = (aud.currentTime || 0) + d;
    aud.currentTime = Math.max(0, aud.duration ? Math.min(t, aud.duration) : t);
  }

  function startAudio() {
    // The next recording follows when one ends, as in the test; the teacher can stop or move at any time.
    aud.addEventListener('ended', function () { if (curPart + 1 < srcs.length) loadPart(curPart + 1, true); else note(); });
    ['play', 'pause', 'seeked', 'timeupdate', 'loadedmetadata', 'durationchange'].forEach(function (ev) {
      aud.addEventListener(ev, function () { showTime(); if (ev === 'play' || ev === 'pause') note(); });
    });
    $('#t-back10').addEventListener('click', function () { jump(-10); });
    $('#t-back5').addEventListener('click', function () { jump(-5); });
    $('#t-fwd5').addEventListener('click', function () { jump(5); });
    $('#t-fwd10').addEventListener('click', function () { jump(10); });
    $$('#t-speed [data-rate]').forEach(function (b) {
      b.addEventListener('click', function () {
        aud.playbackRate = parseFloat(b.getAttribute('data-rate'));
        $$('#t-speed [data-rate]').forEach(function (x) { x.classList.toggle('active', x === b); });
      });
    });
    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '';
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag)) return;
      if (e.key === ' ') { e.preventDefault(); if (aud.paused) aud.play(); else aud.pause(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); jump(e.shiftKey ? -10 : -5); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); jump(e.shiftKey ? 10 : 5); }
    });
  }

  // Reading: the bar between passage and questions can be dragged (double click resets it).
  function startSplitters() {
    $$('.splitter').forEach(function (sp) {
      var split = sp.parentNode;
      function set(pct) { split.style.setProperty('--left', Math.max(20, Math.min(80, pct)) + '%'); }
      sp.addEventListener('pointerdown', function (e) {
        e.preventDefault(); sp.setPointerCapture(e.pointerId); sp.classList.add('dragging'); body.classList.add('resizing');
        function move(ev) { var r = split.getBoundingClientRect(); set((ev.clientX - r.left) * 100 / r.width); }
        function up() {
          sp.classList.remove('dragging'); body.classList.remove('resizing');
          sp.removeEventListener('pointermove', move); sp.removeEventListener('pointerup', up);
        }
        sp.addEventListener('pointermove', move); sp.addEventListener('pointerup', up);
      });
      sp.addEventListener('dblclick', function () { set(50); });
      sp.addEventListener('keydown', function (e) {
        var cur = parseFloat(split.style.getPropertyValue('--left')) || 50;
        if (e.key === 'ArrowLeft') { set(cur - 3); e.preventDefault(); } else if (e.key === 'ArrowRight') { set(cur + 3); e.preventDefault(); }
      });
    });
  }

  function start() {
    gate.hidden = true;
    body.classList.remove('locked');
    $$('.part-tab').forEach(function (t) {
      t.addEventListener('click', function () { loadPart(parseInt(t.getAttribute('data-part'), 10) - 1, false); });
    });
    $$('.nav-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        var item = document.getElementById('item-q' + b.getAttribute('data-nav'));
        if (!item) return;
        var part = item.closest('.part');
        if (part) { var i = parseInt(part.getAttribute('data-part'), 10) - 1; if (i !== curPart) loadPart(i, false); showPart(i + 1, true); }
        item.scrollIntoView({ block: 'center' });
      });
    });
    if (aud) startAudio();
    startSplitters();
    loadPart(0, false);
  }
})();

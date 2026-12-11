/* Efectos de la pantalla: fuegos artificiales, cartel de retroceso y sonidos (opcionales). ES5 para navegadores de TV. */
var FX = (function () {
  var cv = null, ctx = null, W = 0, H = 0, parts = [], raf = 0, timers = [], ov = null, ovT = 0, ac = null;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var soundOn = false;
  try { soundOn = localStorage.getItem('hipo-snd') === '1'; } catch (e) {}

  function setup() {
    if (cv) return;
    cv = document.getElementById('fx'); if (!cv) return;
    ctx = cv.getContext('2d');
    function size() { W = cv.width = window.innerWidth; H = cv.height = window.innerHeight; }
    size(); window.addEventListener('resize', size);
  }
  var PAL = ['#ffd45a', '#fff3b0', '#ff7a59', '#7fd39b', '#5aa9e6', '#ff9bd1', '#ffffff'];
  function burst(x, y, cols, n, power) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.2832, sp = (0.35 + Math.random() * 0.65) * power;
      parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, dec: 0.008 + Math.random() * 0.01,
        r: 1.6 + Math.random() * 2.2, c: cols[(Math.random() * cols.length) | 0] });
    }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function loop() {
    raf = 0;
    if (!ctx) return;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    var g = H * 0.00018, keep = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.vx *= 0.985; p.vy = p.vy * 0.985 + g * 16; p.x += p.vx; p.y += p.vy; p.life -= p.dec;
      if (p.life > 0) {
        ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + p.life * 0.5), 0, 6.2832); ctx.fill();
        keep.push(p);
      }
    }
    ctx.globalAlpha = 1; parts = keep;
    if (parts.length || timers.length) raf = requestAnimationFrame(loop);
    else ctx.clearRect(0, 0, W, H);
  }
  function later(fn, ms) { var t = setTimeout(function () { timers = timers.filter(function (x) { return x !== t; }); fn(); }, ms); timers.push(t); }

  function show(cls, html, ms) {
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    clearTimeout(ovT);
    ov = document.createElement('div'); ov.className = 'burst ' + cls; ov.setAttribute('aria-hidden', 'true'); ov.innerHTML = html;
    document.body.appendChild(ov);
    ovT = setTimeout(function () { if (ov && ov.parentNode) ov.parentNode.removeChild(ov); ov = null; }, ms);
  }

  /* ---- sonido sintetizado (solo si se activa con el botón de la pantalla) ---- */
  function audio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } }
    if (ac && ac.state === 'suspended' && ac.resume) ac.resume();
    return ac;
  }
  function tone(f, t0, d, type, vol, f2) {
    var a = audio(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + 0.05);
  }
  function sndGood(big) {
    if (!soundOn) return;
    var n = big ? [523, 659, 784, 1047, 1319, 1568] : [523, 659, 784, 1047];
    for (var i = 0; i < n.length; i++) tone(n[i], i * 0.11, 0.35, 'triangle', 0.18);
    for (var k = 0; k < (big ? 6 : 3); k++) tone(180 + Math.random() * 120, 0.5 + k * 0.28, 0.18, 'sawtooth', 0.07, 40);
  }
  function sndBad() {
    if (!soundOn) return;
    tone(311, 0, 0.45, 'sawtooth', 0.12, 294); tone(277, 0.45, 0.45, 'sawtooth', 0.12, 262);
    tone(247, 0.9, 0.5, 'sawtooth', 0.12, 233); tone(196, 1.4, 1.1, 'sawtooth', 0.13, 110);
  }

  /* ---- API ---- */
  function celebrate(triple, pts) {
    setup();
    var big = triple === 1;
    show('good' + (big ? ' big' : ''), '<span class="b-top">¡Tres ' + triple + '!</span><span class="b-num">+' + pts + '</span>', big ? 3200 : 2600);
    sndGood(big);
    if (reduced || !ctx) return;
    var shots = big ? 9 : 5;
    for (var i = 0; i < shots; i++) {
      (function (i) {
        later(function () {
          burst(W * (0.12 + Math.random() * 0.76), H * (0.14 + Math.random() * 0.4), [PAL[(Math.random() * PAL.length) | 0], PAL[(Math.random() * PAL.length) | 0], '#ffd45a'], big ? 90 : 60, Math.min(W, H) * (big ? 0.0105 : 0.0085));
        }, i * (big ? 280 : 340));
      })(i);
    }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function retro(pts) {
    setup();
    show('bad', '<span class="b-top">Retroceso</span><span class="b-num">−' + pts + '</span><span class="b-boo">¡Huuuuuuuuu!</span>', 2800);
    sndBad();
  }
  function setSound(on) {
    soundOn = !!on;
    try { localStorage.setItem('hipo-snd', soundOn ? '1' : '0'); } catch (e) {}
    if (soundOn) { tone(660, 0, 0.12, 'triangle', 0.15); tone(880, 0.12, 0.18, 'triangle', 0.15); }
    return soundOn;
  }
  return { celebrate: celebrate, retro: retro, setSound: setSound, isSound: function () { return soundOn; } };
})();

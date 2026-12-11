(function () {
  var H = Hipodromo, C = HC, esc = C.esc, num = C.num, money = C.money;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var stage = document.getElementById('stage');

  var sala = C.salaFromURL();
  if (!sala) {
    sala = C.newCode();
    try { history.replaceState(null, '', location.pathname + '?sala=' + sala); } catch (e) {}
  }
  document.getElementById('room').textContent = 'Sala ' + sala;
  var controlURL = location.origin + '/control?sala=' + sala;

  var S = null, built = '', shown = [], target = [], animId = 0, lastSeq = null, diceTimer = 0;
  var lay = [];   // por jugador: {o: desplazamiento lateral, s: desplazamiento a lo largo de la pista (puntos)}

  /* ---------- pista ---------- */
  var TR = { cx: 180, cy: 118, S: 150, R: 64, W: 40 };
  var TOT = 2 * TR.S + 2 * Math.PI * TR.R;
  function trackPt(d) {
    var cx = TR.cx, cy = TR.cy, Sl = TR.S, R = TR.R, h = Sl / 2, A = Math.PI * R, x, y, tx, ty, a;
    d = ((d % TOT) + TOT) % TOT;
    if (d < h) { x = cx + d; y = cy + R; tx = 1; ty = 0; }
    else if ((d -= h) < A) { a = d / R; x = cx + h + R * Math.sin(a); y = cy + R * Math.cos(a); tx = Math.cos(a); ty = -Math.sin(a); }
    else if ((d -= A) < Sl) { x = cx + h - d; y = cy - R; tx = -1; ty = 0; }
    else if ((d -= Sl) < A) { a = d / R; x = cx - h - R * Math.sin(a); y = cy - R * Math.cos(a); tx = -Math.cos(a); ty = Math.sin(a); }
    else { d -= A; x = cx - h + d; y = cy + R; tx = 1; ty = 0; }
    return { x: x, y: y, nx: -ty, ny: tx };
  }
  function atPos(pos, L, off) {
    var p = trackPt((((pos % L) + L) % L) / L * TOT);
    off = off || 0;
    return { x: p.x + p.nx * off, y: p.y + p.ny * off, nx: p.nx, ny: p.ny };
  }
  function tokR(N) { return N <= 4 ? 8.5 : N <= 8 ? 7 : N <= 12 ? 5.8 : 4.8; }
  // Acomoda las fichas para que no se encimen: carriles a lo ancho de la pista y, si hace falta, un poco adelante/atrás.
  function layout(g) {
    var N = g.players.length, r = tokR(N), step = 2 * r + 0.6, nl = Math.max(1, Math.floor((TR.W - 2 * r - 2) / step) + 1), placed = [], out = [], i, l, k, c;
    var ppx = g.L / TOT, cands;
    for (i = 0; i < N; i++) {
      cands = [];
      for (k = 0; k <= 14; k++) for (var sg = (k ? -1 : 1); sg <= 1; sg += 2) {
        for (l = 0; l < nl; l++) cands.push({ o: nl === 1 ? 0 : (l - (nl - 1) / 2) * step, s: sg * k * r * 0.9 * ppx, w: k * 10 + Math.abs(l - (i % nl)) });
      }
      cands.sort(function (a, b) { return a.w - b.w; });
      var pick = cands[cands.length - 1];
      for (c = 0; c < cands.length; c++) {
        var p = atPos(g.players[i].pos + cands[c].s, g.L, cands[c].o), ok = true;
        for (k = 0; k < placed.length; k++) {
          var dx = placed[k].x - p.x, dy = placed[k].y - p.y;
          if (dx * dx + dy * dy < (2 * r - 0.4) * (2 * r - 0.4)) { ok = false; break; }
        }
        if (ok) { pick = cands[c]; placed.push(p); break; }
      }
      if (c === cands.length) placed.push(atPos(g.players[i].pos + pick.s, g.L, pick.o));
      out.push({ o: pick.o, s: pick.s });
    }
    return out;
  }

  function sizeClass(n) { return n > 12 ? 'n20' : n > 8 ? 'n12' : n > 6 ? 'n8' : ''; }

  function trackBase(g) {
    var cx = TR.cx, cy = TR.cy, R = TR.R, W = TR.W, h = TR.S / 2, L = g.L, N = g.players.length, s = '', k, v;
    var path = 'M ' + cx + ' ' + (cy + R) + ' H ' + (cx + h) + ' A ' + R + ' ' + R + ' 0 0 0 ' + (cx + h) + ' ' + (cy - R) +
      ' H ' + (cx - h) + ' A ' + R + ' ' + R + ' 0 0 0 ' + (cx - h) + ' ' + (cy + R) + ' Z';
    s += '<path class="t-turf" d="' + path + '"/><path class="t-rail" d="' + path + '" stroke-width="' + (W + 5) + '"/><path class="t-clay" d="' + path + '" stroke-width="' + W + '"/>';
    for (k = 0; k < L / 50; k++) {
      var major = k % 2 === 0, len = major ? 11 : 6, p = atPos(k * 50, L);
      [-1, 1].forEach(function (side) {
        var a = W / 2 * side, b = a - side * len;
        s += '<line class="' + (major ? 't-100' : 't-50') + '" x1="' + (p.x + p.nx * a).toFixed(1) + '" y1="' + (p.y + p.ny * a).toFixed(1) +
          '" x2="' + (p.x + p.nx * b).toFixed(1) + '" y2="' + (p.y + p.ny * b).toFixed(1) + '"/>';
      });
    }
    var m = atPos(0, L);
    s += '<line class="t-meta" x1="' + (m.x - m.nx * W / 2) + '" y1="' + (m.y - m.ny * W / 2) + '" x2="' + (m.x + m.nx * W / 2) + '" y2="' + (m.y + m.ny * W / 2) + '"/>';
    var step = Math.round(L / 4 / 100) * 100;
    for (v = 0; v < L; v += step) {
      var side = atPos(v, L).nx, anchor = side > 0.35 ? 'start' : side < -0.35 ? 'end' : 'middle';
      var q = atPos(v, L, W / 2 + (anchor === 'middle' ? 13 : 9));
      s += '<text class="t-lbl" style="text-anchor:' + anchor + '" x="' + q.x.toFixed(1) + '" y="' + q.y.toFixed(1) + '">' + (v === 0 ? 'META' : num(v)) + '</text>';
    }
    s += '<text class="t-pot" x="' + cx + '" y="' + (cy + 4) + '">' + money(g.entry * N) + '</text>' +
      '<text class="t-sub" x="' + cx + '" y="' + (cy + 20) + '">bote · vuelta de ' + num(L) + '</text>';
    s += '<g id="ghostg"></g><g id="horses">';
    for (k = 0; k < N; k++) {
      var tr = tokR(N), col = C.colorOf(k);
      s += '<g class="horse" id="h' + k + '"><circle r="' + tr + '" fill="' + col + '" stroke="#0c1a16" stroke-width="1.5"/>' +
        '<g transform="translate(' + (-tr * 0.84).toFixed(2) + ' ' + (-tr * 0.84).toFixed(2) + ') scale(' + (tr * 1.68 / 24).toFixed(4) + ')">' + C.glyphInner(C.charOf(S.cfg, k), col) + '</g></g>';
    }
    return '<svg viewBox="-34 -8 428 252" role="img" aria-label="Pista con las posiciones de los caballos">' + s + '</g></svg>';
  }

  function placeHorse(i, pos) {
    var g = S.game, el = document.getElementById('h' + i);
    if (!el) return;
    var q = lay[i] || { o: 0, s: 0 }, p = atPos(pos + q.s, g.L, q.o);
    el.setAttribute('transform', 'translate(' + p.x.toFixed(2) + ' ' + p.y.toFixed(2) + ')');
  }
  function styleHorses() {
    var g = S.game, horses = document.getElementById('horses');
    if (!horses) return;
    for (var i = 0; i < g.players.length; i++) {
      var el = document.getElementById('h' + i), cur = i === g.cur && g.phase !== 'over';
      var c = el.firstChild;
      c.setAttribute('stroke', cur ? '#fff' : '#0c1a16');
      c.setAttribute('stroke-width', cur ? '2.4' : '1.5');
      if (cur) horses.appendChild(el);   // el caballo en turno va encima
    }
  }
  // Mueve los caballos a lo largo de la pista (no en línea recta) desde donde se ven hasta su posición nueva.
  function animateHorses() {
    var g = S.game, N = g.players.length, i, from = [], dur = 0, nl = layout(g), lfrom = [];
    for (i = 0; i < N; i++) lfrom[i] = lay[i] || nl[i];
    for (i = 0; i < N; i++) {
      target[i] = g.players[i].pos;
      if (shown[i] == null) shown[i] = target[i];
      from[i] = shown[i];
      dur = Math.max(dur, Math.min(1800, 350 + Math.abs(target[i] - from[i]) * 0.8));
    }
    var id = ++animId, t0 = Date.now();
    if (reduced) dur = 0;
    (function frame() {
      if (id !== animId) return;
      var k = dur ? Math.min(1, (Date.now() - t0) / dur) : 1, e = 1 - Math.pow(1 - k, 3);
      for (var j = 0; j < N; j++) {
        shown[j] = from[j] + (target[j] - from[j]) * e;
        lay[j] = { o: lfrom[j].o + (nl[j].o - lfrom[j].o) * e, s: lfrom[j].s + (nl[j].s - lfrom[j].s) * e };
        placeHorse(j, shown[j]);
      }
      if (k < 1) requestAnimationFrame(frame);
    })();
  }
  function drawGhost() {
    var g = S.game, t = g.turn, el = document.getElementById('ghostg');
    if (!el) return;
    if (g.phase === 'over' || t.ended || t.acc <= 0) { el.innerHTML = ''; return; }
    var N = g.players.length, q = lay[g.cur] || { o: 0, s: 0 }, p = atPos(H.target(g) + q.s, g.L, q.o);
    el.innerHTML = '<circle class="ghost" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (tokR(N) + 2) + '" stroke="' + C.colorOf(g.cur) + '"/>';
  }

  /* ---------- pantallas ---------- */
  function qrSVG(text) {
    try {
      var qr = qrcode(0, 'M'); qr.addData(text); qr.make();
      return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    } catch (e) { return ''; }
  }

  function buildLobby() {
    stage.innerHTML =
      '<div class="lobby">' +
        '<section class="card join"><h2>Toma el control</h2><div class="qr">' + qrSVG(controlURL) + '</div>' +
          '<p class="url">Escanea con el teléfono o entra a<br><b>' + esc(location.host) + '/control</b> con el código</p>' +
          '<div class="code">' + sala + '</div></section>' +
        '<section class="card"><h2 id="lob-h"></h2><div class="plist" id="plist"></div><p class="wait" id="lob-wait"></p><div class="pots" id="pots"></div></section>' +
      '</div>';
  }
  function updateLobby() {
    var cfg = S.cfg, nm = C.names(cfg), bets = S.screen === 'bets', html = '';
    stage.className = sizeClass(cfg.n);
    document.getElementById('lob-h').textContent = bets ? 'Apuestas secundarias' : 'Jugadores';
    for (var i = 0; i < cfg.n; i++) {
      var sub = '';
      if (bets) sub = S.bets[i] == null ? 'eligiendo apuesta…' : 'apuesta por <b>' + esc(nm[S.bets[i]]) + '</b>';
      else sub = 'entrada ' + money(cfg.entry);
      html += '<div class="pl">' + C.avatar(i, cfg, 'lg') + '<div class="nm">' + esc(nm[i]) + '<small>' + sub + '</small></div></div>';
    }
    document.getElementById('plist').innerHTML = html;
    var T = cfg.entry * cfg.n;
    document.getElementById('pots').innerHTML =
      '<div class="stat"><span>Bote</span><b>' + money(T) + '</b></div><div class="stat"><span>Ganador 70%</span><b>' + money(T * .7) + '</b></div>' +
      '<div class="stat"><span>Apuesta 30%</span><b>' + money(T * .3) + '</b></div><div class="stat"><span>Vuelta</span><b>' + num(cfg.L) + '</b></div>';
    document.getElementById('lob-wait').textContent = bets
      ? 'Cada quien apuesta por el caballo de otro. Si gana, cobra el 30% del bote.'
      : 'Configura la carrera desde el teléfono.';
  }

  function buildRace() {
    var g = S.game;
    shown = g.players.map(function (p) { return p.pos; });
    lay = layout(g);
    stage.className = sizeClass(g.players.length);
    stage.innerHTML =
      '<div class="race">' +
        '<div class="left"><section class="card trackbox">' + trackBase(g) + '</section>' +
          '<section class="card stand"><h3>Posiciones</h3><div class="sgrid" id="stand"></div></section></div>' +
        '<section class="card turn"><div id="turn"></div><div class="dice" id="tvdice"></div><div class="msg" id="tvmsg"></div><div class="accrow" id="accrow"></div></section>' +
      '</div>';
    for (var i = 0; i < g.players.length; i++) placeHorse(i, shown[i]);
  }
  function updateTurn() {
    var g = S.game, t = g.turn, p = g.players[g.cur], last = g.phase === 'last', lp = H.leaderPos(g), h = '';
    h += '<div class="who" style="margin-bottom:.8rem">' + C.avatar(g.cur, S.cfg, 'lg') + '<div><div class="nm">' + esc(p.name) + '</div><div class="sub">Turno desde ' + num(t.start) + '</div></div></div>';
    if (last) {
      h += '<div class="banner">Último turno' + (t.mode ? ' · ' + (t.mode === 'win' ? 'va por la victoria' : 'evita el ICA') : '') +
        ' · Líder: <b>' + esc(g.players[g.leader].name) + '</b> en <b>' + num(lp) + '</b></div>';
    }
    h += '<div class="accrow"><div class="stat"><span>Acumulado</span><b>' + (t.acc > 0 ? '+' + num(t.acc) : '0') + '</b></div>' +
      '<div class="stat"><span>Quedaría en</span><b>' + num(t.acc > 0 ? H.target(g) : (t.ended ? p.pos : t.start)) + '</b></div></div>';
    document.getElementById('turn').innerHTML = h;
  }
  function updateLast() {
    var L = S.last, g = S.game, d = document.getElementById('tvdice'), m = document.getElementById('tvmsg');
    if (!L) { d.innerHTML = C.diceHTML(null); m.className = 'msg'; m.textContent = 'Lanza los dados desde el teléfono.'; return; }
    if (L.k === 'roll') {
      var r = C.rollText(L.r, L.start);
      d.innerHTML = C.diceHTML(L.dice, L.r); m.className = 'msg ' + r.c; m.textContent = r.t;
    } else {
      m.className = 'msg good'; m.textContent = g.players[L.p].name + ' se planta en ' + num(L.pos) + '.';
    }
  }
  function updateStand() {
    var g = S.game, N = g.players.length, order = [], i;
    for (i = 0; i < N; i++) order.push(i);
    order.sort(function (a, b) { return g.players[b].pos - g.players[a].pos || a - b; });
    var h = '';
    order.forEach(function (i, k) {
      var q = g.players[i];
      var sub = q.pos >= g.L ? num(q.pos - g.L) + ' pasada la meta' : q.pos < 0 ? num(-q.pos) + ' detrás de la meta' : 'faltan ' + num(g.L - q.pos);
      h += '<div class="sr ' + (i === g.cur && g.phase !== 'over' ? 'me' : '') + '"><span class="rk">' + (k + 1) + '</span>' + C.avatar(i, S.cfg) +
        '<div class="nm">' + esc(q.name) + (g.phase === 'last' && i === g.leader ? ' · líder' : '') + '<small>' + sub + '</small></div>' +
        '<span class="flap ' + (q.pos < 0 ? 'neg' : '') + '">' + num(q.pos) + '</span></div>';
    });
    document.getElementById('stand').innerHTML = h;
  }
  function updateRace() {
    if (!document.getElementById('turn') || !S.game) return;
    updateTurn(); updateLast(); updateStand(); styleHorses(); drawGhost(); animateHorses();
  }

  function buildResult() {
    var g = S.game, R = g.result, w = g.players[R.winner], rows = '';
    R.order.forEach(function (i, k) {
      var q = g.players[i], n = R.net[i], tags = [];
      if (i === R.winner) tags.push('ganador');
      if (i === R.bettor) tags.push('acertó la apuesta');
      if (R.lasts.indexOf(i) >= 0) tags.push('paga ICA');
      rows += '<div class="pay">' + C.avatar(i, S.cfg) + '<div class="nm">' + (k + 1) + '. ' + esc(q.name) + '<small>' + num(q.pos) + ' puntos' + (tags.length ? ' · ' + tags.join(' · ') : '') + '</small></div>' +
        '<span class="net ' + (n > 0 ? 'pos' : n < 0 ? 'neg' : '') + '">' + C.signed(n) + '</span></div>';
    });
    stage.className = sizeClass(g.players.length);
    stage.innerHTML =
      '<div class="result">' +
        '<section class="card win"><span class="tag">Ganador de la carrera</span><div class="big">' + esc(w.name) + '</div>' +
          '<div class="muted" style="font-size:1.4rem">' + num(w.pos) + ' puntos \u00b7 meta en ' + num(g.L) + '</div>' +
          '<ul class="lines">' + C.payLines(g, R).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></section>' +
        '<section class="card"><h3>Cuentas (neto por jugador)</h3><div class="accts">' + rows + '</div></section>' +
      '</div>';
  }

  function celebrate(L) {
    if (!L || L.k !== 'roll' || !L.r || !window.FX) return;
    if (L.r.kind === 'score' && L.r.triple) FX.celebrate(L.r.triple, L.r.pts);
    else if (L.r.kind === 'back') FX.retro(L.r.pts);
  }

  function render() {
    var scr = S.screen, key = scr === 'race' ? 'race:' + S.game.L + ':' + S.game.players.length + ':' + S.game.players.map(function (p) { return p.name; }).join('|') : scr;
    if (scr !== 'race') clearTimeout(diceTimer);
    if (scr === 'setup' || scr === 'bets') {
      if (built !== 'lobby') { buildLobby(); built = 'lobby'; }
      updateLobby();
    } else if (scr === 'race') {
      if (built !== key) { buildRace(); built = key; lastSeq = S.rollSeq; updateRace(); return; }
      if (S.rollSeq !== lastSeq) {   // tirada nueva: los dados ruedan antes de mostrar el resultado
        lastSeq = S.rollSeq;
        clearTimeout(diceTimer);
        if (reduced) { updateRace(); celebrate(S.last); return; }
        document.getElementById('tvdice').innerHTML = C.shakeHTML();
        document.getElementById('tvmsg').className = 'msg';
        document.getElementById('tvmsg').textContent = '…';
        var Lr = S.last;
        diceTimer = setTimeout(function () { updateRace(); celebrate(Lr); }, 700);
        return;
      }
      clearTimeout(diceTimer);
      updateRace();
    } else if (scr === 'result') {
      clearTimeout(diceTimer);
      if (built !== 'result') { buildResult(); built = 'result'; }
    }
  }

  /* ---------- aviso con QR si el control se desconecta ---------- */
  var ov = document.getElementById('qrov');
  var qrMode = null, discTimer = 0, DISC_MS = 3000;
  function showQR(mode) {
    qrMode = mode;
    document.getElementById('qrov-title').textContent = mode === 'auto' ? 'El control se desconect\u00f3' : 'Conecta el control';
    document.getElementById('qrov-qr').innerHTML = qrSVG(controlURL);
    document.getElementById('qrov-code').textContent = sala;
    document.getElementById('qrov-url').innerHTML = 'Escanea el QR o abre <b>' + esc(location.host) + '/control</b> y escribe el c\u00f3digo. La carrera sigue donde iba.';
    ov.hidden = false;
    document.getElementById('qrov-close').focus();
  }
  function hideQR() { qrMode = null; ov.hidden = true; var p = document.getElementById('ctl'); if (p && document.activeElement && ov.contains(document.activeElement)) p.focus(); }
  document.getElementById('qrov-close').addEventListener('click', hideQR);
  document.getElementById('ctl').addEventListener('click', function () { if (ov.hidden) showQR('manual'); else hideQR(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !ov.hidden) hideQR();
    else if ((e.key === 'q' || e.key === 'Q') && ov.hidden && S && S.screen !== 'setup' && S.screen !== 'bets') showQR('manual');
  });

  var snd = document.getElementById('snd');
  function paintSnd() { snd.textContent = FX.isSound() ? 'Sonido: s\u00ed' : 'Sonido: no'; snd.className = 'pill' + (FX.isSound() ? ' on' : ''); }
  snd.addEventListener('click', function () { FX.setSound(!FX.isSound()); paintSnd(); });
  paintSnd();

  function setCtl(n) {
    var el = document.getElementById('ctl');
    el.className = 'pill' + (n > 0 ? ' on' : '');
    el.textContent = n > 0 ? 'Control conectado' : 'Sin control';
    el.title = n > 0 ? '' : 'Mostrar QR para conectar el control';
    if (n > 0) {
      clearTimeout(discTimer); discTimer = 0;
      if (qrMode === 'auto') hideQR();
    } else if (!discTimer) {
      // Se espera unos segundos: recargar el navegador del tel\u00e9fono no debe taparle la pista a nadie.
      discTimer = setTimeout(function () {
        discTimer = 0;
        if (S && (S.screen === 'race' || S.screen === 'result') && ov.hidden) showQR('auto');
      }, DISC_MS);
    }
  }

  C.connect(sala, 'tv', function (m) {
    if (m.t !== 'state') return;
    setCtl(m.ctl);
    S = m.s;
    render();
  }, function (ok) {
    if (!ok) { var el = document.getElementById('ctl'); el.className = 'pill'; el.textContent = 'Reconectando…'; }
  });
})();

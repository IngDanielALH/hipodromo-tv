(function () {
  var H = Hipodromo, C = HC, esc = C.esc, num = C.num, money = C.money;
  var LAPS = [[1000, 'Sprint'], [2000, 'Media'], [3000, 'Larga'], [5000, 'Maratón']];
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var app = document.getElementById('app');
  function $(s) { return document.querySelector(s); }

  var sala = C.salaFromURL();
  var S = null, built = '', draft = null, cfgTimer = 0;
  var rolling = false, rollStart = 0, rollSeqBefore = null, shakeTimer = 0;
  var online = false, tvCount = 0, armed = false, link = null;

  /* ---------- conexión ---------- */
  function send(m) {
    if (!link || !link.send(m)) { toast('Sin conexión con la sala. Reintentando…'); return false; }
    return true;
  }
  var toastTimer = 0;
  function toast(t) {
    var el = $('#toast'); el.textContent = t; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.hidden = true; }, 3500);
  }
  function status() {
    $('#status').innerHTML = sala
      ? '<span class="room">Sala ' + esc(sala) + '</span><span class="pill' + (online ? ' on' : '') + '">' + (online ? 'En línea' : 'Reconectando') + '</span>' +
        '<span class="pill' + (tvCount ? ' on' : '') + '">' + (tvCount ? 'Pantalla lista' : 'Sin pantalla') + '</span>'
      : '';
  }

  function onState(s) {
    var prev = S; S = s;
    if (rolling) {
      if (s.rollSeq !== rollSeqBefore) {
        var wait = reduced ? 0 : Math.max(0, 700 - (Date.now() - rollStart));
        setTimeout(function () { rolling = false; clearInterval(shakeTimer); render(); }, wait);
      }
      return;
    }
    if (s.screen === 'setup' && built === 'setup') { syncPot(); return; }   // no pisar lo que se está escribiendo
    render();
  }

  /* ---------- apuestas ---------- */
  function feasible(bets, N) {
    var used = {}, free = [], avail = [], i;
    bets.forEach(function (h) { if (h != null) used[h] = 1; });
    for (i = 0; i < N; i++) { if (bets[i] == null) free.push(i); if (!used[i]) avail.push(i); }
    var taken = {};
    function go(k) {
      if (k === free.length) return true;
      for (var j = 0; j < avail.length; j++) {
        var h = avail[j];
        if (taken[h] || h === free[k]) continue;
        taken[h] = 1; if (go(k + 1)) return true; taken[h] = 0;
      }
      return false;
    }
    return go(0);
  }

  var RULES = '<ul class="rules">' +
    '<li><b>Turno:</b> 3 dados. Cada <b>1 vale 100</b> y cada <b>6 vale 50</b>. Plántate para avanzar lo acumulado o arriesga otra tirada.</li>' +
    '<li>Una tirada sin puntos borra lo acumulado del turno.</li>' +
    '<li><b>Triples:</b> tres 1 = +1000, tres 6 = +500, tres 5 = −400, tres 4 = −300, tres 3 = −200, tres 2 = −100. Los retrocesos cuentan desde donde empezó el turno y lo terminan.</li>' +
    '<li><b>Último turno:</b> cuando alguien completa la vuelta y se planta, los demás juegan un turno más. Empatar al líder obliga a seguir tirando.</li>' +
    '<li><b>ICA:</b> el último lugar paga una entrada completa al ganador.</li></ul>';

  /* ---------- pantallas ---------- */
  function joinView() {
    return '<section class="card"><h2>Entrar a una sala</h2>' +
      '<p class="muted small">Escribe el código que aparece en la pantalla de la tele.</p>' +
      '<label class="f" for="code-in">Código de sala<input type="text" id="code-in" class="code" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>' +
      '<button class="btn" data-a="join">Conectar</button></section>';
  }

  function potHTML(T) {
    return '<div><span>Bote</span><b>' + money(T) + '</b></div><div><span>Ganador 70%</span><b>' + money(T * .7) + '</b></div><div><span>Apuesta 30%</span><b>' + money(T * .3) + '</b></div>';
  }
  function syncPot() { var el = $('#potbox'); if (el && draft) el.innerHTML = potHTML(draft.entry * draft.n); }

  function namesHTML() {
    var d = draft, h = '', i;
    for (i = 0; i < d.n; i++) {
      h += '<div class="row"><button type="button" class="av" data-a="char" data-v="' + i + '" aria-label="Personaje del jugador ' + (i + 1) + ': ' + C.CHARS[C.charOf(d, i)] + '. Toca para cambiar">' + C.avatar(i, d) + '</button>' +
        '<input type="text" id="name-' + i + '" data-name="' + i + '" maxlength="18" placeholder="Jugador ' + (i + 1) + '" value="' + esc(d.names[i] || '') + '" aria-label="Nombre del jugador ' + (i + 1) + '" autocomplete="off"></div>';
    }
    return h;
  }
  function renderNames() { var el = $('#names'); if (el) el.innerHTML = namesHTML(); syncPot(); }
  function setN(n, fixInput) {
    draft.n = n; renderNames(); pushCfg(false);
    if (fixInput) { var el = $('#nin'); if (el) el.value = n; }
  }

  function setupView() {
    var d = draft, i, h = '';
    h += '<section class="card"><h2>Jugadores</h2><label class="f" for="nin">Cu\u00e1ntos juegan (de 3 a 20)</label>' +
      '<div class="step"><button type="button" data-a="nstep" data-v="-1" aria-label="Un jugador menos">\u2212</button>' +
      '<input type="number" id="nin" inputmode="numeric" min="3" max="20" step="1" value="' + d.n + '">' +
      '<button type="button" data-a="nstep" data-v="1" aria-label="Un jugador m\u00e1s">+</button></div>' +
      '<p class="muted small">Toca el personaje de cada jugador para cambiarlo.</p><div class="names" id="names">' + namesHTML() + '</div></section>';
    h += '<section class="card"><h2>Entrada y pista</h2>' +
      '<label class="f" for="entry">Entrada por jugador<input type="number" id="entry" inputmode="decimal" min="1" step="1" value="' + d.entry + '"></label>' +
      '<div><h3 id="lap-h" style="margin-bottom:6px">Vuelta completa</h3><div class="seg" role="group" aria-labelledby="lap-h">';
    LAPS.forEach(function (l) { h += '<button data-a="lap" data-v="' + l[0] + '" class="' + (d.L === l[0] ? 'on' : '') + '" aria-pressed="' + (d.L === l[0]) + '">' + num(l[0]) + '<small>' + l[1] + '</small></button>'; });
    h += '</div></div><div class="pot" id="potbox">' + potHTML(d.entry * d.n) + '</div></section>';
    h += '<details class="card more"><summary>Reglas rápidas</summary>' + RULES + '</details>';
    h += '<button class="btn" data-a="to-bets">Hacer apuestas</button>';
    return h;
  }

  function betsView() {
    var N = S.cfg.n, nm = C.names(S.cfg), bets = S.bets, h = '';
    h += '<section class="card"><h2>Apuestas secundarias</h2><p class="muted small">Nadie apuesta por sí mismo y cada caballo recibe una sola apuesta. Si tu caballo gana, cobras el 30% del bote (' + money(S.cfg.entry * N * .3) + ').</p>';
    for (var i = 0; i < N; i++) {
      var opts = '';
      for (var j = 0; j < N; j++) {
        if (j === i) continue;
        var taken = bets.some(function (x, k) { return k !== i && x === j; });
        var test = bets.slice(); test[i] = j;
        var dead = !taken && !feasible(test, N);
        opts += '<option value="' + j + '"' + (bets[i] === j ? ' selected' : '') + (taken || dead ? ' disabled' : '') + '>' + (j + 1) + ' · ' + esc(nm[j]) + (taken ? ' (ya apostado)' : '') + '</option>';
      }
      h += '<div class="bet">' + C.avatar(i, S.cfg) + '<div class="who">' + esc(nm[i]) + ' apuesta por</div>' +
        '<select data-bet="' + i + '" aria-label="Apuesta de ' + esc(nm[i]) + '"><option value=""' + (bets[i] == null ? ' selected' : '') + '>Elegir caballo…</option>' + opts + '</select></div>';
    }
    var ok = H.validBets(bets, N);
    h += '</section><div class="btns two"><button class="btn ghost" data-a="rand-bets">Sortear</button><button class="btn ghost" data-a="back-setup">Atrás</button></div>' +
      '<button class="btn go big" data-a="start"' + (ok ? '' : ' disabled') + '>' + (ok ? 'Abrir carrera' : 'Faltan apuestas') + '</button>';
    return h;
  }

  function raceView() {
    var g = S.game, t = g.turn, N = g.players.length, me = g.cur, p = g.players[me], last = g.phase === 'last', lp = H.leaderPos(g), h = '';
    h += '<section class="card"><div class="handoff">' + C.avatar(me, S.cfg, 'lg') + '<div><div class="nm">' + esc(p.name) + '</div><div class="st">' +
      (t.rolls || t.ended || t.mode ? 'Turno desde ' + num(t.start) : 'Pásale el teléfono · sale de ' + num(t.start)) + '</div></div></div>';

    if (rolling) {
      h += '<div class="dice" id="dice">' + C.shakeHTML() + '</div><div class="msg">…</div>';
    } else if (t.ended) {
      var m = t.outcome === 'stand' ? { c: 'good', t: p.name + ' se planta en ' + num(p.pos) + '.' } : C.rollText(t.roll, t.start);
      var lapDone = g.phase === 'play' && t.outcome === 'stand' && p.pos >= g.L;
      var over = g.phase === 'last' && g.queue.length === 0;
      var nextI = over ? null : g.phase === 'play' ? (me + 1) % N : g.queue[0];
      h += '<div class="dice">' + (t.dice ? C.diceHTML(t.dice, t.roll) : '') + '</div><div class="msg ' + m.c + '" aria-live="polite">' + esc(m.t) + '</div>';
      if (lapDone) h += '<div class="banner"><b>' + esc(p.name) + ' completó la vuelta.</b> Todos los demás juegan un último turno.</div>';
      h += '<button class="btn big" data-a="next">' + (over ? 'Ver resultado' : 'Sigue: ' + esc(g.players[nextI].name)) + '</button>';
    } else if (last && !t.mode) {
      h += '<div class="banner">Último turno. Líder: <b>' + esc(g.players[g.leader].name) + '</b> en <b>' + num(lp) + '</b>. Te faltan <b>' + num(lp - t.start + 1) + '</b> para rebasarlo.</div>' +
        '<div class="btns"><button class="btn mode" data-a="mode" data-v="win">Ir por la victoria<small>Tiras hasta rebasar al líder o fallar. No puedes plantarte antes.</small></button>' +
        '<button class="btn mode ghost" data-a="mode" data-v="avoid">Evitar el ICA<small>Sumas y te plantas cuando quieras, siempre que no empates con el líder.</small></button></div>';
    } else {
      var why = H.standBlock(g), tg = H.target(g), hint = '';
      if (why === 'empate') hint = 'Empatas con el líder en <b>' + num(lp) + '</b>: sigue tirando.';
      else if (why === 'rebasar') hint = 'Vas por la victoria: necesitas pasar de <b>' + num(lp) + '</b>.';
      else if (t.acc > 0 && tg >= g.L && g.phase === 'play') hint = 'Si te plantas aquí, completas la vuelta.';
      var mm = t.dice ? C.rollText(t.roll, t.start) : { c: '', t: 'Lanza los 3 dados.' };
      if (last) h += '<div class="banner">' + (t.mode === 'win' ? 'Vas por la victoria' : 'Evitas el ICA') + ' · Líder: <b>' + esc(g.players[g.leader].name) + '</b> en <b>' + num(lp) + '</b></div>';
      h += '<div class="dice" id="dice">' + C.diceHTML(t.dice, t.roll) + '</div><div class="msg ' + mm.c + '" aria-live="polite">' + esc(mm.t) + '</div>' +
        '<div class="acc"><div class="stat"><span>Acumulado</span><b>' + (t.acc > 0 ? '+' + num(t.acc) : '0') + '</b></div>' +
        '<div class="stat"><span>Quedarías en</span><b>' + num(t.acc > 0 ? tg : t.start) + '</b></div></div>' +
        '<div class="hint">' + hint + '</div>' +
        '<div class="btns two"><button class="btn big" data-a="roll">' + (t.rolls ? 'Arriesgar' : 'Lanzar') + '</button>' +
        '<button class="btn go big" data-a="stand"' + (why ? ' disabled' : '') + '>Plantarme</button></div>';
    }
    h += '</section>';

    var order = g.players.map(function (q, i) { return i; }).sort(function (a, b) { return g.players[b].pos - g.players[a].pos || a - b; });
    h += '<section class="card"><h3>Posiciones</h3><div class="mini">' + order.map(function (i) {
      var q = g.players[i];
      return '<div class="mr">' + C.avatar(i, S.cfg) + '<div class="nm">' + esc(q.name) + (last && i === g.leader ? ' <small>· líder</small>' : '') + '</div><b class="' + (q.pos < 0 ? 'neg' : '') + '">' + num(q.pos) + '</b></div>';
    }).join('') + '</div></section>';

    var nm = g.players.map(function (q) { return q.name; });
    h += '<details class="card more"><summary>Historial</summary><ul class="log">' +
      (S.log.length ? S.log.slice().reverse().map(function (e) { return '<li>' + C.logHTML(e, nm) + '</li>'; }).join('') : '<li>Aún no hay jugadas.</li>') + '</ul></details>';
    h += '<details class="card more"><summary>Bote, apuestas y reglas</summary><div class="pot">' + potHTML(g.entry * N) + '</div><ul class="rules" style="margin-top:10px">' +
      g.players.map(function (q, i) { return '<li>' + esc(q.name) + ' apuesta por <b>' + esc(g.players[g.bets[i]].name) + '</b></li>'; }).join('') + '</ul>' + RULES + '</details>';
    h += '<button class="btn danger" data-a="abort">' + (armed ? '¿Seguro? Toca otra vez para terminar' : 'Terminar carrera') + '</button>';
    return h;
  }

  function resultView() {
    var g = S.game, R = g.result, w = g.players[R.winner], rows = '';
    R.order.forEach(function (i, k) {
      var q = g.players[i], n = R.net[i], tags = [];
      if (i === R.winner) tags.push('ganador');
      if (i === R.bettor) tags.push('acertó la apuesta');
      if (R.lasts.indexOf(i) >= 0) tags.push('paga ICA');
      rows += '<div class="pay">' + C.avatar(i, S.cfg) + '<div class="nm"><b>' + (k + 1) + '. ' + esc(q.name) + '</b><small>' + num(q.pos) + ' puntos' + (tags.length ? ' · ' + tags.join(' · ') : '') + '</small></div>' +
        '<span class="net ' + (n > 0 ? 'pos' : n < 0 ? 'neg' : '') + '">' + C.signed(n) + '</span></div>';
    });
    return '<section class="card win"><h3>Ganador de la carrera</h3><div class="big">' + esc(w.name) + '</div><div class="muted">' + num(w.pos) + ' puntos</div></section>' +
      '<section class="card"><h3>Cuentas (neto por jugador)</h3><div>' + rows + '</div></section>' +
      '<section class="card"><h3>Cómo se pagó</h3><ul class="log" style="max-height:none">' + C.payLines(g, R).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></section>' +
      '<div class="btns two"><button class="btn" data-a="rematch">Revancha</button><button class="btn ghost" data-a="back-setup">Cambiar jugadores</button></div>';
  }

  function render() {
    status();
    if (!sala) { app.innerHTML = joinView(); built = 'join'; return; }
    if (!S) { app.innerHTML = '<p class="muted">Conectando con la sala ' + esc(sala) + '…</p>'; built = ''; return; }
    var y = window.scrollY, same = built === S.screen;
    var open = [].map.call(document.querySelectorAll('details'), function (d) { return d.open; });
    if (S.screen === 'setup') { if (!same || !draft) draft = JSON.parse(JSON.stringify(S.cfg)); while (draft.names.length < 20) draft.names.push(''); if (!draft.chars) draft.chars = []; while (draft.chars.length < 20) draft.chars.push(draft.chars.length % 10); app.innerHTML = setupView(); }
    else if (S.screen === 'bets') app.innerHTML = betsView();
    else if (S.screen === 'race') app.innerHTML = raceView();
    else app.innerHTML = resultView();
    if (same) {
      [].forEach.call(document.querySelectorAll('details'), function (d, i) { if (open[i]) d.open = true; });
      window.scrollTo(0, y);
    } else window.scrollTo(0, 0);
    built = S.screen;
  }

  function pushCfg(now) {
    clearTimeout(cfgTimer);
    if (now) send({ t: 'cfg', cfg: draft });
    else cfgTimer = setTimeout(function () { send({ t: 'cfg', cfg: draft }); }, 250);
  }

  /* ---------- acciones ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-a]') : null;
    if (!b || b.disabled) return;
    var a = b.getAttribute('data-a'), v = b.getAttribute('data-v');
    if (a !== 'abort' && armed) { armed = false; }
    if (a === 'join') {
      var c = ($('#code-in').value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (c.length < 4) { toast('El código tiene al menos 4 letras o números.'); return; }
      location.search = '?sala=' + c; return;
    }
    if (a === 'nstep') { setN(Math.max(3, Math.min(20, draft.n + (+v))), true); pushCfg(true); }
    else if (a === 'char') {
      var i0 = +v, cur = C.charOf(draft, i0), used = {}, j, nxt = cur;
      for (j = 0; j < draft.n; j++) if (j !== i0) used[C.charOf(draft, j)] = 1;
      for (j = 1; j <= C.CHARS.length; j++) { var cand = (cur + j) % C.CHARS.length; if (draft.n > C.CHARS.length || !used[cand]) { nxt = cand; break; } }
      draft.chars[i0] = nxt; renderNames(); pushCfg(true);
      var bb = document.querySelector('[data-a=char][data-v="' + i0 + '"]'); if (bb) bb.focus();
    }
    else if (a === 'lap') { draft.L = +v; pushCfg(true); render(); }
    else if (a === 'to-bets') {
      var x = parseFloat($('#entry').value);
      if (!(x > 0)) { toast('Escribe una entrada mayor que cero.'); return; }
      draft.entry = x; pushCfg(true); send({ t: 'toBets' });
    }
    else if (a === 'back-setup') send({ t: 'backSetup' });
    else if (a === 'rand-bets') send({ t: 'randBets' });
    else if (a === 'start') send({ t: 'start' });
    else if (a === 'rematch') send({ t: 'rematch' });
    else if (a === 'mode') send({ t: 'mode', v: v });
    else if (a === 'stand') send({ t: 'stand' });
    else if (a === 'next') send({ t: 'next' });
    else if (a === 'roll') {
      if (rolling) return;
      if (!send({ t: 'roll' })) return;
      rolling = true; rollStart = Date.now(); rollSeqBefore = S.rollSeq;
      render();
      if (!reduced) shakeTimer = setInterval(function () { var d = $('#dice'); if (d) d.innerHTML = C.shakeHTML(); }, 80);
    }
    else if (a === 'abort') {
      if (!armed) { armed = true; render(); setTimeout(function () { if (armed) { armed = false; render(); } }, 4000); }
      else { armed = false; send({ t: 'backSetup' }); }
    }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!draft) return;
    if (t.id === 'nin') { var k = parseInt(t.value, 10); if (k >= 3 && k <= 20) setN(k, false); }
    else if (t.getAttribute('data-name') != null) { draft.names[+t.getAttribute('data-name')] = t.value; pushCfg(false); }
    else if (t.id === 'entry') { var x = parseFloat(t.value); if (x > 0) { draft.entry = x; syncPot(); pushCfg(false); } }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'nin' && draft) {
      var q = Math.max(3, Math.min(20, parseInt(t.value, 10) || draft.n));
      t.value = q; if (q !== draft.n) setN(q, false); pushCfg(true); return;
    }
    if (t.getAttribute('data-bet') != null) {
      var bets = S.bets.slice(); bets[+t.getAttribute('data-bet')] = t.value === '' ? null : +t.value;
      send({ t: 'bets', bets: bets });
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.id === 'code-in') { var b = document.querySelector('[data-a=join]'); if (b) b.click(); }
  });

  render();
  if (sala) {
    link = C.connect(sala, 'control', function (m) {
      if (m.t === 'state') { tvCount = m.tv; onState(m.s); status(); }
      else if (m.t === 'error') {
        toast(m.msg);
        if (rolling) { rolling = false; clearInterval(shakeTimer); }
        render();
      }
    }, function (ok) { online = ok; status(); });
  }
})();

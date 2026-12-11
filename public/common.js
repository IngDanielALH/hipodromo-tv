// Utilidades compartidas por la tele y el control (sin sintaxis moderna, para navegadores de Smart TV).
var HC = (function () {
  var COLORS = ['#ec6a58', '#5aa9e6', '#f2d14b', '#7fd39b', '#b99be8', '#f29b5c',
    '#e86fa8', '#4fd6c6', '#c5df5a', '#b08968', '#7b8cff', '#d77be0', '#5ad6e8', '#f0ebdb',
    '#a9b4b0', '#ffcba4', '#a8e6cf', '#ff9aa2', '#d4af37', '#8fbc8f'];
  var CHARS = ['Caballo', 'Perro', 'Gato', 'Conejo', 'Tortuga', 'Zorro', 'Pollito', 'Rana', 'Oso', 'B\u00fao'];
  var INK = '#10201a';
  // Personajes dibujados en una cuadr\u00edcula de 24x24: silueta oscura y rasgos "recortados" con el color del disco.
  var GL = [
    function (i, h) { // caballo
      return '<polygon points="6.2,1.8 10.6,8 5,9.4" fill="' + i + '"/><polygon points="17.8,1.8 13.4,8 19,9.4" fill="' + i + '"/>' +
        '<path d="M12 4 C8 4 6.2 8 6.6 13 C7 17 8 20 8.8 22.5 L15.2 22.5 C16 20 17 17 17.4 13 C17.8 8 16 4 12 4 Z" fill="' + i + '"/>' +
        '<ellipse cx="12" cy="12" rx="1" ry="4.6" fill="' + h + '"/><ellipse cx="12" cy="19.2" rx="3.7" ry="2.9" fill="' + h + '"/>' +
        '<circle cx="10.6" cy="19.4" r=".75" fill="' + i + '"/><circle cx="13.4" cy="19.4" r=".75" fill="' + i + '"/>' +
        '<circle cx="9" cy="10.6" r="1.2" fill="' + h + '"/><circle cx="15" cy="10.6" r="1.2" fill="' + h + '"/>';
    },
    function (i, h) { // perro
      return '<ellipse cx="5.2" cy="11.5" rx="3.1" ry="6.4" transform="rotate(14 5.2 11.5)" fill="' + i + '"/>' +
        '<ellipse cx="18.8" cy="11.5" rx="3.1" ry="6.4" transform="rotate(-14 18.8 11.5)" fill="' + i + '"/>' +
        '<circle cx="12" cy="12.6" r="7.6" fill="' + i + '" stroke="' + h + '" stroke-width=".9"/>' +
        '<ellipse cx="12" cy="16.4" rx="3.7" ry="3" fill="' + h + '"/><ellipse cx="12" cy="14.9" rx="1.9" ry="1.3" fill="' + i + '"/>' +
        '<circle cx="8.9" cy="10.8" r="1.1" fill="' + h + '"/><circle cx="15.1" cy="10.8" r="1.1" fill="' + h + '"/>';
    },
    function (i, h) { // gato
      return '<polygon points="3.6,2.5 10.2,7.6 4.2,12" fill="' + i + '"/><polygon points="20.4,2.5 13.8,7.6 19.8,12" fill="' + i + '"/>' +
        '<ellipse cx="12" cy="14" rx="8.6" ry="7" fill="' + i + '"/>' +
        '<ellipse cx="9" cy="12.6" rx="1" ry="1.7" fill="' + h + '"/><ellipse cx="15" cy="12.6" rx="1" ry="1.7" fill="' + h + '"/>' +
        '<polygon points="10.9,15.6 13.1,15.6 12,16.9" fill="' + h + '"/>' +
        '<path d="M1.5 14.5 L7 15.4 M1.8 17.6 L7 16.6 M22.5 14.5 L17 15.4 M22.2 17.6 L17 16.6" stroke="' + h + '" stroke-width=".7" fill="none"/>';
    },
    function (i, h) { // conejo
      return '<ellipse cx="8.4" cy="6.2" rx="2.3" ry="6.2" fill="' + i + '"/><ellipse cx="15.6" cy="6.2" rx="2.3" ry="6.2" fill="' + i + '"/>' +
        '<ellipse cx="8.4" cy="6.4" rx="1" ry="4.4" fill="' + h + '"/><ellipse cx="15.6" cy="6.4" rx="1" ry="4.4" fill="' + h + '"/>' +
        '<circle cx="12" cy="15.4" r="6.8" fill="' + i + '" stroke="' + h + '" stroke-width=".8"/>' +
        '<circle cx="9.4" cy="14.2" r="1.1" fill="' + h + '"/><circle cx="14.6" cy="14.2" r="1.1" fill="' + h + '"/>' +
        '<ellipse cx="12" cy="17.4" rx="1.2" ry=".9" fill="' + h + '"/>';
    },
    function (i, h) { // tortuga
      return '<path d="M2.6 17 C2.6 8.4 17 8.4 17 17 Z" fill="' + i + '"/><circle cx="19.6" cy="14.6" r="2.7" fill="' + i + '"/>' +
        '<rect x="5" y="16.2" width="3.2" height="3.6" rx="1.2" fill="' + i + '"/><rect x="12" y="16.2" width="3.2" height="3.6" rx="1.2" fill="' + i + '"/>' +
        '<polygon points="2.8,16.4 .8,18 3.4,18.2" fill="' + i + '"/>' +
        '<path d="M9.8 9.4 V16.4 M6.2 12 L6.8 16.4 M13.4 12 L12.8 16.4" stroke="' + h + '" stroke-width=".8" fill="none"/>' +
        '<circle cx="20.4" cy="14" r=".75" fill="' + h + '"/>';
    },
    function (i, h) { // zorro
      return '<polygon points="2.8,2.6 10,8.2 4.4,12.6" fill="' + i + '"/><polygon points="21.2,2.6 14,8.2 19.6,12.6" fill="' + i + '"/>' +
        '<path d="M3.5 8.5 L12 11.2 L20.5 8.5 L17.4 18.2 L12 22 L6.6 18.2 Z" fill="' + i + '" stroke="' + h + '" stroke-width=".7"/>' +
        '<path d="M7.2 15.6 L12 13.4 L16.8 15.6 L12 21.2 Z" fill="' + h + '"/><circle cx="12" cy="20.1" r="1.15" fill="' + i + '"/>' +
        '<path d="M7.4 11.8 L10.2 12.6 M16.6 11.8 L13.8 12.6" stroke="' + h + '" stroke-width="1.3" stroke-linecap="round"/>';
    },
    function (i, h) { // pollito
      return '<circle cx="12" cy="13.4" r="8" fill="' + i + '"/>' +
        '<path d="M12 5.8 C12 3.4 10.4 2.6 9 3.2 M12 5.8 C12.4 3.2 14.2 2.4 15.4 3.2" stroke="' + i + '" stroke-width="1.3" fill="none" stroke-linecap="round"/>' +
        '<circle cx="8.7" cy="11.6" r="1.25" fill="' + h + '"/><circle cx="15.3" cy="11.6" r="1.25" fill="' + h + '"/>' +
        '<polygon points="9.6,14.4 14.4,14.4 12,18" fill="' + h + '"/>';
    },
    function (i, h) { // rana
      return '<ellipse cx="12" cy="14.6" rx="9.4" ry="6.6" fill="' + i + '"/>' +
        '<circle cx="7.4" cy="8.6" r="3.5" fill="' + i + '" stroke="' + h + '" stroke-width=".8"/><circle cx="16.6" cy="8.6" r="3.5" fill="' + i + '" stroke="' + h + '" stroke-width=".8"/>' +
        '<circle cx="7.4" cy="8.6" r="1.9" fill="' + h + '"/><circle cx="16.6" cy="8.6" r="1.9" fill="' + h + '"/>' +
        '<circle cx="7.6" cy="8.8" r=".95" fill="' + i + '"/><circle cx="16.4" cy="8.8" r=".95" fill="' + i + '"/>' +
        '<path d="M5.6 16 Q12 21.2 18.4 16" stroke="' + h + '" stroke-width=".9" fill="none" stroke-linecap="round"/>' +
        '<circle cx="11" cy="13.3" r=".5" fill="' + h + '"/><circle cx="13" cy="13.3" r=".5" fill="' + h + '"/>';
    },
    function (i, h) { // oso
      return '<circle cx="5.6" cy="6.6" r="3.2" fill="' + i + '"/><circle cx="18.4" cy="6.6" r="3.2" fill="' + i + '"/>' +
        '<circle cx="5.6" cy="6.8" r="1.4" fill="' + h + '"/><circle cx="18.4" cy="6.8" r="1.4" fill="' + h + '"/>' +
        '<circle cx="12" cy="13.6" r="8.2" fill="' + i + '" stroke="' + h + '" stroke-width=".8"/>' +
        '<ellipse cx="12" cy="16.6" rx="3.5" ry="2.8" fill="' + h + '"/><ellipse cx="12" cy="15.4" rx="1.6" ry="1.1" fill="' + i + '"/>' +
        '<circle cx="8.6" cy="11.6" r="1.1" fill="' + h + '"/><circle cx="15.4" cy="11.6" r="1.1" fill="' + h + '"/>';
    },
    function (i, h) { // b\u00fao
      return '<polygon points="3.8,2.8 9.4,6.6 4,10.4" fill="' + i + '"/><polygon points="20.2,2.8 14.6,6.6 20,10.4" fill="' + i + '"/>' +
        '<ellipse cx="12" cy="13.2" rx="8.4" ry="9" fill="' + i + '"/>' +
        '<circle cx="8.2" cy="11" r="3.4" fill="' + h + '"/><circle cx="15.8" cy="11" r="3.4" fill="' + h + '"/>' +
        '<circle cx="8.4" cy="11.2" r="1.6" fill="' + i + '"/><circle cx="15.6" cy="11.2" r="1.6" fill="' + i + '"/>' +
        '<polygon points="10.7,14.4 13.3,14.4 12,17.2" fill="' + h + '"/>' +
        '<path d="M8 19 L9.5 20.6 L11 19 M13 19 L14.5 20.6 L16 19" stroke="' + h + '" stroke-width=".7" fill="none"/>';
    }
  ];
  function colorOf(i) { return COLORS[i % COLORS.length]; }
  function charOf(cfg, i) {
    var c = cfg && cfg.chars ? cfg.chars[i] : null;
    return (typeof c === 'number' && c >= 0 && c < CHARS.length) ? c : i % CHARS.length;
  }
  function glyphInner(k, hole) { return GL[k](INK, hole); }
  function glyph(k, hole) { return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + glyphInner(k, hole) + '</svg>'; }
  // Disco de color con el personaje del jugador (reemplaza al n\u00famero de antes).
  function avatar(i, cfg, cls) {
    var col = colorOf(i);
    return '<span class="chip ' + (cls || '') + '" style="background:' + col + '" aria-hidden="true">' + glyph(charOf(cfg, i), col) + '</span>';
  }
  var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function num(n) { return (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('es-MX'); }
  function money(n) {
    var v = Math.round(Math.abs(n) * 100) / 100;
    return (n < 0 ? '−' : '') + '$' + v.toLocaleString('es-MX', { maximumFractionDigits: 2 });
  }
  function signed(n) { return (n > 0 ? '+' : '') + money(n); }
  function names(cfg) {
    var out = [];
    for (var i = 0; i < cfg.n; i++) out.push((cfg.names[i] || '').trim() || 'Jugador ' + (i + 1));
    return out;
  }
  function die(v, cls) {
    var h = '<div class="die ' + (cls || '') + '" role="img" aria-label="' + (v ? 'dado ' + v : 'dado') + '">';
    for (var k = 0; k < 9; k++) h += (v && PIPS[v].indexOf(k) >= 0) ? '<i class="p"></i>' : '<i></i>';
    return h + '</div>';
  }
  function diceHTML(dice, r) {
    if (!dice) return die(0, 'blank') + die(0, 'blank') + die(0, 'blank');
    return dice.map(function (v) {
      var c = 'dead';
      if (r.triple) c = r.kind === 'score' ? 'adv' : 'back';
      else if (r.kind === 'score' && (v === 1 || v === 6)) c = 'hit';
      return die(v, c);
    }).join('');
  }
  function shakeHTML() {
    var h = '';
    for (var k = 0; k < 3; k++) h += die(1 + Math.floor(Math.random() * 6), 'shake');
    return h;
  }
  // Texto de una tirada, en tercera persona para que sirva en tele y teléfono.
  function rollText(r, start) {
    if (r.kind === 'bust') return { c: 'bad', t: 'Sin puntos: se pierde lo acumulado. Queda en ' + num(start) + '.' };
    if (r.kind === 'back') return { c: 'bad', t: 'Tres ' + r.triple + ': retrocede ' + r.pts + '. Queda en ' + num(start - r.pts) + '.' };
    if (r.triple) return { c: 'good', t: '¡Tres ' + r.triple + '! +' + num(r.pts) };
    var parts = [];
    if (r.ones) parts.push(r.ones === 1 ? 'un 1' : 'dos 1');
    if (r.sixes) parts.push(r.sixes === 1 ? 'un 6' : 'dos 6');
    var w = parts.join(' y ');
    return { c: 'good', t: w.charAt(0).toUpperCase() + w.slice(1) + ': +' + r.pts };
  }
  function logHTML(e, nm) {
    var who = '<b>' + esc(nm[e.p]) + '</b> ';
    if (e.k === 'roll') return who + e.dice.join('-') + ': ' + rollText(e.r, e.start).t;
    if (e.k === 'stand') return who + 'se planta en ' + num(e.pos) + '.';
    if (e.k === 'mode') return who + (e.v === 'win' ? 'va por la victoria.' : 'juega para evitar el ICA.');
    if (e.k === 'lap') return who + 'completó la vuelta en ' + num(e.pos) + '. Último turno para los demás.';
    return '';
  }
  function listY(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]; }
  function payLines(g, R) {
    var w = g.players[R.winner], out = [];
    out.push('Bote ' + money(R.pot) + ': ' + esc(w.name) + ' cobra el 70% (' + money(R.winnerShare) + ').');
    if (R.bettor >= 0) out.push(esc(g.players[R.bettor].name) + ' apostó por ' + esc(w.name) + ' y cobra el 30% (' + money(R.bettorShare) + ').');
    if (R.lasts.length === 1) out.push('ICA: ' + esc(g.players[R.lasts[0]].name) + ' terminó último y paga ' + money(g.entry) + ' a ' + esc(w.name) + '.');
    else out.push('ICA: ' + listY(R.lasts.map(function (i) { return esc(g.players[i].name); })) + ' empataron en último lugar y reparten el pago de ' + money(g.entry) + ' (' + money(R.icaEach) + ' cada uno).');
    return out;
  }
  // Conexión con reintentos y ping para que la tele no se quede colgada.
  function connect(sala, rol, onMsg, onStatus) {
    var ws = null, tries = 0, pinger = null, api = { send: function () { return false; } };
    function open() {
      var proto = location.protocol === 'https:' ? 'wss' : 'ws';
      ws = new WebSocket(proto + '://' + location.host + '/ws?sala=' + encodeURIComponent(sala) + '&rol=' + rol);
      ws.onopen = function () {
        tries = 0; onStatus(true);
        if (rol === 'control') ws.send(JSON.stringify({ t: 'hello' }));
        clearInterval(pinger);
        pinger = setInterval(function () { try { ws.send('ping'); } catch (e) {} }, 20000);
      };
      ws.onmessage = function (ev) { if (ev.data === 'pong') return; try { onMsg(JSON.parse(ev.data)); } catch (e) {} };
      ws.onclose = function () {
        clearInterval(pinger); onStatus(false);
        setTimeout(open, Math.min(8000, 500 * Math.pow(2, tries++)));
      };
      ws.onerror = function () { try { ws.close(); } catch (e) {} };
    }
    api.send = function (m) { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; };
    open();
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && ws && ws.readyState > 1) { tries = 0; open(); }
    });
    return api;
  }
  function salaFromURL() {
    var m = /[?&]sala=([^&]+)/.exec(location.search);
    return m ? decodeURIComponent(m[1]).toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  }
  function newCode() {
    var A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    var buf = new Uint32Array(5);
    (window.crypto || window.msCrypto).getRandomValues(buf);
    for (var i = 0; i < 5; i++) s += A.charAt(buf[i] % A.length);
    return s;
  }
  return { COLORS: COLORS, CHARS: CHARS, colorOf: colorOf, charOf: charOf, glyph: glyph, glyphInner: glyphInner, avatar: avatar,
    esc: esc, num: num, money: money, signed: signed, names: names, die: die,
    diceHTML: diceHTML, shakeHTML: shakeHTML, rollText: rollText, logHTML: logHTML, payLines: payLines,
    connect: connect, salaFromURL: salaFromURL, newCode: newCode };
})();

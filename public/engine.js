// Motor de reglas de Hipódromo. Sin DOM: se prueba en Node y se incrusta en la página.
const Hipodromo = (() => {
  const TRIPLES = {
    1: { kind: 'adv', pts: 1000 },
    6: { kind: 'adv', pts: 500 },
    5: { kind: 'back', pts: 400 },
    4: { kind: 'back', pts: 300 },
    3: { kind: 'back', pts: 200 },
    2: { kind: 'back', pts: 100 },
  };

  // Evalúa una tirada de 3 dados.
  // kind: 'score' (avanza), 'back' (retrocede y termina turno), 'bust' (sin puntos, pierde acumulado)
  function evalRoll(d) {
    const c = [0, 0, 0, 0, 0, 0, 0];
    d.forEach(v => c[v]++);
    for (let v = 1; v <= 6; v++) {
      if (c[v] === 3) {
        const t = TRIPLES[v];
        return t.kind === 'adv'
          ? { kind: 'score', pts: t.pts, triple: v }
          : { kind: 'back', pts: t.pts, triple: v };
      }
    }
    const pts = c[1] * 100 + c[6] * 50;
    return pts > 0 ? { kind: 'score', pts, triple: 0, ones: c[1], sixes: c[6] } : { kind: 'bust', pts: 0, triple: 0 };
  }

  function newTurn(pos) {
    return { start: pos, acc: 0, dice: null, roll: null, mode: null, ended: false, outcome: null, rolls: 0 };
  }

  function newGame({ names, entry, L, bets, rng }) {
    const players = names.map(n => ({ name: n, pos: 0 }));
    return {
      L, entry, players, bets: bets.slice(),
      phase: 'play',          // play | last | over
      cur: 0, leader: null, queue: [],
      turn: newTurn(0),
      log: [], result: null,
    };
  }

  const leaderPos = s => (s.leader == null ? null : s.players[s.leader].pos);
  const target = s => s.turn.start + s.turn.acc;

  // Por qué no puede plantarse ahora (null si puede).
  function standBlock(s) {
    const t = s.turn;
    if (t.ended || t.acc <= 0) return 'nada';
    if (s.phase === 'last') {
      const lp = leaderPos(s), np = target(s);
      if (np === lp) return 'empate';
      if (t.mode === 'win' && np <= lp) return 'rebasar';
    }
    return null;
  }

  function chooseMode(s, mode) {
    if (s.phase !== 'last' || s.turn.mode || s.turn.ended) throw new Error('modo no válido');
    s.turn.mode = mode;
  }

  function canRoll(s) {
    const t = s.turn;
    if (t.ended || s.phase === 'over') return false;
    if (s.phase === 'last' && !t.mode) return false;
    return true;
  }

  function roll(s, dice, rng = Math.random) {
    if (!canRoll(s)) throw new Error('no se puede lanzar');
    const d = dice || [0, 0, 0].map(() => 1 + Math.floor(rng() * 6));
    const r = evalRoll(d), t = s.turn, p = s.players[s.cur];
    t.dice = d; t.roll = r; t.rolls++;
    if (r.kind === 'score') {
      t.acc += r.pts;
    } else if (r.kind === 'back') {
      t.acc = 0; p.pos = t.start - r.pts; t.ended = true; t.outcome = 'back';
    } else {
      t.acc = 0; p.pos = t.start; t.ended = true; t.outcome = 'bust';
    }
    return r;
  }

  function stand(s) {
    const why = standBlock(s);
    if (why) throw new Error('no se puede plantar: ' + why);
    const t = s.turn;
    s.players[s.cur].pos = target(s);
    t.ended = true; t.outcome = 'stand';
  }

  // Pasa al siguiente jugador (o cierra la carrera). Solo con el turno terminado.
  function advance(s) {
    const t = s.turn;
    if (!t.ended) throw new Error('el turno no ha terminado');
    const N = s.players.length, me = s.cur, pos = s.players[me].pos;
    if (s.phase === 'play') {
      if (t.outcome === 'stand' && pos >= s.L) {
        s.phase = 'last'; s.leader = me; s.queue = [];
        for (let k = 1; k < N; k++) s.queue.push((me + k) % N);
        s.cur = s.queue.shift();
      } else {
        s.cur = (me + 1) % N;
      }
    } else if (s.phase === 'last') {
      if (t.outcome === 'stand' && pos > leaderPos(s)) s.leader = me;
      if (s.queue.length === 0) { s.phase = 'over'; s.result = settle(s); return; }
      s.cur = s.queue.shift();
    }
    s.turn = newTurn(s.players[s.cur].pos);
  }

  const r2 = x => Math.round(x * 100) / 100;

  function settle(s) {
    const N = s.players.length, X = s.entry, pot = N * X;
    const order = s.players.map((p, i) => i).sort((a, b) => s.players[b].pos - s.players[a].pos || a - b);
    const winner = order[0];
    const minPos = Math.min(...s.players.map(p => p.pos));
    const lasts = order.filter(i => s.players[i].pos === minPos && i !== winner);
    const bettor = s.bets.findIndex(h => h === winner);
    const net = s.players.map(() => -X);
    const winnerShare = r2(pot * 0.7), bettorShare = r2(pot * 0.3);
    net[winner] += winnerShare + X;           // 70% del bote + ICA completo
    if (bettor >= 0) net[bettor] += bettorShare;
    const icaEach = X / lasts.length;
    lasts.forEach(i => { net[i] -= icaEach; });
    return { order, winner, bettor, lasts, pot, winnerShare, bettorShare, icaEach: r2(icaEach), net: net.map(r2) };
  }

  // Asignación aleatoria de apuestas: nadie a sí mismo, nadie repetido (permutación sin puntos fijos).
  function randomBets(N, rng = Math.random) {
    for (;;) {
      const a = [...Array(N).keys()];
      for (let i = N - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      if (a.every((h, i) => h !== i)) return a;
    }
  }

  function validBets(bets, N) {
    if (bets.length !== N) return false;
    const seen = new Set();
    for (let i = 0; i < N; i++) {
      const h = bets[i];
      if (h == null || h < 0 || h >= N || h === i || seen.has(h)) return false;
      seen.add(h);
    }
    return true;
  }

  return { evalRoll, newGame, roll, stand, advance, chooseMode, canRoll, standBlock, settle, randomBets, validBets, target, leaderPos, TRIPLES };
})();
if (typeof module !== 'undefined') module.exports = Hipodromo;

// Motor de una partida de 4 jugadores. Es la única fuente de verdad:
// los clientes solo envían acciones y reciben el estado que les corresponde.
const R = require('./reglas');

const TIEMPO_TURNO = 60000;
const PAUSA_BOT = 1500;

const baraja = (a) => [...a].sort(() => Math.random() - 0.5);

function crearPokemon(p) {
  return { n: p[0], t: p[1], hp: p[2], max: p[2], img: R.sprite(p[3]), up: 1, vamp: 0, red: 0, upg: false };
}

// El cliente manda su equipo; aquí se valida para que no pueda inventarse Pokémon imposibles.
// Hacen falta exactamente 5 Pokémon distintos y como mucho 1 legendario o singular; si no, devuelve null.
const MAX_LEGENDARIOS = 1;
function validarEquipo(equipo) {
  if (!Array.isArray(equipo) || equipo.length !== 5) return null;
  if (equipo.filter((p) => Array.isArray(p) && p[4]).length > MAX_LEGENDARIOS) return null;
  const ok = equipo
    .filter((p) => Array.isArray(p) && typeof p[0] === 'string' && p[0].trim() && R.TABLA[p[1]] && Number.isInteger(p[3]) && p[3] > 0)
    .map((p) => [p[0].trim().slice(0, 20), p[1], Math.max(60, Math.min(300, Math.round(+p[2] || 60))), p[3]]);
  if (ok.length !== 5 || new Set(ok.map((p) => p[3])).size !== 5) return null;
  return ok;
}

class Partida {
  constructor(jugadores, { onCambio, onFin } = {}) {
    // jugadores: [{ id, nombre, equipo, bot }]
    this.P = jugadores.map((j, i) => ({
      id: j.id, i, n: j.nombre, bot: !!j.bot, conectado: !j.bot,
      money: 2, team: (validarEquipo(j.equipo) || R.POOL).map(crearPokemon),
      jk: [], out: false, sel: 0, second: true, upgN: 0, kos: 0,
      hand: [], disc: 0, ofertas: [],
    }));
    this.cur = Math.floor(Math.random() * 4);
    this.round = 1;
    this.deck = R.newDeck();
    this.log = [];
    this.terminada = false;
    this.ganador = null;
    this.onCambio = onCambio || (() => {});
    this.onFin = onFin || (() => {});
    this.timer = null;
    this.nuevaTienda();
    this.empezarTurno();
  }

  /* ---------- utilidades ---------- */
  has(p, n) { return p.jk.some((j) => j[0] === n); }
  vivos(p) { return p.team.map((x, i) => (x.hp > 0 ? i : -1)).filter((i) => i >= 0); }
  robar(n) {
    const r = [];
    while (n--) { if (!this.deck.length) this.deck = R.newDeck(); r.push(this.deck.pop()); }
    return r;
  }
  jugador(id) { return this.P.find((p) => p.id === id); }
  anotar(t) { this.log.push(t); if (this.log.length > 30) this.log.shift(); }

  /* ---------- tienda: aparece al empezar y cada 5 rondas ---------- */
  nuevaTienda() {
    this.rondaTienda = this.round;
    for (const p of this.P) {
      p.ofertas = [
        ...baraja(R.JOK).slice(0, 3).map((d) => ({ k: 'j', d })),
        ...baraja(R.UPG).slice(0, 2).map((d) => ({ k: 'u', d })),
      ];
    }
  }

  /* ---------- turnos ---------- */
  empezarTurno() {
    clearTimeout(this.timer);
    const p = this.P[this.cur];
    if (!p.team[p.sel] || p.team[p.sel].hp <= 0) p.sel = this.vivos(p)[0];
    p.disc = 2 + (this.has(p, 'Descarte extra') ? 1 : 0);
    p.hand = this.robar(7 + (this.has(p, 'Mano grande') ? 1 : 0));
    this.finTurnoEn = Date.now() + (p.bot || !p.conectado ? PAUSA_BOT : TIEMPO_TURNO);
    this.timer = setTimeout(() => this.jugarAutomatico(), this.finTurnoEn - Date.now());
    this.onCambio();
  }

  // Juega por un bot, por un jugador desconectado o cuando se acaba el tiempo del turno.
  jugarAutomatico() {
    if (this.terminada) return;
    const p = this.P[this.cur];
    const ev = R.evaluate(p.hand);
    const rivales = this.P.filter((r) => r !== p && !r.out);
    if (!ev || !rivales.length) return this.pasarTurno();
    const f = rivales[Math.floor(Math.random() * rivales.length)];
    const tj = this.vivos(f).sort((a, b) => this.calcular(p, ev, f, b).d - this.calcular(p, ev, f, a).d)[0];
    this.atacar(p, ev, f, tj, !p.bot);
    this.pasarTurno();
  }

  pasarTurno() {
    if (this.comprobarFin()) return;
    let n = this.cur;
    do {
      n = (n + 1) % 4;
      if (n === 0) this.round++;
    } while (this.P[n].out);
    this.cur = n;
    if (this.round > R.MAX_RONDAS) return this.terminar(this.desempate());
    if (this.round % 5 === 0 && this.round !== this.rondaTienda) {
      this.nuevaTienda();
      this.anotar('¡La tienda ha cambiado de stock!');
    }
    this.empezarTurno();
  }

  comprobarFin() {
    const vivos = this.P.filter((p) => !p.out);
    if (vivos.length <= 1) { this.terminar(vivos[0] || null); return true; }
    return false;
  }

  // Límite de rondas: más Pokémon vivos, luego más rivales derrotados, luego más dinero.
  desempate() {
    return [...this.P].sort((a, b) =>
      this.vivos(b).length - this.vivos(a).length || b.kos - a.kos || b.money - a.money)[0];
  }

  terminar(ganador) {
    clearTimeout(this.timer);
    this.terminada = true;
    this.ganador = ganador ? ganador.i : null;
    this.anotar(ganador ? `${ganador.n} gana la partida` : 'Partida terminada');
    this.onCambio();
    this.onFin(this);
  }

  /* ---------- daño ---------- */
  calcular(a, mano, f, tj) {
    const at = a.team[a.sel], tg = f.team[tj];
    let e = R.eff(at.t, tg.t);
    if (this.has(a, 'Ojo de tipo') && e === 0.5) e = 1;
    let d = mano.sum * mano.mult * e * at.up * (1 - tg.red);
    if (this.has(a, 'Afilado') && R.AFILADO.includes(mano.i)) d *= 1.2;
    return { d: Math.round(d), e };
  }

  golpear(atacante, f, tj, d) {
    const t = f.team[tj];
    if (t.hp <= 0) return;
    t.hp -= d;
    if (t.hp <= 0) {
      if (this.has(f, 'Segunda oportunidad') && f.second) { f.second = false; t.hp = 1; }
      else { t.hp = 0; atacante.kos++; }
    }
  }

  atacar(a, mano, f, tj, auto) {
    const at = a.team[a.sel], { d, e } = this.calcular(a, mano, f, tj);
    this.golpear(a, f, tj, d);
    if (at.vamp) at.hp = Math.min(at.max, at.hp + d * 0.1);
    if (this.has(a, 'Tormenta')) {
      this.vivos(f).filter((j) => j !== tj).forEach((j) => this.golpear(a, f, j, Math.round(d / 2)));
    }
    a.money += mano.money + (this.has(a, 'Monedero') ? 1 : 0);
    if (!this.vivos(f).length) { f.out = true; this.anotar(`${f.n} ha sido eliminado`); }
    const ef = e > 1 ? ' · ¡Muy eficaz!' : e === 0 ? ' · No tiene efecto' : e < 1 ? ' · Poco eficaz' : '';
    this.ultimo = { a: a.i, f: f.i, tj, d, mano: mano.name };
    this.anotar(`${a.n}${auto ? ' (auto)' : ''}: ${at.n} usa ${mano.name} sobre ${f.team[tj].n} (-${d})${ef}`);
  }

  /* ---------- acciones de los jugadores ---------- */
  // Cada acción devuelve un texto de error o null si se aplicó.
  accion(id, tipo, datos = {}) {
    if (this.terminada) return 'La partida ha terminado';
    const p = this.jugador(id);
    if (!p) return 'No estás en esta partida';
    const fn = this['a_' + tipo];
    if (!fn) return 'Acción desconocida';
    const err = fn.call(this, p, datos);
    if (!err) this.onCambio();
    return err;
  }

  enTurno(p) { return this.P[this.cur] === p && !p.out ? null : 'No es tu turno'; }

  cartasElegidas(p, idx) {
    if (!Array.isArray(idx) || !idx.length || idx.length > 5) return null;
    const u = [...new Set(idx)].filter((i) => Number.isInteger(i) && i >= 0 && i < p.hand.length);
    return u.length === idx.length ? u : null;
  }

  a_elegir(p, { i }) {
    if (!p.team[i] || p.team[i].hp <= 0) return 'Ese Pokémon no puede atacar';
    p.sel = i;
  }

  a_descartar(p, { cartas }) {
    const err = this.enTurno(p); if (err) return err;
    if (p.disc < 1) return 'No te quedan descartes';
    const idx = this.cartasElegidas(p, cartas);
    if (!idx) return 'Selección de cartas no válida';
    p.disc--;
    idx.forEach((i) => { p.hand[i] = this.robar(1)[0]; });
  }

  a_jugar(p, { cartas, rival, objetivo }) {
    const err = this.enTurno(p); if (err) return err;
    const idx = this.cartasElegidas(p, cartas);
    if (!idx) return 'Selección de cartas no válida';
    const f = this.P[rival];
    if (!f || f === p || f.out) return 'Rival no válido';
    if (!f.team[objetivo] || f.team[objetivo].hp <= 0) return 'Objetivo no válido';
    const mano = R.evaluate(idx.map((i) => p.hand[i]));
    this.atacar(p, mano, f, objetivo, false);
    p.hand = [];
    this.pasarTurno();
  }

  a_comprar(p, { oferta }) {
    const o = p.ofertas[oferta];
    if (!o) return 'Esa oferta ya no está';
    if (o.k !== 'j') return 'Las mejoras se aplican eligiendo un Pokémon';
    if (p.jk.length >= 5) return 'Máximo 5 comodines';
    if (p.money < o.d[2]) return 'No tienes suficiente dinero';
    p.money -= o.d[2];
    p.jk.push(o.d);
    p.ofertas.splice(oferta, 1);
  }

  a_mejorar(p, { oferta, pokemon }) {
    const o = p.ofertas[oferta], x = p.team[pokemon];
    if (!o || o.k !== 'u') return 'Esa mejora ya no está';
    if (p.upgN >= 2) return 'Solo 2 mejoras por partida';
    if (p.money < o.d[1]) return 'No tienes suficiente dinero';
    if (!x || x.hp <= 0 || x.upg) return 'Ese Pokémon no puede recibir la mejora';
    const n = o.d[0];
    p.money -= o.d[1]; p.upgN++; x.upg = true;
    if (n === 'Coraza') { x.max *= 1.25; x.hp *= 1.25; }
    if (n === 'Afinidad') x.up = 1.25;
    if (n === 'Vampirismo') x.vamp = 1;
    if (n === 'Reflejos') x.red = 0.15;
    p.ofertas.splice(oferta, 1);
  }

  a_vender(p, { comodin }) {
    const j = p.jk[comodin];
    if (!j) return 'No tienes ese comodín';
    p.jk.splice(comodin, 1);
    p.money += j[2] / 2;
  }

  /* ---------- conexión ---------- */
  setConectado(id, on) {
    const p = this.jugador(id);
    if (!p) return;
    p.conectado = on;
    this.anotar(`${p.n} se ha ${on ? 'reconectado' : 'desconectado'}`);
    // Si se va en su turno, no se hace esperar a los demás.
    if (!on && this.P[this.cur] === p && !this.terminada) {
      clearTimeout(this.timer);
      this.finTurnoEn = Date.now() + PAUSA_BOT;
      this.timer = setTimeout(() => this.jugarAutomatico(), PAUSA_BOT);
    }
    this.onCambio();
  }

  // Lo que ve cada jugador: su mano y sus ofertas, nunca las de los demás.
  estadoPara(id) {
    const yo = this.jugador(id);
    return {
      yo: yo ? yo.i : -1,
      cur: this.cur, round: this.round, deck: this.deck.length,
      finTurnoEn: this.finTurnoEn, terminada: this.terminada, ganador: this.ganador,
      log: this.log.slice(-8), ultimo: this.ultimo || null,
      jugadores: this.P.map((p) => ({
        i: p.i, n: p.n, bot: p.bot, conectado: p.conectado, money: p.money, out: p.out,
        sel: p.sel, team: p.team, jk: p.jk.map((j) => j[0]), kos: p.kos,
      })),
      mio: yo && {
        hand: yo.hand, disc: yo.disc, upgN: yo.upgN, ofertas: yo.ofertas, jk: yo.jk,
      },
    };
  }

  cerrar() { clearTimeout(this.timer); }
}

module.exports = { Partida, validarEquipo, MAX_LEGENDARIOS };

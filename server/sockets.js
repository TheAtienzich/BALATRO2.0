// Emparejamiento con socket.io. Tres formas de jugar:
//  - Contra bots: tú y 3 bots, empieza al momento.
//  - Buscar jugadores: cola pública; cuando hay 4 personas se crea la partida.
//  - Sala privada: código de 4 letras para jugar con amigos (el anfitrión puede rellenar con bots).
const crypto = require('crypto');
const { Server } = require('socket.io');
const { Partida, validarEquipo } = require('./game/partida');
const { verificar } = require('./models/auth');
const { equipoDesdeNombres } = require('./game/pokedex');

const salas = new Map();
const cola = []; // sockets buscando partida pública
// salas: // codigo -> { codigo, host, jugadores: [{id, nombre, equipo, bot, socket}], partida }
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function nuevoCodigo() {
  let c;
  do { c = Array.from({ length: 4 }, () => LETRAS[crypto.randomInt(LETRAS.length)]).join(''); } while (salas.has(c));
  return c;
}

const limpiarNombre = (n) => String(n || '').trim().slice(0, 16) || 'Jugador';

module.exports = function iniciarSockets(httpServer) {
  const io = new Server(httpServer);

  // Solo se puede jugar con la sesión iniciada: el nombre sale de la cuenta, no del cliente.
  io.use((socket, next) => {
    const datos = verificar(socket.handshake.auth && socket.handshake.auth.token);
    if (!datos) return next(new Error('sin-sesion'));
    socket.data.nombre = datos.name || String(datos.email).split('@')[0];
    next();
  });

  const vistaSala = (s) => ({
    codigo: s.codigo,
    host: s.host,
    empezada: !!s.partida,
    jugadores: s.jugadores.map((j) => ({ id: j.id, nombre: j.nombre, bot: j.bot })),
  });

  function emitirSala(s) { io.to(s.codigo).emit('sala', vistaSala(s)); }

  function emitirEstado(s) {
    if (!s.partida) return; // el constructor de Partida ya avisa antes de quedar asignada
    for (const j of s.jugadores) {
      if (j.socket) io.to(j.socket).emit('estado', s.partida.estadoPara(j.id));
    }
  }

  function nuevaSala(publica) {
    const s = { codigo: nuevoCodigo(), host: null, publica, jugadores: [], partida: null };
    salas.set(s.codigo, s);
    return s;
  }

  const bot = (n) => ({ id: crypto.randomUUID(), nombre: `Bot_${n}`, equipo: null, bot: true, socket: null });

  // Mete un socket en una sala con su equipo ya validado.
  function meter(socket, s, equipo) {
    const yo = { id: crypto.randomUUID(), nombre: limpiarNombre(socket.data.nombre), equipo, bot: false, socket: socket.id };
    s.jugadores.push(yo);
    socket.data.sala = s; socket.data.yo = yo;
    socket.join(s.codigo);
    socket.emit('identidad', { codigo: s.codigo, id: yo.id });
    return yo;
  }

  function emitirCola() { cola.forEach((x) => x.socket.emit('cola', { n: cola.length })); }
  function salirDeCola(socket) {
    const i = cola.findIndex((x) => x.socket === socket);
    if (i >= 0) { cola.splice(i, 1); emitirCola(); }
  }

  function empezar(s) {
    s.partida = new Partida(s.jugadores, {
      onCambio: () => emitirEstado(s),
      onFin: () => setTimeout(() => { s.partida && s.partida.cerrar(); salas.delete(s.codigo); }, 10 * 60 * 1000),
    });
    emitirSala(s);
    emitirEstado(s);
  }

  io.on('connection', (socket) => {
    const libre = () => !socket.data.sala && !cola.some((x) => x.socket === socket);
    // El cliente manda los nombres de sus 5 Pokémon; los datos los pone el servidor.
    async function equipoValido(nombres) {
      const eq = validarEquipo(await equipoDesdeNombres(nombres));
      if (!eq) socket.emit('aviso', 'Necesitas 5 Pokémon distintos equipados, con 1 legendario como máximo');
      return eq;
    }

    socket.on('jugar-bots', async ({ equipo } = {}) => {
      if (!libre()) return;
      const eq = await equipoValido(equipo); if (!eq || !libre() || !socket.connected) return;
      const s = nuevaSala(false);
      s.host = meter(socket, s, eq).id;
      s.jugadores.push(bot(1), bot(2), bot(3));
      empezar(s);
    });

    socket.on('buscar', async ({ equipo } = {}) => {
      if (!libre()) return;
      const intento = socket.data.busqueda = {};
      const eq = await equipoValido(equipo); if (!eq || !libre() || !socket.connected) return;
      if (socket.data.busqueda !== intento) return; // canceló mientras se cargaba el equipo
      cola.push({ socket, equipo: eq });
      if (cola.length >= 4) {
        const s = nuevaSala(true);
        cola.splice(0, 4).forEach((x) => meter(x.socket, s, x.equipo));
        emitirCola();
        empezar(s);
      } else emitirCola();
    });

    socket.on('cancelar-busqueda', () => { socket.data.busqueda = null; salirDeCola(socket); });

    socket.on('crear-sala', async ({ equipo } = {}) => {
      if (!libre()) return;
      const eq = await equipoValido(equipo); if (!eq || !libre() || !socket.connected) return;
      const s = nuevaSala(false);
      s.host = meter(socket, s, eq).id;
      emitirSala(s);
    });

    socket.on('unirse-sala', async ({ codigo, equipo } = {}) => {
      if (!libre()) return;
      const s = salas.get(String(codigo || '').toUpperCase().trim());
      const comprobar = () => {
        if (!s || s.publica || salas.get(s.codigo) !== s) return 'No existe ninguna sala con ese código';
        if (s.partida) return 'La partida ya ha empezado';
        if (s.jugadores.length >= 4) return 'La sala está llena';
      };
      let err = comprobar(); if (err) return socket.emit('aviso', err);
      const eq = await equipoValido(equipo); if (!eq || !libre() || !socket.connected) return;
      // Mientras se cargaba el equipo la sala ha podido llenarse, empezar o cerrarse.
      err = comprobar(); if (err) return socket.emit('aviso', err);
      meter(socket, s, eq);
      emitirSala(s);
    });

    // Vuelve a la misma silla tras recargar la página o perder la conexión.
    socket.on('reconectar', ({ codigo, id } = {}) => {
      const s = salas.get(codigo);
      const j = s && s.jugadores.find((x) => x.id === id && !x.bot);
      if (!j || !libre()) return socket.emit('sin-sala');
      j.socket = socket.id; socket.data.sala = s; socket.data.yo = j;
      socket.join(s.codigo);
      socket.emit('identidad', { codigo: s.codigo, id: j.id });
      emitirSala(s);
      if (s.partida) { s.partida.setConectado(j.id, true); socket.emit('estado', s.partida.estadoPara(j.id)); }
    });

    socket.on('rellenar-bots', () => {
      const s = socket.data.sala, yo = socket.data.yo;
      if (!s || s.partida || s.host !== yo.id) return;
      let n = 1;
      while (s.jugadores.length < 4) s.jugadores.push(bot(n++));
      emitirSala(s);
    });

    socket.on('empezar', () => {
      const s = socket.data.sala, yo = socket.data.yo;
      if (!s || s.partida || s.host !== yo.id) return;
      if (s.jugadores.length !== 4) return socket.emit('aviso', 'Hacen falta 4 jugadores');
      empezar(s);
    });

    socket.on('accion', ({ tipo, datos } = {}) => {
      const s = socket.data.sala;
      if (!s || !s.partida) return;
      try {
        const err = s.partida.accion(socket.data.yo.id, String(tipo), datos || {});
        if (err) socket.emit('aviso', err);
      } catch (e) {
        console.error('Error en acción', tipo, e);
        socket.emit('aviso', 'Error del servidor');
      }
    });

    socket.on('salir', () => salir());
    socket.on('disconnect', () => salir(true));

    function salir(desconexion) {
      salirDeCola(socket);
      const s = socket.data.sala, yo = socket.data.yo;
      if (!s || !yo) return;
      if (s.partida) {
        // En partida la silla se guarda para poder reconectar; mientras, juega solo.
        if (yo.socket === socket.id) { yo.socket = null; s.partida.setConectado(yo.id, false); }
        // Si en 2 minutos no vuelve nadie, se cierra para no dejarla jugando sola.
        setTimeout(() => {
          if (salas.get(s.codigo) === s && !s.jugadores.some((j) => j.socket)) { s.partida.cerrar(); salas.delete(s.codigo); }
        }, 2 * 60 * 1000);
      } else {
        s.jugadores = s.jugadores.filter((j) => j !== yo);
        if (!s.jugadores.some((j) => !j.bot)) salas.delete(s.codigo);
        else {
          if (s.host === yo.id) s.host = s.jugadores.find((j) => !j.bot).id;
          emitirSala(s);
        }
      }
      if (!desconexion) socket.leave(s.codigo);
      socket.data.sala = null; socket.data.yo = null;
    }
  });

  return io;
};

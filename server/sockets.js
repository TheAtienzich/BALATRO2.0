// Salas de 4 jugadores con socket.io. Cada sala tiene un código de 4 letras.
// El creador la empieza cuando hay 4 jugadores (o rellena con bots para probar).
const crypto = require('crypto');
const { Server } = require('socket.io');
const { Partida } = require('./game/partida');
const { verificar } = require('./models/auth');

const salas = new Map(); // codigo -> { codigo, host, jugadores: [{id, nombre, equipo, bot, socket}], partida }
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

  function empezar(s) {
    s.partida = new Partida(s.jugadores, {
      onCambio: () => emitirEstado(s),
      onFin: () => setTimeout(() => { s.partida && s.partida.cerrar(); salas.delete(s.codigo); }, 10 * 60 * 1000),
    });
    emitirSala(s);
    emitirEstado(s);
  }

  io.on('connection', (socket) => {
    let sala = null, yo = null;

    function entrar(s, nombre, equipo) {
      if (s.partida) return socket.emit('aviso', 'La partida ya ha empezado');
      if (s.jugadores.length >= 4) return socket.emit('aviso', 'La sala está llena');
      yo = { id: crypto.randomUUID(), nombre: limpiarNombre(socket.data.nombre || nombre), equipo, bot: false, socket: socket.id };
      s.jugadores.push(yo);
      sala = s;
      socket.join(s.codigo);
      socket.emit('identidad', { codigo: s.codigo, id: yo.id });
      emitirSala(s);
    }

    socket.on('crear-sala', ({ nombre, equipo } = {}) => {
      if (sala) return;
      const s = { codigo: nuevoCodigo(), host: null, jugadores: [], partida: null };
      salas.set(s.codigo, s);
      entrar(s, nombre, equipo);
      s.host = yo.id;
      emitirSala(s);
    });

    socket.on('unirse-sala', ({ codigo, nombre, equipo } = {}) => {
      if (sala) return;
      const s = salas.get(String(codigo || '').toUpperCase().trim());
      if (!s) return socket.emit('aviso', 'No existe ninguna sala con ese código');
      entrar(s, nombre, equipo);
    });

    // Vuelve a la misma silla tras recargar la página o perder la conexión.
    socket.on('reconectar', ({ codigo, id } = {}) => {
      const s = salas.get(codigo);
      const j = s && s.jugadores.find((x) => x.id === id && !x.bot);
      if (!j) return socket.emit('sin-sala');
      j.socket = socket.id; sala = s; yo = j;
      socket.join(s.codigo);
      socket.emit('identidad', { codigo: s.codigo, id: j.id });
      emitirSala(s);
      if (s.partida) { s.partida.setConectado(j.id, true); socket.emit('estado', s.partida.estadoPara(j.id)); }
    });

    socket.on('rellenar-bots', () => {
      if (!sala || sala.partida || sala.host !== yo.id) return;
      let n = 1;
      while (sala.jugadores.length < 4) {
        sala.jugadores.push({ id: crypto.randomUUID(), nombre: `Bot_${n++}`, equipo: [], bot: true, socket: null });
      }
      emitirSala(sala);
    });

    socket.on('empezar', () => {
      if (!sala || sala.partida || sala.host !== yo.id) return;
      if (sala.jugadores.length !== 4) return socket.emit('aviso', 'Hacen falta 4 jugadores');
      empezar(sala);
    });

    socket.on('accion', ({ tipo, datos } = {}) => {
      if (!sala || !sala.partida) return;
      try {
        const err = sala.partida.accion(yo.id, String(tipo), datos || {});
        if (err) socket.emit('aviso', err);
      } catch (e) {
        console.error('Error en acción', tipo, e);
        socket.emit('aviso', 'Error del servidor');
      }
    });

    socket.on('salir', () => salir());
    socket.on('disconnect', () => salir(true));

    function salir(desconexion) {
      if (!sala || !yo) return;
      const s = sala;
      if (s.partida) {
        // En partida la silla se guarda para poder reconectar; mientras, juega solo.
        if (yo.socket === socket.id) { yo.socket = null; s.partida.setConectado(yo.id, false); }
      } else {
        s.jugadores = s.jugadores.filter((j) => j !== yo);
        if (!s.jugadores.some((j) => !j.bot)) salas.delete(s.codigo);
        else {
          if (s.host === yo.id) s.host = s.jugadores.find((j) => !j.bot).id;
          emitirSala(s);
        }
      }
      if (!desconexion) socket.leave(s.codigo);
      sala = null; yo = null;
    }
  });

  return io;
};

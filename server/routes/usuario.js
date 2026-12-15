// Cuenta del jugador: perfil, equipo, marcos y tienda de Pokémon.
// Todas las rutas necesitan el token del login (cabecera Authorization: Bearer …).
const { Router } = require('express');
const mongoose = require('mongoose');
const User = require('../models/user.model');
const { verificar } = require('../models/auth');
const { obtener } = require('../game/pokedex');
const P = require('../game/progreso');

const router = Router();

router.use(async (req, res, next) => {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const datos = verificar(token);
  if (!datos) return res.status(401).json({ message: 'Inicia sesión de nuevo' });
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ message: 'Base de datos no disponible' });
  try {
    req.user = await User.cargar(datos.sub);
  } catch (e) {
    return res.status(503).json({ message: 'Base de datos no disponible' });
  }
  if (!req.user) return res.status(401).json({ message: 'La cuenta ya no existe' });
  next();
});

const err = (res, status, message) => res.status(status).json({ message });

// Lo que necesita la web para pintar perfil, armario, tienda y menú.
function vista(u) {
  const nv = P.nivel(u.xp);
  return {
    email: u.email,
    nombre: u.perfil.nombre || u.name,
    bio: u.perfil.bio,
    foto: u.perfil.foto,
    marco: u.marco,
    fichas: u.fichas,
    coleccion: u.coleccion,
    equipo: u.equipo,
    xp: u.xp,
    nivel: nv,
    xpEnNivel: u.xp - (nv - 1) * P.XP_POR_NIVEL,
    xpPorNivel: P.XP_POR_NIVEL,
    partidas: u.partidas,
    victorias: u.victorias,
    racha: u.racha,
    mejorRacha: u.mejorRacha,
    marcos: P.MARCOS.map((m) => ({ ...m, desbloqueado: m.nivel <= nv })),
  };
}

router.get('/yo', (req, res) => res.json(vista(req.user)));

router.put('/yo/perfil', async (req, res) => {
  const { nombre, bio, foto } = req.body || {};
  const u = req.user;
  if (nombre !== undefined) {
    const n = String(nombre).trim();
    if (n.length < 3 || n.length > 16) return err(res, 400, 'El nombre debe tener entre 3 y 16 caracteres');
    if (/[<>"'&]/.test(n)) return err(res, 400, 'El nombre no puede llevar < > " \' ni &');
    u.perfil.nombre = n;
  }
  if (bio !== undefined) u.perfil.bio = String(bio).slice(0, 200);
  if (foto !== undefined) {
    const f = String(foto);
    if (f && !/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(f)) return err(res, 400, 'Foto no válida');
    if (f.length > 150000) return err(res, 400, 'La foto es demasiado grande');
    u.perfil.foto = f;
  }
  await u.save();
  res.json(vista(u));
});

router.put('/yo/equipo', async (req, res) => {
  const eq = req.body && req.body.equipo;
  if (!Array.isArray(eq) || eq.length > 5 || new Set(eq).size !== eq.length) return err(res, 400, 'Equipo no válido');
  if (!eq.every((p) => req.user.coleccion.includes(p))) return err(res, 400, 'Solo puedes equipar Pokémon de tu colección');
  req.user.equipo = eq;
  await req.user.save();
  res.json(vista(req.user));
});

router.put('/yo/marco', async (req, res) => {
  const id = req.body && req.body.marco;
  if (!P.marcoDesbloqueado(id, req.user.xp)) return err(res, 400, 'Ese marco aún no está desbloqueado');
  req.user.marco = id;
  await req.user.save();
  res.json(vista(req.user));
});

// Catálogo de la tienda con datos de cada Pokémon y si ya lo tienes.
router.get('/tienda/pokemon', async (req, res) => {
  const lista = await Promise.all(P.CATALOGO.map(async (c) => {
    const p = await obtener(c.id);
    return p && { id: c.id, precio: c.precio, nombre: p[0], tipo: p[1], vida: p[2], pokeapiId: p[3], legendario: !!p[4], tuyo: req.user.coleccion.includes(c.id) };
  }));
  res.json({ fichas: req.user.fichas, pokemon: lista.filter(Boolean) });
});

router.post('/tienda/pokemon/:id', async (req, res) => {
  const c = P.CATALOGO.find((x) => x.id === req.params.id);
  const u = req.user;
  if (!c) return err(res, 404, 'Ese Pokémon no está a la venta');
  if (u.coleccion.includes(c.id)) return err(res, 409, 'Ya lo tienes en tu colección');
  if (u.fichas < c.precio) return err(res, 400, `Te faltan ${c.precio - u.fichas} fichas`);
  u.fichas -= c.precio;
  u.coleccion = [...u.coleccion, c.id];
  await u.save();
  res.json(vista(u));
});

module.exports = router;

// Cuenta del jugador: perfil, equipo, marcos y tienda de Pokémon.
// Todas las rutas necesitan el token del login (cabecera Authorization: Bearer …).
const { Router } = require('express');
const mongoose = require('mongoose');
const User = require('../models/user.model');
const Articulo = require('../models/articulo.model');
const INICIAL = require('../game/tienda-inicial');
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
    barajas: u.barajas,
    baraja: u.baraja,
    admin: u.esAdmin(),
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

router.put('/yo/baraja', async (req, res) => {
  const id = req.body && req.body.baraja;
  if (!req.user.barajas.includes(id)) return err(res, 400, 'No tienes esa baraja');
  req.user.baraja = id;
  await req.user.save();
  res.json(vista(req.user));
});

/* ---------- Tiendas ---------- */

// Añade los artículos de ejemplo que aún no existan (por tipo y nombre), así las
// novedades llegan también a bases de datos ya sembradas. Los retirados no vuelven.
let sembrado = null;
function sembrar() {
  if (!sembrado) {
    sembrado = Articulo.find({}, 'tipo nombre').lean().then((hay) => {
      const k = new Set(hay.map((a) => a.tipo + '|' + a.nombre));
      const faltan = INICIAL.filter((a) => !k.has(a.tipo + '|' + a.nombre));
      return faltan.length ? Articulo.insertMany(faltan) : null;
    }).catch((e) => { sembrado = null; throw e; });
  }
  return sembrado;
}

// Datos que ve el jugador de cada artículo: Pokémon incluidos y si ya lo tiene.
async function vistaArticulo(a, u) {
  const o = {
    id: String(a._id), tipo: a.tipo, nombre: a.nombre, descripcion: a.descripcion, etiqueta: a.etiqueta,
    precio: a.precio, precioAntes: a.precioAntes, oferta: a.precioAntes > a.precio, fichas: a.fichas,
    color: a.color, baraja: a.baraja,
  };
  if (a.pokemon.length) {
    o.pokemon = (await Promise.all(a.pokemon.map(async (id) => {
      const p = await obtener(id);
      return p && { id, nombre: p[0], tipo: p[1], vida: p[2], pokeapiId: p[3], legendario: !!p[4], tuyo: u.coleccion.includes(id) };
    }))).filter(Boolean);
    o.tuyo = o.pokemon.every((p) => p.tuyo);
  }
  if (a.tipo === 'baraja') o.tuyo = u.barajas.includes(a.baraja);
  return o;
}

// GET /api/tienda?tipo=pokemon,pack → artículos activos de esos tipos
router.get('/tienda', async (req, res) => {
  await sembrar();
  const tipos = String(req.query.tipo || 'pokemon,pack,baraja,divisas').split(',');
  const filtro = { tipo: { $in: tipos } };
  if (req.query.todos !== '1') filtro.activo = true; // el armario también necesita los retirados
  const lista = await Articulo.find(filtro).sort({ tipo: 1, precio: 1 });
  res.json({ fichas: req.user.fichas, admin: req.user.esAdmin(), articulos: await Promise.all(lista.map((a) => vistaArticulo(a, req.user))) });
});

// Tu colección completa con datos (para enseñar los gratis como "en propiedad" en la tienda).
router.get('/coleccion', async (req, res) => {
  const lista = await Promise.all(req.user.coleccion.map(async (id) => {
    const p = await obtener(id);
    return p && { id, nombre: p[0], tipo: p[1], vida: p[2], pokeapiId: p[3], legendario: !!p[4] };
  }));
  res.json(lista.filter(Boolean));
});

router.post('/tienda/:id/comprar', async (req, res) => {
  let a;
  try { a = await Articulo.findById(req.params.id); } catch (e) { a = null; }
  const u = req.user;
  if (!a || !a.activo) return err(res, 404, 'Ese artículo ya no está a la venta');

  // Monedas: no hay pasarela de pago; el administrador las recibe gratis para probar.
  if (a.tipo === 'divisas') {
    if (!u.esAdmin()) return err(res, 402, 'El pago con dinero real aún no está disponible');
    u.fichas += a.fichas;
    await u.save();
    return res.json(vista(u));
  }

  if (a.tipo === 'baraja') {
    if (u.barajas.includes(a.baraja)) return err(res, 409, 'Ya tienes esta baraja');
  } else {
    const nuevos = a.pokemon.filter((p) => !u.coleccion.includes(p));
    if (!nuevos.length) return err(res, 409, 'Ya tienes ' + (a.tipo === 'pack' ? 'todos los Pokémon del pack' : 'este Pokémon'));
  }
  if (u.fichas < a.precio) return err(res, 400, `Te faltan ${a.precio - u.fichas} fichas`);

  u.fichas -= a.precio;
  if (a.tipo === 'baraja') u.barajas = [...u.barajas, a.baraja];
  else u.coleccion = [...new Set([...u.coleccion, ...a.pokemon])];
  try {
    await u.save();
  } catch (e) {
    // Otra compra de la misma cuenta se guardó a la vez: esta no se cobra.
    if (e.name === 'VersionError') return err(res, 409, 'Había otra compra en curso. Inténtalo de nuevo.');
    throw e;
  }
  res.json(vista(u));
});

/* ---------- Administración de la tienda ---------- */

function soloAdmin(req, res, next) {
  if (!req.user.esAdmin()) return err(res, 403, 'Solo para administradores');
  next();
}

const slug = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
const num = (v) => Math.max(0, Math.round((+v || 0) * 100) / 100);

router.post('/admin/articulos', soloAdmin, async (req, res) => {
  const b = req.body || {};
  const tipo = b.tipo;
  const a = {
    tipo, nombre: String(b.nombre || '').trim().slice(0, 40), descripcion: String(b.descripcion || '').slice(0, 120),
    etiqueta: String(b.etiqueta || '').slice(0, 24), precio: num(b.precio), precioAntes: num(b.precioAntes),
  };
  if (/[<>]/.test(a.nombre + a.descripcion + a.etiqueta)) return err(res, 400, 'Los textos no pueden llevar < ni >');
  if (tipo === 'pokemon' || tipo === 'pack') {
    const ids = (Array.isArray(b.pokemon) ? b.pokemon : [b.pokemon]).map((x) => String(x || '').toLowerCase().trim()).filter(Boolean);
    if (tipo === 'pokemon' && ids.length !== 1) return err(res, 400, 'Indica un Pokémon');
    if (tipo === 'pack' && (ids.length < 2 || ids.length > 6)) return err(res, 400, 'Un pack lleva entre 2 y 6 Pokémon');
    const datos = await Promise.all(ids.map(obtener));
    const malo = ids.find((id, i) => !datos[i]);
    if (malo) return err(res, 400, `No existe el Pokémon "${malo}" en la PokéAPI`);
    a.pokemon = ids;
    if (!a.nombre) a.nombre = tipo === 'pokemon' ? datos[0][0] : datos.map((d) => d[0]).join(', ');
  } else if (tipo === 'baraja') {
    if (!/^#[0-9a-f]{6}$/i.test(b.color || '')) return err(res, 400, 'Elige un color para el reverso');
    a.color = b.color; a.baraja = slug(a.nombre) || 'baraja-' + Date.now();
  } else if (tipo === 'divisas') {
    a.fichas = Math.round(+b.fichas || 0);
    if (a.fichas < 1) return err(res, 400, 'Indica cuántas fichas da el paquete');
  } else return err(res, 400, 'Tipo de artículo no válido');
  if (!a.nombre) return err(res, 400, 'Ponle un nombre');
  const creado = await Articulo.create(a);
  res.status(201).json(await vistaArticulo(creado, req.user));
});

router.delete('/admin/articulos/:id', soloAdmin, async (req, res) => {
  try { await Articulo.findByIdAndUpdate(req.params.id, { activo: false }); } catch (e) { return err(res, 404, 'No existe'); }
  res.json({ ok: true });
});

module.exports = router;

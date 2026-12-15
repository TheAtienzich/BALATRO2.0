// Progreso del jugador: catálogo de la tienda, niveles, marcos y recompensas.
// Compartido por las rutas de la API y por el final de partida.

// Pokémon con los que empieza toda cuenta (propuesta: los 5 gratuitos).
const GRATIS = ['pikachu', 'bulbasaur', 'charmander', 'squirtle', 'meowth'];

// Pokémon a la venta en la tienda de la plataforma (precio en fichas).
const CATALOGO = [
  { id: 'eevee', precio: 400 },
  { id: 'snorlax', precio: 700 },
  { id: 'gengar', precio: 850 },
  { id: 'lucario', precio: 900 },
  { id: 'rayquaza', precio: 1500 },
  { id: 'mewtwo', precio: 1500 },
];

const FICHAS_INICIALES = 1000;
const XP_POR_NIVEL = 200;

// Recompensas al terminar una partida (solo jugadores con cuenta, no bots)
const XP_VICTORIA = 100, XP_DERROTA = 30, XP_POR_KO = 10, FICHAS_VICTORIA = 50;

// Marcos de avatar: uno nuevo cada 2 niveles.
const MARCOS = [
  { id: 'ninguno', nombre: 'Sin marco', nivel: 1, color: 'transparent' },
  { id: 'bronce', nombre: 'Bronce', nivel: 2, color: '#cd7f32' },
  { id: 'plata', nombre: 'Plata', nivel: 4, color: '#c0c7d1' },
  { id: 'oro', nombre: 'Oro', nivel: 6, color: '#f5c518' },
  { id: 'esmeralda', nombre: 'Esmeralda', nivel: 8, color: '#10b981' },
  { id: 'rubi', nombre: 'Rubí', nivel: 10, color: '#e0115f' },
  { id: 'arcoiris', nombre: 'Arcoíris', nivel: 12, color: 'conic-gradient(#e5532d,#f5c518,#4cae4f,#3b8fe8,#a855f7,#e5532d)' },
];

const nivel = (xp) => Math.floor((xp || 0) / XP_POR_NIVEL) + 1;
const marcoDesbloqueado = (id, xp) => MARCOS.some((m) => m.id === id && m.nivel <= nivel(xp));
const marco = (id) => MARCOS.find((m) => m.id === id) || MARCOS[0];

module.exports = {
  GRATIS, CATALOGO, FICHAS_INICIALES, XP_POR_NIVEL, XP_VICTORIA, XP_DERROTA, XP_POR_KO, FICHAS_VICTORIA,
  MARCOS, nivel, marcoDesbloqueado, marco,
};

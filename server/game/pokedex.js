// Datos de Pokémon para la partida: [nombre, tipo (es), vida, id PokéAPI, legendario o singular].
// El servidor los consulta a la PokéAPI y los guarda en memoria, así el cliente
// solo envía nombres y no puede inventarse tipos ni vida. Los del armario van
// también aquí como respaldo por si la PokéAPI no responde.
const R = require('./reglas');

const RESPALDO = {
  pikachu: ['Pikachu', 'Eléctrico', 70, 25],
  bulbasaur: ['Bulbasaur', 'Planta', 90, 1],
  charmander: ['Charmander', 'Fuego', 78, 4],
  squirtle: ['Squirtle', 'Agua', 88, 7],
  meowth: ['Meowth', 'Normal', 80, 52],
  gengar: ['Gengar', 'Fantasma', 120, 94],
  eevee: ['Eevee', 'Normal', 110, 133],
  snorlax: ['Snorlax', 'Normal', 300, 143],
  lucario: ['Lucario', 'Lucha', 140, 448],
  rayquaza: ['Rayquaza', 'Dragón', 210, 384, true],
  mewtwo: ['Mewtwo', 'Psíquico', 212, 150, true],
  dratini: ['Dratini', 'Dragón', 82, 147],
  dragonair: ['Dragonair', 'Dragón', 122, 148],
  dragonite: ['Dragonite', 'Dragón', 182, 149],
  articuno: ['Articuno', 'Hielo', 180, 144, true],
  zapdos: ['Zapdos', 'Eléctrico', 180, 145, true],
  moltres: ['Moltres', 'Fuego', 180, 146, true],
};

const cache = new Map(Object.entries(RESPALDO));

const limpiar = (n) => String(n || '').toLowerCase().trim().replace(/[^a-z0-9-]/g, '').slice(0, 40);

async function obtener(nombre) {
  const k = limpiar(nombre);
  if (!k) return null;
  if (cache.has(k)) return cache.get(k);
  try {
    const r = await fetch('https://pokeapi.co/api/v2/pokemon/' + k, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const d = await r.json();
    const hp = d.stats.find((s) => s.stat.name === 'hp').base_stat;
    const tipo = (R.TIPOS[d.types[0].type.name] || R.TIPOS.normal)[0];
    const sp = await fetch(d.species.url, { signal: AbortSignal.timeout(8000) }).then((x) => x.json());
    const p = [d.name.charAt(0).toUpperCase() + d.name.slice(1), tipo, Math.max(60, Math.min(300, hp * 2)), d.id,
      !!(sp.is_legendary || sp.is_mythical)];
    cache.set(k, p);
    return p;
  } catch (e) {
    return null;
  }
}

// Convierte una lista de nombres en el equipo; devuelve null si falta alguno.
async function equipoDesdeNombres(nombres) {
  if (!Array.isArray(nombres) || nombres.length !== 5) return null;
  const eq = await Promise.all(nombres.map(obtener));
  return eq.every(Boolean) ? eq : null;
}

module.exports = { obtener, equipoDesdeNombres };

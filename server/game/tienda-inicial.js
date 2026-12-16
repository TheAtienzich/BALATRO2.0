// Artículos de ejemplo con los que arranca la tienda si la base de datos está vacía.
module.exports = [
  // Pokémon sueltos (uno de ellos de oferta)
  { tipo: 'pokemon', nombre: 'Eevee', pokemon: ['eevee'], precio: 400 },
  { tipo: 'pokemon', nombre: 'Snorlax', pokemon: ['snorlax'], precio: 700 },
  { tipo: 'pokemon', nombre: 'Gengar', pokemon: ['gengar'], precio: 850 },
  { tipo: 'pokemon', nombre: 'Lucario', pokemon: ['lucario'], precio: 600, precioAntes: 900, etiqueta: 'Oferta' },
  { tipo: 'pokemon', nombre: 'Rayquaza', pokemon: ['rayquaza'], precio: 1500 },
  { tipo: 'pokemon', nombre: 'Mewtwo', pokemon: ['mewtwo'], precio: 1500 },
  // Packs de tres
  { tipo: 'pack', nombre: 'Línea evolutiva de Dratini', descripcion: 'Dratini, Dragonair y Dragonite', pokemon: ['dratini', 'dragonair', 'dragonite'], precio: 1200, precioAntes: 1500, etiqueta: 'Evoluciones' },
  { tipo: 'pack', nombre: 'Aves legendarias', descripcion: 'Articuno, Zapdos y Moltres', pokemon: ['articuno', 'zapdos', 'moltres'], precio: 3000, etiqueta: 'Legendarios' },
  // Barajas
  { tipo: 'baraja', nombre: 'Baraja azul', descripcion: 'Reverso de cartas azul cobalto clásico.', baraja: 'azul', color: '#2563eb', precio: 250 },
  { tipo: 'baraja', nombre: 'Baraja dorada', descripcion: 'Reverso dorado para los grandes apostadores.', baraja: 'dorada', color: '#d4a017', precio: 600, etiqueta: 'Especial' },
  // Barajas estilo Pokémon (el dibujo está en src/css/reversos.css)
  { tipo: 'baraja', nombre: 'Baraja Poké Ball', descripcion: 'Reverso con la Poké Ball clásica.', baraja: 'pokeball', color: '#e3350d', precio: 450, etiqueta: 'Pokémon' },
  { tipo: 'baraja', nombre: 'Baraja Superball', descripcion: 'Reverso con la Superball azul.', baraja: 'superball', color: '#2a6fdb', precio: 500, etiqueta: 'Pokémon' },
  { tipo: 'baraja', nombre: 'Baraja Ultra Ball', descripcion: 'Reverso con la Ultra Ball negra y dorada.', baraja: 'ultraball', color: '#262626', precio: 550, etiqueta: 'Pokémon' },
  { tipo: 'baraja', nombre: 'Energía Fuego', descripcion: 'Reverso de energía de tipo Fuego.', baraja: 'energia-fuego', color: '#e8541c', precio: 400, etiqueta: 'Energía' },
  { tipo: 'baraja', nombre: 'Energía Agua', descripcion: 'Reverso de energía de tipo Agua.', baraja: 'energia-agua', color: '#2a8bd8', precio: 400, etiqueta: 'Energía' },
  { tipo: 'baraja', nombre: 'Energía Planta', descripcion: 'Reverso de energía de tipo Planta.', baraja: 'energia-planta', color: '#3fa34d', precio: 400, etiqueta: 'Energía' },
  { tipo: 'baraja', nombre: 'Energía Eléctrica', descripcion: 'Reverso de energía de tipo Eléctrico.', baraja: 'energia-electrica', color: '#e8b90f', precio: 400, etiqueta: 'Energía' },
  { tipo: 'baraja', nombre: 'Energía Psíquica', descripcion: 'Reverso de energía de tipo Psíquico.', baraja: 'energia-psiquica', color: '#9b4fc4', precio: 400, etiqueta: 'Energía' },
  { tipo: 'baraja', nombre: 'Energía Lucha', descripcion: 'Reverso de energía de tipo Lucha.', baraja: 'energia-lucha', color: '#b5562b', precio: 400, etiqueta: 'Energía' },
  // Paquetes de monedas (precio en euros)
  { tipo: 'divisas', nombre: '500 fichas', descripcion: 'Ideal para empezar.', fichas: 500, precio: 2.99, etiqueta: 'Básico' },
  { tipo: 'divisas', nombre: '1.650 fichas', descripcion: '+150 fichas de bonificación incluidas.', fichas: 1650, precio: 7.99, etiqueta: 'Más popular' },
  { tipo: 'divisas', nombre: '5.000 fichas', descripcion: 'Para desbloquear todo lo raro.', fichas: 5000, precio: 19.99, etiqueta: 'Gran apostador' },
];

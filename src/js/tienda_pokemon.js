// Tienda de Pokémon: catálogo del servidor y compra con fichas.
(function () {
  var grid = document.getElementById('pokemon-catalog');
  var arte = function (id) { return 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/' + id + '.png'; };

  function tarjeta(p, fichas) {
    var el = document.createElement('article');
    el.className = 'item-card' + (p.tuyo ? ' comprado' : '');
    var falta = p.precio - fichas;
    el.innerHTML =
      '<span class="item-badge"' + (p.tuyo ? ' style="color:#10b981"' : '') + '>' +
        (p.tuyo ? '✓ En propiedad' : '#' + String(p.pokeapiId).padStart(3, '0') + ' • ' + p.tipo + (p.legendario ? ' • Legendario' : '')) + '</span>' +
      '<div class="pokemon-img-box"><img src="' + arte(p.pokeapiId) + '" alt="' + p.nombre + '"></div>' +
      '<h3 class="item-name">' + p.nombre + '</h3>' +
      '<span class="item-price"' + (p.tuyo ? ' style="color:#10b981"' : '') + '>' + (p.tuyo ? 'OBTENIDO' : '🪙 ' + p.precio.toLocaleString('es-ES') + ' fichas') + '</span>' +
      (p.tuyo
        ? '<a href="armario_pokemon.html" class="btn btn-comprado" style="font-size:.8rem">Ver en el armario</a>'
        : '<button class="btn btn-primary" style="font-size:.8rem"' + (falta > 0 ? ' disabled title="Te faltan ' + falta + ' fichas"' : '') + '>' + (falta > 0 ? 'Faltan ' + falta + ' fichas' : 'Comprar') + '</button>');
    var b = el.querySelector('button');
    if (b) b.addEventListener('click', function () { comprar(p, b); });
    return el;
  }

  async function comprar(p, boton) {
    if (!confirm('¿Comprar ' + p.nombre + ' por ' + p.precio + ' fichas?')) return;
    boton.disabled = true;
    try {
      var u = await Cuenta.api('POST', '/tienda/pokemon/' + p.id);
      Cuenta.pintarFichas(u.fichas);
      alert('¡' + p.nombre + ' ya está en tu armario!');
      cargar();
    } catch (e) {
      alert(e.message);
      boton.disabled = false;
    }
  }

  async function cargar() {
    try {
      var d = await Cuenta.api('GET', '/tienda/pokemon');
      Cuenta.pintarFichas(d.fichas);
      grid.innerHTML = '';
      d.pokemon.forEach(function (p) { grid.appendChild(tarjeta(p, d.fichas)); });
    } catch (e) {
      grid.innerHTML = '<p class="lobby-message">No se pudo cargar la tienda: ' + e.message + '</p>';
    }
  }

  cargar();
})();

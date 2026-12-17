// Tiendas de la plataforma (Pokémon, barajas y monedas). La página indica cuál es con
// <main data-tienda="pokemon|barajas|divisas">. Necesita sesion.js y cuenta.js.
(function () {
  var TIENDA = document.querySelector('main').dataset.tienda;
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var arte = function (id) { return 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/' + id + '.png'; };
  var sprite = function (id) { return 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/' + id + '.png'; };
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return Number(n).toLocaleString('es-ES'); };

  var D = { articulos: [], fichas: 0, admin: false, coleccion: [] };

  /* ---------- tarjetas ---------- */
  function precioHTML(a) {
    if (a.tuyo) return '<span class="item-price" style="color:#10b981">OBTENIDO</span>';
    if (a.tipo === 'divisas') return '<span class="item-price">' + a.precio.toFixed(2).replace('.', ',') + ' €</span>';
    return '<span class="item-price">' + (a.oferta ? '<s class="precio-antes">' + fmt(a.precioAntes) + '</s> ' : '') + '🪙 ' + fmt(a.precio) + ' fichas</span>';
  }

  function botonHTML(a) {
    if (a.tuyo) {
      var dest = a.tipo === 'baraja' ? 'armario_barajas.html' : 'armario_pokemon.html';
      return '<a href="' + dest + '" class="btn btn-comprado" style="font-size:.8rem">Ya en el armario</a>';
    }
    if (a.tipo === 'divisas') return '<button class="btn btn-primary" data-comprar="' + a.id + '">' + (D.admin ? 'Obtener gratis (admin)' : 'Comprar paquete') + '</button>';
    var falta = a.precio - D.fichas;
    return '<button class="btn btn-primary" data-comprar="' + a.id + '"' + (falta > 0 ? ' disabled' : '') + '>' + (falta > 0 ? 'Faltan ' + fmt(falta) + ' fichas' : 'Comprar') + '</button>';
  }

  function imagenHTML(a) {
    if (a.tipo === 'baraja') return '<div class="deck-card-preview" data-rev="' + esc(a.baraja) + '" style="background:' + esc(a.color) + '"></div>';
    if (a.tipo === 'divisas') return '<div style="font-size:3rem;margin:15px 0">' + (a.fichas >= 5000 ? '💎' : a.fichas >= 1500 ? '💰' : '🪙') + '</div>';
    if (a.tipo === 'pack') return '<div class="pack-imgs">' + a.pokemon.map(function (p) { return '<img src="' + sprite(p.pokeapiId) + '" alt="' + esc(p.nombre) + '" title="' + esc(p.nombre) + (p.tuyo ? ' (ya lo tienes)' : '') + '"' + (p.tuyo ? ' class="ya"' : '') + '>'; }).join('') + '</div>';
    var p = a.pokemon[0];
    return '<div class="pokemon-img-box"><img src="' + arte(p.pokeapiId) + '" alt="' + esc(p.nombre) + '"></div>';
  }

  function etiquetaHTML(a) {
    if (a.tuyo) return '<span class="item-badge" style="color:#10b981">✓ En propiedad</span>';
    var t = a.etiqueta;
    if (!t && a.pokemon && a.tipo === 'pokemon') { var p = a.pokemon[0]; t = '#' + String(p.pokeapiId).padStart(3, '0') + ' • ' + p.tipo + (p.legendario ? ' • Legendario' : ''); }
    if (a.oferta) t = (t ? t + ' • ' : '') + '-' + Math.round(100 - 100 * a.precio / a.precioAntes) + '%';
    return '<span class="item-badge">' + esc(t || ' ') + '</span>';
  }

  function tarjeta(a) {
    var el = document.createElement('article');
    el.className = 'item-card' + (a.tuyo ? ' comprado' : '') + (a.oferta ? ' en-oferta' : '');
    var desc = a.descripcion || (a.tipo === 'pack' ? a.pokemon.map(function (p) { return p.nombre; }).join(', ') : '');
    if (a.tipo === 'divisas') desc = '+' + fmt(a.fichas) + ' fichas' + (a.descripcion ? ' · ' + a.descripcion : '');
    el.innerHTML = etiquetaHTML(a) + imagenHTML(a) +
      '<h3 class="item-name">' + esc(a.nombre) + '</h3>' +
      (desc ? '<p class="lobby-message" style="margin-bottom:10px;font-size:.75rem">' + esc(desc) + '</p>' : '') +
      precioHTML(a) + botonHTML(a) +
      (D.admin && a.id ? '<button class="btn btn-outline btn-retirar" data-retirar="' + a.id + '">Retirar (admin)</button>' : '');
    return el;
  }

  // Pokémon que ya tienes pero que no están a la venta (p. ej. los 5 gratis)
  function tarjetaPropia(p) {
    return tarjeta({ tipo: 'pokemon', nombre: p.nombre, tuyo: true, pokemon: [p], precio: 0 });
  }

  function pintar(cont, lista, vacio) {
    cont.innerHTML = '';
    if (!lista.length) { cont.innerHTML = '<p class="lobby-message">' + vacio + '</p>'; return; }
    lista.forEach(function (a) { cont.appendChild(tarjeta(a)); });
  }

  /* ---------- tienda de Pokémon ---------- */
  function pintarPokemon() {
    var arts = D.articulos;
    pintar($('sec-ofertas'), arts.filter(function (a) { return a.oferta; }), 'Hoy no hay ofertas.');
    pintar($('sec-packs'), arts.filter(function (a) { return a.tipo === 'pack'; }), 'Hoy no hay packs.');
    filtrar();
  }

  function filtrar() {
    var q = $('buscar-pokemon').value.trim().toLowerCase();
    var sueltos = D.articulos.filter(function (a) { return a.tipo === 'pokemon'; });
    var aLaVenta = sueltos.map(function (a) { return a.pokemon[0].id; });
    var propios = D.coleccion.filter(function (p) { return aLaVenta.indexOf(p.id) === -1; });
    var cumple = function (nombre) { return !q || nombre.toLowerCase().indexOf(q) !== -1; };

    var cont = $('sec-pokemon');
    cont.innerHTML = '';
    sueltos.filter(function (a) { return cumple(a.nombre) || cumple(a.pokemon[0].id); }).forEach(function (a) { cont.appendChild(tarjeta(a)); });
    propios.filter(function (p) { return cumple(p.nombre); }).forEach(function (p) { cont.appendChild(tarjetaPropia(p)); });

    var aviso = $('buscar-aviso');
    var enPack = q && D.articulos.some(function (a) { return a.tipo === 'pack' && a.pokemon.some(function (p) { return cumple(p.nombre); }); });
    if (q && !cont.children.length) {
      aviso.hidden = false;
      aviso.textContent = enPack
        ? '"' + q + '" no se vende suelto hoy, pero lo tienes en uno de los packs de arriba.'
        : 'Hoy no se vende ningún Pokémon llamado "' + q + '". ¡Vuelve otro día!';
    } else aviso.hidden = true;
  }

  /* ---------- carga y acciones ---------- */
  var TIPOS = { pokemon: 'pokemon,pack', barajas: 'baraja', divisas: 'divisas' }[TIENDA];

  async function cargar() {
    try {
      var r = await Promise.all([Cuenta.api('GET', '/tienda?tipo=' + TIPOS), TIENDA === 'pokemon' ? Cuenta.api('GET', '/coleccion') : null]);
      D.articulos = r[0].articulos; D.fichas = r[0].fichas; D.admin = r[0].admin; D.coleccion = r[1] || [];
      Cuenta.pintarFichas(D.fichas);
      document.body.classList.toggle('es-admin', D.admin);
      if (TIENDA === 'pokemon') pintarPokemon();
      if (TIENDA === 'barajas') {
        var roja = { tipo: 'baraja', baraja: 'roja', nombre: 'Baraja roja', descripcion: 'El reverso tradicional rojo de la casa.', color: '#c8272d', tuyo: true, precio: 0 };
        pintar($('sec-barajas'), [roja].concat(D.articulos), '');
      }
      if (TIENDA === 'divisas') pintar($('sec-divisas'), D.articulos, 'No hay paquetes a la venta.');
    } catch (e) {
      document.querySelectorAll('.shop-grid').forEach(function (g) { g.innerHTML = '<p class="lobby-message">No se pudo cargar la tienda: ' + esc(e.message) + '</p>'; });
    }
  }

  document.addEventListener('click', async function (e) {
    var b = e.target.closest('[data-comprar]');
    if (b) {
      var a = D.articulos.find(function (x) { return x.id === b.dataset.comprar; });
      var pregunta = a.tipo === 'divisas'
        ? (D.admin ? '¿Añadir ' + fmt(a.fichas) + ' fichas gratis (admin)?' : '¿Comprar ' + a.nombre + ' por ' + a.precio.toFixed(2) + ' €?')
        : '¿Comprar ' + a.nombre + ' por ' + fmt(a.precio) + ' fichas?';
      if (!confirm(pregunta)) return;
      b.disabled = true;
      try {
        var u = await Cuenta.api('POST', '/tienda/' + a.id + '/comprar');
        Cuenta.pintarFichas(u.fichas);
        alert(a.tipo === 'divisas' ? '¡+' + fmt(a.fichas) + ' fichas!' : '¡' + a.nombre + ' ya está en tu armario!');
        cargar();
      } catch (err) { alert(err.message); b.disabled = false; }
      return;
    }
    var r = e.target.closest('[data-retirar]');
    if (r && confirm('¿Retirar este artículo de la tienda?')) {
      try { await Cuenta.api('DELETE', '/admin/articulos/' + r.dataset.retirar); cargar(); } catch (err) { alert(err.message); }
    }
  });

  var form = $('form-admin');
  if (form) form.addEventListener('submit', async function (e) {
    e.preventDefault();
    var d = Object.fromEntries(new FormData(form));
    if (d.pokemon !== undefined) d.pokemon = d.pokemon.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    if (d.tipo === 'pokemon' && d.pokemon.length > 1) d.tipo = 'pack';
    try {
      await Cuenta.api('POST', '/admin/articulos', d);
      form.reset();
      location.hash = '#';
      cargar();
    } catch (err) { alert(err.message); }
  });

  if (TIENDA === 'pokemon') $('buscar-pokemon').addEventListener('input', filtrar);
  cargar();
})();

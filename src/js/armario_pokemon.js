// Armario de Pokémon: muestra tu colección (del servidor) y guarda el equipo de 5.
// El equipo también se copia en localStorage ('balatro-equipo-pokemon') para la sala de juego.
(function () {
  var STORAGE_KEY = 'balatro-equipo-pokemon';
  var MAX_EQUIPO = 5;
  var grid = document.getElementById('armario-grid');
  var contador = document.getElementById('equipo-contador');
  var equipo = [], datos = {};

  function copiarLocal() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(equipo)); } catch (e) {}
  }

  function pintar(coleccion) {
    grid.innerHTML = '';
    var legendarios = equipo.filter(function (id) { return datos[id] && datos[id][4]; }).length;
    coleccion.forEach(function (id) {
      var p = datos[id];
      if (!p) return;
      var en = equipo.indexOf(id) !== -1;
      var el = document.createElement('article');
      el.className = 'item-card' + (en ? ' equipado' : '');
      el.dataset.pokemon = id;
      if (en) el.style.borderColor = 'var(--accent-yellow)';
      el.innerHTML =
        '<span class="item-badge"' + (en ? ' style="color:#10b981"' : '') + '>' + (en ? '✓ En equipo' : 'En tu colección') + '</span>' +
        '<div class="pokemon-img-box" style="margin:15px auto"><img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/' + p[3] + '.png" alt="' + p[0] + '"></div>' +
        '<h3 class="item-name">' + p[0] + '</h3>' +
        '<p class="lobby-message" style="margin-bottom:10px;font-size:.75rem">' + p[1] + ' · ' + p[2] + ' PS' + (p[4] ? ' · Legendario' : '') + '</p>' +
        '<button type="button" class="btn ' + (en ? 'btn-secondary' : 'btn-primary') + '" style="font-size:.8rem">' + (en ? 'Desequipar' : 'Equipar') + '</button>';
      el.querySelector('button').addEventListener('click', function () { alternar(id, coleccion); });
      grid.appendChild(el);
    });
    contador.textContent = equipo.length + ' / ' + MAX_EQUIPO + ' equipados' + (legendarios > 1 ? ' · máx. 1 legendario' : '');
  }

  async function alternar(id, coleccion) {
    var nuevo = equipo.slice();
    var i = nuevo.indexOf(id);
    if (i !== -1) nuevo.splice(i, 1);
    else {
      if (nuevo.length >= MAX_EQUIPO) return alert('Solo puedes equipar ' + MAX_EQUIPO + ' Pokémon. Desequipa uno antes.');
      if (datos[id][4] && nuevo.some(function (x) { return datos[x] && datos[x][4]; })) {
        return alert('Solo puedes llevar 1 Pokémon legendario o singular en el equipo.');
      }
      nuevo.push(id);
    }
    try {
      var u = await Cuenta.api('PUT', '/yo/equipo', { equipo: nuevo });
      equipo = u.equipo;
      copiarLocal();
      pintar(coleccion);
    } catch (e) { alert(e.message); }
  }

  async function iniciar() {
    try {
      var u = await Cuenta.yo();
      equipo = u.equipo.slice();
      copiarLocal();
      await Promise.all(u.coleccion.map(function (id) {
        return fetch('/api/pokemon/' + id).then(function (r) { return r.ok ? r.json() : null; }).then(function (p) { if (p) datos[id] = p; });
      }));
      pintar(u.coleccion);
    } catch (e) {
      grid.innerHTML = '<p class="lobby-message">No se pudo cargar tu colección: ' + e.message + '</p>';
    }
  }

  iniciar();
})();

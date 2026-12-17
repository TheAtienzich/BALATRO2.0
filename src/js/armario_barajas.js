// Armario de barajas: tus barajas (del servidor) y cuál está equipada.
// La equipada también se copia en localStorage ('balatro-baraja-equipada').
(function () {
  var grid = document.getElementById('armario-barajas');
  var ROJA = { baraja: 'roja', nombre: 'Baraja roja', color: '#c8272d', descripcion: 'Reverso clásico · 52 cartas' };
  var esc = function (t) { return String(t || '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  function pintar(u, info) {
    try { localStorage.setItem('balatro-baraja-equipada', u.baraja); } catch (e) {}
    grid.innerHTML = '';
    u.barajas.forEach(function (id) {
      var b = info[id] || { baraja: id, nombre: 'Baraja ' + id, color: '#555' };
      var en = u.baraja === id;
      var el = document.createElement('article');
      el.className = 'item-card';
      if (en) el.style.borderColor = 'var(--accent-yellow)';
      el.innerHTML =
        '<span class="item-badge"' + (en ? ' style="color:#10b981"' : '') + '>' + (en ? '✓ Equipada' : 'En tu colección') + '</span>' +
        '<div class="deck-card-preview" data-rev="' + esc(id) + '" style="margin:15px 0;background:' + esc(b.color) + '"></div>' +
        '<h3 class="item-name">' + esc(b.nombre) + '</h3>' +
        '<p class="lobby-message" style="margin-bottom:10px;font-size:.75rem">' + esc(b.descripcion || 'Reverso · 52 cartas') + '</p>' +
        '<button class="btn btn-secondary" style="font-size:.8rem"' + (en ? ' disabled' : '') + '>' + (en ? 'En uso' : 'Equipar') + '</button>';
      if (!en) el.querySelector('button').addEventListener('click', async function () {
        try { pintar(await Cuenta.api('PUT', '/yo/baraja', { baraja: id }), info); } catch (e) { alert(e.message); }
      });
      grid.appendChild(el);
    });
  }

  Promise.all([Cuenta.yo(), Cuenta.api('GET', '/tienda?tipo=baraja&todos=1')]).then(function (r) {
    var info = { roja: ROJA };
    r[1].articulos.forEach(function (a) { info[a.baraja] = a; });
    pintar(r[0], info);
  }).catch(function (e) { grid.innerHTML = '<p class="lobby-message">No se pudieron cargar tus barajas: ' + esc(e.message) + '</p>'; });
})();

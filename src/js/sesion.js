// Protege las páginas que requieren haber iniciado sesión en index.html.
// Si no hay token o ha caducado, vuelve al login. Expone window.Sesion = { token, nombre, email }.
(function () {
  var INICIO = '/index.html';
  var token = localStorage.getItem('token');
  var datos = null;
  try {
    var b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    datos = JSON.parse(decodeURIComponent(escape(atob(b64))));
  } catch (e) { datos = null; }

  if (!datos || (datos.exp && datos.exp * 1000 < Date.now())) {
    localStorage.removeItem('token');
    location.replace(INICIO);
    return;
  }

  window.Sesion = {
    token: token,
    email: datos.email,
    nombre: datos.name || String(datos.email).split('@')[0],
    salir: function () { localStorage.removeItem('token'); location.href = INICIO; }
  };

  document.addEventListener('click', function (e) {
    var b = e.target.closest('.btn-logout');
    if (b) { e.preventDefault(); window.Sesion.salir(); }
  });
})();

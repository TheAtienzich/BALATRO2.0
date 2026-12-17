// Acceso a la cuenta del jugador en el servidor (necesita sesion.js antes).
// Cuenta.api('GET', '/yo') devuelve el JSON o lanza un Error con el mensaje del servidor.
// Además pinta el saldo en cualquier elemento con id="user-fichas".
(function () {
  async function api(metodo, ruta, cuerpo) {
    var res = await fetch('/api' + ruta, {
      method: metodo,
      headers: Object.assign({ Authorization: 'Bearer ' + Sesion.token }, cuerpo ? { 'Content-Type': 'application/json' } : {}),
      body: cuerpo ? JSON.stringify(cuerpo) : undefined
    });
    var datos = await res.json().catch(function () { return {}; });
    if (res.status === 401) { Sesion.salir(); throw new Error(datos.message || 'Sesión caducada'); }
    if (!res.ok) throw new Error(datos.message || ('Error ' + res.status));
    return datos;
  }

  function pintarFichas(n) {
    document.querySelectorAll('#user-fichas, .user-fichas').forEach(function (el) {
      el.textContent = Number(n).toLocaleString('es-ES');
    });
  }

  var yoPromesa = null;
  function yo(recargar) {
    if (!yoPromesa || recargar) {
      yoPromesa = api('GET', '/yo').then(function (u) { pintarFichas(u.fichas); return u; });
      yoPromesa.catch(function () { yoPromesa = null; });
    }
    return yoPromesa;
  }

  // Avatar con marco: <span class="avatar" style="--marco:…"><img></span>
  function avatarHTML(foto, marcoColor, tam) {
    var t = tam || 40;
    var img = foto ? '<img src="' + foto + '" alt="">' : '<b>?</b>';
    return '<span class="avatar" style="--marco:' + (marcoColor || 'transparent') + ';--tam:' + t + 'px">' + img + '</span>';
  }

  window.Cuenta = { api: api, yo: yo, pintarFichas: pintarFichas, avatarHTML: avatarHTML };
  document.addEventListener('DOMContentLoaded', function () {
    if (document.getElementById('user-fichas')) yo().catch(function () {});
  });
})();

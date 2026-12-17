// Perfil: avatar, nombre, biografía, nivel, racha y marco.
// Todo se guarda en la cuenta del servidor, así que también se ve en la partida.

// Foto preestablecida (carta de as de picas dibujada en SVG)
var FOTO_PRESET = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
    '<circle cx="60" cy="60" r="58" fill="#1e3a6e" stroke="#3b5fb0" stroke-width="3"/>' +
    '<circle cx="60" cy="60" r="50" fill="none" stroke="#2e4a8a" stroke-width="1" stroke-dasharray="2 3"/>' +
    '<rect x="36" y="32" width="48" height="66" rx="5" fill="#f5f1e6" stroke="#2a2a2a" stroke-width="1.5"/>' +
    '<path d="M46 26 L50 16 L56 23 L60 13 L64 23 L70 16 L74 26 Z" fill="#c8272d"/>' +
    '<text x="41" y="46" font-size="10" font-weight="700" fill="#1b1b1b" font-family="Georgia, serif">A</text>' +
    '<path d="M60 52 C52 60 42 64 44 72 C46 79 54 78 58 74 L56 86 L64 86 L62 74 C66 78 74 79 76 72 C78 64 68 60 60 52 Z" fill="#1b1b1b"/>' +
    '<text x="79" y="92" font-size="10" font-weight="700" fill="#1b1b1b" font-family="Georgia, serif" transform="rotate(180 79 88)">A</text>' +
    '</svg>';

var PRESET_SRC = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(FOTO_PRESET);
var MAX_BYTES = 5 * 1024 * 1024;
var TAMANO_AVATAR = 120;

var $id = function (id) { return document.getElementById(id); };
var fotoImg = $id('pf-avatar-img'), fotoBtn = $id('pf-btn-foto'), fotoInput = $id('pf-file');
var nombreInput = $id('pf-nombre'), bio = $id('pf-bio'), contador = $id('pf-contador');
var aviso = $id('pf-aviso'), editar = $id('pf-editar');

var guardado = { nombre: '', bio: '' };

// ---------- Pintar datos de la cuenta ----------

function pintarMarco(u) {
  var m = u.marcos.find(function (x) { return x.id === u.marco; });
  var caja = fotoImg.parentElement;
  caja.classList.toggle('con-marco', !!m && m.id !== 'ninguno');
  caja.style.setProperty('--marco', m ? m.color : 'transparent');
}

function pintar(u) {
  fotoImg.src = u.foto || PRESET_SRC;
  nombreInput.value = u.nombre;
  bio.value = u.bio || '';
  guardado = { nombre: nombreInput.value, bio: bio.value };
  actualizarContador(); actualizarAviso();

  $id('pf-nivel').textContent = 'Nivel ' + u.nivel;
  $id('pf-barra').style.width = (100 * u.xpEnNivel / u.xpPorNivel) + '%';
  $id('pf-xp').textContent = u.xpEnNivel + ' / ' + u.xpPorNivel + ' XP';
  $id('pf-racha').textContent = u.racha;
  $id('pf-mejor').textContent = u.mejorRacha;
  $id('pf-victorias').textContent = u.victorias;
  $id('pf-partidas').textContent = u.partidas;

  var caja = $id('pf-marcos');
  caja.innerHTML = '';
  u.marcos.forEach(function (m) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'pf-marco' + (m.id === u.marco ? ' activo' : '');
    b.disabled = !m.desbloqueado;
    b.title = m.desbloqueado ? m.nombre : 'Se desbloquea en el nivel ' + m.nivel;
    b.innerHTML = Cuenta.avatarHTML(u.foto || PRESET_SRC, m.color, 48) + '<span>' + m.nombre + (m.desbloqueado ? '' : ' · Nv ' + m.nivel) + '</span>';
    b.addEventListener('click', function () { cambiarMarco(m.id); });
    caja.appendChild(b);
  });
  pintarMarco(u);
}

async function cambiarMarco(id) {
  try { pintar(await Cuenta.api('PUT', '/yo/marco', { marco: id })); } catch (e) { alert(e.message); }
}

// ---------- Foto ----------

// Reduce la imagen a 120x120 y la devuelve en base64 (JPEG, para ocupar poco)
function comprimirImagen(src, callback) {
  var img = new Image();
  img.onload = function () {
    var canvas = document.createElement('canvas');
    canvas.width = TAMANO_AVATAR; canvas.height = TAMANO_AVATAR;
    var ctx = canvas.getContext('2d');
    var lado = Math.min(img.width, img.height);
    ctx.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, TAMANO_AVATAR, TAMANO_AVATAR);
    callback(canvas.toDataURL('image/jpeg', 0.85));
  };
  img.src = src;
}

fotoBtn.addEventListener('click', function () { fotoInput.click(); });

fotoInput.addEventListener('change', function () {
  var archivo = fotoInput.files[0];
  fotoInput.value = '';
  if (!archivo) return;
  if (archivo.type !== 'image/jpeg' && archivo.type !== 'image/png') return alert('Solo se permiten imágenes JPG o PNG.');
  if (archivo.size > MAX_BYTES) return alert('La imagen supera el máximo de 5 MB.');
  var lector = new FileReader();
  lector.onload = function (e) {
    comprimirImagen(e.target.result, async function (miniatura) {
      try { pintar(await Cuenta.api('PUT', '/yo/perfil', { foto: miniatura })); }
      catch (err) { alert(err.message); }
    });
  };
  lector.readAsDataURL(archivo);
});

// ---------- Nombre y biografía ----------

function actualizarContador() { contador.textContent = bio.value.length + ' / ' + bio.maxLength; }
function hayCambios() { return nombreInput.value !== guardado.nombre || bio.value !== guardado.bio; }
function actualizarAviso() { aviso.hidden = !hayCambios(); }

editar.addEventListener('click', function () {
  if (nombreInput.hasAttribute('readonly')) {
    nombreInput.removeAttribute('readonly'); nombreInput.focus(); editar.textContent = 'Listo';
  } else {
    nombreInput.setAttribute('readonly', ''); editar.textContent = 'Editar';
  }
});
bio.addEventListener('input', function () { actualizarContador(); actualizarAviso(); });
nombreInput.addEventListener('input', actualizarAviso);

$id('pf-cancelar').addEventListener('click', function () {
  nombreInput.value = guardado.nombre; bio.value = guardado.bio;
  nombreInput.setAttribute('readonly', ''); editar.textContent = 'Editar';
  actualizarContador(); actualizarAviso();
});

// Se llama desde el onsubmit del formulario en perfil.html
async function guardar() {
  try {
    pintar(await Cuenta.api('PUT', '/yo/perfil', { nombre: nombreInput.value, bio: bio.value }));
    nombreInput.setAttribute('readonly', ''); editar.textContent = 'Editar';
  } catch (e) { alert(e.message); }
}

Cuenta.yo().then(pintar).catch(function (e) { alert('No se pudo cargar tu perfil: ' + e.message); });

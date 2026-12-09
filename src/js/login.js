// Inicio de sesión: valida las credenciales contra la API.
// Sin conexión con el servidor, no deja entrar.

document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('#login-form');
  if (!form) return;

  const aviso = document.getElementById('server-status');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;

    let res;
    try {
      res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
    } catch (err) {
      // No hay servidor: no se deja entrar
      if (aviso) aviso.style.display = 'block';
      alert('No hay conexión con el servidor.');
      return;
    }

    if (aviso) aviso.style.display = 'none';

    const data = await res.json().catch(() => ({}));

    if (res.ok && data.accessToken) {
      localStorage.setItem('token', data.accessToken);
      window.location.href = '/src/pages/menu.html';
      return;
    }

    if (res.status === 401) {
      alert(data.message || 'Credenciales incorrectas');
    } else {
      // Respuesta inesperada (por ejemplo 404 o 500): tampoco se deja entrar
      alert('Error del servidor (' + res.status + ')');
    }
  });
});
// Registro: crea la cuenta en la API y vuelve al login.
document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('#registro-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = form.elements.name.value.trim();
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;
    if (password !== form.elements.password2.value) return alert('Las contraseñas no coinciden');

    let res;
    try {
      res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      });
    } catch (err) {
      return alert('No hay conexión con el servidor.');
    }
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      alert('Cuenta creada. Ya puedes iniciar sesión.');
      location.href = '/index.html';
    } else {
      alert(data.message || 'No se pudo crear la cuenta (' + res.status + ')');
    }
  });
});

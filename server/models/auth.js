const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('./user.model');

// Sin JWT_SECRET en el entorno se genera uno aleatorio al arrancar (las sesiones caducan al reiniciar).
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

async function login(email, password) {
  const user = await User.findOne({ email });
  if (!user) return null;

  const ok = await bcrypt.compare(password || '', user.passwordHash);
  if (!ok) return null;

  return jwt.sign({ sub: user._id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: '12h' });
}

async function register({ name, email, password }) {
  if (!name || !email || !password) {
    throw Object.assign(new Error('Faltan datos'), { status: 400 });
  }
  if (/[<>"'&]/.test(name) || String(name).trim().length > 16) {
    throw Object.assign(new Error('Nombre no válido (máx. 16, sin < > " \' &)'), { status: 400 });
  }
  if (password.length < 8) {
    throw Object.assign(new Error('La contraseña debe tener al menos 8 caracteres'), { status: 400 });
  }
  if (await User.exists({ email })) {
    throw Object.assign(new Error('Ese correo ya está registrado'), { status: 409 });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, passwordHash });
  return { id: user._id, name: user.name, email: user.email };
}

// Devuelve el contenido del token o null si no es válido o ha caducado.
function verificar(token) {
  try { return jwt.verify(token, JWT_SECRET); } catch (e) { return null; }
}

module.exports = { login, register, verificar };
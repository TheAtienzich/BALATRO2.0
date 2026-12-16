const mongoose = require('mongoose');
const { GRATIS, FICHAS_INICIALES } = require('../game/progreso');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },

  // Perfil visible en la partida
  perfil: {
    nombre: { type: String, default: '' },
    bio: { type: String, default: '' },
    foto: { type: String, default: '' }, // data:image/jpeg;base64,… (120x120)
  },
  marco: { type: String, default: 'ninguno' },

  // Economía y colección
  fichas: { type: Number, default: FICHAS_INICIALES, min: 0 },
  coleccion: { type: [String], default: () => [...GRATIS] },
  equipo: { type: [String], default: () => [...GRATIS] },
  barajas: { type: [String], default: () => ['roja'] },
  baraja: { type: String, default: 'roja' },
  rol: { type: String, enum: ['jugador', 'admin'], default: 'jugador' },

  // Progreso
  xp: { type: Number, default: 0 },
  partidas: { type: Number, default: 0 },
  victorias: { type: Number, default: 0 },
  racha: { type: Number, default: 0 },
  mejorRacha: { type: Number, default: 0 },
}, { timestamps: true });

// Cuentas creadas antes de la v0.5 no tienen estos campos en la base de datos: Mongoose
// rellena los valores por defecto al leer, pero al guardar solo escribe lo modificado
// (un push sobre 'coleccion' borraría los 5 iniciales). Aquí se escriben completos una vez.
const CAMPOS_V05 = ['perfil', 'marco', 'fichas', 'coleccion', 'equipo', 'xp', 'partidas', 'victorias', 'racha', 'mejorRacha', 'barajas', 'baraja', 'rol'];
// Administradores: rol guardado o correo listado en ADMIN_EMAILS (separados por comas).
// Por defecto, solo admin@balatro.com.
userSchema.methods.esAdmin = function () {
  const lista = String(process.env.ADMIN_EMAILS || 'admin@balatro.com').toLowerCase().split(',').map((e) => e.trim()).filter(Boolean);
  return this.rol === 'admin' || lista.includes(this.email);
};

userSchema.statics.cargar = async function (id) {
  const u = await this.findById(id);
  if (!u) return null;
  const faltan = CAMPOS_V05.filter((c) => u.$isDefault(c));
  if (!faltan.length) return u;
  // Cada campo se escribe solo si sigue sin existir: dos peticiones a la vez no chocan.
  await Promise.all(faltan.map((c) => {
    const v = u.get(c);
    return this.updateOne({ _id: u._id, [c]: { $exists: false } }, { $set: { [c]: v && v.toObject ? v.toObject() : v } });
  }));
  return this.findById(id);
};

module.exports = mongoose.model('User', userSchema);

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

  // Progreso
  xp: { type: Number, default: 0 },
  partidas: { type: Number, default: 0 },
  victorias: { type: Number, default: 0 },
  racha: { type: Number, default: 0 },
  mejorRacha: { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);

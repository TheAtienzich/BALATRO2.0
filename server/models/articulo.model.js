// Artículos de las tiendas de la plataforma (se pagan con fichas, salvo las monedas).
const mongoose = require('mongoose');

const articuloSchema = new mongoose.Schema({
  tipo: { type: String, enum: ['pokemon', 'pack', 'baraja', 'divisas'], required: true },
  nombre: { type: String, required: true, maxlength: 40 },
  descripcion: { type: String, default: '', maxlength: 120 },
  etiqueta: { type: String, default: '', maxlength: 24 },   // "Más popular", "Oferta limitada"…
  precio: { type: Number, default: 0, min: 0 },             // en fichas (o en € para 'divisas')
  precioAntes: { type: Number, default: 0, min: 0 },        // > precio = está de oferta
  pokemon: { type: [String], default: [] },                 // 'pokemon' (1) o 'pack' (varios)
  baraja: { type: String, default: '' },                    // id de la baraja
  color: { type: String, default: '' },                     // color del reverso
  fichas: { type: Number, default: 0, min: 0 },             // fichas que da un paquete de monedas
  activo: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('Articulo', articuloSchema);

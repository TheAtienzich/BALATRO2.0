const express = require('express');
const path = require('path');
const http = require('http');
const mongoose = require('mongoose');
const iniciarSockets = require('./sockets');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '300kb' })); // la foto de perfil va en base64

// API
app.use('/api/auth', require('./routes/auth'));

// Datos de un Pokémon (los pide la sala para mostrar el equipo)
const { obtener } = require('./game/pokedex');
app.get('/api/pokemon/:nombre', async (req, res) => {
  const p = await obtener(req.params.nombre);
  if (!p) return res.status(404).json({ message: 'Pokémon no encontrado' });
  res.json(p);
});

// Cuenta del jugador (perfil, equipo, marcos, tienda). Va después de las rutas públicas.
app.use('/api', require('./routes/usuario'));

// Frontend: solo lo que necesita la web (nunca server/, .env ni seed.js)
const raiz = path.join(__dirname, '..');
app.use('/src', express.static(path.join(raiz, 'src')));
app.get('/server/game/reglas.js', (req, res) => res.sendFile(path.join(__dirname, 'game', 'reglas.js')));
app.get(['/', '/index.html'], (req, res) => res.sendFile(path.join(raiz, 'index.html')));

const server = http.createServer(app);
iniciarSockets(server);

// La partida multijugador no necesita MongoDB; el login sí.
server.listen(PORT, () => {
  console.log(`Servidor en http://localhost:${PORT}`);
  console.log(`Abre: http://localhost:${PORT}/index.html`);
});

mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/balatro')
  .then(() => console.log('MongoDB conectado'))
  .catch((err) => console.error('No se pudo conectar a MongoDB (el login no funcionará):', err.message));

const express = require('express');
const path = require('path');
const http = require('http');
const mongoose = require('mongoose');
const iniciarSockets = require('./sockets');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// API
app.use('/api/auth', require('./routes/auth'));

// Frontend: solo se sirve la carpeta frontend
app.use(express.static(path.join(__dirname, '..')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});

const server = http.createServer(app);
iniciarSockets(server);

// La partida multijugador no necesita MongoDB; el login sí.
server.listen(PORT, () => {
  console.log(`Servidor en http://localhost:${PORT}`);
  console.log(`Abre: http://localhost:${PORT}/index.html`);
});

mongoose.connect('mongodb://127.0.0.1:27017/balatro')
  .then(() => console.log('MongoDB conectado'))
  .catch((err) => console.error('No se pudo conectar a MongoDB (el login no funcionará):', err.message));

# BALATRO 2.0

# Inicio de partida y turnos

Inicio de la partida

1\. Se levanta la tienda de comodines y cada jugador empieza con **2$,** suficiente para comprar su primer comodín común.

2\. Un randomizador decide qué jugador abre la partida y después los turnos se alternan por orden.

Estructura de un turno

1\. El jugador recibe **7 cartas** aleatorias de su baraja de 52. Cada jugador recibe sus cartas al empezar su propio turno.

2\. Puede **descartar hasta 5 cartas, un máximo de 2 veces,** para robar otras en su lugar.

3\. Forma la mejor combinación de póker que pueda con sus cartas (ver la sección de manos).

4\. El jugador elige un Pokémon atacante y un objetivo, que puede ser cualquier Pokémon de los 3 rivales. Si tiene un comodín que lo permite, puede atacar a todos los Pokémon de un rival a la vez.

5\. Se calcula el daño y se aplica al objetivo, teniendo en cuenta el tipo, la habilidad del atacante y los comodines.

6\. El jugador cobra el dinero de la mano y termina su turno.

Una **ronda** son los 4 turnos, uno por cada jugador. Cuando la baraja se agota, las cartas descartadas y jugadas se barajan para formar una nueva.

# Guía de ejecución

### 1. Instalar las dependencias

Desde la raíz del proyecto:

```powershell
npm install
```

> `node_modules` no se sube a GitHub, por lo que es necesario instalar las dependencias en cada equipo.

### 2. Crear la cuenta de prueba

```powershell
node server\seed.js
```

- Si aparece `Usuario de prueba creado`, la cuenta se ha creado correctamente.
- Si aparece `El usuario de prueba ya existe`, la cuenta ya estaba en la base de datos.

### 3. Iniciar el servidor

```powershell
node server\app.js
```

Debe mostrarse:

```
MongoDB conectado
Servidor en http://localhost:3000
```

### 4. Iniciar sesión


| Campo       | Valor               |
| ----------- | ------------------- |
| Correo      | `admin@balatro.com` |
| Contraseña | `12345678`          |

Tras iniciar sesión correctamente, se redirige a `/menu.html`.

### 5. Jugar en multijugador (4 jugadores)

1. Con el servidor arrancado, pulsa **Jugar** en el menú (o abre `http://localhost:3000/src/pages/partida.html`).
2. Un jugador pulsa **Crear sala** y comparte el código de 4 letras.
3. Los otros 3 escriben el código y pulsan **Unirse**. Desde otros ordenadores de la misma red se entra con la IP del servidor, por ejemplo `http://192.168.1.20:3000`.
4. El anfitrión pulsa **Empezar**. Para probar solo, **Rellenar con bots** completa la sala.

- El servidor decide toda la partida (`server/game/partida.js`); el navegador solo envía acciones.
- Cada turno dura 60 s; si se agota o el jugador se desconecta, el servidor juega por él.
- Al recargar la página se vuelve a la misma silla.
- La partida no necesita MongoDB; el login sí.

---

> **Nota:** para iniciar el servidor : `node server\app.js`.

## Publicar en internet (Render + MongoDB Atlas)

1. **MongoDB Atlas** (base de datos de las cuentas): crea un clúster gratuito M0, un usuario de base de datos y en *Network Access* permite `0.0.0.0/0`. Copia la cadena `mongodb+srv://…` y añade `/balatro` antes del `?`.
2. **Render**: *New → Blueprint*, elige este repositorio y la rama. Render lee `render.yaml`; en `MONGODB_URI` pega la cadena de Atlas. `JWT_SECRET` se genera solo.
3. La web queda en `https://balatro2.onrender.com` (o el nombre que asigne Render) y siempre empieza en el login.

> El plan gratuito de Render se duerme tras 15 min sin visitas: la primera carga tarda ~1 min y las partidas en curso se pierden al dormirse.

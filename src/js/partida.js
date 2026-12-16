// Cliente de la partida multijugador. El servidor (server/game/partida.js) decide todo;
// aquí solo se pinta el estado recibido y se envían las acciones del jugador.
const $=s=>document.querySelector(s);
const {TIPOS,TC,POOL,evaluate}=Reglas;
const SU=['♠','♥','♦','♣'], RK={11:'J',12:'Q',13:'K',14:'A'};
const SESION='balatro-sala';

const socket=io({auth:{token:Sesion.token}});
// Si el servidor no acepta la sesión (caducada o de otro arranque), vuelta al login.
socket.on('connect_error',e=>{if(e.message==='sin-sesion')Sesion.salir()});
let S=null;              // último estado recibido del servidor
let sel=new Set();       // cartas seleccionadas (solo en el cliente)
let manoVista='';        // para saber cuándo ha cambiado la mano
let fase='idle';         // 'idle' | 'target'
let mejoraPend=null;     // índice de la oferta de mejora a aplicar
let ultimoVisto=null;

/* ---------- utilidades ---------- */
const toast=t=>{const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2200)};
const accion=(tipo,datos)=>socket.emit('accion',{tipo,datos});
const yo=()=>S&&S.jugadores[S.yo];
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const miTurno=()=>S&&!S.terminada&&S.cur===S.yo&&!yo().out;
// Asiento en pantalla: 0 = yo, 1..3 = rivales en orden de turno
const asiento=i=>(i-S.yo+4)%4;
const jugadorEn=a=>S.jugadores[(S.yo+a)%4];

/* ---------- equipo equipado en el armario ---------- */
// Lee 'balatro-equipo-pokemon' (lo guarda armario_pokemon.js) y pide los datos al servidor,
// que es quien consulta la PokéAPI. Solo se juega con los equipados: hacen falta 5.
async function datosPokemon(nombre){
 const r=await fetch('/api/pokemon/'+encodeURIComponent(nombre));
 if(!r.ok)throw new Error(nombre);
 return r.json()}
// El equipo sale de la cuenta (lo elegido en el armario); sin servidor de cuentas, de localStorage.
let MI_PERFIL=null;
async function cargarEquipo(){
 let nombres=[];
 try{MI_PERFIL=await Cuenta.yo();nombres=MI_PERFIL.equipo}
 catch(e){try{nombres=JSON.parse(localStorage.getItem('balatro-equipo-pokemon'))||[]}catch(e2){}}
 nombres=nombres.slice(0,5);
 const eq=(await Promise.all(nombres.map(n=>datosPokemon(n).catch(()=>null)))).filter(Boolean);
 return{eq,nombres,pedidos:nombres.length}}

/* ---------- perfiles (foto, marco, nivel, racha) ---------- */
let PF=[];
socket.on('perfiles',p=>{PF=p;render()});
const insignias=i=>{const p=PF[i];if(!p||p.bot)return'';
 return`<small class="ins">Nv ${p.nivel}${p.racha?` · 🔥${p.racha}`:''}</small>`};
const avatar=(i,t)=>{const p=PF[i];return p&&!p.bot?Cuenta.avatarHTML(p.foto,p.marco,t||26):''};

/* ---------- render ---------- */
const pk=(pi,i)=>{const p=S.jugadores[pi],x=p.team[i],a=asiento(pi);
 return`<div class="pk ${x.hp<=0?'dead':''} ${x.upg?'upg':''} ${a==0&&p.sel==i?'sel':''}" data-p="${pi}" data-i="${i}" style="--c:${TC[x.t]}"><b>${x.img?`<img src="${x.img}" alt="${x.n}" loading="lazy">`:x.n[0]}</b><span>${x.n}</span><small>${Math.ceil(x.hp)}</small><i><u style="width:${100*x.hp/x.max}%"></u></i></div>`};

function render(){
 if(!S)return;
 const me=yo();
 for(let a=1;a<4;a++){const r=jugadorEn(a);
  $('#rv'+a).className='rv'+(S.cur==r.i?' act':'')+(r.out?' out':'')+(r.conectado||r.bot?'':' off');
  $('#rv'+a).innerHTML=`<h3><span class="quien">${avatar(r.i)}<span>${esc(r.n)}${r.bot?' 🤖':''}${insignias(r.i)}</span></span><em>$${r.money}</em></h3><div class="team">${r.team.map((_,i)=>pk(r.i,i)).join('')}</div>`}
 $('#hudYo').innerHTML=`${avatar(S.yo,30)}<span class="quien-yo"><b>${esc(me.n)}</b>${insignias(S.yo)}</span>`;
 $('#miEquipo').innerHTML=me.team.map((_,i)=>pk(S.yo,i)).join('');
 $('#miJk').innerHTML=me.jk.map(j=>`<s>${j}</s>`).join('')||'<small style="color:var(--mut)">Sin comodines</small>';
 $('#ronda').textContent='Ronda '+S.round;
 pintarTurno();
 $('#dinero').textContent='$'+me.money;$('#deckN').textContent=S.deck;
 const mio=miTurno();
 $('#bJugar').disabled=!mio||!sel.size;$('#bAuto').disabled=!mio;$('#bDesc').disabled=!mio||!sel.size||S.mio.disc<1;
 $('#bDesc').textContent=`Descartar (${S.mio.disc})`}

function pintarTurno(){
 if(!S)return;
 const seg=Math.max(0,Math.ceil((S.finTurnoEn-Date.now())/1000));
 $('#turno').textContent=S.terminada?'Partida terminada':(miTurno()?'Tu turno':'Turno de '+S.jugadores[S.cur].n)+` · ${seg}s`}
setInterval(pintarTurno,1000);

function renderHand(){
 const h=miTurno()?S.mio.hand:[];
 $('#hand').innerHTML=h.map((c,i)=>`<button class="cd ${c.s%2?'r':''} ${sel.has(i)?'on':''}" data-c="${i}" style="--i:${i};--rot:${(i-3)*4}deg"><b>${RK[c.v]||c.v}</b><span>${SU[c.s]}</span></button>`).join('')}

function preview(){
 if(!miTurno()){
  const u=S.ultimo;$('#mano').textContent=u?u.mano:'Esperando…';$('#info').textContent=S.log[S.log.length-1]||'';return}
 const ev=evaluate([...sel].map(i=>S.mio.hand[i]));
 if(!ev){$('#mano').textContent='Elige tus cartas';$('#info').textContent='Selecciona hasta 5 cartas para formar tu mano.';return}
 $('#mano').textContent=ev.name;
 $('#info').textContent=`Suma ${ev.sum} × mult. ${ev.mult} = ${Math.round(ev.sum*ev.mult)} de daño base · +${ev.money}$`}

function animarGolpe(){
 const u=S.ultimo,k=u&&JSON.stringify(u);
 if(!u||k===ultimoVisto)return;ultimoVisto=k;
 const el=document.querySelector(`.pk[data-p="${u.f}"][data-i="${u.tj}"]`);
 if(el){const s=document.createElement('div');s.className='pop';s.textContent='-'+u.d;el.appendChild(s);setTimeout(()=>s.remove(),1000)}}

/* ---------- estado del servidor ---------- */
socket.on('estado',st=>{
 const antes=S&&S.log[S.log.length-1];
 S=st;
 $('#sala').classList.add('off');
 const k=JSON.stringify(miTurno()?S.mio.hand:[]);
 if(k!==manoVista){manoVista=k;sel.clear();fase='idle';document.body.classList.remove('tgt');renderHand()}
 render();preview();animarGolpe();drawShop();
 const ult=S.log[S.log.length-1];if(ult&&ult!==antes&&/tienda|eliminado|desconectado|reconectado/.test(ult))toast(ult);
 if(S.terminada)fin()});
socket.on('aviso',toast);
// XP, nivel, marcos y racha al terminar (lo guarda el servidor en tu cuenta).
socket.on('recompensa',r=>{
 $('#endPremio').innerHTML=`<p>+${r.xp} XP${r.fichas?` · +${r.fichas} fichas`:''}</p>`+
  (r.subeNivel?`<p class="gold">¡Subes a nivel ${r.nivel}!</p>`:'')+
  (r.marcos.length?`<p>Nuevo marco desbloqueado: <b>${r.marcos.join(', ')}</b> (elígelo en tu perfil)</p>`:'')+
  `<p>${r.racha?`Racha de victorias: 🔥 ${r.racha}`:'Racha reiniciada'} · Mejor racha: ${r.mejorRacha}</p>`});

/* ---------- mi turno ---------- */
$('#hand').addEventListener('click',e=>{
 const b=e.target.closest('.cd');if(!b||!miTurno())return;
 const i=+b.dataset.c;
 if(sel.has(i))sel.delete(i);else if(sel.size<5)sel.add(i);else return toast('Máximo 5 cartas');
 b.classList.toggle('on');fase='idle';document.body.classList.remove('tgt');preview();render()});

$('#bAuto').onclick=()=>{const h=S.mio.hand,ev=evaluate(h);if(!ev)return;sel=new Set(ev.cards.map(c=>h.indexOf(c)));renderHand();preview();render()};

$('#bDesc').onclick=()=>{
 if(S.mio.disc<1||!sel.size)return;
 document.querySelectorAll('.cd.on').forEach(c=>c.classList.add('fly'));
 setTimeout(()=>accion('descartar',{cartas:[...sel]}),350)};

$('#bJugar').onclick=()=>{
 if(fase=='target'){fase='idle';document.body.classList.remove('tgt');return toast('Ataque cancelado')}
 if(!sel.size)return;fase='target';document.body.classList.add('tgt');toast('Elige un Pokémon rival como objetivo')};

document.addEventListener('click',e=>{
 const p=e.target.closest('.pk');if(!p||!S)return;
 const pi=+p.dataset.p,i=+p.dataset.i,x=S.jugadores[pi].team[i];
 if(pi==S.yo){
  if(mejoraPend!==null&&!x.upg&&x.hp>0){accion('mejorar',{oferta:mejoraPend,pokemon:i});mejoraPend=null;document.body.classList.remove('upg');return}
  if(x.hp>0)accion('elegir',{i});return}
 if(fase=='target'&&miTurno()&&x.hp>0){
  document.querySelectorAll('.cd.on').forEach(c=>c.classList.add('fly'));
  fase='idle';document.body.classList.remove('tgt');
  accion('jugar',{cartas:[...sel],rival:pi,objetivo:i})}});

function fin(){
 const g=S.ganador!==null?S.jugadores[S.ganador]:null;
 $('#endT').textContent=g&&g.i===S.yo?'¡Victoria!':'Derrota';
 $('#endTxt').textContent=g?`Gana ${g.n}`:'';
 $('#end').classList.add('on');sessionStorage.removeItem(SESION)}
$('#bOtra').onclick=()=>{sessionStorage.removeItem(SESION);location.reload()};

/* ---------- tienda ---------- */
function drawShop(){
 if(!S)return;const me=yo(),of=S.mio.ofertas;
 $('#shTit').textContent='Tienda · Ronda '+S.round;$('#shMoney').textContent='$'+me.money;
 $('#offers').innerHTML=of.map((o,i)=>o.k=='j'
  ?`<div class="of" style="--k:${o.d[4]}"><em>${o.d[1].toUpperCase()}</em><h4>${o.d[0]}</h4><p>${o.d[3]}</p><button class="g-btn" data-b="${i}">Comprar · $${o.d[2]}</button></div>`
  :`<div class="of m" style="--k:var(--red)"><em>MEJORA</em><h4>${o.d[0]}</h4><p>${o.d[2]}</p><button class="g-btn" data-b="${i}">Comprar · $${o.d[1]}</button></div>`).join('')||'<p style="color:var(--mut)">Todo vendido. Vuelve en la próxima ronda de tienda.</p>';
 $('#sell').innerHTML='Vender comodín (50%): '+(S.mio.jk.map((j,i)=>`<button class="g-btn" data-s="${i}">${j[0]} · $${j[2]/2}</button>`).join('')||'ninguno')+` <span style="margin-left:auto">Mejoras usadas: ${S.mio.upgN}/2</span>`}
const shop=on=>document.body.classList.toggle('shopOn',on);
$('#bShop').onclick=()=>{drawShop();shop(true)};$('#bCerrar').onclick=()=>shop(false);$('#veil').onclick=()=>shop(false);
document.addEventListener('keydown',e=>{if(e.key=='Escape')shop(false)});
$('#offers').addEventListener('click',e=>{
 const b=e.target.closest('[data-b]');if(!b)return;
 const i=+b.dataset.b,o=S.mio.ofertas[i];
 if(o.k=='j')return accion('comprar',{oferta:i});
 if(S.mio.upgN>=2)return toast('Solo 2 mejoras por partida');
 if(yo().money<o.d[1])return toast('No tienes suficiente dinero');
 mejoraPend=i;shop(false);document.body.classList.add('upg');toast('Elige el Pokémon que recibirá la mejora')});
$('#sell').addEventListener('click',e=>{
 const b=e.target.closest('[data-s]');if(b)accion('vender',{comodin:+b.dataset.s})});

/* ---------- emparejamiento ---------- */
let equipo=[],nombresEquipo=[];
$('#sNombre').textContent=Sesion.nombre;
Cuenta.yo().then(u=>$('#sNombre').textContent=u.nombre).catch(()=>{});
// Reverso del mazo con la baraja equipada (el dibujo viene de reversos.css o del color del artículo)
Cuenta.yo().then(async u=>{
 if(!u.baraja||u.baraja==='roja')return;
 const d=$('#deckN');d.dataset.rev=u.baraja;
 try{const a=(await Cuenta.api('GET','/tienda?tipo=baraja&todos=1')).articulos.find(x=>x.baraja===u.baraja);if(a&&a.color)d.style.background=a.color}catch(e){}
}).catch(()=>{});
const vista=v=>['salaEntrar','salaBuscando','salaDentro'].forEach(id=>$('#'+id).hidden=id!==v);
function pintarEquipo(r){
 equipo=r.eq;nombresEquipo=r.nombres||[];
 $('#sEquipo').innerHTML=[0,1,2,3,4].map(i=>{const p=equipo[i];
  return p?`<img src="${Reglas.sprite(p[3])}" alt="${p[0]}" title="${p[0]} · ${p[1]} · ${p[2]} PS${p[4]?' · Legendario':''}" style="--c:${TC[p[1]]}">`:'<span class="hueco"></span>'}).join('');
 const leg=equipo.filter(p=>p[4]);
 const ok=equipo.length===5&&leg.length<=1;
 let msg='';
 if(r.pedidos<5)msg=`Necesitas 5 Pokémon equipados para jugar (tienes ${r.pedidos}).`;
 else if(leg.length>1)msg=`Solo puedes llevar 1 Pokémon legendario o singular (llevas ${leg.map(p=>p[0]).join(' y ')}).`;
 else if(!ok)msg='No se han podido cargar los datos de algún Pokémon. Recarga la página en unos segundos.';
 $('#sAviso').hidden=ok;$('#sAviso').innerHTML=msg+' <a href="armario_pokemon.html">Ir al armario</a>';
 document.querySelectorAll('#salaEntrar button').forEach(b=>b.disabled=!ok)}
$('#bModoBots').onclick=()=>socket.emit('jugar-bots',{equipo:nombresEquipo});
$('#bModoBuscar').onclick=()=>{socket.emit('buscar',{equipo:nombresEquipo});vista('salaBuscando')};
$('#bCancelar').onclick=()=>{socket.emit('cancelar-busqueda');vista('salaEntrar')};
$('#bCrear').onclick=()=>socket.emit('crear-sala',{equipo:nombresEquipo});
$('#bUnirse').onclick=()=>socket.emit('unirse-sala',{codigo:$('#sCodigo').value,equipo:nombresEquipo});
$('#bBots').onclick=()=>socket.emit('rellenar-bots');
$('#bEmpezar').onclick=()=>socket.emit('empezar');
$('#bSalir').onclick=()=>{socket.emit('salir');sessionStorage.removeItem(SESION);vista('salaEntrar')};
socket.on('cola',d=>$('#sCola').textContent=d.n);
// Si el servidor rechaza la búsqueda (equipo no válido), se vuelve al menú de modos.
socket.on('aviso',t=>{if(!$('#salaBuscando').hidden&&/Pokémon/.test(t))vista('salaEntrar')});

let miId=null;
socket.on('identidad',d=>{miId=d.id;sessionStorage.setItem(SESION,JSON.stringify(d))});
socket.on('sin-sala',()=>sessionStorage.removeItem(SESION));
socket.on('sala',s=>{
 if(s.empezada)return;
 vista('salaDentro');
 $('#sCod').textContent=s.codigo;
 const host=s.host===miId,faltan=4-s.jugadores.length;
 $('#sLista').innerHTML=[0,1,2,3].map(i=>{const j=s.jugadores[i];
  return j?`<li>${esc(j.nombre)}${j.bot?' 🤖':''}${j.id===s.host?' · anfitrión':''}${j.id===miId?' (tú)':''}</li>`:'<li class="vacio">Esperando jugador…</li>'}).join('');
 $('#sEspera').textContent=faltan?`Faltan ${faltan} jugador${faltan>1?'es':''}`:(host?'¡Sala completa!':'Esperando a que el anfitrión empiece…');
 $('#bBots').hidden=!host||!faltan;$('#bEmpezar').hidden=!host;$('#bEmpezar').disabled=!!faltan});

// Tras recargar o perder la conexión, se vuelve a la misma silla.
socket.on('connect',()=>{const g=sessionStorage.getItem(SESION);if(g)socket.emit('reconectar',JSON.parse(g))});
socket.on('disconnect',()=>toast('Conexión perdida, reconectando…'));

/* ---------- arranque con pantalla de carga ---------- */
const equipoListo=cargarEquipo().then(pintarEquipo).catch(()=>pintarEquipo({eq:[],nombres:[],pedidos:0}));
const pasos=['Barajando el mazo…','Cargando Pokémon…','Montando la mesa…','Buscando rivales…','¡Listo!'];
let pr=0;
const iv=setInterval(()=>{
 pr=Math.min(100,pr+4+Math.random()*9);
 $('#cargaBar').style.width=pr+'%';$('#cargaTxt').textContent=pasos[Math.min(4,pr/20|0)];
 if(pr>=100){clearInterval(iv);equipoListo.then(()=>setTimeout(()=>$('#carga').classList.add('off'),400))}},120);

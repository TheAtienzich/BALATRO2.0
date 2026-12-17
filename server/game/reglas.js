// Reglas compartidas por el servidor (Node) y el navegador (window.Reglas).
// Solo datos y funciones puras: sin DOM ni estado de partida.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Reglas = factory();
})(typeof self !== 'undefined' ? self : this, function () {
// Tipos: nombre en la PokéAPI -> [nombre en español, color]
const TIPOS={normal:['Normal','#9aa0a6'],fire:['Fuego','#e5532d'],water:['Agua','#3b8fe8'],grass:['Planta','#4cae4f'],electric:['Eléctrico','#f5c518'],ice:['Hielo','#74cec0'],fighting:['Lucha','#c03028'],poison:['Veneno','#a040a0'],ground:['Tierra','#e0c068'],flying:['Volador','#a890f0'],psychic:['Psíquico','#f85888'],bug:['Bicho','#a8b820'],rock:['Roca','#b8a038'],ghost:['Fantasma','#705898'],dragon:['Dragón','#7038f8'],dark:['Siniestro','#705848'],steel:['Acero','#b8b8d0'],fairy:['Hada','#ee99ac']};
const TC=Object.fromEntries(Object.values(TIPOS));
// Tabla oficial de efectividades: atacante -> [x2, x0.5, x0]
const TABLA={
 Normal:[[],['Roca','Acero'],['Fantasma']],
 Fuego:[['Planta','Hielo','Bicho','Acero'],['Fuego','Agua','Roca','Dragón'],[]],
 Agua:[['Fuego','Tierra','Roca'],['Agua','Planta','Dragón'],[]],
 Planta:[['Agua','Tierra','Roca'],['Fuego','Planta','Veneno','Volador','Bicho','Dragón','Acero'],[]],
 'Eléctrico':[['Agua','Volador'],['Planta','Eléctrico','Dragón'],['Tierra']],
 Hielo:[['Planta','Tierra','Volador','Dragón'],['Fuego','Agua','Hielo','Acero'],[]],
 Lucha:[['Normal','Hielo','Roca','Siniestro','Acero'],['Veneno','Volador','Psíquico','Bicho','Hada'],['Fantasma']],
 Veneno:[['Planta','Hada'],['Veneno','Tierra','Roca','Fantasma'],['Acero']],
 Tierra:[['Fuego','Eléctrico','Veneno','Roca','Acero'],['Planta','Bicho'],['Volador']],
 Volador:[['Planta','Lucha','Bicho'],['Eléctrico','Roca','Acero'],[]],
 'Psíquico':[['Lucha','Veneno'],['Psíquico','Acero'],['Siniestro']],
 Bicho:[['Planta','Psíquico','Siniestro'],['Fuego','Lucha','Veneno','Volador','Fantasma','Acero','Hada'],[]],
 Roca:[['Fuego','Hielo','Volador','Bicho'],['Lucha','Tierra','Acero'],[]],
 Fantasma:[['Psíquico','Fantasma'],['Siniestro'],['Normal']],
 'Dragón':[['Dragón'],['Acero'],['Hada']],
 Siniestro:[['Psíquico','Fantasma'],['Lucha','Siniestro','Hada'],[]],
 Acero:[['Hielo','Roca','Hada'],['Fuego','Agua','Eléctrico','Acero'],[]],
 Hada:[['Lucha','Dragón','Siniestro'],['Fuego','Veneno','Acero'],[]]};
const eff=(a,d)=>{const r=TABLA[a];if(!r)return 1;return r[0].includes(d)?2:r[1].includes(d)?.5:r[2].includes(d)?0:1};
// Pokémon gratuitos: [nombre, tipo, vida, id PokéAPI]
const POOL=[['Pikachu','Eléctrico',70,25],['Charmander','Fuego',78,4],['Squirtle','Agua',88,7],['Bulbasaur','Planta',90,1],['Meowth','Normal',80,52]];
const sprite=id=>`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
// [nombre, multiplicador, dinero]
const H=[['Carta alta',1,1],['Pareja',1.25,1],['Doble pareja',1.5,1],['Trío',1.75,1],['Escalera',2,2],['Color',2,2],['Full',2.5,3],['Póker',3,3],['Escalera de color',4,3],['Escalera real',6,4]];
const AFILADO=[1,2,3,6,7];
const JOK=[['Descarte extra','Común',2,'+1 descarte por turno','#9aa5b8'],['Mano grande','Común',2,'Empiezas con 8 cartas','#9aa5b8'],['Monedero','Común',2,'+1$ por cada mano jugada','#9aa5b8'],['Afilado','Común',2,'+20% con pareja, doble, trío, full y póker','#9aa5b8'],
 ['Tormenta','Raro',5,'Golpea a todo el equipo rival al 50%','#40d6e0'],['Ojo de tipo','Raro',5,'Ignora resistencias (x0.5 pasa a x1)','#40d6e0'],
 ['Carta comodín','Mítico',8,'Una carta cuenta como la que quieras (pendiente)','#a855f7'],['Segunda oportunidad','Mítico',8,'Un Pokémon sobrevive con 1 de vida, una vez','#a855f7']];
const UPG=[['Coraza',4,'+25% de vida máxima'],['Afinidad',4,'+25% de daño de ese Pokémon'],['Vampirismo',4,'Se cura el 10% del daño que hace'],['Reflejos',4,'Recibe un 15% menos de daño']];


const MAX_RONDAS=150;
function newDeck(){const d=[];for(let s=0;s<4;s++)for(let v=2;v<=14;v++)d.push({v,s});for(let i=d.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[d[i],d[j]]=[d[j],d[i]]}return d}
function straight(cs){const m={};cs.forEach(c=>{m[c.v]=m[c.v]||c;if(c.v==14)m[1]=m[1]||c});
 for(let h=14;h>=5;h--)if([0,1,2,3,4].every(i=>m[h-i]))return[0,1,2,3,4].map(i=>m[h-i]);return null}
function evaluate(cs){
 if(!cs.length)return null;
 const g={},bs={};cs.forEach(c=>{(g[c.v]=g[c.v]||[]).push(c);(bs[c.s]=bs[c.s]||[]).push(c)});
 const gs=Object.values(g).sort((a,b)=>b.length-a.length||b[0].v-a[0].v);
 const fc=Object.values(bs).find(a=>a.length>=5),sf=fc&&straight(fc),st=straight(cs);
 let i,k;
 if(sf){i=sf[0].v==14&&sf[4].v==10?9:8;k=sf}
 else if(gs[0].length>=4){i=7;k=gs[0].slice(0,4)}
 else if(gs[0].length==3&&gs[1]&&gs[1].length>=2){i=6;k=[...gs[0],...gs[1].slice(0,2)]}
 else if(fc){i=5;k=[...fc].sort((a,b)=>b.v-a.v).slice(0,5)}
 else if(st){i=4;k=st}
 else if(gs[0].length==3){i=3;k=gs[0]}
 else if(gs[0].length==2&&gs[1]&&gs[1].length==2){i=2;k=[...gs[0],...gs[1]]}
 else if(gs[0].length==2){i=1;k=gs[0]}
 else{i=0;k=[gs[0][0]]}
 return{i,cards:k,sum:k.reduce((a,c)=>a+c.v,0),name:H[i][0],mult:H[i][1],money:H[i][2]}}


return {TIPOS,TC,TABLA,eff,POOL,sprite,H,AFILADO,JOK,UPG,MAX_RONDAS,newDeck,straight,evaluate};
});

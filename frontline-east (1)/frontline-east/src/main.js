import * as THREE from 'three';
import {saveGame,loadGame,peekSave,clearSave} from './save.js';
const $=s=>document.querySelector(s),L=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const hash=(x,y)=>{const h=Math.sin(x*127.1+y*311.7)*43758.5453;return h-Math.floor(h)};
function vn(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);return L(L(hash(xi,yi),hash(xi+1,yi),u),L(hash(xi,yi+1),hash(xi+1,yi+1),u),v)}
function fbm(x,y){let a=1,f=1,s=0,n=0;for(let i=0;i<4;i++){s+=vn(x*f,y*f)*a;n+=a;a*=.5;f*=2}return s/n}

/* ---------- мир ---------- */
const SZ=160,SEA=.6,CH=2.6;
const CITIES=[['Заречье',-48,-38],['Северогорск',-52,5],['Каменка',-38,42],['Новоград',-38,-14],['Железноводск',0,-50],['Озёрск',25,-28],['Речной',16,5],['Полянск',40,22],['Бастион',-8,45],['Восточный Порт',52,-8]];
const ADJ=CITIES.map((a,i)=>CITIES.map((b,j)=>[j,Math.hypot(a[1]-b[1],a[2]-b[2])]).filter(x=>x[0]!==i).sort((p,q)=>p[1]-q[1]).slice(0,3).map(x=>x[0]));
ADJ.forEach((l,i)=>l.forEach(j=>{if(!ADJ[j].includes(i))ADJ[j].push(i)}));
function rawH(x,z){const e=fbm(x*.03+5,z*.03+5),r=Math.hypot(x,z)/85,d=x-(-10+25*Math.sin(z*.045));return e*14-2-r*r*r*9-6.5*Math.exp(-d*d/10)}
function H(x,z){let h=rawH(x,z);for(const c of CITIES){const d=Math.hypot(x-c[1],z-c[2]);if(d<14){const t=clamp((d-8)/6,0,1);h=L(CH,h,t*t*(3-2*t))}}return h}

/* ---------- рендер ---------- */
const R=new THREE.WebGLRenderer({canvas:$('#gl'),antialias:true});
R.shadowMap.type=THREE.PCFSoftShadowMap;R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.ACESFilmicToneMapping;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9cc3e6);scene.fog=new THREE.Fog(0x9cc3e6,130,340);
const cam=new THREE.PerspectiveCamera(50,1,.5,700);
const hemi=new THREE.HemisphereLight(0xcfe6ff,0x4a5a3a,.8);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff0d0,2.4);sun.shadow.camera.left=-100;sun.shadow.camera.right=100;sun.shadow.camera.top=100;sun.shadow.camera.bottom=-100;sun.shadow.camera.far=300;sun.shadow.bias=-.0006;scene.add(sun,sun.target);
// рельеф
const tg0=new THREE.PlaneGeometry(SZ,SZ,200,200);tg0.rotateX(-Math.PI/2);
{const p=tg0.attributes.position,c=new Float32Array(p.count*3),col=new THREE.Color();
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),h=H(x,z);p.setY(i,h);const n=fbm(x*.2,z*.2)*.12;
  if(h<1.1)col.setRGB(.76,.7,.5);else if(h>6.4)col.setRGB(.5+n,.48+n,.45+n);else{const g=clamp((h-1)/5,0,1);col.setRGB(L(.3,.2,g)+n*.4,L(.56,.4,g)+n,L(.22,.2,g))}
  c.set([col.r,col.g,col.b],i*3)}
 tg0.setAttribute('color',new THREE.BufferAttribute(c,3));tg0.computeVertexNormals()}
const terrain=new THREE.Mesh(tg0,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95}));terrain.receiveShadow=true;terrain.castShadow=true;scene.add(terrain);
const water=new THREE.Mesh(new THREE.PlaneGeometry(900,900).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:0x1f6a99,roughness:.15,metalness:.2,transparent:true,opacity:.82}));water.position.y=SEA;scene.add(water);
// дороги
const roadMat=new THREE.MeshStandardMaterial({color:0x4b4a44,roughness:1,polygonOffset:true,polygonOffsetFactor:-2});
ADJ.forEach((l,i)=>l.forEach(j=>{if(j<i)return;const a=CITIES[i],b=CITIES[j],N=48,pts=[],bend=(hash(i,j)-.5)*14,dx=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dz);
 for(let k=0;k<=N;k++){const t=k/N,o=Math.sin(Math.PI*t)*bend,x=a[1]+dx*t-dz/len*o,z=a[2]+dz*t+dx/len*o;pts.push([x,Math.max(H(x,z),SEA+.2)+.1,z,-dz/len,dx/len])}
 const pos=[],idx=[];pts.forEach((p,k)=>{pos.push(p[0]-p[3]*.5,p[1],p[2]-p[4]*.5,p[0]+p[3]*.5,p[1],p[2]+p[4]*.5);if(k<N){const q=k*2;idx.push(q,q+2,q+1,q+1,q+2,q+3)}});
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();scene.add(new THREE.Mesh(g,roadMat))}));
// леса
const Q={low:{pr:1,sh:0,tr:350,sm:1024},med:{pr:1.5,sh:1,tr:1200,sm:2048},high:{pr:2,sh:1,tr:2600,sm:4096}};
let gfx=localStorage.fle_gfx||'med',FT=null,FC=null;
function forest(){if(FT){scene.remove(FT,FC);FT.dispose();FC.dispose()}
 const q=Q[gfx],n=q.tr;let rs=12345;const rnd=()=>(rs=rs*16807%2147483647)/2147483647;
 FT=new THREE.InstancedMesh(new THREE.CylinderGeometry(.12,.18,1,5),new THREE.MeshStandardMaterial({color:0x5a3d22}),n);
 FC=new THREE.InstancedMesh(new THREE.ConeGeometry(1,3,7),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9}),n);
 const d=new THREE.Object3D(),col=new THREE.Color();let k=0,t=0;
 while(k<n&&t++<n*14){const x=(rnd()-.5)*150,z=(rnd()-.5)*150,h=H(x,z);
  if(h<1.3||h>6.2||fbm(x*.06+40,z*.06)<.5||CITIES.some(c=>Math.hypot(x-c[1],z-c[2])<10))continue;
  const s=.7+rnd()*.9;d.rotation.y=rnd()*6;d.scale.set(s,s,s);d.position.set(x,h+.5*s,z);d.updateMatrix();FT.setMatrixAt(k,d.matrix);
  d.position.y=h+2.1*s;d.updateMatrix();FC.setMatrixAt(k,d.matrix);col.setHSL(.27+rnd()*.07,.5,.18+rnd()*.1);FC.setColorAt(k,col);k++}
 FT.count=FC.count=k;FT.castShadow=FC.castShadow=!!q.sh;scene.add(FT,FC)}
function resize(){R.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
function applyGfx(){const q=Q[gfx];localStorage.fle_gfx=gfx;R.setPixelRatio(Math.min(devicePixelRatio,q.pr));R.shadowMap.enabled=!!q.sh;sun.castShadow=!!q.sh;sun.shadow.mapSize.set(q.sm,q.sm);
 if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}scene.traverse(o=>{if(o.material)[].concat(o.material).forEach(m=>m.needsUpdate=true)});
 forest();resize();document.querySelectorAll('[data-g]').forEach(b=>b.classList.toggle('on',b.dataset.g===gfx))}
addEventListener('resize',resize);

/* ---------- состояние игры ---------- */
let G=null,playing=false,sel=-1;
const colorOf=o=>o==='p'?G.pc:o==='e'?G.ec:0x9a9a8a;
function newState(side){
 const west=[0,1,2,3],east=[5,6,7,9],mine=side==='ua'?west:east,foe=side==='ua'?east:west;
 const cities=CITIES.map((_,i)=>({owner:mine.includes(i)?'p':foe.includes(i)?'e':'n',level:1,gar:mine.includes(i)||foe.includes(i)?3:2}));
 cities[mine[0]].level=2;cities[foe[0]].level=2;
 return{side,day:0,cities,res:{p:{g:150,i:50,s:40},e:{g:150,i:50,s:40}},truce:0,trade:0,rel:40,speed:1,paused:true,acc:0,over:false,fl:[],logs:[],
  pc:side==='ua'?0x2f6fd1:0xc0392b,ec:side==='ua'?0xc0392b:0x2f6fd1}}
const score=o=>G.cities.filter(c=>c.owner===o).reduce((a,c)=>a+100+c.level*25+c.gar*5,0);
const own=o=>G.cities.map((c,i)=>c.owner===o?i:-1).filter(i=>i>=0);
function addLn(d,t,cl){const j=$('#journal'),e=document.createElement('div'),sp=document.createElement('span');e.className='ln '+cl;sp.textContent='Д'+d;e.append(sp,t);j.prepend(e);while(j.children.length>12)j.lastChild.remove()}
function log(t,cl=''){G.logs.unshift({d:G.day,t,cl});G.logs.length=Math.min(G.logs.length,12);addLn(G.day,t,cl)}
function income(o){let g=0,i=0,s=0;for(const c of G.cities)if(c.owner===o){g+=3*c.level;i+=1.5*c.level;s+=2*c.level-c.gar*.3}
 if(G.trade>0)g*=1.25;return{g,i,s}}

/* ---------- города ---------- */
const O=[],BOX=new THREE.BoxGeometry(1,1,1),BM=[0xb9b4a8,0x9aa0a8,0xcfc6b0].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.8})),TM=new THREE.MeshStandardMaterial({color:0x8d99a6,metalness:.4,roughness:.4});
const SQ=new THREE.BoxGeometry(.8,.5,1.2),hitMat=new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false});
CITIES.forEach((c,i)=>{const g=new THREE.Group();g.position.set(c[1],CH,c[2]);scene.add(g);
 const mk=(geo,op)=>{const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({transparent:true,opacity:op,depthWrite:false,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.y=.35;g.add(m);return m};
 const disc=mk(new THREE.CircleGeometry(8.4,48),.22),ring=mk(new THREE.RingGeometry(8.4,9,48),.6),selR=mk(new THREE.RingGeometry(9.6,10.3,48),1);selR.material.color.set(0xffffff);selR.visible=false;
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,7,6),new THREE.MeshStandardMaterial({color:0xdddddd}));pole.position.set(0,3.5,0);g.add(pole);
 const flag=new THREE.Mesh(new THREE.PlaneGeometry(2.2,1.3),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));flag.position.set(1.1,6.3,0);g.add(flag);
 const hit=new THREE.Mesh(new THREE.CylinderGeometry(9,9,16,16),hitMat);hit.position.y=7;hit.userData.id=i;g.add(hit);
 const bg=new THREE.Group(),un=new THREE.Group();g.add(bg,un);
 const lb=document.createElement('div');lb.className='lb';$('#labels').appendChild(lb);
 O.push({g,disc,ring,selR,flag,bg,un,hit,lb,bl:0,uk:''})});
function build(i){const o=O[i],c=G.cities[i];o.bg.clear();const n=6+c.level*6,rad=3+c.level*.9;
 for(let k=0;k<n;k++){const a=hash(i*13+k,1)*6.28,r=Math.sqrt(hash(i*7+k,2))*rad,w=.8+hash(k,i)*.7,h=.7+hash(k+3,i)*c.level*1.3+(r<2?c.level*.8:0);
  const m=new THREE.Mesh(BOX,BM[k%3]);m.scale.set(w,h,w);m.position.set(Math.cos(a)*(r+1.2),h/2,Math.sin(a)*(r+1.2));m.rotation.y=hash(k,9)*3;m.castShadow=m.receiveShadow=true;o.bg.add(m)}
 const th=3+c.level*1.5,t=new THREE.Mesh(BOX,TM);t.scale.set(1.2,th,1.2);t.position.set(-1.5,th/2,-1.5);t.castShadow=true;o.bg.add(t);o.bl=c.level}
function units(i){const o=O[i],c=G.cities[i];o.un.clear();const n=Math.min(c.gar,14),col=colorOf(c.owner);const m=new THREE.MeshStandardMaterial({color:col,roughness:.5,metalness:.3});
 for(let k=0;k<n;k++){const a=k/n*6.283+i,s=new THREE.Mesh(SQ,m);s.position.set(Math.cos(a)*7.2,.55,Math.sin(a)*7.2);s.rotation.y=-a+Math.PI/2;s.castShadow=true;o.un.add(s)}
 o.uk=c.owner+c.gar}
function refresh(){CITIES.forEach((_,i)=>{const o=O[i],c=G.cities[i],col=colorOf(c.owner);
 o.disc.material.color.set(col);o.ring.material.color.set(col);o.flag.material.color.set(col);
 if(o.bl!==c.level)build(i);if(o.uk!==c.owner+c.gar)units(i);
 const t=c.owner==='p'?'p':c.owner==='e'?'e':'';o.lb.className='lb '+t+(i===sel?' sel':'');o.lb.textContent=CITIES[i][0]+'  Ур.'+c.level+'  Гар.'+c.gar;o.selR.visible=i===sel})}

/* ---------- эффекты ---------- */
const FX=[],PT=[];
function shoot(a,b,col,fn){const m=new THREE.Mesh(new THREE.SphereGeometry(.9,12,12),new THREE.MeshBasicMaterial({color:col}));scene.add(m);
 FX.push({m,a:new THREE.Vector3(CITIES[a][1],CH+1,CITIES[a][2]),b:new THREE.Vector3(CITIES[b][1],CH+1,CITIES[b][2]),t:0,fn})}
function burst(i,col){const n=90,p=new Float32Array(n*3),v=[];for(let k=0;k<n;k++){p.set([CITIES[i][1],CH+3,CITIES[i][2]],k*3);v.push(new THREE.Vector3((Math.random()-.5)*14,Math.random()*14,(Math.random()-.5)*14))}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));const m=new THREE.Points(g,new THREE.PointsMaterial({color:col,size:.8,transparent:true}));scene.add(m);PT.push({m,v,l:1.4})}
function anim(dt){
 for(let k=FX.length-1;k>=0;k--){const f=FX[k];f.t+=dt/1.4;if(f.t>=1){scene.remove(f.m);FX.splice(k,1);f.fn();continue}f.m.position.lerpVectors(f.a,f.b,f.t);f.m.position.y+=Math.sin(Math.PI*f.t)*7}
 for(let k=PT.length-1;k>=0;k--){const p=PT[k];p.l-=dt;if(p.l<=0){scene.remove(p.m);PT.splice(k,1);continue}const a=p.m.geometry.attributes.position;
  p.v.forEach((v,j)=>{v.y-=14*dt;a.setXYZ(j,a.getX(j)+v.x*dt,a.getY(j)+v.y*dt,a.getZ(j)+v.z*dt)});a.needsUpdate=true;p.m.material.opacity=p.l/1.4}
 if(G)O.forEach((o,i)=>{o.flag.rotation.y=Math.sin(tt*3+i)*.35;o.ring.material.opacity=.45+.2*Math.sin(tt*2+i);if(o.selR.visible){o.selR.rotation.z+=dt;o.selR.scale.setScalar(1+.04*Math.sin(tt*5))}})}

/* ---------- действия ---------- */
const canTruce=o=>G.truce>0&&o!=='n';
function upgrade(i,o){const c=G.cities[i],r=G.res[o],cg=60*c.level,ci=20*c.level;if(c.owner!==o||c.level>=4||r.g<cg||r.i<ci)return false;r.g-=cg;r.i-=ci;c.level++;if(o==='p')log('Город '+CITIES[i][0]+' развит до уровня '+c.level+'.','good');return true}
function recruit(i,o){const c=G.cities[i],r=G.res[o];if(c.owner!==o||c.gar>=20||r.g<30||r.i<10)return false;r.g-=30;r.i-=10;c.gar++;return true}
function launch(i,j,o){const c=G.cities[i],t=G.cities[j],r=G.res[o];
 if(c.owner!==o||c.gar<2||r.s<5||!ADJ[i].includes(j)||(t.owner!==o&&canTruce(t.owner)))return false;
 r.s-=5;const send=Math.max(1,Math.floor(c.gar*.7));c.gar-=send;
 if(o==='p')log('Отряды ('+send+') выдвинулись из '+CITIES[i][0]+' к '+CITIES[j][0]+'.');
 const f={i,j,o,send};G.fl.push(f);fly(f);return true}
function fly(f){shoot(f.i,f.j,colorOf(f.o),()=>{if(!G||G.over)return;const k=G.fl.indexOf(f);if(k>=0)G.fl.splice(k,1);arrive(f)})}
function arrive({i,j,o,send}){const t=G.cities[j];
 if(t.owner===o){t.gar+=send;ui();return}
 const att=send*(.85+Math.random()*.3),def=t.gar*(1+(t.level-1)*.12)*(.85+Math.random()*.3)*1.1;
 if(att>def){t.owner=o;t.gar=Math.max(1,Math.round(send-def*.6));burst(j,colorOf(o));log(CITIES[j][0]+' перешёл под контроль '+(o==='p'?'игрока':'противника')+'.',o==='p'?'good':'bad')}
 else{t.gar=Math.max(1,Math.round(t.gar-att*.5));log('Попытка взять '+CITIES[j][0]+' отбита.',o==='p'?'bad':'good')}
 ui();finish()}
function ai(){const R=G.res.e,mine=own('e');if(!mine.length)return;
 if(G.truce<=0&&R.s>=5){let b=null;for(const i of mine){const c=G.cities[i];if(c.gar<4)continue;for(const j of ADJ[i]){const t=G.cities[j];if(t.owner==='e')continue;const sc=c.gar*.7-t.gar*1.1;if(sc>0&&(!b||sc>b.sc))b={i,j,sc}}}
  if(b&&Math.random()<.7){launch(b.i,b.j,'e');return}}
 if(R.g>=60&&R.i>=20){const u=mine.filter(i=>G.cities[i].level<4).sort((a,b)=>G.cities[a].level-G.cities[b].level)[0];if(u!==undefined&&upgrade(u,'e'))return}
 if(R.g>=30&&R.i>=10)recruit(mine.reduce((a,b)=>G.cities[a].gar<=G.cities[b].gar?a:b),'e')}
function day(){G.day++;
 for(const o of['p','e']){const n=income(o),r=G.res[o];r.g+=n.g;r.i+=n.i;r.s+=n.s;
  if(r.s<0){r.s=0;const l=own(o).filter(i=>G.cities[i].gar>1);if(l.length){G.cities[l[0]].gar--;if(o==='p')log('Нехватка снабжения: гарнизон '+CITIES[l[0]][0]+' ослаб.','bad')}}}
 if(G.truce>0&&--G.truce===0)log('Перемирие закончилось.','bad');if(G.trade>0)G.trade--;
 if(G.day%2===0)ai();ui();finish()}
function finish(){if(G.over)return;let t=null;
 if(!own('p').length)t='ПОРАЖЕНИЕ';else if(!own('e').length)t='ПОБЕДА';else if(G.day>=180)t=score('p')>=score('e')?'ПОБЕДА ПО ОЧКАМ':'ПОРАЖЕНИЕ ПО ОЧКАМ';
 if(t){G.over=true;clearSave();sv=null;const m=$('#modal');m.innerHTML='<div>'+t+'</div><div style="font-size:16px">Очки: '+score('p')+' : '+score('e')+'</div><button id="bEnd">В главное меню</button>';m.classList.remove('hidden');$('#bEnd').onclick=()=>{m.classList.add('hidden');toMenu()}}}
let sv=peekSave(CITIES.length),lastSave=Date.now();
function save(manual){if(!G||!playing||G.over)return false;lastSave=Date.now();const ok=saveGame(G);if(ok)sv=peekSave(CITIES.length);
 log(ok?(manual?'Игра сохранена.':'Автосохранение выполнено.'):'Не удалось сохранить игру: хранилище браузера недоступно.',ok?'good':'bad');ui();return ok}

/* ---------- интерфейс ---------- */
const btn=(a,t,dis)=>`<button data-a="${a}" ${dis?'disabled':''}>${t}</button>`;
function ui(){if(!G)return;const r=G.res.p;$('#bLoad').disabled=!sv;
 $('#r-gold b').textContent=Math.floor(r.g);$('#r-ind b').textContent=Math.floor(r.i);$('#r-sup b').textContent=Math.floor(r.s);$('#r-day b').textContent=G.day;
 $('#r-score').innerHTML='ОЧКИ <b>'+score('p')+'</b> : <b class="en">'+score('e')+'</b>';
 document.querySelectorAll('[data-sp]').forEach(b=>b.classList.toggle('on',(+b.dataset.sp===0)===G.paused&&(G.paused||+b.dataset.sp===G.speed)));
 let h='';
 if(sel>=0){const c=G.cities[sel],n=income(c.owner==='n'?'x':c.owner);
  h+=`<h2>${CITIES[sel][0]}</h2><div class="tag ${c.owner}">${c.owner==='p'?'ВАШ ГОРОД':c.owner==='e'?'ПРОТИВНИК':'НЕЙТРАЛЬНЫЙ'}</div>
  <div class="stat">Уровень<b>${c.level}/4</b></div><div class="stat">Гарнизон<b>${c.gar}</b></div><div class="stat">Доход города<b>+${3*c.level} з / +${1.5*c.level} п</b></div>`;
  if(c.owner==='p')h+='<h3>РАЗВИТИЕ</h3>'+btn('up',`Развить город (${60*c.level} з, ${20*c.level} п)`,c.level>=4||r.g<60*c.level||r.i<20*c.level)+btn('rec','Нанять отряд (30 з, 10 п)',c.gar>=20||r.g<30||r.i<10);
  if(c.owner==='n')h+='<h3>ДИПЛОМАТИЯ</h3>'+btn('join','Присоединить мирно (80 з, шанс 60%)',r.g<80);
  h+='<h3>ПРИКАЗЫ (снабж. 5)</h3>';
  const from=c.owner==='p'?ADJ[sel].filter(j=>true).map(j=>[sel,j]):ADJ[sel].filter(j=>G.cities[j].owner==='p').map(j=>[j,sel]);
  from.forEach(([a,b])=>{const t=G.cities[b],ca=G.cities[a],mv=t.owner==='p',bad=ca.owner!=='p'?true:ca.gar<2||r.s<5||(!mv&&canTruce(t.owner));
   h+=btn(`go:${a}:${b}`,(mv?'Перебросить: ':'Атаковать: ')+`${CITIES[a][0]} → ${CITIES[b][0]}`,bad)});
  if(!from.length)h+='<div class="stat">Нет соседних ваших городов</div>'}
 else h+='<h2>КОМАНДНЫЙ ЦЕНТР</h2><div class="stat">Выберите город на карте</div>';
 h+=`<h3>ДИПЛОМАТИЯ С ПРОТИВНИКОМ</h3><div class="stat">Отношения<b>${Math.round(G.rel)}</b></div><div class="bar"><i style="width:${G.rel}%"></i></div>
 <div class="stat">Перемирие<b>${G.truce>0?G.truce+' дн.':'нет'}</b></div><div class="stat">Торговля<b>${G.trade>0?G.trade+' дн.':'нет'}</b></div>`
 +btn('truce','Предложить перемирие (20 з)',r.g<20||G.truce>0)+btn('trade','Торговый договор (30 з)',r.g<30||G.truce<=0||G.trade>0);
 $('#panel').innerHTML=h;refresh()}
$('#panel').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled||G.over)return;const[a,x,y]=b.dataset.a.split(':'),r=G.res.p;
 if(a==='up')upgrade(sel,'p');else if(a==='rec')recruit(sel,'p');
 else if(a==='go')launch(+x,+y,'p');
 else if(a==='join'){r.g-=80;if(Math.random()<.6){G.cities[sel].owner='p';burst(sel,G.pc);log(CITIES[sel][0]+' присоединился по договору.','good')}else log('Дипломатия с '+CITIES[sel][0]+' провалилась.','bad')}
 else if(a==='truce'){r.g-=20;if(Math.random()<.35+G.rel/200){G.truce=25;G.rel=Math.min(100,G.rel+10);log('Заключено перемирие на 25 дней.','good')}else{G.rel=Math.max(0,G.rel-5);log('Противник отклонил перемирие.','bad')}}
 else if(a==='trade'){r.g-=30;G.trade=40;G.rel=Math.min(100,G.rel+5);log('Подписан торговый договор: доход +25% на 40 дней.','good')}
 ui()});
document.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{const s=+b.dataset.sp;if(s===0)G.paused=true;else{G.paused=false;G.speed=s}ui()});
$('#bSave').onclick=()=>save(true);
$('#bLoad').onclick=()=>dlg('Загрузить сохранённую игру? Несохранённый прогресс будет потерян.',[['Загрузить',doLoad],['Отмена']]);
$('#bMenu').onclick=()=>dlg('Выйти в главное меню?',[['Сохранить и выйти',()=>{if(G.over||save(true))toMenu()}],['Выйти без сохранения',toMenu],['Отмена']]);

/* ---------- меню ---------- */
function scr(id){document.querySelectorAll('.scr').forEach(s=>s.classList.add('hidden'));$(id).classList.remove('hidden')}
function dlg(text,opts){const d=$('#dlg'),t=document.createElement('div'),row=document.createElement('div');t.style.cssText='font-size:20px;max-width:560px;text-align:center';t.textContent=text;row.className='row';
 opts.forEach(([l,fn])=>{const b=document.createElement('button');b.textContent=l;b.onclick=()=>{d.classList.add('hidden');if(fn)fn()};row.appendChild(b)});d.replaceChildren(t,row);d.classList.remove('hidden')}
function clearFX(){FX.forEach(f=>scene.remove(f.m));FX.length=0;PT.forEach(p=>scene.remove(p.m));PT.length=0}
function menuSave(){const b=$('#bCont');b.disabled=!sv;b.textContent=sv?'Продолжить игру (день '+sv.day+')':'Продолжить игру'}
function toMenu(){clearFX();playing=false;$('#hud').classList.add('hidden');$('#menu').classList.remove('hidden');scr('#m-main');menuSave();sel=-1;G=newState('ua');G.paused=true;O.forEach(o=>{o.bl=0;o.uk=''});refresh()}
function start(state,loaded){clearFX();G=state;sel=-1;$('#journal').innerHTML='';O.forEach(o=>{o.bl=0;o.uk=''});playing=true;lastSave=Date.now();$('#menu').classList.add('hidden');$('#hud').classList.remove('hidden');
 const m=own('p')[0];tg.x=CITIES[m][1];tg.z=CITIES[m][2];tg.dist=75;
 if(loaded){G.logs.slice().reverse().forEach(l=>addLn(l.d,l.t,l.cl));G.fl.forEach(fly);log('Игра загружена: день '+G.day+'. Игра на паузе.','good')}
 else log('Командование принято. Сторона: '+(G.side==='ua'?'Украина':'Россия')+'. Вымышленный регион, абстрактное противостояние.');
 ui()}
function doLoad(){const r=loadGame(CITIES.length);if(!r.ok){dlg(r.reason,[['OK']]);return}start(r.state,true)}
$('#bNew').onclick=()=>sv?dlg('Найдено сохранение (день '+sv.day+(sv.t?', '+new Date(sv.t).toLocaleString('ru-RU'):'')+'). Начать новую игру? Старое сохранение будет перезаписано при следующем сохранении.',[['Начать новую игру',()=>scr('#m-side')],['Отмена']]):scr('#m-side');$('#bSet').onclick=()=>scr('#m-set');
document.querySelectorAll('.back').forEach(b=>b.onclick=()=>scr('#m-main'));
document.querySelectorAll('[data-side]').forEach(b=>b.onclick=()=>{start(newState(b.dataset.side));G.paused=false});
document.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{gfx=b.dataset.g;applyGfx()});
$('#bCont').onclick=doLoad;

/* ---------- камера и ввод ---------- */
const tg={x:-20,z:0,yaw:.6,pitch:.95,dist:110},cu={x:-20,y:2,z:0,yaw:.6,pitch:.95,dist:110},keys={};
addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Space'&&playing&&G){G.paused=!G.paused;ui();e.preventDefault()}});
addEventListener('keyup',e=>keys[e.code]=false);
let drag=null;const cv=$('#gl');
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{drag={b:e.button,x:e.clientX,y:e.clientY,mv:0}});
addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.mv+=Math.abs(dx)+Math.abs(dy);
 if(drag.b===2){tg.yaw-=dx*.005;tg.pitch=clamp(tg.pitch+dy*.004,.25,1.35)}});
addEventListener('pointerup',e=>{if(drag&&drag.b===0&&drag.mv<5&&playing&&e.target===cv)pick(e);drag=null});
cv.addEventListener('wheel',e=>{tg.dist=clamp(tg.dist*(1+Math.sign(e.deltaY)*.1),14,150);e.preventDefault()},{passive:false});
const ray=new THREE.Raycaster();
function pick(e){ray.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1),cam);
 const h=ray.intersectObjects(O.map(o=>o.hit),false)[0];sel=h?h.object.userData.id:-1;ui()}
function camUpdate(dt){
 if(!playing)tg.yaw+=dt*.07;
 else{const sp=dt*(.6+tg.dist*.5)*(keys.ShiftLeft?2:1),fx=-Math.sin(tg.yaw),fz=-Math.cos(tg.yaw);
  if(keys.KeyW){tg.x+=fx*sp;tg.z+=fz*sp}if(keys.KeyS){tg.x-=fx*sp;tg.z-=fz*sp}if(keys.KeyA){tg.x+=fz*sp;tg.z-=fx*sp}if(keys.KeyD){tg.x-=fz*sp;tg.z+=fx*sp}
  tg.x=clamp(tg.x,-75,75);tg.z=clamp(tg.z,-75,75)}
 const k=1-Math.exp(-dt*9);for(const p of['x','z','yaw','pitch','dist'])cu[p]=L(cu[p],tg[p],k);cu.y=L(cu.y,Math.max(H(cu.x,cu.z),SEA),k);
 const cp=Math.cos(cu.pitch);cam.position.set(cu.x+Math.sin(cu.yaw)*cp*cu.dist,cu.y+Math.sin(cu.pitch)*cu.dist,cu.z+Math.cos(cu.yaw)*cp*cu.dist);cam.lookAt(cu.x,cu.y,cu.z)}
const v3=new THREE.Vector3();
function labels(){O.forEach((o,i)=>{v3.set(CITIES[i][1],CH+(G?.cities[i].level||1)*1.5+9,CITIES[i][2]).project(cam);
 o.lb.style.display=v3.z<1&&Math.abs(v3.x)<1.1?'block':'none';o.lb.style.left=(v3.x+1)/2*innerWidth+'px';o.lb.style.top=(1-v3.y)/2*innerHeight+'px'})}

/* ---------- цикл ---------- */
let last=performance.now(),tt=0;
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;tt+=dt;
 if(playing&&G&&!G.over&&Date.now()-lastSave>=300000)save(false);
 if(G&&playing&&!G.paused&&!G.over){G.acc+=dt*G.speed;while(G.acc>=2.5){G.acc-=2.5;day()}}
 const a=.9+.55*Math.sin(tt*.03);sun.position.set(90*Math.cos(a)+cu.x,80*Math.sin(a)+30,50+cu.z);sun.target.position.set(cu.x,0,cu.z);sun.intensity=1.5+Math.sin(a)*1.3;hemi.intensity=.5+.4*Math.sin(a);
 water.position.y=SEA+Math.sin(tt*.8)*.06;camUpdate(dt);anim(dt);labels();R.render(scene,cam);requestAnimationFrame(frame)}
applyGfx();toMenu();requestAnimationFrame(frame);

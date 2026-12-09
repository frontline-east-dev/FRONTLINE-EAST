// Система сохранений FRONTLINE: EAST (чистая логика, без DOM — легко тестировать)
const KEY='fle_save',VER=2;
const int=(v,lo,hi,d)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,Math.round(v))):d;
const fin=v=>{if(!Number.isFinite(v))throw new Error('неверное значение ресурса');return v};

// Проверка и нормализация состояния. Бросает Error, если данные повреждены.
export function validate(s,n){
 if(!s||typeof s!=='object')throw new Error('неверный формат данных');
 if(s.side!=='ua'&&s.side!=='ru')throw new Error('неизвестная сторона');
 if(!Array.isArray(s.cities)||s.cities.length!==n)throw new Error('неверное число городов');
 const cities=s.cities.map(c=>{
  if(!c||!['p','e','n'].includes(c.owner))throw new Error('неверный владелец города');
  return{owner:c.owner,level:int(c.level,1,4,1),gar:int(c.gar,0,99,1)}});
 if(!cities.some(c=>c.owner==='p')||!cities.some(c=>c.owner==='e'))throw new Error('партия уже завершена');
 const res={};
 for(const o of['p','e']){const r=s.res&&s.res[o];if(!r)throw new Error('нет данных о ресурсах');res[o]={g:fin(r.g),i:fin(r.i),s:fin(r.s)}}
 const fl=(Array.isArray(s.fl)?s.fl:[]).filter(f=>f&&['p','e'].includes(f.o)&&Number.isInteger(f.i)&&Number.isInteger(f.j)&&f.i>=0&&f.j>=0&&f.i<n&&f.j<n&&f.i!==f.j)
  .map(f=>({i:f.i,j:f.j,o:f.o,send:int(f.send,1,99,1)}));
 const logs=(Array.isArray(s.logs)?s.logs:[]).slice(0,12).map(l=>{l=l||{};return{d:int(l.d,0,999,0),t:String(l.t||''),cl:l.cl==='good'||l.cl==='bad'?l.cl:''}});
 const ua=s.side==='ua';
 return{side:s.side,day:int(s.day,0,180,0),cities,res,truce:int(s.truce,0,99,0),trade:int(s.trade,0,99,0),rel:int(s.rel,0,100,40),
  speed:[1,2,4].includes(s.speed)?s.speed:1,paused:true,acc:0,over:false,fl,logs,pc:ua?0x2f6fd1:0xc0392b,ec:ua?0xc0392b:0x2f6fd1}}

// Запись. Возвращает true/false (false — хранилище недоступно или переполнено).
export function saveGame(G,store=globalThis.localStorage){
 try{store.setItem(KEY,JSON.stringify({v:VER,t:Date.now(),state:G}));return true}catch(e){return false}}

// Краткая информация о сохранении или null, если его нет / оно повреждено.
export function peekSave(n,store=globalThis.localStorage){
 try{const raw=store.getItem(KEY);if(!raw)return null;const o=JSON.parse(raw),s=validate(o.state||o,n);return{day:s.day,side:s.side,t:o.t||0}}catch(e){return null}}

// Загрузка с проверкой. Возвращает {ok:true,state} или {ok:false,reason}.
export function loadGame(n,store=globalThis.localStorage){
 let raw;try{raw=store.getItem(KEY)}catch(e){return{ok:false,reason:'Хранилище браузера недоступно.'}}
 if(!raw)return{ok:false,reason:'Сохранение не найдено.'};
 try{const o=JSON.parse(raw);return{ok:true,state:validate(o.state||o,n)}}
 catch(e){return{ok:false,reason:'Сохранение повреждено ('+e.message+').'}}}

export function clearSave(store=globalThis.localStorage){try{store.removeItem(KEY)}catch(e){}}

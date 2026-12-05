(function(){
"use strict";
const G=typeof window!=="undefined"?window:globalThis;

/* ───────────── configuration (edit here) ───────────── */
const VARS=["Normal","Shiny","Dark","Mystic","Metallic","Shadow"];
const SS=[1,5],DMM=[2,3,4],NONNORMAL=[1,2,3,4,5];
const EVENT={title:"Vortex Christmas Bingo",start:"2026-12-01",end:"2026-12-31"};
const KEY="tempest.bingo.v1";
const EXP_GOAL=3000000;
const FULL_BOARD_PD=25;
/* Fixed rules chosen by the clan admin. */
const RULES={enforce:true,forcesFour:true,perParadox:true,rotm:"Snorlax (Snowman)"};
const DEFAULTS=RULES;
const MYTH=new Set(["Mew","Celebi","Jirachi","Deoxys","Phione","Manaphy","Darkrai","Shaymin","Arceus","Victini","Keldeo","Meloetta","Genesect","Diancie","Hoopa","Volcanion","Magearna","Marshadow","Zeraora","Meltan","Melmetal","Zarude","Pecharunt"]);
const ICON_DIR="data/quiz/items/";
const ROW_R=[{q:"5X",n:5,img:"beast-ball",name:"Beast Ball"},{q:"1X",n:1,img:"exp-boost",name:"Exp Boost"},{q:"10X",n:10,img:"gimmighoul-coin",name:"Gimmighoul Coin"},{q:"5X",n:5,img:"venusaurite",name:"Mega Stone (your choice)"},{q:"5M",pd:1,name:"pds"}];
const COL_R=[{q:"3X",n:3,img:"vortex-ball",name:"Vortex Ball"},{q:"1X",n:1,img:"max-soup",name:"Max Soup"},{q:"10X",n:10,img:"meltan-candy",name:"Meltan Candy"},{q:"Promo",n:1,img:"event-ticket",name:"Random Premium promo"},{q:"10X",n:10,img:"master-ball",name:"Master Ball"}];
const DIAG_R={q:"10X",n:10,img:"mystery-box",name:"Mystery Box"};

/* ───────────── species helpers ───────────── */
let _P=null,_IDX=null;
const P=()=>_P||(_P=((G.VORTEX_DATA||{}).pokemon)||{});
const norm=s=>String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]/g,"");
function idx(){
  if(_IDX)return _IDX;
  _IDX=new Map();
  for(const n in P()){const k=norm(n);if(!_IDX.has(k))_IDX.set(k,n)}
  return _IDX;
}
const baseName=n=>String(n).replace(/ \(.*$/,"");
const dexNum=sp=>parseInt(sp.dex,10);
const isStarter=sp=>sp.class==="Starter";
const isFirstStage=sp=>!evoData().inn.has(sp.name);
const isRare=sp=>sp.class==="Starter"||((sp.rarity==="rare"||sp.spawn_rarity==="Rare")&&isFirstStage(sp));
const isMyth=sp=>MYTH.has(baseName(sp.name));
const LEGEND_EXTRA=new Set(["Koraidon","Miraidon"]);
const isParadox=sp=>sp.class==="Paradox"&&!LEGEND_EXTRA.has(baseName(sp.name));
const isLegendary=sp=>!isMyth(sp)&&(sp.class==="Legendary"||LEGEND_EXTRA.has(baseName(sp.name)));
const isUB=sp=>sp.class==="Ultra Beast";
const isMega=sp=>sp.class==="Mega";
const isRoamLeg=sp=>isLegendary(sp)&&((sp.location&&sp.location.kind==="roaming")||sp.roaming_type==="permanent");
const isRarePlus=sp=>["rare","legendary","ultra beast","paradox"].includes(sp.rarity)||sp.spawn_rarity==="Rare"||sp.spawn_rarity==="Legendary"||["Legendary","Ultra Beast","Paradox"].includes(sp.class);

function resolveName(raw){
  const s=String(raw||"").trim().replace(/\s+/g," ");
  if(!s)return{err:"Enter a Pokémon name."};
  const I=idx();
  let hit=I.get(norm(s));
  if(hit)return{name:hit,variant:null};
  const m=s.match(/^(normal|shiny|dark|mystic|metallic|shadow)\s+(.+)$/i);
  if(m){
    hit=I.get(norm(m[2]));
    if(hit)return{name:hit,variant:m[1][0].toUpperCase()+m[1].slice(1).toLowerCase()};
  }
  const q=norm(m?m[2]:s),sg=[];
  if(q.length>=2){
    for(const [k,n] of I){if(k.startsWith(q)){sg.push(n);if(sg.length>=6)break}}
    if(sg.length<6)for(const [k,n] of I){if(!sg.includes(n)&&k.includes(q)){sg.push(n);if(sg.length>=6)break}}
  }
  return{err:`“${s}” is not a Pokémon in the app’s data.`,suggest:sg};
}

/* evolution lines (rare and above) */
let _EVO=null;
function evoData(){
  if(_EVO)return _EVO;
  const pk=P(),SKIP=/\((Mega|Gigantamax)/,out=new Map(),inn=new Set();
  const link=(a,b)=>{if(!pk[a]||!pk[b]||a===b||SKIP.test(a)||SKIP.test(b))return;
    if(!out.has(a))out.set(a,new Set());out.get(a).add(b);inn.add(b)};
  for(const n in pk){
    for(const e of pk[n].evolves_into||[])link(n,e.to);
    for(const e of pk[n].evolves_from||[])link(e.from,n);
  }
  const paths=[];
  const walk=(n,path)=>{
    const p2=path.concat(n),nx=out.get(n);
    if(!nx||!nx.size){if(p2.length>=2)paths.push(p2);return}
    for(const m of nx)if(!p2.includes(m))walk(m,p2);
  };
  for(const n of out.keys())if(!inn.has(n))walk(n,[]);
  const lines=paths.filter(p=>isRarePlus(pk[p[0]]));
  const byName=new Map();
  lines.forEach((p,i)=>{for(const n of p){if(!byName.has(n))byName.set(n,[]);byName.get(n).push(i)}});
  _EVO={lines,byName,inn};
  return _EVO;
}

/* ───────────── board definition ───────────── */
const set=(...slots)=>()=>slots.map(s=>Array.isArray(s)?s:[s]);
const TILES=[
 {id:"starters3",short:"3 Starters",label:"Catch 3 Starters",kind:"count",need:3,sp:isStarter,desc:"Catch 3 Starter-class Pokémon, any variant. Several entries with the same Pokémon ID count once."},
 {id:"regis",short:"Regis",label:"Complete the Regis (3)",kind:"set",slots:set("Regirock","Regice","Registeel"),desc:"Regirock, Regice and Registeel, any variant."},
 {id:"ssRare",short:"S/S Rare",label:"1 Shiny or Shadow Rare",kind:"count",need:1,sp:isRare,vars:SS,desc:"One Rare Pokémon in its Shiny or Shadow variant. Rare means a first-stage Pokémon with wild spawn rarity “rare”, or any Starter."},
 {id:"dogs",short:"Dog Trio",label:"Complete the Dog Trio",kind:"set",slots:set("Raikou","Entei","Suicune"),desc:"Raikou, Entei and Suicune, any variant."},
 {id:"exp",short:"3m Exp",label:"Train 3m Exp",kind:"exp",need:EXP_GOAL,desc:"Train 3,000,000 Exp. Not a catch: add the Exp you trained below."},
 {id:"dmmRare",short:"D/M/M Rare",label:"Dark/Mys/Meta Rare (1 of each)",kind:"dmm",sp:isRare,vars:DMM,desc:"A Rare Pokémon in each of Dark, Mystic and Metallic. Rare means a first-stage Pokémon with wild spawn rarity “rare”, or any Starter. The three can be different Pokémon."},
 {id:"ssStarter",short:"S/S Starter",label:"1 Shiny or Shadow Starter",kind:"count",need:1,sp:isStarter,vars:SS,desc:"One Starter-class Pokémon in its Shiny or Shadow variant."},
 {id:"tapus",short:"Tapus",label:"Catch 3 of the Tapus",kind:"set",of:3,slots:set("Tapu Koko","Tapu Lele","Tapu Bulu","Tapu Fini"),desc:"Tapu Koko, Tapu Lele, Tapu Bulu and Tapu Fini, any variant. Any 3 of the 4 complete the tile."},
 {id:"clandex",short:"Clan Dex",label:"1 Clan Dex",kind:"clandex",need:1,desc:"One catch that fills a gap in the Clan Dex (a Pokémon and variant the clan has not registered). Checked against the published clan dex at the moment you log it."},
 {id:"creation",short:"Creation Trio",label:"Complete the Creation Trio",kind:"set",slots:set(["Dialga","Dialga (Origin)"],["Palkia","Palkia (Origin)"],["Giratina","Giratina (Origin)"]),desc:"Dialga, Palkia and Giratina (Origin forms are accepted), any variant."},
 {id:"mega",short:"Mega",label:"Catch and evolve into Mega",kind:"count",need:1,sp:isMega,desc:"One Mega Pokémon (log the Mega form)."},
 {id:"lakes",short:"Lake Trio",label:"Complete the Lake Trio",kind:"set",slots:set("Uxie","Mesprit","Azelf"),desc:"Uxie, Mesprit and Azelf, any variant."},
 {id:"varUB",short:"Variant UB",label:"1 Variant UB",kind:"count",need:1,sp:isUB,vars:NONNORMAL,desc:"One Ultra Beast in any non-Normal variant (Shiny, Dark, Mystic, Metallic or Shadow)."},
 {id:"ssLegend",short:"S/S Legendary",label:"1 Shiny or Shadow Legendary",kind:"count",need:1,sp:isLegendary,vars:SS,desc:"One Legendary (Mythicals are separate) in its Shiny or Shadow variant."},
 {id:"dmmMyth",short:"D/M/M Mythical",label:"Dark/Mys/Meta Mythical (1 of each)",kind:"dmm",sp:isMyth,vars:DMM,desc:"A Mythical in each of Dark, Mystic and Metallic."},
 {id:"birds",short:"Bird Trio",label:"Complete the Bird Trio",kind:"set",slots:set("Articuno","Zapdos","Moltres"),desc:"Articuno, Zapdos and Moltres (the Kanto birds), any variant."},
 {id:"ssMyth",short:"S/S Mythical",label:"1 Shiny or Shadow Mythical",kind:"count",need:1,sp:isMyth,vars:SS,desc:"One Mythical in its Shiny or Shadow variant."},
 {id:"evo",short:"Evo line",label:"Complete an evolution line from Rare and above",kind:"evo",desc:"Log every stage of one evolution line whose first stage is Rare or better (for example Bulbasaur, Ivysaur and Venusaur). Any variant."},
 {id:"dmmStarter",short:"D/M/M Starter",label:"Dark/Mys/Meta Starter (1 of each)",kind:"dmm",sp:isStarter,vars:DMM,desc:"A Starter in each of Dark, Mystic and Metallic."},
 {id:"ruins",short:"Ruins",label:"Catch 3 of the Treasure of Ruin",kind:"set",of:3,slots:set("Wo-Chien","Chien-Pao","Ting-Lu","Chi-Yu"),desc:"Wo-Chien, Chien-Pao, Ting-Lu and Chi-Yu, any variant. Any 3 of the 4 complete the tile."},
 {id:"rotm",short:"ROTM",label:"ROTM",kind:"count",need:1,vars:[0],mk:S=>{const r=S.rotm?resolveName(S.rotm):null,n=r&&r.name;return sp=>!!n&&sp.name===n},desc:"This month’s Roamer of the Month ("+RULES.rotm+"). Previous ROTMs no longer count."},
 {id:"ub",short:"UB",label:"1 UB",kind:"count",need:1,sp:isUB,desc:"One Ultra Beast, any variant."},
 {id:"dmmLegend",short:"D/M/M Legendary",label:"Dark/Mys/Met Legendary (1 of each)",kind:"dmm",sp:isLegendary,vars:DMM,desc:"A Legendary (not a Mythical) in each of Dark, Mystic and Metallic."},
 {id:"forces",short:"Forces",label:"Catch 3 of the Forces of Nature",kind:"set",of:3,slots:S=>{const a=[["Tornadus","Tornadus (Therian)"],["Thundurus","Thundurus (Therian)"],["Landorus","Landorus (Therian)"]];if(!S||S.forcesFour)a.push(["Enamorus","Enamorus (Therian)"]);return a},desc:"Tornadus, Thundurus, Landorus and Enamorus, any variant (Therian forms accepted). Any 3 of the 4 complete the tile."},
 {id:"roamLeg",short:"Roaming Leg.",label:"Roaming Legendary",kind:"count",need:1,sp:isRoamLeg,desc:"One Legendary that roams the map (for example Raikou, Entei, Suicune, Latias, Latios), any variant."}
];
const TILE=Object.fromEntries(TILES.map(t=>[t.id,t]));

const LINES=[];
for(let r=0;r<5;r++)LINES.push({id:"r"+r,label:"Row "+(r+1),cells:[0,1,2,3,4].map(c=>r*5+c),reward:ROW_R[r]});
for(let c=0;c<5;c++)LINES.push({id:"c"+c,label:"Column "+(c+1),cells:[0,1,2,3,4].map(r=>r*5+c),reward:COL_R[c]});
LINES.push({id:"d0",label:"Diagonal ↘",cells:[0,6,12,18,24],reward:DIAG_R});
LINES.push({id:"d1",label:"Diagonal ↙",cells:[4,8,12,16,20],reward:DIAG_R});

/* ───────────── entries and evaluation ───────────── */
const pad=n=>String(n).padStart(2,"0");
function today(){const d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const isDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s);
function daysBetween(a,b){const f=s=>{const p=s.split("-").map(Number);return Date.UTC(p[0],p[1]-1,p[2])};return Math.round((f(b)-f(a))/864e5)}
function eventStatus(t){
  if(t<EVENT.start){const n=daysBetween(t,EVENT.start);return{k:"soon",text:`Starts in ${n} day${n===1?"":"s"} (1 Dec)`}}
  if(t>EVENT.end)return{k:"over",text:"Event ended (31 Dec)"};
  const day=daysBetween(EVENT.start,t)+1,total=daysBetween(EVENT.start,EVENT.end)+1;
  return{k:"live",text:`Day ${day} of ${total} · ${total-day} left`};
}
function isNewClan(name,variant){
  const c=G.VORTEX_CLAN;
  if(!c||!c.owned)return null;
  const o=c.owned[name];
  return !o||!o.includes(variant);
}
function pidKind(p,sp){
  if(!p)return"none";
  if(/^\d{1,4}$/.test(p)&&parseInt(p,10)===dexNum(sp))return"dex";
  return"id";
}
function judge(e,seen,S){
  const sp=P()[e.n];
  if(!sp)return{ok:false,code:"unknown",reason:"Unknown Pokémon"};
  const vi=VARS.indexOf(e.v);
  if(vi<0||!(sp.variants||[]).includes(e.v))return{ok:false,code:"variant",reason:`${e.n} has no ${e.v} variant`};
  const kind=pidKind(e.p,sp);
  const ck=kind==="id"?"p"+e.p:"u"+e.u;
  if(kind==="id"){
    const dk=e.p+"|"+e.n+"|"+e.v;
    if(seen.has(dk))return{ok:false,code:"dup",reason:"Duplicate: same ID, Pokémon and variant already logged"};
    seen.add(dk);
  }
  if(S.enforce&&(e.d<EVENT.start||e.d>EVENT.end))return{ok:false,code:"window",reason:"Outside the event dates (1–31 Dec)"};
  return{ok:true,sp,vi,ck,kind};
}

function evalTile(t,V,pl,S){
  const o={id:t.id,cur:0,need:t.need||0,slots:null,hits:new Set(),autoDone:false,note:""};
  switch(t.kind){
    case"count":{
      const pred=t.mk?t.mk(S):t.sp;
      const h=V.filter(x=>pred(x.sp)&&(!t.vars||t.vars.includes(x.vi)));
      const cks=new Set(h.map(x=>x.ck));
      h.forEach(x=>o.hits.add(x.e.u));
      o.cur=Math.min(cks.size,t.need);
      o.list=h.map(x=>x.e);
      break;
    }
    case"set":{
      const sl=t.slots(S);
      o.need=Math.min(t.of||sl.length,sl.length);
      o.slots=sl.map(names=>{
        const m=V.filter(x=>names.includes(x.e.n));
        m.forEach(x=>o.hits.add(x.e.u));
        return{t:names[0],done:m.length>0,by:m[0]?m[0].e:null};
      });
      o.cur=Math.min(o.slots.filter(s=>s.done).length,o.need);
      break;
    }
    case"dmm":{
      o.need=3;
      o.slots=DMM.map(vi=>{
        const m=V.filter(x=>x.vi===vi&&t.sp(x.sp));
        m.forEach(x=>o.hits.add(x.e.u));
        return{t:VARS[vi],done:m.length>0,by:m[0]?m[0].e:null};
      });
      o.cur=o.slots.filter(s=>s.done).length;
      break;
    }
    case"clandex":{
      const h=V.filter(x=>x.e.cd===1||(x.e.cd===undefined&&isNewClan(x.e.n,x.e.v)===true));
      h.forEach(x=>o.hits.add(x.e.u));
      o.cur=Math.min(new Set(h.map(x=>x.e.n+"|"+x.e.v)).size,t.need);
      o.list=h.map(x=>x.e);
      break;
    }
    case"exp":{
      o.cur=Math.min(pl.exp||0,t.need);
      break;
    }
    case"evo":{
      const E=evoData(),have=new Set(V.map(x=>x.e.n));
      V.forEach(x=>{if(E.byName.has(x.e.n))o.hits.add(x.e.u)});
      const cand=new Set();
      have.forEach(n=>(E.byName.get(n)||[]).forEach(i=>cand.add(i)));
      let best=null;
      cand.forEach(i=>{
        const p=E.lines[i],c=p.filter(n=>have.has(n)).length,r=c/p.length;
        if(!best||r>best.r||(r===best.r&&c>best.c))best={p,c,r};
      });
      if(best){
        o.cur=best.c;o.need=best.p.length;
        o.slots=best.p.map(n=>({t:n,done:have.has(n)}));
      }
      break;
    }
  }
  o.autoDone=t.kind==="evo"?(o.need>0&&o.cur>=o.need):o.cur>=o.need;
  return o;
}

function evaluate(pl,S){
  S=Object.assign({},DEFAULTS,S);
  const seen=new Set(),V=[],bad=[];
  for(const e of pl.entries){
    const j=judge(e,seen,S);
    if(j.ok)V.push(Object.assign({e},j));else bad.push({e,code:j.code,reason:j.reason});
  }
  const par=V.filter(x=>isParadox(x.sp));
  let earned=0;
  if(par.length)earned=S.perParadox?new Set(par.map(x=>x.ck)).size:1;
  const freeAll=(pl.free||[]).filter(id=>TILE[id]);
  const free=freeAll.slice(0,earned);
  const tiles={};
  for(const t of TILES){
    const o=evalTile(t,V,pl,S);
    o.by=o.autoDone?"auto":(pl.manual&&pl.manual[t.id])?"manual":free.includes(t.id)?"free":null;
    o.done=!!o.by;
    tiles[t.id]=o;
  }
  const order=TILES.map(t=>t.id);
  const lines=LINES.map(l=>Object.assign({},l,{done:l.cells.every(i=>tiles[order[i]].done)}));
  const doneCount=order.filter(id=>tiles[id].done).length;
  const full=doneCount===25;
  return{tiles,V,bad,lines,doneCount,lineCount:lines.filter(l=>l.done).length,full,earned,freeUsed:free.length,unbacked:freeAll.length-free.length,rewards:rewardTotals(lines,full)};
}
function rewardTotals(lines,full){
  const tot={};let pd=0;
  for(const l of lines){
    if(!l.done)continue;
    const r=l.reward;
    if(r.pd){pd+=parseFloat(r.q);continue}
    const k=r.img;
    if(!tot[k])tot[k]={img:k,n:0,name:r.name||""};
    tot[k].n+=r.n;
  }
  if(full)pd+=FULL_BOARD_PD;
  return{items:Object.values(tot),pd};
}

/* what did an entry (or an Exp change) do? */
function describe(a,b,ctx){
  ctx=ctx||{};
  const items=[];let progress=false,matched=false;
  for(const t of TILES){
    const x=a.tiles[t.id],y=b.tiles[t.id];
    const touched=ctx.uid&&y.hits.has(ctx.uid);
    if(!x.autoDone&&y.autoDone){
      progress=true;
      items.push(x.by==="manual"||x.by==="free"?{c:"flat",t:`Meets “${t.label}”, which was already crossed off ${x.by==="manual"?"by hand":"with a freebie"}.`}:{c:"ok",t:`Completes “${t.label}”.`});
    }else if(!y.autoDone&&(y.cur!==x.cur||y.need!==x.need)){
      progress=true;
      items.push({c:"up",t:`“${t.label}” ${t.kind==="exp"?fmt(x.cur)+" → "+fmt(y.cur)+" / "+fmt(y.need):x.cur+" → "+y.cur+" / "+(y.need||"?")}.`});
    }else if(touched){
      matched=true;
      items.push({c:"flat",t:`Also matches “${t.label}”, but ${x.autoDone?"it is already complete":"that slot is already filled"}.`});
    }
  }
  b.lines.forEach((l,i)=>{
    if(l.done&&!a.lines[i].done){progress=true;items.push({c:"win",t:`BINGO: ${l.label}. Reward: ${rewardText(l.reward)}.`})}
  });
  if(b.full&&!a.full){progress=true;items.push({c:"win",t:`Full board! Bonus ${FULL_BOARD_PD}m pds.`})}
  if(b.earned>a.earned){progress=true;items.push({c:"win",t:"Paradox freebie earned. Open any unfinished tile and cross it off."})}
  return{items,progress,matched};
}
function nearMiss(entry,sp,vi,ev){
  const out=[];
  for(const t of TILES){
    if(!t.sp||ev.tiles[t.id].autoDone)continue;
    if(t.sp(sp)&&t.vars&&!t.vars.includes(vi)){
      out.push(`It is a valid ${sp.class==="N/A"?"Pokémon":sp.class} for “${t.label}”, but that tile needs ${t.vars.map(v=>VARS[v]).join(" / ")}.`);
      if(out.length>=2)break;
    }
  }
  return out;
}
const fmt=n=>Number(n).toLocaleString("en-US");
function rewardText(r){return r.pd?r.q+" pds":r.q==="Promo"?r.name:r.q+" "+r.name}
function parseAmount(s){
  const m=String(s).trim().replace(/,/g,"").match(/^(-?\d+(?:\.\d+)?)\s*([kmb])?$/i);
  if(!m)return null;
  const mult={k:1e3,m:1e6,b:1e9}[(m[2]||"").toLowerCase()]||1;
  return Math.round(parseFloat(m[1])*mult);
}

/* ───────────── building and cleaning entries ───────────── */
function buildEntry(raw,pidRaw,selVariant,date,opts){
  opts=opts||{};
  const r=resolveName(raw);
  if(r.err)return{err:r.err,suggest:r.suggest};
  const v=r.variant||selVariant||"Normal";
  if(!VARS.includes(v))return{err:"Pick a variant."};
  const pid=String(pidRaw||"").replace(/[#\s]/g,"");
  if(!opts.preview){
    if(!pid)return{err:"Enter the Pokémon ID."};
  }
  if(pid&&!/^\d{1,12}$/.test(pid))return{err:"The Pokémon ID should be digits only."};
  const d=date&&isDate(date)?date:today();
  const cd=isNewClan(r.name,v);
  const e={u:opts.preview?"preview":uid(),n:r.name,v,p:pid,d,t:Date.now()};
  if(cd!==null)e.cd=cd?1:0;
  return{entry:e};
}
function cleanEntry(x){
  if(!x||typeof x.n!=="string"||x.n.length>80||!VARS.includes(x.v))return null;
  const p=String(x.p==null?"":x.p).replace(/[#\s]/g,"");
  if(p&&!/^\d{1,12}$/.test(p))return null;
  const e={u:typeof x.u==="string"&&x.u?x.u.slice(0,40):uid(),n:x.n,v:x.v,p,d:isDate(x.d)?x.d:today(),t:Number.isFinite(x.t)?x.t:Date.now()};
  if(x.cd===0||x.cd===1)e.cd=x.cd;
  return e;
}
function cleanPlayer(p){
  if(!p||typeof p!=="object")return null;
  const entries=(Array.isArray(p.entries)?p.entries:[]).map(cleanEntry).filter(Boolean);
  const manual={};
  if(p.manual&&typeof p.manual==="object")for(const k in p.manual)if(TILE[k]&&p.manual[k])manual[k]=true;
  const free=[...new Set((Array.isArray(p.free)?p.free:[]).filter(id=>TILE[id]))];
  const exp=Number.isFinite(p.exp)&&p.exp>0?Math.round(p.exp):0;
  return{id:typeof p.id==="string"&&p.id?p.id.slice(0,40):uid(),name:String(p.name==null?"":p.name).trim().slice(0,40),entries,manual,free,exp};
}
function newState(){const p=cleanPlayer({id:uid(),name:""});return{v:1,active:p.id,players:[p]}}
function cleanState(x){
  if(!x||typeof x!=="object"||!Array.isArray(x.players))return null;
  const players=x.players.map(cleanPlayer).filter(Boolean);
  if(!players.length)return null;
  const ids=new Set();
  players.forEach(p=>{while(ids.has(p.id))p.id=uid();ids.add(p.id)});
  return{v:1,active:players.some(p=>p.id===x.active)?x.active:players[0].id,players};
}
function exportPayload(S){
  return{app:"tempest-bingo",version:1,event:{title:EVENT.title,start:EVENT.start,end:EVENT.end},exported:new Date().toISOString(),players:S.players};
}
function parseImport(text){
  let j;
  try{j=JSON.parse(text)}catch(e){throw new Error("That file is not valid JSON.")}
  if(!j||j.app!=="tempest-bingo")throw new Error("That file is not a Tempest Bingo export.");
  const st=cleanState(j);
  if(!st)throw new Error("The file has no players.");
  return st;
}
const entryKey=e=>(e.p?e.p:"u"+e.u)+"|"+e.n+"|"+e.v;
function mergeState(cur,inc){
  const out=JSON.parse(JSON.stringify(cur));
  for(const ip of inc.players){
    let p=out.players.find(x=>x.id===ip.id)||out.players.find(x=>x.name.toLowerCase()===ip.name.toLowerCase());
    if(!p){
      const np=JSON.parse(JSON.stringify(ip));
      if(out.players.some(x=>x.id===np.id))np.id=uid();
      out.players.push(np);continue;
    }
    const have=new Set(p.entries.map(entryKey));
    for(const e of ip.entries){if(!have.has(entryKey(e))){p.entries.push(e);have.add(entryKey(e))}}
    for(const k in ip.manual)p.manual[k]=true;
    for(const id of ip.free)if(!p.free.includes(id))p.free.push(id);
    p.exp=Math.max(p.exp||0,ip.exp||0);
  }
  return out;
}

if(typeof document==="undefined"){
  if(typeof module!=="undefined")module.exports={TILES,LINES,VARS,evaluate,describe,nearMiss,judge,resolveName,buildEntry,cleanState,newState,exportPayload,parseImport,mergeState,parseAmount,evoData,DEFAULTS,RULES,eventStatus,isNewClan,EVENT,EXP_GOAL};
  return;
}

/* ───────────── UI ───────────── */
const $=(s,r)=>(r||document).querySelector(s);
function h(tag,a){
  const el=document.createElement(tag);
  if(a)for(const k in a){
    const v=a[k];
    if(v==null||v===false)continue;
    if(k==="class")el.className=v;
    else if(k==="on"){for(const ev in v)el.addEventListener(ev,v[ev])}
    else if(k==="text")el.textContent=v;
    else if(k==="value"||k==="checked"||k==="disabled"||k==="selected")el[k]=v;
    else el.setAttribute(k,v===true?"":v);
  }
  for(const c of [].slice.call(arguments,2).flat(Infinity)){
    if(c==null||c===false)continue;
    el.append(c&&c.nodeType?c:document.createTextNode(String(c)));
  }
  return el;
}
let S=null,built=false,EV=null,selTile=null,lastResult=null,storageOK=true,toastTimer=0,pendingImport=null,nameMode="add";
const R={};
const cur=()=>S.players.find(p=>p.id===S.active)||S.players[0];
function load(){
  try{const t=localStorage.getItem(KEY);if(t){const s=cleanState(JSON.parse(t));if(s)return s}}catch(e){}
  return newState();
}
function save(){
  try{localStorage.setItem(KEY,JSON.stringify(S));storageOK=true}catch(e){storageOK=false}
  renderSaveNote();
}
function toast(text){
  const t=$("#toast");if(!t)return;
  $("#toastText").textContent=text;
  $("#toastUndo").hidden=true;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>t.classList.remove("show"),2800);
}
function renderSaveNote(){if(R.save)R.save.textContent=storageOK?"":"Could not save to this browser. Export your progress."}
const icon=name=>{const sp=P()[name];return sp&&sp.icon_file?"data/icons/"+sp.icon_file:null};
function recompute(){EV=evaluate(cur(),RULES)}

function build(){
  const root=$("#tbBody");
  root.textContent="";
  R.status=h("span",{class:"tb-chip"});
  R.save=h("span",{class:"tb-warn",role:"status"});
  R.psel=h("select",{class:"tb-psel","aria-label":"Player board",on:{change:e=>{S.active=e.target.value;selTile=null;lastResult=null;save();refresh()}}});
  R.armDel=null;
  const btn=(t,cls,fn,extra)=>h("button",Object.assign({type:"button",class:"btn small "+(cls||"ghost"),on:{click:fn}},extra||{}),t);
  R.delBtn=btn("Delete","danger",()=>{
    if(S.players.length<2){toast("Keep at least one board.");return}
    if(!R.delBtn.dataset.arm){R.delBtn.dataset.arm="1";R.delBtn.textContent="Click again to delete";setTimeout(()=>{R.delBtn.dataset.arm="";R.delBtn.textContent="Delete"},4000);return}
    S.players=S.players.filter(p=>p.id!==S.active);S.active=S.players[0].id;selTile=null;lastResult=null;
    R.delBtn.dataset.arm="";R.delBtn.textContent="Delete";save();refresh();
  });
  R.addBtn=btn("+ Add another board",null,()=>openName("add"));
  R.named=h("span",{class:"tb-named"},h("label",null,"Board ",R.psel),btn("Rename",null,()=>openName("rename")),R.delBtn);
  const top=h("div",{class:"tb-top"},
    R.status,
    h("span",{class:"tb-players"},R.named,R.addBtn),
    h("span",{class:"tb-io"},btn("Export",null,doExport),btn("Import",null,()=>R.file.click()),
      R.file=h("input",{type:"file",accept:".json,application/json",hidden:true,on:{change:onFile}})),
    R.save);
  R.kpis=h("div",{class:"tb-kpis"});
  R.rules=buildRules();

  /* entry form */
  R.name=h("input",{type:"text",id:"tbName",placeholder:"e.g. Shiny Mewtwo",autocomplete:"off",spellcheck:"false","aria-label":"Pokémon name",role:"combobox","aria-autocomplete":"list","aria-expanded":"false"});
  R.acList=h("ul",{class:"tb-aclist",role:"listbox",hidden:true});
  R.pid=h("input",{type:"text",id:"tbPid",inputmode:"numeric",placeholder:"Pokémon ID",autocomplete:"off","aria-label":"Pokémon ID"});
  R.variant=h("select",{"aria-label":"Variant"},VARS.map(v=>h("option",{value:v},v)));
  R.date=h("input",{type:"date",value:today(),"aria-label":"Date caught"});
  R.preview=h("div",{class:"tb-pv",role:"status"});
  R.result=h("div",{class:"tb-result",role:"status",hidden:true});
  R.expIn=h("input",{type:"text",placeholder:"Exp trained, e.g. 250k or 1.2m","aria-label":"Exp trained"});
  const form=h("form",{class:"tb-form",autocomplete:"off",on:{submit:e=>{e.preventDefault();submitEntry()}}},
    h("label",{class:"tb-f wide"},"Pokémon name",h("div",{class:"tb-ac"},R.name,R.acList)),
    h("label",{class:"tb-f"},"Pokémon ID",R.pid),
    h("label",{class:"tb-f"},"Variant",R.variant),
    h("label",{class:"tb-f"},"Date caught",R.date),
    h("div",{class:"tb-f act"},h("button",{type:"submit",class:"btn"},"Log catch")));
  ["input","change"].forEach(ev=>[R.name,R.pid,R.variant,R.date].forEach(el=>el.addEventListener(ev,updatePreview)));
  R.name.addEventListener("input",acUpdate);
  R.name.addEventListener("keydown",acKey);
  R.name.addEventListener("blur",()=>setTimeout(acClose,120));
  const expForm=h("form",{class:"tb-exp",on:{submit:e=>{e.preventDefault();submitExp()}}},R.expIn,h("button",{type:"submit",class:"btn ghost small"},"Add Exp"));
  R.entryCard=h("section",{class:"tb-card"},h("h3",null,"Log a catch"),
    h("p",{class:"tb-sub"},"Type the name (a variant prefix like “Dark” or “Shiny” works) and the Pokémon ID. The tracker tells you what the entry did to the board."),
    form,R.preview,R.result,
    h("h4",null,"Exp training"),expForm);
  R.rewardCard=h("section",{class:"tb-card"});
  R.board=h("div",{class:"tb-board","aria-label":"Bingo board"});
  R.detail=h("section",{class:"tb-card tb-detail"});
  R.log=h("section",{class:"tb-card"});

  /* dialogs */
  R.nameIn=h("input",{type:"text",maxlength:"40",placeholder:"Name",autocomplete:"off"});
  R.nameDlg=h("dialog",{id:"tbNameDlg"},
    h("form",{on:{submit:e=>{e.preventDefault();applyName()}}},
      R.nameTitle=h("h3",null,"New board"),
      h("p",null,"Boards let you track several members separately."),R.nameIn,
      h("div",{class:"row"},btn("Cancel","ghost",()=>R.nameDlg.close()),h("button",{type:"submit",class:"btn"},"Save"))));
  R.impDlg=h("dialog",{id:"tbImpDlg"},h("h3",null,"Import progress"),R.impInfo=h("p"),
    h("div",{class:"row"},btn("Cancel","ghost",()=>{pendingImport=null;R.impDlg.close()}),
      btn("Merge with mine","",()=>applyImport("merge")),btn("Replace mine","",()=>applyImport("replace"))));

  root.append(top,R.kpis,R.rules,
    h("div",{class:"tb-cols"},R.entryCard,R.rewardCard),
    h("div",{class:"tb-bw"},R.board),R.detail,R.log,R.nameDlg,R.impDlg);
  built=true;
}

function buildRules(){
  return h("details",{class:"tb-rules"},h("summary",null,"Rules"),
    h("ul",{class:"tb-notes"},
      h("li",null,"Only catches dated 1–31 Dec count. Entries outside those dates are kept in the log but ignored."),
      h("li",null,"Forces of Nature, Treasure of Ruin and the Tapus each need only 3 of their 4 Pokémon, one catch of each in any variant (Therian forms accepted for Forces)."),
      h("li",null,"Koraidon and Miraidon count as Legendary (not Paradox), so they earn no freebie. Every other Paradox catch earns its own freebie, with no limit. Each freebie crosses off any one tile. Catches with the same Pokémon ID count once."),
      h("li",null,"The ROTM tile is this month’s Roamer of the Month: "+RULES.rotm+"."),
      h("li",null,"Rare means a first-stage Pokémon with the wild spawn rarity “rare” (evolved forms such as Pidgeotto do not count), plus every Starter, evolved forms included. Legendary excludes Mythicals; Mythicals are matched by name (Mew, Celebi, Jirachi, Deoxys, Phione, Manaphy, Darkrai, Shaymin, Arceus, Victini, Keldeo, Meloetta, Genesect, Diancie, Hoopa, Volcanion, Magearna, Marshadow, Zeraora, Meltan, Melmetal, Zarude, Pecharunt)."),
      h("li",null,"“Variant” means Shiny, Dark, Mystic, Metallic or Shadow. Dark/Mys/Meta tiles need one Pokémon in each of those three; the same species may fill all three."),
      h("li",null,"An evolution line counts when its first stage is Rare or better and every stage is logged, in any variant."),
      h("li",null,"One catch counts toward every tile it fits. Each completed diagonal earns the corner reward."),
      h("li",null,"The Pokémon ID is the in-game ID of that individual. The same ID can be logged again for a different Pokémon (an evolution) but not twice for the same Pokémon and variant."),
      h("li",null,"The Column 4 reward is a random Premium Pokémon promo, and the Row 4 reward is 5 Mega Stones of your choice."),
      h("li",null,"Open any tile to cross it off by hand, for rulings the app cannot see.")));
}

function refresh(){
  if(!built)return;
  recompute();
  R.psel.textContent="";
  S.players.forEach(p=>R.psel.append(h("option",{value:p.id,selected:p.id===S.active},p.name||"Main board")));
  const named=S.players.length>1||!!cur().name;
  R.named.hidden=!named;R.delBtn.hidden=S.players.length<2;
  R.addBtn.textContent=named?"+ Add board":"+ Add another board";
  const st=eventStatus(today());
  R.status.textContent=st.text;R.status.className="tb-chip "+st.k;
  renderKpis();renderRewards();renderBoard();renderDetail();renderLog();renderSaveNote();
}
function renderKpis(){
  const k=(v,l,cls)=>h("div",{class:"tb-kpi "+(cls||"")},h("b",null,v),h("span",null,l));
  R.kpis.textContent="";
  R.kpis.append(
    k(EV.doneCount+"/25","tiles done",EV.doneCount?"on":""),
    k(EV.lineCount+"/12","bingo lines",EV.lineCount?"on":""),
    k(EV.full?"Done":"No","full board (+"+FULL_BOARD_PD+"m pds)",EV.full?"on":""),
    k(EV.earned?(EV.freeUsed+"/"+EV.earned):"None","freebies used",EV.earned&&EV.freeUsed<EV.earned?"on":""),
    k(fmt(cur().entries.length),"catches logged"));
}
function rewardNode(r,n){
  return h("span",{class:"tb-rw-i"},r.pd?h("b",{class:"tb-pd"},r.q+" ₽"):[h("b",null,n!=null?n:r.q),r.img?h("img",{src:ICON_DIR+r.img+".png",alt:"",width:"30",height:"30"}):null]);
}
function renderRewards(){
  const c=R.rewardCard;c.textContent="";
  c.append(h("h3",null,"Rewards earned"));
  const T=EV.rewards;
  if(!T.items.length&&!T.pd)c.append(h("p",{class:"tb-sub"},"No lines yet. Complete a row, column or diagonal to earn the reward shown in its yellow box."));
  else{
    const ul=h("div",{class:"tb-rwl"});
    T.items.forEach(i=>ul.append(h("div",{class:"tb-rwc",title:i.name},h("img",{src:ICON_DIR+i.img+".png",alt:"",width:"32",height:"32"}),h("b",null,"×"+i.n),h("small",null,i.name))));
    if(T.pd)ul.append(h("div",{class:"tb-rwc pd"},h("b",null,T.pd+"m ₽")));
    c.append(ul);
  }
  const lines=EV.lines.filter(l=>l.done);
  if(lines.length)c.append(h("p",{class:"tb-sub"},"Lines: "+lines.map(l=>l.label).join(", ")+"."));
  c.append(h("h4",null,"Paradox freebie"));
  if(!EV.earned)c.append(h("p",{class:"tb-sub"},"Not earned yet. Log a Paradox Pokémon to earn a freebie that crosses off any one tile."));
  else{
    const left=EV.earned-EV.freeUsed;
    c.append(h("p",{class:"tb-sub"},left>0?`${left} freebie${left===1?"":"s"} available. Open any unfinished tile and use it.`:"All freebies are used."));
  }
  if(EV.unbacked)c.append(h("p",{class:"tb-warn"},`${EV.unbacked} freebie mark${EV.unbacked===1?" is":"s are"} no longer backed by a Paradox entry and is ignored.`));
  if(EV.bad.length)c.append(h("p",{class:"tb-warn"},`${EV.bad.length} logged ${EV.bad.length===1?"entry is":"entries are"} not counted. See the log below.`));
}

function rewardCell(r,n,label,count){
  return h("div",{class:"tb-rw"+(n?" earned":""),title:label+(n?" complete":"")},rewardNode(r),count>1?h("em",null,"×"+count):null);
}
function renderBoard(){
  const g=R.board;g.textContent="";
  const L=Object.fromEntries(EV.lines.map(l=>[l.id,l]));
  const inLine=new Set();
  EV.lines.forEach(l=>{if(l.done)l.cells.forEach(i=>inLine.add(i))});
  for(let c=0;c<5;c++)g.append(rewardCell(COL_R[c],L["c"+c].done,"Column "+(c+1)));
  const dn=(L.d0.done?1:0)+(L.d1.done?1:0);
  g.append(rewardCell(DIAG_R,dn>0,"Diagonals",dn));
  for(let r=0;r<5;r++){
    for(let c=0;c<5;c++){
      const i=r*5+c,t=TILES[i],o=EV.tiles[t.id];
      const pct=t.kind==="evo"?(o.need?o.cur/o.need:0):Math.min(1,o.cur/(o.need||1));
      const prog=t.kind==="exp"?(o.cur?fmt(o.cur):"0"):(o.need?o.cur+"/"+o.need:"0");
      g.append(h("button",{type:"button",class:"tb-tile"+(o.done?" done "+o.by:(o.cur?" part":""))+(inLine.has(i)?" inline":"")+(selTile===t.id?" sel":""),"data-id":t.id,title:t.desc,on:{click:()=>{selTile=t.id;renderBoard();renderDetail();R.detail.scrollIntoView({block:"nearest",behavior:"smooth"})}}},
        h("span",{class:"tb-tl"},t.label),
        h("span",{class:"tb-tp"},o.done?(o.by==="manual"?"✎ crossed off":o.by==="free"?"🎁 freebie":"✓ done"):prog),
        h("span",{class:"tb-bar"},h("i",{style:"width:"+Math.round(pct*100)+"%"}))));
    }
    g.append(rewardCell(ROW_R[r],L["r"+r].done,"Row "+(r+1)));
  }
}

function renderDetail(){
  const d=R.detail;d.textContent="";
  if(!selTile){d.append(h("h3",null,"Tile details"),h("p",{class:"tb-sub"},"Tap a tile on the board to see what counts, who has satisfied it, and to cross it off by hand."));return}
  const t=TILE[selTile],o=EV.tiles[t.id],pl=cur();
  const status=o.done?(o.by==="auto"?"Complete":o.by==="manual"?"Crossed off by hand":"Crossed off with a freebie"):o.cur?"In progress":"Not started";
  d.append(h("div",{class:"tb-dh"},h("h3",null,t.label),h("span",{class:"tb-chip "+(o.done?"live":"")},status)),h("p",{class:"tb-sub"},t.desc));
  if(o.slots){
    const ul=h("ul",{class:"tb-slots"});
    o.slots.forEach(s=>ul.append(h("li",{class:s.done?"on":""},h("b",null,s.done?"✓":"○")," ",s.t,s.by?h("small",null," "+s.by.v+" "+s.by.n+(s.by.p?" #"+s.by.p:"")):null)));
    d.append(ul);
  }else if(t.kind==="exp"){
    d.append(h("p",null,h("b",null,fmt(o.cur)+" / "+fmt(o.need)+" Exp")," trained. Use “Add Exp” in the entry card, or set the exact total here:"));
    const inp=h("input",{type:"text",value:String(pl.exp||0),"aria-label":"Exact Exp total"});
    d.append(h("div",{class:"tb-exp"},inp,h("button",{type:"button",class:"btn ghost small",on:{click:()=>{const n=parseAmount(inp.value);if(n===null||n<0){toast("Enter a number like 1500000 or 1.5m");return}pl.exp=n;save();refresh()}}},"Set total")));
  }else if(o.list&&o.list.length){
    const ul=h("ul",{class:"tb-slots"});
    o.list.slice(0,8).forEach(e=>ul.append(h("li",{class:"on"},h("b",null,"✓")," "+e.v+" "+e.n,h("small",null,e.p?" #"+e.p:""))));
    d.append(ul);
  }else if(t.kind!=="exp"){
    d.append(h("p",{class:"tb-sub"},"Nothing logged for this yet."));
  }
  if(t.kind==="clandex"&&!G.VORTEX_CLAN)d.append(h("p",{class:"tb-warn"},"The clan dex data is not loaded, so this tile can only be crossed off by hand."));
  const acts=h("div",{class:"row"});
  if(!o.autoDone){
    const manual=!!(pl.manual&&pl.manual[t.id]);
    acts.append(h("button",{type:"button",class:"btn small "+(manual?"ghost":""),on:{click:()=>{pl.manual=pl.manual||{};if(manual)delete pl.manual[t.id];else pl.manual[t.id]=true;save();refresh()}}},manual?"Undo cross-off":"Cross off by hand"));
    const assigned=(pl.free||[]).includes(t.id);
    if(assigned)acts.append(h("button",{type:"button",class:"btn small ghost",on:{click:()=>{pl.free=pl.free.filter(x=>x!==t.id);save();refresh()}}},"Release freebie"));
    else if(EV.earned>EV.freeUsed&&!manual)acts.append(h("button",{type:"button",class:"btn small",on:{click:()=>{pl.free=(pl.free||[]).concat(t.id);save();refresh()}}},"Use freebie here"));
  }
  d.append(acts);
}

function tagsFor(e){
  const out=[];
  for(const t of TILES)if(EV.tiles[t.id].hits.has(e.u))out.push(t.short);
  return out;
}
function renderLog(){
  const c=R.log,pl=cur();c.textContent="";
  c.append(h("h3",null,"Catch log"));
  if(!pl.entries.length){c.append(h("p",{class:"tb-sub"},"Nothing logged yet."));return}
  const bad=new Map(EV.bad.map(b=>[b.e.u,b.reason]));
  const wrap=h("div",{class:"tb-logw"});
  const tb=h("table",{class:"tb-log"},h("thead",null,h("tr",null,["","Pokémon","ID","Date","Counts toward",""].map(x=>h("th",null,x)))));
  const body=h("tbody");
  pl.entries.slice().reverse().forEach(e=>{
    const ic=icon(e.n),why=bad.get(e.u),tg=why?[]:tagsFor(e);
    const del=h("button",{type:"button",class:"btn small danger","aria-label":"Delete entry",on:{click:()=>{
      if(!del.dataset.arm){del.dataset.arm="1";del.textContent="Sure?";setTimeout(()=>{del.dataset.arm="";del.textContent="Delete"},3500);return}
      pl.entries=pl.entries.filter(x=>x.u!==e.u);save();lastResult=null;showResult(null);refresh();updatePreview();
    }}},"Delete");
    body.append(h("tr",{class:why?"bad":""},
      h("td",null,ic?h("img",{src:ic,alt:"",width:"32",height:"32",loading:"lazy",on:{error:ev=>ev.target.remove()}}):null),
      h("td",null,h("b",null,e.n)," ",h("span",{class:"tb-v v"+e.v},e.v)),
      h("td",null,e.p?"#"+e.p:"-"),h("td",null,e.d),
      h("td",null,why?h("span",{class:"tb-warn"},"Not counted: "+why):tg.length?tg.map(x=>h("span",{class:"tb-tag"},x)):h("span",{class:"tb-sub"},"No tile")),
      h("td",null,del)));
  });
  tb.append(body);wrap.append(tb);c.append(wrap);
}

/* name autocomplete */
let acItems=[],acIdx=-1;
function acClose(){acItems=[];acIdx=-1;R.acList.hidden=true;R.name.setAttribute("aria-expanded","false")}
function acPick(i){
  const it=acItems[i];if(!it)return;
  R.name.value=it.text;acClose();updatePreview();R.pid.focus();
}
function acMark(){[].forEach.call(R.acList.children,(li,i)=>{li.classList.toggle("on",i===acIdx);if(i===acIdx)li.scrollIntoView({block:"nearest"})})}
function acUpdate(){
  const raw=R.name.value,m=raw.match(/^(normal|shiny|dark|mystic|metallic|shadow)\s+(.*)$/i);
  const prefix=m?raw.slice(0,raw.length-m[2].length):"",q=norm(m?m[2]:raw);
  if(!q){acClose();return}
  const a=[],b=[];
  for(const [k,n] of idx()){
    if(k.startsWith(q))a.push(n);else if(q.length>=2&&k.includes(q))b.push(n);
    if(a.length>=8)break;
  }
  acItems=a.concat(b).slice(0,8).map(n=>({n,text:prefix+n}));
  acIdx=-1;
  R.acList.textContent="";
  if(!acItems.length||(acItems.length===1&&acItems[0].text.toLowerCase()===raw.trim().toLowerCase())){acClose();return}
  acItems.forEach((it,i)=>R.acList.append(h("li",{role:"option",on:{mousedown:e=>{e.preventDefault();acPick(i)}}},it.n)));
  R.acList.hidden=false;R.name.setAttribute("aria-expanded","true");
}
function acKey(e){
  if(R.acList.hidden)return;
  if(e.key==="ArrowDown"){e.preventDefault();acIdx=(acIdx+1)%acItems.length;acMark()}
  else if(e.key==="ArrowUp"){e.preventDefault();acIdx=(acIdx<=0?acItems.length:acIdx)-1;acMark()}
  else if(e.key==="Enter"&&acIdx>=0){e.preventDefault();acPick(acIdx)}
  else if(e.key==="Tab"&&acIdx>=0){acPick(acIdx)}
  else if(e.key==="Escape"){e.preventDefault();acClose()}
}

/* entry flow */
function showResult(r){
  lastResult=r;
  const el=R.result;
  if(!r){el.hidden=true;el.textContent="";return}
  el.hidden=false;el.className="tb-result "+r.cls;el.textContent="";
  el.append(h("b",{class:"tb-rh"},r.head));
  if(r.sub)el.append(h("p",{class:"tb-sub"},r.sub));
  if(r.items&&r.items.length)el.append(h("ul",null,r.items.map(i=>h("li",{class:i.c},i.t))));
  if(r.suggest&&r.suggest.length)el.append(h("p",{class:"tb-sg"},"Did you mean: ",r.suggest.map(n=>h("button",{type:"button",class:"tb-tag",on:{click:()=>{R.name.value=n;updatePreview();R.name.focus()}}},n))));
}
function assess(entry,pl){
  const before=evaluate(pl,RULES);
  const after=evaluate(Object.assign({},pl,{entries:pl.entries.concat(entry)}),RULES);
  const bad=after.bad.find(b=>b.e===entry);
  return{before,after,bad};
}
function verdict(entry,pl,a){
  if(a.bad){
    const hard=a.bad.code!=="window";
    return{cls:"bad",head:hard?"Not logged":"Logged, but not counted",sub:a.bad.reason+".",items:[],hard};
  }
  const d=describe(a.before,a.after,{uid:entry.u});
  const sp=P()[entry.n];
  let head,cls,items=d.items;
  if(d.progress){head="Progress made";cls="ok"}
  else if(d.matched){head="Counted, but no new progress";cls="flat"}
  else{
    head="No effect on progress";cls="flat";
    const nm=nearMiss(entry,sp,VARS.indexOf(entry.v),a.after);
    items=nm.map(t=>({c:"flat",t}));
    if(!items.length)items=[{c:"flat",t:`${entry.v} ${entry.n} (${sp.class==="N/A"?"regular Pokémon":sp.class}) does not match any open challenge.`}];
  }
  return{cls,head,items,hard:false};
}
function submitEntry(){
  const pl=cur();
  const c=buildEntry(R.name.value,R.pid.value,R.variant.value,R.date.value);
  if(c.err){showResult({cls:"bad",head:"Not logged",sub:c.err,suggest:c.suggest});return}
  const a=assess(c.entry,pl),v=verdict(c.entry,pl,a);
  if(v.hard){showResult({cls:"bad",head:v.head,sub:v.sub});return}
  pl.entries.push(c.entry);save();
  showResult({cls:v.cls,head:`${c.entry.v} ${c.entry.n} #${c.entry.p}: ${v.head}`,sub:v.sub,items:v.items});
  R.name.value="";R.pid.value="";R.variant.value="Normal";
  refresh();updatePreview();R.name.focus();
}
function submitExp(){
  const n=parseAmount(R.expIn.value),pl=cur();
  if(n===null||n===0){showResult({cls:"bad",head:"Not added",sub:"Enter an Exp amount like 250000, 250k or 1.2m."});return}
  const before=evaluate(pl,RULES);
  pl.exp=Math.max(0,(pl.exp||0)+n);
  const after=evaluate(pl,RULES);
  save();
  const d=describe(before,after);
  showResult({cls:d.progress?"ok":"flat",head:`Exp ${n>0?"+":""}${fmt(n)}: total ${fmt(pl.exp)}`,sub:d.progress?"":"No tile changed.",items:d.items});
  R.expIn.value="";refresh();
}
function updatePreview(){
  const pv=R.preview;
  if(!R.name.value.trim()){pv.textContent="";pv.className="tb-pv";return}
  const c=buildEntry(R.name.value,R.pid.value,R.variant.value,R.date.value,{preview:true});
  if(c.err){pv.className="tb-pv bad";pv.textContent=c.err;return}
  const pl=cur(),a=assess(c.entry,pl);
  const sp=P()[c.entry.n],warn=[];
  if(R.pid.value&&/^\d{1,4}$/.test(R.pid.value.trim())&&parseInt(R.pid.value,10)!==dexNum(sp))warn.push("That ID is short. If you meant the Dex number, "+sp.name+" is #"+sp.dex+".");
  const v=verdict(c.entry,pl,a);
  pv.className="tb-pv "+v.cls;pv.textContent="";
  pv.append(h("b",null,"Preview: "+v.head+(v.sub?" "+v.sub:"")));
  if(v.items.length)pv.append(h("ul",null,v.items.slice(0,4).map(i=>h("li",null,i.t))));
  warn.forEach(w=>pv.append(h("div",{class:"tb-warn"},w)));
}

/* players, export, import */
function openName(mode){
  nameMode=mode;
  R.nameTitle.textContent=mode==="add"?"New board":"Rename board";
  R.nameIn.value=mode==="add"?"":cur().name;
  R.nameIn.placeholder=mode==="add"?"Name, e.g. a member":"Name (leave empty for none)";
  R.nameDlg.showModal();R.nameIn.focus();R.nameIn.select();
}
function applyName(){
  const v=R.nameIn.value.trim().slice(0,40);
  if(!v&&!(nameMode==="rename"&&S.players.length===1))return;
  if(nameMode==="add"){S.players.forEach(x=>{if(!x.name)x.name="Main board"});const p=cleanPlayer({id:uid(),name:v});S.players.push(p);S.active=p.id;selTile=null;lastResult=null;showResult(null)}
  else cur().name=v;
  R.nameDlg.close();save();refresh();updatePreview();
}
function doExport(){
  const blob=new Blob([JSON.stringify(exportPayload(S),null,2)],{type:"application/json"});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);a.download="tempest-bingo-"+today()+".json";
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  toast("Exported "+S.players.length+" board"+(S.players.length===1?"":"s"));
}
function onFile(e){
  const f=e.target.files[0];e.target.value="";
  if(!f)return;
  const rd=new FileReader();
  rd.onload=()=>{
    try{
      pendingImport=parseImport(String(rd.result));
      const n=pendingImport.players.reduce((s,p)=>s+p.entries.length,0);
      R.impInfo.textContent=`${pendingImport.players.length} board${pendingImport.players.length===1?"":"s"} with ${n} logged catches. Merge adds what is missing and keeps what you have. Replace swaps your data for the file.`;
      R.impDlg.showModal();
    }catch(err){toast(err.message)}
  };
  rd.onerror=()=>toast("Could not read that file.");
  rd.readAsText(f);
}
function applyImport(mode){
  if(!pendingImport)return;
  if(mode==="replace"){S=pendingImport}
  else{S=mergeState(S,pendingImport)}
  S=cleanState(S)||newState();
  pendingImport=null;R.impDlg.close();
  selTile=null;lastResult=null;save();
  refresh();showResult(null);updatePreview();
  toast(mode==="replace"?"Replaced your bingo data":"Merged into your bingo data");
}

G.TB={
  open(){
    if(!S)S=load();
    if(!built)build();
    refresh();updatePreview();
  }
};
})();

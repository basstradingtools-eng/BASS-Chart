/* Mover Detector untuk BASS Chart: realtime saja, data dari extension BASS Live */
(()=>{
const TH={neon:['#05090c','#0a1410','#1d3b2e','#e6f4ee','#7d948a','#34f5a0','#38bdf8','#ff4d7d','#fbbf24'],
 bass:['var(--bg)','var(--pn)','var(--ln)','var(--tx)','var(--mu)','#16c784','#4c8dff','#ea3943','#f5b301'],
 samudra:['#061826','#0b2438','#1c4563','#e3f1fb','#86a9c2','#2dd4bf','#60a5fa','#fb7185','#facc15'],
 terang:['#f3f5f9','#ffffff','#d5dbe7','#172033','#5d6880','#07895a','#1d5fd6','#c9253a','#a66a00']};
const TOP=[['all','Default'],['tp','Trough to Peak'],['gain','Top Gainers'],['lose','Top Loosers'],['val','Top Value'],['vol','Top Volume'],['freq','Top Frequency']];
const DEF={theme:'neon',top:'all',n:50,sort:'pctd',q:'',sy:'',cap:'',th:50,win:60,bd:50,wh:500,rise:3,ratio:60,tpnet:100};
let S={...DEF};try{Object.assign(S,JSON.parse(localStorage.getItem('mv_bass')))}catch(e){}
const save=()=>{try{localStorage.setItem('mv_bass',JSON.stringify(S))}catch(e){}};
if(S.bd===30&&S.wh===150){S.bd=50;S.wh=500;save()}   // batas bawaan lama
let D=null,beat=0,timer=0,box=null,pw=null,tw=window;   // pw = window browser terpisah (untuk monitor kedua)
const popOn=()=>!!(pw&&!pw.closed);
const fmt=v=>{const a=Math.abs(v),s=v<0?'-':v>0?'+':'';return s+(a>=1e12?(a/1e12).toFixed(1)+'T':a>=1e9?(a/1e9).toFixed(1)+'M':a>=1e6?(a/1e6).toFixed(1)+'jt':a>=1e3?(a/1e3).toFixed(1)+'K':a.toFixed(0))};
const B=()=>window.__bass||{};   // disediakan index.html (SES, MCS, wlClose ada di dalam fungsi tertutup, tidak terlihat dari file ini)
const info=c=>{try{return(B().mcs||{})[c]||''}catch(e){return ''}};
function rows(){
 const all=Object.entries(D||{}),now=Math.max(0,...all.map(([,x])=>x.t));
 return all.map(([c,x])=>{
  const val=x.b+x.s,cum=x.b-x.s,B=x.B||0,W=x.W||0;
  const big=Object.entries(x.m).some(([t,v])=>now-t<=S.win&&Math.abs(v[1])>=S.th*1e6);
  const m=x.m[now]||[0,0];
  return{c,x,val,cum,big,min:big?m[1]:m[0],pB:val?B/val*100:0,pW:val?W/val*100:0,open:x.o,rise:x.lo?(x.p/x.lo-1)*100:0,prev:x.p/(1+x.pct/100)}
 }).filter(r=>{
  const i=info(r.c);
  if(S.q&&!r.c.includes(S.q))return false;
  if(S.sy&&i[1]!==S.sy)return false;
  if(S.cap&&i[0]!==S.cap)return false;
  if(S.top==='gain')return r.x.pct>0;
  if(S.top==='lose')return r.x.pct<0;
  if(S.top==='tp')return r.x.lo<r.prev&&r.rise>=S.rise&&r.x.b/r.val*100>=S.ratio&&r.cum>=S.tpnet*1e6;
  return true});
}
const KEY={pctd:r=>r.x.pct,pcta:r=>-r.x.pct,cum:r=>Math.abs(r.cum),min:r=>Math.abs(r.min),rbw:r=>r.pB+r.pW,val:r=>r.val,vol:r=>r.x.lot,freq:r=>r.x.n,gain:r=>r.x.pct,lose:r=>-r.x.pct,tp:r=>r.rise};
function paint(){
 if(!box)return;
 if(popOn())syncPop();
 const R=rows(),key=KEY[S.top]||KEY[S.sort];
 const live=Date.now()-beat<20000;
 box.querySelector('#mvst').textContent=!document.documentElement.dataset.bassExt?'Extension BASS Live belum terpasang':!D?'Menunggu data: buka Running Trade di Stockbit':live?'● Realtime':'Data berhenti: periksa tab Stockbit';
 [['bp',true,1],['rp',false,1],['bn',true,-1],['rn',false,-1]].forEach(([id,big,sg])=>{
  const l=R.filter(r=>r.big===big&&r.cum*sg>0).sort((a,b)=>key(b)-key(a));
  const show=S.n?l.slice(0,S.n):l,mx=Math.max(1,...show.map(r=>r.val));
  const p=box.querySelector('#mv_'+id);p.querySelector('em').textContent=l.length+' emiten';
  p.querySelector('.ls').innerHTML=show.map((r,i)=>{
   const cl=v=>v>0?'up':v<0?'dn':'',w=r.val/mx*100,tot=r.pB+r.pW||1,pr=Math.max(0,Math.round(100-r.pB-r.pW)),pb=Math.round(r.pB),pwh=Math.round(r.pW),m3=Math.max(pr,pb,pwh),pl=v=>v&&v===m3?'pl':'';
   const bar=big?`<u style="width:${w*r.pB/tot}%;background:#4c8dff"></u><u style="width:${w*r.pW/tot}%;background:#a96bff"></u>`:`<u style="width:${w}%;background:var(--am2)"></u>`;
   return `<div class="rw"><span>${i+1}</span><b><img class="mvlg" loading="lazy" referrerpolicy="no-referrer" alt="" src="https://financialmodelingprep.com/image-stock/${r.c}.JK.png" onerror="this.style.visibility='hidden'">${r.c}${info(r.c)[1]==='Y'?'<span class="msy" title="Saham syariah">S</span>':''}</b><span>${r.open.toLocaleString('en-US')} → <i class="${cl(r.x.p-r.open)}">${r.x.p.toLocaleString('en-US')}</i></span><span class="${cl(r.x.pct)}">${r.x.pct>0?'+':''}${r.x.pct.toFixed(2)}%</span><span class="tg"><i class="${pl(pr)}" style="color:var(--am2)">R ${pr}</i> <i class="${pl(pb)}" style="color:#4c8dff">B ${pb}</i> <i class="${pl(pwh)}" style="color:#a96bff">P ${pwh}</i></span><span class="br">${bar}</span><span class="${cl(r.min)}">${fmt(r.min)}</span><span class="${cl(r.cum)}">${fmt(r.cum)}</span></div>`}).join('')||'<p>Belum ada emiten yang cocok.</p>';
 });
}
const ask=()=>!admin()||!rtOn()?close():window.postMessage({source:'bass-page',type:'mover',cfg:{bd:S.bd*1e6,wh:Math.max(S.wh,S.bd)*1e6}},location.origin);
addEventListener('message',e=>{if(e.source===window&&e.data?.source==='bass-ext'&&e.data.type==='mover'){D=e.data.mv;beat=e.data.beat||0;paint()}});
const sel=(k,o)=>`<select data-k="${k}">${o.map(([v,t])=>`<option value="${v}"${String(S[k])===String(v)?' selected':''}>${t}</option>`).join('')}</select>`;
const num=(k,t)=>`<label>${t}<input type="number" min="0" data-k="${k}" value="${S[k]}"></label>`;
const theme=()=>{TH[S.theme].forEach((v,i)=>box.style.setProperty('--'+['bg2','pn3','ln2','tx2','mu2','up','bl','dn','am2'][i],v));syncPop()};
const rtOn=()=>{const r=document.getElementById('rtBtn');return !!(r&&r.dataset.s)};
const reflow=()=>dispatchEvent(new Event('resize'));
let G={float:false,dw:460,x:80,y:80,w:760,h:520};try{Object.assign(G,JSON.parse(localStorage.getItem('mv_win')))}catch(e){}
const keep=()=>{try{localStorage.setItem('mv_win',JSON.stringify(G))}catch(e){}};
const cl=(v,a,b)=>Math.max(a,Math.min(v,Math.max(a,b)));
function place(){
 if(!box)return;
 const small=innerWidth<900,po=popOn(),fl=G.float&&!small&&!po,st=box.style;
 box.classList.toggle('float',fl);box.classList.toggle('win',po);
 const wb=box.querySelector('#mvwin');wb.style.display=small||po?'none':'';wb.textContent=fl?'Tempel ke kanan':'Jadikan window';
 const pb=box.querySelector('#mvpop');pb.style.display=small&&!po?'none':'';pb.textContent=po?'Kembali ke halaman':'Window terpisah';
 pb.title=po?'Pindahkan Mover Detector kembali ke halaman BASS Chart':'Buka di window browser sendiri, bisa dipindah ke monitor kedua';
 if(po){Object.assign(st,{left:'',top:'',width:'',height:''});document.body.classList.remove('mv-on');document.body.style.setProperty('--mvw','0px');return}
 if(fl){G.w=cl(G.w,340,innerWidth);G.h=cl(G.h,260,innerHeight);G.x=cl(G.x,0,innerWidth-G.w);G.y=cl(G.y,0,innerHeight-G.h);
  Object.assign(st,{left:G.x+'px',top:G.y+'px',width:G.w+'px',height:G.h+'px'})}
 else Object.assign(st,{left:'',top:'',height:'',width:small?'100%':cl(G.dw,340,innerWidth-360)+'px'});
 document.body.classList.toggle('mv-on',!fl&&!small);
 document.body.style.setProperty('--mvw',st.width);
}
function drag(e){
 const d=e.target.dataset.rs,head=!d&&e.target.closest('header')&&!e.target.closest('button,select,input,details');
 if(e.button||popOn()||!(d||(head&&G.float)))return;
 e.preventDefault();
 const sx=e.clientX,sy=e.clientY,o={...G},t=e.target;t.setPointerCapture(e.pointerId);
 t.onpointermove=m=>{const dx=m.clientX-sx,dy=m.clientY-sy;
  if(!d){G.x=o.x+dx;G.y=o.y+dy}
  else if(!box.classList.contains('float'))G.dw=cl(innerWidth-m.clientX,340,innerWidth-360);
  else{if(d.includes('e'))G.w=cl(o.w+dx,340,innerWidth-o.x);if(d.includes('s'))G.h=cl(o.h+dy,260,innerHeight-o.y);
   if(d.includes('w')){G.x=cl(o.x+dx,0,o.x+o.w-340);G.w=o.x+o.w-G.x}
   if(d.includes('n')){G.y=cl(o.y+dy,0,o.y+o.h-260);G.h=o.y+o.h-G.y}}
  place()};
 t.onpointerup=t.onpointercancel=()=>{t.onpointermove=t.onpointerup=t.onpointercancel=null;keep();reflow()};
}
addEventListener('resize',()=>{if(box)place()});
function close(){stopT();if(popOn()){const w=pw;pw=null;try{w.close()}catch(e){}}pw=null;if(!box)return;box.remove();box=null;document.body.classList.remove('mv-on');reflow()}
const fitRows=()=>{const m=box&&box.querySelector('main');if(!m)return;const c=id=>box.querySelector('#mv_'+id).classList.contains('cl');m.style.gridTemplateRows=[['bp','rp'],['bn','rn']].map(([a,b])=>c(a)&&c(b)?'auto':'minmax(0,1fr)').join(' ')};
const stopT=()=>{try{tw.clearInterval(timer)}catch(e){}timer=0};
const startT=()=>{stopT();tw=popOn()?pw:window;timer=tw.setInterval(tick,2000)};   // timer ikut window yang terlihat, supaya tidak diperlambat browser
let pg='';
function tick(){ask();if(!popOn())return;
 const g=[pw.screenX,pw.screenY,pw.innerWidth,pw.innerHeight].join();
 if(g!==pg&&pw.innerWidth>200){pg=g;try{localStorage.setItem('mv_pop',JSON.stringify({x:pw.screenX,y:pw.screenY,w:pw.innerWidth,h:pw.innerHeight}))}catch(e){}}}
function syncPop(){   // warna dasar halaman BASS (dipakai tema "Ikuti BASS") diteruskan ke window terpisah
 if(!popOn()||!box)return;
 const cs=getComputedStyle(document.documentElement),r=pw.document.documentElement.style;
 ['--bg','--pn','--ln','--tx','--mu'].forEach(v=>r.setProperty(v,cs.getPropertyValue(v)));
 r.background=getComputedStyle(box).getPropertyValue('--bg2')||TH[S.theme][0];pw.document.body.style.background=r.background}
function popBlocked(){
 if(document.getElementById('mvOv'))return;
 const o=document.createElement('div');o.id='mvOv';o.className='lim-ov';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');
 o.innerHTML='<div class="lim-box" style="max-width:420px"><h3>Window terpisah diblokir</h3><p>Browser memblokir window baru. Klik ikon pop-up di ujung kanan kolom alamat, pilih "Selalu izinkan pop-up", lalu coba lagi.</p><button type="button" class="btn r on">Mengerti</button></div>';
 o.onclick=e=>{if(e.target===o||e.target.closest('button'))o.remove()};document.body.appendChild(o);
}
function popOut(){
 if(!box||popOn())return;
 let f={w:1500,h:880};try{Object.assign(f,JSON.parse(localStorage.getItem('mv_pop')))}catch(e){}
 const w=window.open('','bass_mover','popup=yes,width='+cl(f.w,420,8000)+',height='+cl(f.h,300,6000)+(f.x!=null?',left='+Math.round(f.x)+',top='+Math.round(f.y):''));
 if(!w){popBlocked();return}
 const d=w.document;
 d.open();d.write('<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mover Detector - BASS Chart</title></head><body></body></html>');d.close();
 const bs=d.createElement('style');bs.textContent='html,body{margin:0;height:100%;overflow:hidden}';d.head.appendChild(bs);
 d.head.appendChild(css.cloneNode(true));
 const ic=d.createElement('link');ic.rel='icon';ic.href=new URL('favicon.ico',location.href).href;d.head.appendChild(ic);
 pw=w;d.body.appendChild(box);
 w.addEventListener('pagehide',()=>{if(pw===w)close()});   // window terpisah ditutup = Mover Detector ditutup
 pg='';place();syncPop();reflow();startT();paint();w.focus();
}
function popIn(){
 if(!popOn()||!box)return;
 const w=pw;pw=null;document.body.appendChild(box);try{w.close()}catch(e){}
 place();reflow();startT();paint();
}
addEventListener('pagehide',()=>{if(popOn()){const w=pw;pw=null;try{w.close()}catch(e){}}});
function needRt(){
 if(document.getElementById('mvOv'))return;
 const o=document.createElement('div');o.id='mvOv';o.className='lim-ov';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');
 o.innerHTML='<div class="lim-box" style="max-width:380px"><h3>Mover Detector</h3><p>Nyalakan dulu mode Realtime (tombol Realtime sampai berwarna hijau).</p><button type="button" class="btn r on">Mengerti</button></div>';
 o.onclick=e=>{if(e.target===o||e.target.closest('button'))o.remove()};document.body.appendChild(o);
}
const ses=()=>{try{if(B().ses)return B().ses()}catch(e){}try{return JSON.parse(localStorage.getItem('bc_ses')||'null')}catch(e){return null}};   // cadangan: sesi tersimpan di browser
const admin=()=>{try{const s=ses();if(s&&(s.role==='admin'||!!s.mv))return true;const a=document.getElementById('admBtn');return !!(a&&a.style.display!=='none')}catch(e){return false}};   // admin, atau tamu yang saklarnya ON (tombol Admin hanya tampil untuk admin)   // admin, atau tamu yang saklarnya ON
function locked(){
 if(document.getElementById('mvOv'))return;
 const o=document.createElement('div');o.id='mvOv';o.className='lim-ov';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-labelledby','mvOvT');
 o.innerHTML='<div class="lim-box"><h3 id="mvOvT">Mover Detector</h3><p>Mover Detector adalah fitur baru yang bisa mendeteksi arah uang para Ritel, Bandar, dan Paus</p><img src="mover-preview.jpg" alt="Ilustrasi Mover Detector: empat kuadran Bandar/Paus dan Ritel"><small>Ilustrasi. Akun ini belum bisa membuka fitur ini.</small><button type="button" class="btn r on">Mengerti</button></div>';
 o.onclick=e=>{if(e.target===o||e.target.closest('button'))o.remove()};document.body.appendChild(o);
}
function open(){
 if(!admin()){locked();return}
 if(box){popOn()?pw.focus():close();return}
 if(!rtOn()){needRt();return}
 try{B().wl&&B().wl()}catch(e){}
 box=document.createElement('aside');box.id='mvd';
 box.innerHTML=`<header><strong>Mover Detector</strong><span id="mvst"></span>
 <span class="ur">Urutan</span>${sel('sort',[['pctd','%Today terbesar'],['pcta','%Today terkecil'],['cum','Net kumulatif'],['min','Net menit terakhir'],['rbw','RBW terbesar'],['val','Value']])}
 <nav>${TOP.map(([v,t])=>`<button data-top="${v}" class="${S.top===v?'on':''}">${t}</button>`).join('')}</nav>
 ${sel('n',[[10,'Top 10'],[20,'Top 20'],[50,'Top 50'],[100,'Top 100'],[0,'Semua']])}
 ${sel('sy',[['','Semua saham'],['Y','Syariah'],['N','Non-syariah']])}
 ${sel('cap',[['','Semua cap'],['B','Big cap'],['M','Mid cap'],['S','Small cap']])}
 ${sel('theme',[['neon','Tema Neon'],['bass','Ikuti BASS'],['samudra','Tema Samudra'],['terang','Tema Terang']])}
 <input data-k="q" placeholder="Cari ticker" value="">
 <details><summary>Ambang</summary><div>${num('th','Net menit Bandar/Paus (jt)')}${num('win','Aksi berlaku (menit, maks. 60)')}${num('bd','Min Bandar (jt)')}${num('wh','Min Paus (jt)')}${num('rise','T2P naik min (%)')}${num('ratio','T2P beli min (%)')}${num('tpnet','T2P net beli min (jt)')}</div></details>
 <button id="mvwin" type="button"></button><button id="mvpop" type="button"></button><button id="mvx" type="button">Tutup</button></header><main>${[['bp','Positif - Bandar/Paus','up'],['rp','Positif - Ritel','bl'],['bn','Negatif - Bandar/Paus','dn'],['rn','Negatif - Ritel','am2']].map(([i,t,c])=>`<section id="mv_${i}" style="--c:var(--${c})"><h4><span class="tt">Kumulatif ${t}</span><span class="rt"><em></em><button type="button" class="cv" title="Ciutkan / buka">▾</button></span></h4><div class="ls"></div></section>`).join('')}</main>`;
 ['n','s','e','w','ne','nw','se','sw'].forEach(d=>{const h=document.createElement('div');h.className='rs '+d;h.dataset.rs=d;box.appendChild(h)});
 document.body.appendChild(box);S.q='';theme();box.onpointerdown=drag;place();reflow();
 box.onclick=e=>{const cv=e.target.closest('.cv');if(cv){cv.closest('section').classList.toggle('cl');fitRows();return}const t=e.target.dataset.top;if(t){S.top=t;save();box.querySelectorAll('[data-top]').forEach(b=>b.classList.toggle('on',b.dataset.top===t));paint()}if(e.target.id==='mvx')close();if(e.target.id==='mvpop'){popOn()?popIn():popOut()}if(e.target.id==='mvwin'){G.float=!G.float;keep();place();reflow()}};
 box.oninput=e=>{const k=e.target.dataset.k;if(!k)return;let v=e.target.value;if(k==='q')v=v.toUpperCase();else if(typeof DEF[k]==='number')v=Math.max(0,+v||0);S[k]=v;save();theme();paint()};
 paint();ask();startT();
}
const css=document.createElement('style');css.textContent=`
#mvOv .lim-box{width:min(920px,94vw);max-width:none}#mvOv img{display:block;width:100%;height:auto;border-radius:8px;margin:10px 0 6px}#mvOv small{display:block;margin-bottom:10px;opacity:.7}
#mvd{position:fixed;top:0;right:0;bottom:0;z-index:8390;display:flex;flex-direction:column;box-sizing:border-box;container-type:inline-size;background:var(--bg2);color:var(--tx2);border-left:1px solid var(--ln2);font:12px system-ui,sans-serif;padding:env(safe-area-inset-top) 8px 8px}
#mvd.float{right:auto;bottom:auto;z-index:8500;border:1px solid var(--ln2);border-radius:12px;box-shadow:0 16px 48px #000a}
#mvd.float header{cursor:move;touch-action:none}
#mvd.win{inset:0;width:auto;border:0;border-radius:0;box-shadow:none;padding:8px}#mvd.win .rs{display:none!important}body.mv-on{right:var(--mvw)}body.mv-on #hdTg{right:calc(var(--mvw) + 6px)}
#mvd .rs{position:absolute;display:none;touch-action:none;z-index:4}#mvd .rs.w{display:block;left:0;top:0;bottom:0;width:7px;cursor:ew-resize}
#mvd.float .rs{display:block}#mvd .rs.e{right:0;top:0;bottom:0;width:7px;cursor:ew-resize}#mvd .rs.n{top:0;left:0;right:0;height:6px;cursor:ns-resize}#mvd .rs.s{bottom:0;left:0;right:0;height:7px;cursor:ns-resize}
#mvd .rs.ne,#mvd .rs.nw,#mvd .rs.se,#mvd .rs.sw{width:14px;height:14px;top:auto;bottom:auto;left:auto;right:auto}#mvd .rs.ne{top:0;right:0;cursor:nesw-resize}#mvd .rs.nw{top:0;left:0;cursor:nwse-resize}#mvd .rs.se{bottom:0;right:0;cursor:nwse-resize}#mvd .rs.sw{bottom:0;left:0;cursor:nesw-resize}
#mvBtn{color:#fff!important;font-weight:600;letter-spacing:.01em;border:1px solid #e0525d!important;background:linear-gradient(180deg,#b9303b,#8c1d27)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 1px 3px rgba(0,0,0,.35)}
#mvBtn[data-s="on"]{border-color:#3fcf93!important;background:linear-gradient(180deg,#19a068,#0e7a4b)!important}#mvBtn:hover{filter:brightness(1.1)}
#mvd header{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 0}
#mvd button,#mvd select,#mvd input,#mvd summary{background:var(--pn3);color:var(--tx2);border:1px solid var(--ln2);border-radius:8px;padding:5px 9px;font:inherit;cursor:pointer}
#mvd button.on{background:var(--bl);color:#fff}#mvd details{position:relative}
#mvd details div{position:absolute;right:0;z-index:2;width:250px;background:var(--pn3);border:1px solid var(--ln2);border-radius:8px;padding:8px}
#mvd label{display:flex;justify-content:space-between;align-items:center;gap:6px;margin:4px 0}#mvd label input{width:70px}
#mvd main{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:10px}
#mvd section{display:flex;flex-direction:column;min-height:0;background:var(--pn3);border:1px solid var(--c);border-radius:12px;overflow:hidden}
#mvd h4{margin:0;padding:10px 14px;color:var(--c);display:flex;justify-content:space-between;border-bottom:1px solid var(--ln2)}#mvd em{color:var(--mu2);font-style:normal}
#mvd .ls{overflow:auto}#mvd .ls p{padding:0 14px;color:var(--mu2)}#mvd i{font-style:normal}
#mvd .rw{display:grid;grid-template-columns:24px 48px 100px 62px 112px minmax(50px,1fr) 62px 62px;gap:6px;align-items:center;padding:5px 10px;min-width:590px;font-variant-numeric:tabular-nums}
#mvd .rw>span:nth-last-child(-n+2){text-align:right}#mvd .br{display:flex;height:12px}#mvd u{display:block}
#mvd .up{color:var(--up)}#mvd .dn{color:var(--dn)}
@container(max-width:1100px){#mvd main{display:block;overflow:auto}#mvd section{max-height:48%;min-height:130px;margin-bottom:10px}}
@container(max-width:600px){#mvd .rw{grid-template-columns:20px 44px minmax(80px,1fr) 54px 92px 56px 58px;gap:4px;min-width:0;padding:5px 8px}#mvd .br{display:none}}
@container(max-width:470px){#mvd .rw{grid-template-columns:18px 42px minmax(70px,1fr) 52px 56px 58px;font-size:11px}#mvd .tg{display:none}}
#mvd .mvlg,#mvd .msy,#mvd .ur,#mvd .cv{display:none}#mvd .rt{display:flex;align-items:center;gap:8px}#mvd section.cl .ls{display:none}
@container(min-width:1100px){#mvd.win main{display:grid;overflow:visible}#mvd.win section{max-height:none;margin:0}}
#mvd.win{padding:12px 16px 16px}#mvd.win header{gap:8px;padding:0 0 12px}#mvd.win header strong{display:none}
#mvd.win .ur{display:inline;color:var(--mu2);font-size:13px;margin-left:2px}
#mvd.win #mvst{order:98;margin-left:auto;font-size:11px;padding:4px 11px;border:1px solid var(--ln2);border-radius:999px;color:var(--mu2)}#mvd.win #mvpop{order:99}#mvd.win #mvx{order:100}
#mvd.win select,#mvd.win input,#mvd.win summary,#mvd.win header>button{border-radius:999px;padding:6px 13px;font-size:13px}
#mvd.win nav{display:flex;flex-wrap:wrap;gap:2px;padding:3px;border:1px solid var(--ln2);border-radius:999px;background:color-mix(in srgb,var(--pn3) 70%,transparent)}
#mvd.win nav button{border:0;background:transparent;color:var(--mu2);border-radius:999px;padding:6px 14px;font-size:13px}#mvd.win nav button:hover{color:var(--tx2)}#mvd.win nav button.on{background:var(--bl);color:#fff}
#mvd.win main{gap:16px}
#mvd.win section{border:1.5px solid var(--c);border-radius:16px;background:linear-gradient(180deg,color-mix(in srgb,var(--c) 10%,var(--pn3)),var(--pn3) 60%);box-shadow:0 0 0 1px color-mix(in srgb,var(--c) 28%,transparent),0 0 26px color-mix(in srgb,var(--c) 26%,transparent),inset 0 0 40px color-mix(in srgb,var(--c) 7%,transparent)}
#mvd.win section.cl{align-self:start;min-height:0}#mvd.win section.cl h4{border-bottom:0}
#mvd.win h4{padding:14px 20px;font-size:15px;align-items:center;border-bottom:1px solid color-mix(in srgb,var(--c) 35%,var(--ln2))}
#mvd.win h4 .tt::before{content:'';display:inline-block;width:9px;height:9px;margin-right:10px;border-radius:50%;background:var(--c);box-shadow:0 0 9px var(--c)}
#mvd.win h4 em{font-size:13px}#mvd.win .cv{display:inline-flex;align-items:center;justify-content:center;width:32px;height:28px;padding:0;border-radius:9px}
#mvd.win .ls{padding:6px 0 8px}
#mvd.win .rw{grid-template-columns:22px 96px 118px 66px 128px minmax(30px,1fr) 68px 76px;gap:6px;min-width:0;padding:6px 16px;font-size:13px}
#mvd.win .rw b{display:flex;align-items:center;gap:7px;min-width:0}
#mvd.win .mvlg{display:block;flex:none;width:22px;height:22px;border-radius:50%;object-fit:cover;background:var(--ln2)}
#mvd.win .msy{display:inline-flex;flex:none;font-size:9px;font-weight:700;line-height:1;padding:2px 3px;border:1px solid var(--up);border-radius:4px;color:var(--up)}
#mvd.win .tg{display:flex;gap:5px;white-space:nowrap;font-size:11px}#mvd.win .tg i{opacity:.55;padding:1px 6px;border:1px solid transparent;border-radius:999px}
#mvd.win .tg i.pl{opacity:1;border-color:currentColor;background:color-mix(in srgb,currentColor 14%,transparent)}
#mvd.win .br{height:16px;border-radius:4px;overflow:hidden;background:color-mix(in srgb,var(--tx2) 8%,transparent)}
@container(max-width:700px){#mvd.win .br{display:none}#mvd.win .rw{grid-template-columns:22px 96px 112px 64px 122px 66px 72px}}`;
document.head.appendChild(css);
const b=document.createElement('button');b.type='button';b.className='btn r';b.id='mvBtn';b.textContent='Mover Detector';b.onclick=open;
const rt=document.getElementById('rtBtn');
if(rt){rt.after(b);
 /* Warna tombol: MERAH bila saklarnya OFF (Realtime OFF, atau saklar Mover akun ini OFF); HIJAU hanya bila keduanya ON */
 const sync=()=>{b.style.display=rt.style.display;const on=rtOn()&&admin();if((b.dataset.s==='on')!==on)b.dataset.s=on?'on':'';if(!rtOn())close()};sync();
 new MutationObserver(sync).observe(rt,{attributes:true,attributeFilter:['style','data-s']});
 setInterval(sync,1000);   // saklar Mover per akun bisa berubah dari Panel Admin (lewat ping), jadi dicek berkala
 new MutationObserver(()=>{if(box&&!popOn()&&!box.classList.contains('float')&&document.body.classList.contains('wl-on'))close()}).observe(document.body,{attributes:true,attributeFilter:['class']})}
})();

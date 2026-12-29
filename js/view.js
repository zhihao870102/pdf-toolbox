/* 中間的頁面檢視、縮放、翻頁、搜尋、下方縮圖列。各工具透過 overlay() 在頁面上畫東西、透過 pointer 接收滑鼠 */
'use strict';
const View = (() => {
const {$,$$,esc,icon,DOC,on,muOpen}=App;
const view=$('#view'),strip=$('#strip');
let single=true;try{single=localStorage.getItem('pdftb-mode')!=='scroll'}catch(e){}
const V={pages:[],scale:1,fit:single?'p':'w',vis:new Set(),hits:[],hi:-1,md:null,mdVer:-1,cur:0};
const tool=()=>App.TOOLS[App.cur]||{};

/* ---------- 開檔 ---------- */
on('doc',async()=>{
  V.hits=[];V.hi=-1;V.md=null;$('#q').value='';$('#q-c').textContent='';$('#q-p').hidden=$('#q-n').hidden=true;
  const pages=[];for(let i=1;i<=DOC.n;i++){const pg=await DOC.pdf.getPage(i),vp=pg.getViewport({scale:1});pages.push({i:i-1,W:vp.width,H:vp.height,pg})}
  V.pages=pages;V.cur=0;build();applyMode();fit(V.fit,true);buildStrip();
  $('#pg-n').textContent='/ '+DOC.n;$('#pg-in').max=DOC.n;$('#pg-in').value=1;
});
async function mdoc(){if(V.md&&V.mdVer===DOC.ver)return V.md;V.md=await muOpen();V.mdVer=DOC.ver;return V.md}

function build(){
  io.disconnect();
  view.innerHTML=V.pages.map(P=>'<div class="pw" data-p="'+P.i+'"><span class="pno">'+(P.i+1)+'</span><svg class="ov" data-p="'+P.i+'" viewBox="0 0 '+P.W+' '+P.H+'"></svg></div>').join('');
  V.pages.forEach(P=>{P.el=$('.pw[data-p="'+P.i+'"]',view);P.svg=$('svg',P.el);P.done=0;io.observe(P.el)});
}
const io=new IntersectionObserver(es=>{for(const e of es){const i=+e.target.dataset.p;if(e.isIntersecting){V.vis.add(i);render(V.pages[i])}else V.vis.delete(i)}},{root:view,rootMargin:'900px 0px'});
async function render(P){
  if(!P||!P.pg)return;const sc=V.scale;if(P.done===sc||P.busy===sc)return;P.busy=sc;const ver=DOC.ver;
  try{
    const dpr=Math.min(devicePixelRatio||1,2),vp=P.pg.getViewport({scale:sc*dpr}),c=document.createElement('canvas');
    c.width=Math.round(vp.width);c.height=Math.round(vp.height);
    await P.pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
    if(V.scale!==sc||ver!==DOC.ver)return;
    $$('canvas,.textLayer',P.el).forEach(x=>x.remove());P.el.insertBefore(c,P.svg);
    const tl=document.createElement('div');tl.className='textLayer';tl.style.setProperty('--scale-factor',sc);P.el.insertBefore(tl,P.svg);
    try{await pdfjsLib.renderTextLayer({textContentSource:P.pg.streamTextContent(),container:tl,viewport:P.pg.getViewport({scale:sc}),textDivs:[]}).promise}catch(e){}
    P.done=sc;draw(P);
  }catch(e){if(!/cancel/i.test(e.message))console.warn(e)}finally{if(P.busy===sc)P.busy=0}
}
function layout(){
  const top=view.scrollTop/(view.scrollHeight||1);
  V.pages.forEach(P=>{P.el.style.width=P.W*V.scale+'px';P.el.style.height=P.H*V.scale+'px';draw(P)});
  view.scrollTop=top*view.scrollHeight;$('#z-val').textContent=Math.round(V.scale*100)+'%';
  V.vis.forEach(i=>render(V.pages[i]));
}
function zoom(s){V.scale=Math.max(.2,Math.min(6,s));layout();if(single){render(V.pages[V.cur]);render(V.pages[V.cur+1])}}
function fit(k,first){
  if(!V.pages.length)return;V.fit=k;
  const vw=view.clientWidth||800,vh=view.clientHeight||600,mw=Math.max(...V.pages.map(P=>P.W)),P=V.pages[V.cur]||V.pages[0];
  const w=(vw-(innerWidth<860?24:56))/(single?P.W:mw);zoom(k==='w'?Math.min(w,first&&!single?1.6:9):Math.min(w,(vh-(innerWidth<860?24:56))/P.H));
}
$('#z-in').onclick=()=>zoom(V.scale*1.2);$('#z-out').onclick=()=>zoom(V.scale/1.2);
$('#z-val').onclick=()=>fit(V.fit==='w'?'p':'w');
new ResizeObserver(()=>{if(V.pages.length&&!view.hidden)fit(V.fit)}).observe($('#stage'));

/* ---------- 翻頁 ---------- */
function curPage(){const y=view.scrollTop+view.clientHeight/3;let k=0;for(const P of V.pages){if(P.el&&P.el.offsetTop<=y)k=P.i;else break}return k}
function setCur(k){if(k===V.cur&&$('.sp.cur',strip))return;V.cur=k;$('#pg-in').value=k+1;$$('.pw.cur',view).forEach(x=>x.classList.remove('cur'));const P=V.pages[k];if(P&&P.el)P.el.classList.add('cur');
  $$('.sp.cur',strip).forEach(x=>x.classList.remove('cur'));const s=$('.sp[data-p="'+k+'"]',strip);if(s){s.classList.add('cur');const r=s.offsetLeft-strip.clientWidth/2+s.clientWidth/2;strip.scrollTo({left:r,behavior:'smooth'})}}
view.addEventListener('scroll',()=>{if(V.pages.length&&!single)setCur(curPage())},{passive:true});
function go(i,y=0,smooth=true){
  const P=V.pages[i];if(!P)return;
  if(single){const changed=i!==V.cur;setCur(i);if(changed&&V.fit==='p')fit('p');render(P);render(V.pages[i+1]);render(V.pages[i-1]);navBtns();view.scrollTo({top:y?Math.max(0,P.el.offsetTop+y*V.scale-view.clientHeight/3):0});return}
  view.scrollTo({top:P.el.offsetTop-20+y*V.scale,behavior:smooth?'smooth':'auto'});setCur(i);
}
function applyMode(){
  view.classList.toggle('single',single);$('#b-mode .bt').textContent=single?'連續捲動':'單頁顯示';$('#b-mode').title=single?'切換成連續捲動':'切換成單頁顯示';
  const k=V.cur;$$('.pw.cur',view).forEach(x=>x.classList.remove('cur'));V.cur=-1;setCur(Math.max(0,k));navBtns();
  if(single){render(V.pages[V.cur]);render(V.pages[V.cur+1])}
}
function navBtns(){const show=single&&V.pages.length>1&&!view.hidden;$('#nav-p').hidden=!show||V.cur<=0;$('#nav-n').hidden=!show||V.cur>=V.pages.length-1}
$('#b-mode').onclick=()=>{single=!single;try{localStorage.setItem('pdftb-mode',single?'single':'scroll')}catch(e){}applyMode();fit(single?'p':'w');if(!single)setTimeout(()=>go(V.cur,0,false),50)};
$('#nav-p').onclick=()=>go(V.cur-1);$('#nav-n').onclick=()=>go(V.cur+1);
/* 單頁模式：滾輪、方向鍵換頁 */
let wheelT=0;
view.addEventListener('wheel',e=>{
  if(!single||e.ctrlKey||Math.abs(e.deltaY)<4)return;const now=Date.now();
  const atTop=view.scrollTop<=1,atBot=view.scrollTop+view.clientHeight>=view.scrollHeight-1;
  if(e.deltaY>0&&atBot&&V.cur<V.pages.length-1){e.preventDefault();if(now-wheelT>350){wheelT=now;go(V.cur+1)}}
  else if(e.deltaY<0&&atTop&&V.cur>0){e.preventDefault();if(now-wheelT>350){wheelT=now;go(V.cur-1);requestAnimationFrame(()=>view.scrollTop=view.scrollHeight)}}
},{passive:false});
document.addEventListener('keydown',e=>{
  if(!V.pages.length||view.hidden||e.target.closest('input,textarea,select,dialog')||e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.key;
  if(k==='PageDown'||(single&&(k==='ArrowRight'||k==='ArrowDown'&&view.scrollTop+view.clientHeight>=view.scrollHeight-1))){if(V.cur<V.pages.length-1){e.preventDefault();go(V.cur+1)}}
  else if(k==='PageUp'||(single&&(k==='ArrowLeft'||k==='ArrowUp'&&view.scrollTop<=1))){if(V.cur>0){e.preventDefault();go(V.cur-1)}}
  else if(k==='Home'){e.preventDefault();go(0)}else if(k==='End'){e.preventDefault();go(V.pages.length-1)}
});
$('#pg-in').addEventListener('change',e=>go(Math.max(1,Math.min(V.pages.length,+e.target.value||1))-1));

/* ---------- 縮圖列 ---------- */
let sio=null;
function buildStrip(){
  if(sio)sio.disconnect();
  strip.innerHTML=V.pages.map(P=>'<div class="sp" data-p="'+P.i+'" title="第 '+(P.i+1)+' 頁"><div class="sc" style="width:'+Math.round(68*P.W/P.H)+'px"></div><span>'+(P.i+1)+'</span></div>').join('');
  sio=new IntersectionObserver(es=>es.forEach(async e=>{
    if(!e.isIntersecting||e.target.dataset.r)return;e.target.dataset.r=1;const i=+e.target.dataset.p,P=V.pages[i],ver=DOC.ver;
    const c=await App.renderPage(DOC.pdf,i+1,136/P.H);if(ver===DOC.ver){c.style.height='68px';$('.sc',e.target).append(c)}
  }),{root:strip,rootMargin:'0px 400px'});
  $$('.sp',strip).forEach(s=>sio.observe(s));setCur(0);
}
strip.addEventListener('click',e=>{const s=e.target.closest('.sp');if(s)go(+s.dataset.p)});

/* ---------- 疊圖 ---------- */
function draw(P){
  if(!P||!P.svg)return;const t=tool();
  let h=(t.overlay?t.overlay(P):'')||'';
  V.hits.forEach((x,k)=>{if(x.p===P.i)h+='<rect class="hit'+(k===V.hi?' cur':'')+'" x="'+x.b[0]+'" y="'+x.b[1]+'" width="'+(x.b[2]-x.b[0])+'" height="'+(x.b[3]-x.b[1])+'"/>'});
  P.svg.innerHTML=h+'<g class="tmp" pointer-events="none"></g>';
}
const drawAll=()=>V.pages.forEach(draw);
const drawP=(...is)=>[...new Set(is)].forEach(i=>draw(V.pages[i]));
function setPE(m){view.dataset.pe=m||'none'}
const pt=(e,P)=>{const r=P.svg.getBoundingClientRect();return[(e.clientX-r.left)/V.scale,(e.clientY-r.top)/V.scale]};
let cap=null;
view.addEventListener('pointerdown',e=>{
  const svg=e.target.closest('svg.ov');if(!svg||e.button>0)return;const t=tool();if(!t.down)return;
  const P=V.pages[+svg.dataset.p],[x,y]=pt(e,P);
  if(t.down(e,P,x,y)===true){e.preventDefault();svg.setPointerCapture(e.pointerId);cap={P,t}}
});
view.addEventListener('pointermove',e=>{if(!cap)return;const [x,y]=pt(e,cap.P);cap.t.move&&cap.t.move(e,cap.P,x,y)});
const up=e=>{if(!cap)return;const c=cap;cap=null;const [x,y]=pt(e,c.P);c.t.up&&c.t.up(e,c.P,x,y)};
view.addEventListener('pointerup',up);view.addEventListener('pointercancel',up);
view.addEventListener('dblclick',e=>{const t=tool();if(t.dbl){const svg=e.target.closest('svg.ov');if(svg)t.dbl(e,V.pages[+svg.dataset.p])}});
const tmp=P=>$('.tmp',P.svg);

/* ---------- 搜尋 ---------- */
let lastQ='';
async function search(){
  const q=$('#q').value.trim();lastQ=q;V.hits=[];V.hi=-1;$('#q-c').textContent='';$('#q-p').hidden=$('#q-n').hidden=true;
  if(!q||!DOC.pdf){drawAll();return}
  $('#q-c').textContent='搜尋中…';
  try{const d=await mdoc();for(let i=0;i<V.pages.length;i++)for(const quads of d.loadPage(i).search(q)){
    const xs=[],ys=[];for(const Q of quads)for(let k=0;k<8;k+=2){xs.push(Q[k]);ys.push(Q[k+1])}
    V.hits.push({p:i,b:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]})}}
  catch(e){$('#q-c').textContent='';App.toast(e.message);return}
  drawAll();$('#q-p').hidden=$('#q-n').hidden=V.hits.length<2;if(!V.hits.length){$('#q-c').textContent='找不到';return}
  hit(Math.max(0,V.hits.findIndex(h=>h.p>=V.cur)));
}
function hit(k){
  if(!V.hits.length)return;const old=V.hits[V.hi];V.hi=(k+V.hits.length)%V.hits.length;const h=V.hits[V.hi];
  if(old)draw(V.pages[old.p]);draw(V.pages[h.p]);$('#q-c').textContent=(V.hi+1)+'/'+V.hits.length;
  if(single){go(h.p,h.b[1]);return}
  const P=V.pages[h.p];view.scrollTo({top:P.el.offsetTop+h.b[1]*V.scale-view.clientHeight/3,behavior:'smooth'});
}
$('#q').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if($('#q').value.trim()===lastQ&&V.hits.length)hit(V.hi+(e.shiftKey?-1:1));else search()}else if(e.key==='Escape'){$('#q').value='';search()}});
$('#q-n').onclick=()=>{$('#q').value.trim()!==lastQ?search():hit(V.hi+1)};$('#q-p').onclick=()=>hit(V.hi-1);

return {V,navBtns,mdoc,drawAll,drawP,draw,setPE,pt,tmp,go,zoom,fit,curPage:()=>V.cur,layout};
})();

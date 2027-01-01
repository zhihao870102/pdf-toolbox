/* 檢視與編輯：標註、塗白、加字、改字。物件座標是「看到的頁面」pt（左上為原點），存檔時用 MuPDF 寫入 */
'use strict';
(() => {
const {$,$$,esc,icon,DOC,on,UI,wire,ask,status,result,needDoc,muOpen,mu,stem,LIB,FONT,vsize,drawVisual,toast}=App;
const {drawP,drawAll,tmp,setPE}=View;
const E={items:[],hist:[],fut:[],tool:'sel',sel:null,imgs:{},id:0,lines:{},color:'#e5484d',lw:2,fs:14};
const PE={sel:'none',hl:'none',ul:'none',so:'none',ink:'draw',rect:'draw',arrow:'draw',white:'draw',text:'click',note:'click',img:'click',fix:'click'};
const TOUCH=matchMedia('(pointer:coarse)').matches;
const HINT={
  sel:TOUCH?'可以選取、複製文字。點一下加上去的物件可拖曳移動，連點兩下修改文字；要刪除，按下面「已加上的項目」的垃圾桶。':'可以選取、複製文字。點一下加上去的物件可拖曳移動，Delete 刪除，連點兩下修改文字。',
  hl:'選取文字，放開就加上螢光。',ul:'選取文字，放開就加上底線。',so:'選取文字，放開就加上刪除線。',
  ink:'按住拖曳手繪。',rect:'拖曳畫出方框。',arrow:'從起點拖曳到箭頭指的位置。',
  white:'框出要塗白的範圍。存檔時底下的文字和圖片會真正刪除。',
  text:'在頁面上點一下要放文字的位置。',note:'點一下要貼便利貼的位置。',img:'點一下要放圖片的位置。',
  fix:'點一下要修改的那一行字。存檔時原本那一行會刪掉，換成你輸入的字。'};
const KEYS={v:'sel',h:'hl',u:'ul',s:'so',p:'ink',r:'rect',a:'arrow',w:'white',t:'text',n:'note',i:'img',e:'fix'};
const COLORS=['#e5484d','#f5a524','#ffe14d','#30a46c','#0091ff','#8e4ec6','#111111'];
const hex2rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const rgb2hex=c=>'#'+(c&&c.length>=3?c.slice(0,3):[0,0,0]).map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');
const find=id=>E.items.find(it=>it.id==id);
const P_=i=>View.V.pages[i];

/* ---------- 物件的外框與繪製 ---------- */
const mctx=document.createElement('canvas').getContext('2d');
function textW(it){mctx.font=it.s+'px '+FONT;return Math.max(...it.text.split('\n').map(l=>mctx.measureText(l).width),it.s)}
function bbox(it){
  switch(it.t){
    case 'hl':case 'ul':case 'so':return[Math.min(...it.q.map(q=>q[0])),Math.min(...it.q.map(q=>q[1])),Math.max(...it.q.map(q=>q[2])),Math.max(...it.q.map(q=>q[3]))];
    case 'ink':{const xs=it.pts.map(p=>p[0]),ys=it.pts.map(p=>p[1]);return[Math.min(...xs)-it.w,Math.min(...ys)-it.w,Math.max(...xs)+it.w,Math.max(...ys)+it.w]}
    case 'arrow':return[Math.min(it.x1,it.x2)-6,Math.min(it.y1,it.y2)-6,Math.max(it.x1,it.x2)+6,Math.max(it.y1,it.y2)+6];
    case 'text':return[it.x,it.y,it.x+textW(it),it.y+it.text.split('\n').length*it.s*1.25];
    case 'note':return[it.x,it.y,it.x+18,it.y+18];
    case 'fix':return[it.x,it.y,Math.max(it.x+it.w,it.x+textW(it)),Math.max(it.y+it.h,it.y+it.text.split('\n').length*it.s*1.25)];
    default:return[it.x,it.y,it.x+it.w,it.y+it.h];
  }
}
function txt(it,x,y){
  return '<text x="'+x+'" y="'+(y+it.s*.88)+'" font-size="'+it.s+'" fill="'+esc(it.c)+'" style="font-family:'+esc(FONT)+'" xml:space="preserve">'+it.text.split('\n').map((l,k)=>'<tspan x="'+x+'" dy="'+(k?it.s*1.25:0)+'">'+esc(l||' ')+'</tspan>').join('')+'</text>';
}
function head(it){const a=Math.atan2(it.y2-it.y1,it.x2-it.x1),L=6+it.w*3,s=.45;return[[it.x2,it.y2],[it.x2-L*Math.cos(a-s),it.y2-L*Math.sin(a-s)],[it.x2-L*Math.cos(a+s),it.y2-L*Math.sin(a+s)]].map(p=>p.join(',')).join(' ')}
function svgOf(it){
  const a='class="it" data-id="'+it.id+'"',c=esc(it.c||'#000'),r=q=>'x="'+q[0]+'" y="'+q[1]+'" width="'+(q[2]-q[0])+'" height="'+(q[3]-q[1])+'"';
  switch(it.t){
    case 'hl':return '<g '+a+'>'+it.q.map(q=>'<rect '+r(q)+' fill="'+c+'" opacity=".4" style="mix-blend-mode:multiply"/>').join('')+'</g>';
    case 'ul':case 'so':return '<g '+a+'>'+it.q.map(q=>{const y=it.t==='ul'?q[3]-.6:(q[1]+q[3])/2;return '<rect '+r(q)+' fill="transparent"/><line x1="'+q[0]+'" x2="'+q[2]+'" y1="'+y+'" y2="'+y+'" stroke="'+c+'" stroke-width="1.3"/>'}).join('')+'</g>';
    case 'ink':{const pts=it.pts.map(p=>p.join(',')).join(' ');return '<g '+a+'><polyline points="'+pts+'" fill="none" stroke="transparent" stroke-width="'+(it.w+8)+'"/><polyline points="'+pts+'" fill="none" stroke="'+c+'" stroke-width="'+it.w+'" stroke-linecap="round" stroke-linejoin="round"/></g>'}
    case 'rect':return '<rect '+a+' x="'+it.x+'" y="'+it.y+'" width="'+it.w+'" height="'+it.h+'" fill="transparent" stroke="'+c+'" stroke-width="'+it.lw+'"/>';
    case 'arrow':return '<g '+a+'><line x1="'+it.x1+'" y1="'+it.y1+'" x2="'+it.x2+'" y2="'+it.y2+'" stroke="transparent" stroke-width="'+(it.w+10)+'"/><line x1="'+it.x1+'" y1="'+it.y1+'" x2="'+it.x2+'" y2="'+it.y2+'" stroke="'+c+'" stroke-width="'+it.w+'" stroke-linecap="round"/><polygon points="'+head(it)+'" fill="'+c+'"/></g>';
    case 'white':return '<rect '+a+' x="'+it.x+'" y="'+it.y+'" width="'+it.w+'" height="'+it.h+'" fill="#fff" stroke="#9e9e9e" stroke-dasharray="4 3" stroke-width=".7"/>';
    case 'text':{const b=bbox(it);return '<g '+a+'><rect '+r(b)+' fill="transparent"/>'+txt(it,it.x,it.y)+'</g>'}
    case 'fix':return '<g '+a+'><rect x="'+it.x+'" y="'+it.y+'" width="'+it.w+'" height="'+it.h+'" fill="#fff"/>'+txt(it,it.x,it.y)+'</g>';
    case 'note':return '<g '+a+'><title>'+esc(it.text)+'</title><rect x="'+it.x+'" y="'+it.y+'" width="18" height="18" rx="3" fill="#ffd54f" stroke="#a07800"/><path d="M'+(it.x+5)+' '+(it.y+7)+'h8M'+(it.x+5)+' '+(it.y+11)+'h6" stroke="#5a4300" stroke-width="1.3"/></g>';
    case 'img':return '<image '+a+' href="'+E.imgs[it.k].url+'" x="'+it.x+'" y="'+it.y+'" width="'+it.w+'" height="'+it.h+'" preserveAspectRatio="none"/>';
  }
  return '';
}
function overlay(P){
  let h=E.items.filter(it=>it.p===P.i).map(svgOf).join('');
  const s=E.sel&&find(E.sel);
  if(s&&s.p===P.i){const b=bbox(s);h+='<rect x="'+(b[0]-3)+'" y="'+(b[1]-3)+'" width="'+(b[2]-b[0]+6)+'" height="'+(b[3]-b[1]+6)+'" fill="none" stroke="#3b9eff" stroke-width="1" stroke-dasharray="4 3" pointer-events="none"/>'}
  return h;
}
function select(id){const o=E.sel&&find(E.sel);E.sel=id;if(o)drawP(o.p);const n=id&&find(id);if(n)drawP(n.p);syncPanel()}

/* ---------- 復原 ---------- */
function push(){E.hist.push(JSON.stringify(E.items));if(E.hist.length>100)E.hist.shift();E.fut=[]}
function restore(from,to){if(!from.length)return;to.push(JSON.stringify(E.items));E.items=JSON.parse(from.pop());E.sel=null;drawAll();changed()}
function del(){const it=E.sel&&find(E.sel);if(!it)return;push();E.items=E.items.filter(x=>x!==it);E.sel=null;drawP(it.p);changed()}
function changed(){syncPanel();const u=$('#b-undo'),r=$('#b-redo');if(u)u.disabled=!E.hist.length;if(r)r.disabled=!E.fut.length}

/* ---------- 工具切換 ---------- */
function setTool(t){
  E.tool=t;setPE(PE[t]);$$('#etools [data-tool]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tool===t));
  App.hint(HINT[t]);const h=$('#e-hint');if(h)h.textContent=HINT[t];if(t!=='sel')select(null);syncPanel();
}
document.addEventListener('keydown',e=>{
  if(App.cur!=='edit'||!DOC.pdf||e.target.closest('input,textarea,select,dialog'))return;
  const k=e.key.toLowerCase();
  if((e.key==='Delete'||e.key==='Backspace')&&E.sel){e.preventDefault();del()}
  else if((e.ctrlKey||e.metaKey)&&k==='z'){e.preventDefault();e.shiftKey?restore(E.fut,E.hist):restore(E.hist,E.fut)}
  else if((e.ctrlKey||e.metaKey)&&k==='y'){e.preventDefault();restore(E.fut,E.hist)}
  else if(e.key==='Escape'){select(null);setTool('sel')}
  else if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&KEYS[k])setTool(KEYS[k]);
});

/* ---------- 滑鼠 ---------- */
const movable=it=>!['hl','ul','so','fix'].includes(it.t);
function shift(it,dx,dy){if(it.t==='arrow'){it.x1+=dx;it.x2+=dx;it.y1+=dy;it.y2+=dy}else if(it.t==='ink')it.pts=it.pts.map(([x,y])=>[x+dx,y+dy]);else{it.x+=dx;it.y+=dy}}
let drag=null;
function down(e,P,x,y){
  const t=E.tool;
  if(t==='sel'){const g=e.target.closest('.it');if(!g)return;const it=find(g.dataset.id);select(it.id);if(!movable(it))return;drag={mv:it,P,x,y,snap:JSON.stringify(E.items),moved:false};return true}
  if(PE[t]==='draw'){drag={t,P,x0:x,y0:y,pts:[[x,y]]};return true}
  if(t==='text')addText(P,x,y);else if(t==='note')addNote(P,x,y);else if(t==='img')pickImg(P,x,y);else if(t==='fix')fixLine(P,x,y);
}
function move(e,P,x,y){
  if(!drag)return;
  if(drag.mv){shift(drag.mv,x-drag.x,y-drag.y);drag.x=x;drag.y=y;drag.moved=true;drawP(P.i);return}
  const T=tmp(P),c=esc(E.color);if(!T)return;
  if(drag.t==='ink'){drag.pts.push([x,y]);T.innerHTML='<polyline points="'+drag.pts.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="'+E.lw+'" stroke-linecap="round" stroke-linejoin="round"/>'}
  else if(drag.t==='arrow'){drag.x1=x;drag.y1=y;T.innerHTML=svgOf({t:'arrow',x1:drag.x0,y1:drag.y0,x2:x,y2:y,w:E.lw,c:E.color})}
  else{drag.x1=x;drag.y1=y;const wt=drag.t==='white';T.innerHTML='<rect x="'+Math.min(drag.x0,x)+'" y="'+Math.min(drag.y0,y)+'" width="'+Math.abs(x-drag.x0)+'" height="'+Math.abs(y-drag.y0)+'" fill="'+(wt?'#fff':'transparent')+'" stroke="'+(wt?'#9e9e9e':c)+'" stroke-width="'+(wt?.7:E.lw)+'"'+(wt?' stroke-dasharray="4 3"':'')+'/>'}
}
function up(e,P){
  if(!drag)return;const d=drag;drag=null;
  if(d.mv){if(d.moved){E.hist.push(d.snap);E.fut=[];changed()}return}
  const it={id:++E.id,p:P.i,c:E.color};
  if(d.t==='ink'){if(d.pts.length<2){drawP(P.i);return}Object.assign(it,{t:'ink',pts:d.pts.map(([x,y])=>[+x.toFixed(2),+y.toFixed(2)]),w:E.lw})}
  else if(d.x1==null){drawP(P.i);return}
  else if(d.t==='arrow'){if(Math.hypot(d.x1-d.x0,d.y1-d.y0)<4){drawP(P.i);return}Object.assign(it,{t:'arrow',x1:d.x0,y1:d.y0,x2:d.x1,y2:d.y1,w:E.lw})}
  else{const w=Math.abs(d.x1-d.x0),h=Math.abs(d.y1-d.y0);if(w<3||h<3){drawP(P.i);return}Object.assign(it,{t:d.t,x:Math.min(d.x0,d.x1),y:Math.min(d.y0,d.y1),w,h,lw:E.lw})}
  push();E.items.push(it);drawP(P.i);changed();
}
function dbl(e){const g=E.tool==='sel'&&e.target.closest('.it');if(!g)return;const it=find(g.dataset.id);if(it.t==='text'||it.t==='fix')editText(it);else if(it.t==='note')addNote(P_(it.p),it.x,it.y,it)}

/* 螢光、底線、刪除線 */
function markSel(){
  if(App.cur!=='edit'||!['hl','ul','so'].includes(E.tool))return;
  const s=getSelection();if(!s.rangeCount||s.isCollapsed)return;const by={},sc=View.V.scale;
  for(let k=0;k<s.rangeCount;k++)for(const r of s.getRangeAt(k).getClientRects()){
    if(r.width<1||r.height<1)continue;const cx=r.left+r.width/2,cy=r.top+r.height/2;
    const P=View.V.pages.find(P=>{const b=P.svg.getBoundingClientRect();return cx>=b.left&&cx<=b.right&&cy>=b.top&&cy<=b.bottom});if(!P)continue;
    const b=P.svg.getBoundingClientRect(),q=[(r.left-b.left)/sc,(r.top-b.top)/sc,(r.right-b.left)/sc,(r.bottom-b.top)/sc];
    if(q[3]-q[1]>P.H*.15)continue;(by[P.i]=by[P.i]||[]).push(q);
  }
  const ks=Object.keys(by);if(!ks.length)return;push();
  for(const i of ks)E.items.push({id:++E.id,p:+i,t:E.tool,q:mergeQ(by[i]),c:E.tool==='hl'&&E.color==='#e5484d'?'#ffe14d':E.color});
  s.removeAllRanges();drawP(...ks.map(Number));changed();
}
function mergeQ(qs){
  qs.sort((a,b)=>a[1]-b[1]||a[0]-b[0]);const out=[];
  for(const q of qs){const l=out.find(o=>{const h=Math.min(o[3]-o[1],q[3]-q[1]);return Math.min(o[3],q[3])-Math.max(o[1],q[1])>h*.5&&q[0]<=o[2]+h&&q[2]>=o[0]-h});
    if(l){l[0]=Math.min(l[0],q[0]);l[1]=Math.min(l[1],q[1]);l[2]=Math.max(l[2],q[2]);l[3]=Math.max(l[3],q[3])}else out.push([...q])}
  return out.map(q=>q.map(v=>+v.toFixed(2)));
}
document.addEventListener('pointerup',()=>setTimeout(markSel,0));
document.addEventListener('keyup',e=>{if(e.shiftKey)setTimeout(markSel,0)});

/* 文字、便利貼、圖片、改字 */
const textForm=(t,s,c)=>'<label class="fld"><span>文字</span><textarea id="dt">'+esc(t)+'</textarea></label><div class="row2"><label class="fld"><span>字級（pt）</span><input id="ds" type="number" min="4" max="200" step="0.5" value="'+s+'"></label><label class="fld"><span>顏色</span><input id="dc" type="color" value="'+esc(c)+'" style="height:34px;padding:2px;border-radius:8px;border:1px solid var(--line2);background:var(--bg2)"></label></div>';
async function addText(P,x,y){
  const b=await ask('加文字',textForm('',E.fs,E.color==='#ffe14d'?'#111111':E.color),{focus:'#dt'});if(!b)return;const text=$('#dt',b).value.replace(/\s+$/,'');if(!text)return;
  push();const it={id:++E.id,p:P.i,t:'text',x,y,text,s:Math.max(4,+$('#ds',b).value||14),c:$('#dc',b).value};E.items.push(it);setTool('sel');select(it.id);changed();
}
async function editText(it){
  const b=await ask(it.t==='fix'?'改字':'修改文字',textForm(it.text,it.s,it.c),{focus:'#dt'});if(!b)return;
  push();it.text=$('#dt',b).value.replace(/\s+$/,'')||' ';it.s=Math.max(4,+$('#ds',b).value||it.s);it.c=$('#dc',b).value;drawP(it.p);changed();
}
async function addNote(P,x,y,old){
  const b=await ask('便利貼','<label class="fld"><span>內容</span><textarea id="dt">'+esc(old?old.text:'')+'</textarea></label>',{focus:'#dt'});if(!b)return;const text=$('#dt',b).value.trim();if(!text)return;
  push();if(old)old.text=text;else E.items.push({id:++E.id,p:P.i,t:'note',x,y,text,c:'#ffd54f'});drawP(P.i);changed();
}
const imgInput=Object.assign(document.createElement('input'),{type:'file',accept:'image/png,image/jpeg,image/webp,image/gif'});
let imgAt=null;
function pickImg(P,x,y){imgAt={P,x,y};imgInput.value='';imgInput.click()}
imgInput.addEventListener('change',async()=>{
  const f=imgInput.files[0],at=imgAt;if(!f||!at)return;
  try{
    const bmp=await createImageBitmap(f,{imageOrientation:'from-image'}),c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;c.getContext('2d').drawImage(bmp,0,0);
    const png=/png|gif|webp/.test(f.type),blob=await App.toBlob(c,png?'image/png':'image/jpeg',.92);
    const k='i'+(++E.id);E.imgs[k]={bytes:new Uint8Array(await blob.arrayBuffer()),url:URL.createObjectURL(blob)};
    const w=Math.min(180,at.P.W*.45),h=w*bmp.height/bmp.width;
    push();const it={id:++E.id,p:at.P.i,t:'img',k,x:at.x,y:at.y,w,h};E.items.push(it);setTool('sel');select(it.id);changed();
  }catch(e){toast('無法讀取這張圖片。')}
});
async function lines(i){
  if(E.lines[i])return E.lines[i];const d=await View.mdoc(),out=[];let cur=null;
  d.loadPage(i).toStructuredText('preserve-whitespace').walk({
    beginLine(b){cur={b:[...b],t:'',sz:0,n:0,c:null}},
    onChar(ch,o,f,sz,q,col){cur.t+=ch;if(ch.trim()){cur.sz+=sz;cur.n++;if(!cur.c)cur.c=col}},
    endLine(){if(cur&&cur.n){cur.sz/=cur.n;out.push(cur)}}});
  return E.lines[i]=out;
}
async function fixLine(P,x,y){
  App.hint('讀取文字…');let ls;try{ls=await lines(P.i)}catch(e){toast(e.message);return}App.hint(HINT.fix);
  const L=ls.filter(l=>x>=l.b[0]-2&&x<=l.b[2]+2&&y>=l.b[1]-2&&y<=l.b[3]+2).sort((a,b)=>(a.b[3]-a.b[1])-(b.b[3]-b.b[1]))[0];
  if(!L){toast('這個位置找不到文字。掃描檔沒有文字層，請改用「塗白」再加「文字」。',4000);return}
  const b=await ask('改字',textForm(L.t.trim(),Math.round(L.sz*10)/10,rgb2hex(L.c)),{focus:'#dt'});if(!b)return;
  push();E.items.push({id:++E.id,p:P.i,t:'fix',x:L.b[0],y:L.b[1],w:L.b[2]-L.b[0],h:L.b[3]-L.b[1],text:$('#dt',b).value.replace(/\s+$/,'')||' ',s:Math.max(4,+$('#ds',b).value||L.sz),c:$('#dc',b).value});
  drawP(P.i);changed();
}

/* ---------- 右側面板 ---------- */
const NAME={hl:'螢光',ul:'底線',so:'刪除線',ink:'手繪',rect:'方框',arrow:'箭頭',white:'塗白',text:'文字',note:'便利貼',img:'圖片',fix:'改字'};
const TOOLS=[['sel','cursor','選取','V'],['hl','marker','螢光','H'],['ul','underline','底線','U'],['so','strike','刪除線','S'],['ink','pen','手繪','P'],['rect','square','方框','R'],['arrow','arrow','箭頭','A'],['white','eraser','塗白','W'],['text','type','文字','T'],['note','note','便利貼','N'],['img','image','圖片','I'],['fix','fix','改字','E']];
function panel(){
  return UI.sec('工具','<div class="btns" style="margin-bottom:8px"><button class="btn" id="b-undo" title="Ctrl+Z">'+icon('undo')+'復原</button><button class="btn" id="b-redo" title="Ctrl+Y">'+icon('redo')+'重做</button></div><div class="etools" id="etools">'+TOOLS.map(([t,ic,n,k])=>'<button type="button" data-tool="'+t+'" aria-pressed="'+(t===E.tool)+'" title="'+esc(HINT[t])+'">'+icon(ic)+n+'<kbd>'+k+'</kbd></button>').join('')+'</div><p class="note" id="e-hint">'+esc(HINT[E.tool])+'</p>')
    +UI.sec('樣式','<div class="swatches" id="e-sw">'+COLORS.map(c=>'<button type="button" style="background:'+c+'" data-c="'+c+'" aria-label="顏色 '+c+'" aria-pressed="'+(c===E.color)+'"></button>').join('')+'<input type="color" id="e-cc" value="'+E.color+'" aria-label="自訂顏色"></div><div style="height:10px"></div>'
    +UI.slider('e-lw','線條粗細',1,8,E.lw,1,'')+UI.slider('e-fs','文字字級',6,48,E.fs,1,''))
    +UI.sec('已加上的項目','<div id="e-list"></div>')
    +UI.sec('說明','<p class="note" style="margin:0">「塗白」和「改字」存檔時會把底下原本的內容真正刪掉。標註（螢光、手繪、方框、便利貼）是一般 PDF 註解，別的軟體也能看到和修改。<span class="mouse"><br><br>工具旁的字母是快速鍵；Ctrl+Z 復原、Delete 刪除選取的物件。</span></p>');
}
function mount(el){
  $('#b-undo').onclick=()=>restore(E.hist,E.fut);$('#b-redo').onclick=()=>restore(E.fut,E.hist);changed();
  $('#etools').addEventListener('click',e=>{const b=e.target.closest('[data-tool]');if(b)setTool(b.dataset.tool)});
  wire(el,i=>{
    if(i.id==='e-lw'){E.lw=+i.value;const it=E.sel&&find(E.sel);if(it&&('w' in it||'lw' in it)){push();if('w' in it&&it.t!=='img')it.w=E.lw;if('lw' in it)it.lw=E.lw;drawP(it.p)}}
    else if(i.id==='e-fs'){E.fs=+i.value;const it=E.sel&&find(E.sel);if(it&&'s' in it){push();it.s=E.fs;drawP(it.p)}}
    else if(i.id==='e-cc')setColor(i.value);
  });
  $('#e-sw').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b)setColor(b.dataset.c)});
  $('#e-list').addEventListener('click',e=>{
    const r=e.target.closest('[data-id]');if(!r)return;const it=find(r.dataset.id);if(!it)return;
    if(e.target.closest('[data-del]')){select(it.id);del();return}
    setTool('sel');select(it.id);View.go(it.p,bbox(it)[1]-40);
  });
  syncPanel();
}
function setColor(c){E.color=c;$$('#e-sw [data-c]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c===c));const it=E.sel&&find(E.sel);if(it&&'c' in it&&it.t!=='white'){push();it.c=c;drawP(it.p)}}
function syncPanel(){
  const el=$('#e-list');if(!el)return;
  el.innerHTML=E.items.length?'<div class="cl">'+E.items.map(it=>'<label data-id="'+it.id+'" class="'+(E.sel===it.id?'on':'')+'" style="grid-template-columns:minmax(0,1fr) auto"><span>'+esc(NAME[it.t]||it.t)+(it.text?'：'+esc(it.text.slice(0,18)):'')+'<small>第 '+(it.p+1)+' 頁</small></span><button type="button" class="tbtn sm" data-del aria-label="刪除">'+icon('trash')+'</button></label>').join('')+'</div>':'<p class="note" style="margin:0">還沒有任何修改。</p>';
}

/* ---------- 存檔 ---------- */
let fontP=null;
const font=m=>fontP||(fontP=fetch(LIB+'NotoSansTC-Regular.ttf').then(r=>{if(!r.ok)throw new Error('字型下載失敗');return r.arrayBuffer()}).then(b=>new m.Font('NotoSansTC',new Uint8Array(b))).catch(e=>{fontP=null;throw e}));
async function run(){
  needDoc();if(!E.items.length)throw new Error('還沒有任何修改。');
  status('載入處理引擎…');const m=await mu();status('寫入修改…');
  const d=await muOpen(),byP={};E.items.forEach(it=>(byP[it.p]=byP[it.p]||[]).push(it));
  for(const [i,list] of Object.entries(byP)){
    const pg=d.loadPage(+i),reds=list.filter(it=>it.t==='white'||it.t==='fix');
    for(const it of reds){const a=pg.createAnnotation('Redact');a.setRect([it.x,it.y,it.x+it.w,it.y+it.h])}
    if(reds.length)pg.applyRedactions(false,2);
    for(const it of list){
      let a=null;
      if(it.t==='hl'||it.t==='ul'||it.t==='so'){a=pg.createAnnotation({hl:'Highlight',ul:'Underline',so:'StrikeOut'}[it.t]);a.setQuadPoints(it.q.map(([x0,y0,x1,y1])=>[x0,y0,x1,y0,x0,y1,x1,y1]))}
      else if(it.t==='ink'){a=pg.createAnnotation('Ink');a.setInkList([it.pts]);a.setBorderWidth(it.w)}
      else if(it.t==='rect'){a=pg.createAnnotation('Square');a.setRect([it.x,it.y,it.x+it.w,it.y+it.h]);a.setBorderWidth(it.lw)}
      else if(it.t==='arrow'){a=pg.createAnnotation('Line');a.setLine([it.x1,it.y1],[it.x2,it.y2]);a.setLineEndingStyles('None','OpenArrow');a.setBorderWidth(it.w)}
      else if(it.t==='note'){a=pg.createAnnotation('Text');a.setRect([it.x,it.y,it.x+18,it.y+18]);a.setContents(it.text)}
      if(a){a.setColor(hex2rgb(it.c||'#000000'));a.update()}
    }
  }
  let bytes=d.saveToBuffer('encrypt=none,garbage,compress').asUint8Array().slice();
  const ov=E.items.filter(it=>it.t==='text'||it.t==='fix'||it.t==='img');
  if(ov.length){
    status('嵌入文字與圖片…');
    const f=ov.some(it=>it.t!=='img')?await font(m):null,idx=[...new Set(ov.map(it=>it.p))].sort((a,b)=>a-b);
    const buf=new m.Buffer(),w=new m.DocumentWriter(buf,'pdf','');
    for(const i of idx){
      const P=P_(i),dev=w.beginPage([0,0,P.W,P.H]);
      for(const it of ov.filter(it=>it.p===i)){
        if(it.t==='img'){dev.fillImage(new m.Image(E.imgs[it.k].bytes),[it.w,0,0,it.h,it.x,it.y],1);continue}
        const t=new m.Text();it.text.split('\n').forEach((l,k)=>{if(l)t.showString(f,[it.s,0,0,-it.s,it.x,it.y+it.s*.88+k*it.s*1.25],l)});
        dev.fillText(t,m.Matrix.identity,m.ColorSpace.DeviceRGB,hex2rgb(it.c),1);
      }
      w.endPage();
    }
    w.close();
    const od=m.Document.openDocument(buf,'application/pdf');try{od.subsetFonts()}catch(e){}
    const L=await PDFLib.PDFDocument.load(bytes,{updateMetadata:false}),O=await PDFLib.PDFDocument.load(od.saveToBuffer('garbage,compress').asUint8Array().slice());
    const embs=await L.embedPdf(O,idx.map((_,k)=>k));
    idx.forEach((pi,k)=>{const pg=L.getPage(pi),{W,H}=vsize(pg);drawVisual(pg,embs[k],0,0,W,H)});
    bytes=await L.save();
  }
  status('');result({name:stem(DOC.name)+'_編輯.pdf',data:bytes,pdf:true,note:E.items.length+' 項修改'});
}

on('doc',()=>{E.items=[];E.hist=[];E.fut=[];E.sel=null;E.lines={};changed()});
App.pendingEdits=()=>E.items.length;
App.TOOLS.edit={id:'edit',group:'檢視',name:'檢視與編輯',sub:'標註、改字、塗白',icon:'eye',stage:'view',btn:'儲存並下載',
  desc:'先選工具，再直接在頁面上標註、塗白或改字。',panel,mount,overlay,down,move,up,dbl,
  enter(){setTool(E.tool);changed()},
  leave(){select(null)},
  run};
})();

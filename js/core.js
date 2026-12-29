/* 共用：工具函式、程式庫載入、目前文件（DOC）、對話框、下載、狀態列 */
'use strict';
const App = (() => {
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n<1024?n+' B':n<1048576?Math.round(n/1024)+' KB':(n/1048576).toFixed(1)+' MB';
const stem=n=>String(n||'文件').replace(/\.[^.]+$/,'');
const clean=n=>String(n).replace(/[\\/:*?"<>|]/g,'').trim();
const MM=72/25.4,FONT='"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const {PDFDocument,degrees}=PDFLib;

/* ---------- 圖示（線條風格，24×24） ---------- */
const P={
  grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  open:'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M12 16v-6 M9.5 12.5 12 10l2.5 2.5',
  file:'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M9 13h6 M9 17h4',
  cursor:'M5 3l14 7-6 2-2 6z',
  marker:'M15 4l5 5-8 8H7v-5z M4 20h7',
  underline:'M7 4v6a5 5 0 0 0 10 0V4 M5 20h14',
  strike:'M5 12h14 M16 6.5C15 5 13.6 4.5 12 4.5c-2.5 0-4 1.3-4 3 0 1.4 1 2.3 2.6 2.9 M8 17c1 1.6 2.4 2.5 4.3 2.5 2.6 0 4.2-1.4 4.2-3.3 0-.8-.2-1.4-.7-1.9',
  pen:'M4 20l4-1 11-11-3-3L5 16z M14 6l3 3',
  square:'M4 5h16v14H4z',
  arrow:'M5 19L19 5 M10 5h9v9',
  eraser:'M8 20h12 M5.5 14.5l8-8a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L12 18H8.5z M9 11l5 5',
  type:'M5 6V4h14v2 M12 4v16 M9 20h6',
  note:'M5 4h14v11l-5 5H5z M14 20v-5h5',
  image:'M4 5h16v14H4z M4 16l5-5 4 4 3-3 4 4 M15 9.5a1 1 0 1 0 0-.01',
  fix:'M4 20h4l10-10-4-4L4 16z M13 7l4 4 M14 20h6',
  minus:'M5 12h14',plus:'M12 5v14M5 12h14',
  search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-4-4',
  up:'M6 15l6-6 6 6',left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',
  pages:'M8 3h11v14H8z M5 7v14h11',down:'M6 9l6 6 6-6',
  undo:'M9 14L4 9l5-5 M4 9h10a6 6 0 0 1 0 12h-3',redo:'M15 14l5-5-5-5 M20 9H10a6 6 0 0 0 0 12h3',
  help:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7 M12 17.2v.1',
  x:'M6 6l12 12M18 6L6 18',
  check:'M5 12.5l4.5 4.5L19 7',
  download:'M12 4v11 M7.5 10.5 12 15l4.5-4.5 M5 20h14',
  eye:'M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7S2.5 12 2.5 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  layers:'M12 3l9 5-9 5-9-5z M3 13l9 5 9-5',
  merge:'M6 4v4a4 4 0 0 0 4 4h4a4 4 0 0 1 4 4v4 M18 4v4a4 4 0 0 1-4 4 M15 17l3 3 3-3',
  scissors:'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M8.2 7.8 20 19 M8.2 16.2 20 5',
  hash:'M5 9h14 M5 15h14 M10 4 8 20 M16 4l-2 16',
  drop:'M12 3c3.5 4.5 6 7.7 6 11a6 6 0 0 1-12 0c0-3.3 2.5-6.5 6-11z',
  shield:'M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z M8.5 12h7',
  lock:'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  compress:'M4 14h6v6 M20 10h-6V4 M14 10l7-7 M3 21l7-7',
  scan:'M4 8V5a1 1 0 0 1 1-1h3 M16 4h3a1 1 0 0 1 1 1v3 M20 16v3a1 1 0 0 1-1 1h-3 M8 20H5a1 1 0 0 1-1-1v-3 M8 10h8 M8 14h5',
  word:'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M8.5 12l1.2 5 1.8-4 1.8 4 1.2-5',
  photo:'M3 6h18v13H3z M3 15l5-4 4 3 3-2 6 4 M16 10a1.5 1.5 0 1 0 0-.01',
  photos:'M7 4h14v11H7z M3 8v12h14 M7 12l3-2.5 3 2 2-1 6 3.5',
  trash:'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6',
  rotl:'M4 4v5h5 M4.6 15a8 8 0 1 0 1.9-8.3L4 9',
  rotr:'M20 4v5h-5 M19.4 15a8 8 0 1 1-1.9-8.3L20 9',
  handle:'M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01',
  reset:'M4 4v5h5 M5 13a7 7 0 1 0 2-5.5L4 9',
  spark:'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
};
function icon(n,cls='i'){return '<svg class="'+cls+'" viewBox="0 0 24 24" aria-hidden="true"><path d="'+(P[n]||'')+'"/></svg>'}
function hydrate(root=document){$$('[data-ic]',root).forEach(el=>{if(!el.dataset.icd){el.insertAdjacentHTML('afterbegin',icon(el.dataset.ic));el.dataset.icd=1}})}

/* ---------- 程式庫 ---------- */
const LIB=new URL('lib/',location.href).href;
pdfjsLib.GlobalWorkerOptions.workerSrc=LIB+'pdf.worker.min.js';
const scripts={};
const loadScript=src=>scripts[src]||(scripts[src]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{delete scripts[src];no(new Error('無法載入 '+src.split('/').pop()+'，請檢查網路後重新整理。'))};document.head.append(s)}));
let muP=null;
function mu(){return muP||(muP=import(LIB+'mupdf.js').catch(e=>{muP=null;throw new Error('PDF 處理引擎載入失敗，請檢查網路後再試。')}))}
let tessP=null;
function tess(log){
  tess.log=log;
  return tessP||(tessP=(async()=>{
    await loadScript(LIB+'tesseract.min.js');await loadScript(LIB+'tess/chi_tra.js');
    const ct=Uint8Array.from(atob(window.TESS_CHI_TRA),c=>c.charCodeAt(0));
    return Tesseract.createWorker([{code:'chi_tra',data:ct}],1,{workerPath:LIB+'worker.min.js',corePath:LIB+'tess/',workerBlobURL:false,cacheMethod:'none',logger:m=>tess.log&&tess.log(m)});
  })().catch(e=>{tessP=null;throw new Error('文字辨識引擎載入失敗，請檢查網路後再試。')}));
}

/* ---------- 事件 ---------- */
const bus=new EventTarget();
const on=(t,f)=>bus.addEventListener(t,e=>f(e.detail));
const emit=(t,d)=>bus.dispatchEvent(new CustomEvent(t,{detail:d}));

/* ---------- 對話框、提示 ---------- */
const dlg=$('#dlg');
function ask(title,html,{ok='確定',focus}={}){
  $('h2',dlg).textContent=title;$('.body',dlg).innerHTML=html;$('.acts .btn-primary',dlg).textContent=ok;dlg.returnValue='';hydrate(dlg);
  return new Promise(res=>{
    dlg.addEventListener('close',function h(){dlg.removeEventListener('close',h);res(dlg.returnValue==='ok'?$('.body',dlg):null)});
    dlg.showModal();const f=focus?$(focus,dlg):$('input,textarea',dlg);if(f)f.focus();
  });
}
async function askPassword(name,again){
  const b=await ask(again?'密碼不對，請再試一次':'這個 PDF 有密碼','<div class="fld"><span>'+esc(name)+'</span><input type="password" id="dp" autocomplete="off" aria-label="密碼"></div>');
  return b?$('#dp',b).value:null;
}
let toastT=0;
function toast(t,ms=2600){const el=$('#toast');el.textContent=t;el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>el.hidden=true,ms)}

/* ---------- 下載 ---------- */
const MIME={pdf:'application/pdf',zip:'application/zip',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',png:'image/png',jpg:'image/jpeg'};
function download(name,data){
  const blob=data instanceof Blob?data:new Blob([data],{type:MIME[name.split('.').pop()]||'application/octet-stream'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();window.countUse?.('PDF 工具：下載');
  setTimeout(()=>URL.revokeObjectURL(a.href),120000);
}

/* ---------- 四種狀態：尚無資料、處理中、完成、錯誤 ---------- */
function state(s,title,detail='',extra=''){const el=$('#state');el.dataset.s=s;el.innerHTML='<b>'+esc(title)+'</b>'+(detail?'<span class="t-aux">'+esc(detail)+'</span>':'')+extra}
function status(t,kind='',pct){
  if(!t){App.idle&&App.idle();return}
  if(kind==='err')state('error','無法完成',t);
  else state('busy','處理中',t,pct!=null?'<div class="prog"><i style="width:'+Math.round(pct*100)+'%"></i></div>':'');
}
let last=null;
function result({name,data,note='',pdf}){
  const size=data instanceof Blob?data.size:data.byteLength;last={name,data};
  state('done','完成','','<span class="fname">'+esc(name)+'</span><span class="t-aux">'+fmt(size)+(note?'，'+esc(note):'')+'。已開始下載；沒看到的話按「再下載一次」。</span><div class="btns"><button class="btn" data-r="dl">再下載一次</button>'+(pdf?'<button class="btn" data-r="open">在工作區開啟結果</button>':'')+'</div>');
  download(name,data);
}
$('#state').addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(!b||!last)return;if(b.dataset.r==='dl')download(last.name,last.data);else App.openFile(last.data.slice(),last.name,true)});
function clearResult(){App.idle&&App.idle()}
async function busy(fn){
  const b=$('#b-run');if(b.disabled)return;b.disabled=true;state('busy','處理中','準備中');
  try{await fn();if($('#state').dataset.s==='busy')App.idle&&App.idle()}catch(e){console.error(e);status(e.message||String(e),'err')}finally{b.disabled=false}
}

/* ---------- 目前的文件 ---------- */
const DOC={name:'',bytes:null,pdf:null,n:0,pw:null,ver:0};
async function openPdf(bytes,name){
  let pdf,pw,again=false;
  for(;;){
    try{pdf=await pdfjsLib.getDocument({data:bytes.slice(),password:pw,isEvalSupported:false,cMapUrl:LIB+'cmaps/',cMapPacked:true,standardFontDataUrl:LIB+'standard_fonts/'}).promise;break}
    catch(e){
      if(e&&e.name==='PasswordException'){pw=await askPassword(name,again);again=true;if(pw==null)throw new Error('沒有輸入密碼，所以沒有開啟「'+name+'」。知道密碼後再選擇一次檔案。');continue}
      throw new Error('無法讀取「'+name+'」'+(e&&e.name==='InvalidPDFException'?'，檔案可能損壞或不是 PDF。請先用其他軟體確認打得開，再重新選擇。':'：'+(e.message||e)+' 請重新整理後再試一次。'));
    }
  }
  return{pdf,pw};
}
async function openBytes(bytes,name){
  const {pdf,pw}=await openPdf(bytes,name);
  if(DOC.pdf)try{DOC.pdf.destroy()}catch(e){}
  Object.assign(DOC,{name,bytes,pdf,pw,n:pdf.numPages,ver:DOC.ver+1});
  emit('doc',DOC);return DOC;
}
async function muOpen(bytes=DOC.bytes,name=DOC.name,pw=DOC.pw){
  const m=await mu(),d=m.Document.openDocument(bytes.slice(),'application/pdf');
  if(d.needsPassword()){
    let ok=pw!=null&&d.authenticatePassword(pw),again=pw!=null;
    while(!ok){const p=await askPassword(name||'',again);again=true;if(p==null)throw new Error('已取消。');ok=d.authenticatePassword(p)}
  }
  return d;
}
async function libDoc(bytes=DOC.bytes,name=DOC.name,pw=DOC.pw){
  try{return await PDFDocument.load(bytes,{updateMetadata:false})}
  catch(e){
    if(!/encrypt/i.test(e.message))throw new Error('無法處理「'+name+'」：'+e.message);
    const d=await muOpen(bytes,name,pw);return PDFDocument.load(d.saveToBuffer('encrypt=none').asUint8Array().slice(),{updateMetadata:false});
  }
}
function needDoc(){if(!DOC.pdf)throw new Error('請先開啟一個 PDF。')}

/* ---------- 繪製與頁面工具 ---------- */
async function renderPage(pdf,n,scale,rot=0){
  const pg=await pdf.getPage(n),vp=pg.getViewport({scale,rotation:(pg.rotate+rot)%360}),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(vp.width));c.height=Math.max(1,Math.round(vp.height));
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  await pg.render({canvasContext:x,viewport:vp}).promise;return c;
}
const toBlob=(c,t,q)=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('圖片產生失敗（頁面可能太大）')),t,q));
function parsePages(spec,total){
  spec=(spec||'').replace(/[，、]/g,',').replace(/[－–—~～]/g,'-').replace(/\s+/g,'');
  if(!spec)return[...Array(total).keys()];
  const out=[];
  for(const part of spec.split(',').filter(Boolean)){
    const m=part.match(/^(\d*)-(\d*)$/);let a,b;
    if(m){a=m[1]?+m[1]:1;b=m[2]?+m[2]:total}else if(/^\d+$/.test(part)){a=b=+part}
    else throw new Error('看不懂頁碼「'+part+'」，請用 1-3,5,8- 這種寫法。');
    if(a<1||b>total||a>b)throw new Error('頁碼「'+part+'」超出範圍（共 '+total+' 頁）。');
    for(let k=a;k<=b;k++)out.push(k-1);
  }
  return out;
}
const rotOf=pg=>((pg.getRotation().angle%360)+360)%360;
function vsize(pg){const b=pg.getCropBox();return rotOf(pg)%180?{W:b.height,H:b.width}:{W:b.width,H:b.height}}
function drawVisual(pg,obj,vx,vy,w,h,ang=0,opacity=1){
  const r=rotOf(pg),b=pg.getCropBox();let x,y;
  if(r===90){x=b.width-vy;y=vx}else if(r===180){x=b.width-vx;y=b.height-vy}else if(r===270){x=vy;y=b.height-vx}else{x=vx;y=vy}
  pg[obj instanceof PDFLib.PDFEmbeddedPage?'drawPage':'drawImage'](obj,{x:x+b.x,y:y+b.y,width:w,height:h,rotate:degrees(ang+r),opacity});
}
async function textPng(text,pt,color,weight=500){
  const S=4,lines=String(text).split('\n'),px=pt*S;
  try{await document.fonts.load(weight+' '+px+'px "Noto Sans TC"',text)}catch(e){}
  const c=document.createElement('canvas'),x=c.getContext('2d'),f=weight+' '+px+'px '+FONT;
  x.font=f;const w=Math.ceil(Math.max(...lines.map(l=>x.measureText(l).width),1))+S*2,lh=px*1.3;
  c.width=w;c.height=Math.ceil(lh*lines.length+S*2);
  x.font=f;x.fillStyle=color;x.textAlign='center';x.textBaseline='middle';
  lines.forEach((l,i)=>x.fillText(l,w/2,S+lh*(i+.5)));
  return{buf:new Uint8Array(await (await toBlob(c,'image/png')).arrayBuffer()),w:c.width/S,h:c.height/S};
}

/* ---------- 右側面板用的小元件 ---------- */
const UI={
  sec:(title,html,reset)=>'<div class="sec"><div class="sh"><h3>'+esc(title)+'</h3>'+(reset?'<button class="tbtn sm" data-reset="'+reset+'" title="還原預設">'+icon('reset')+'</button>':'')+'</div>'+html+'</div>',
  slider:(id,label,min,max,val,step=1,unit='')=>'<div class="row"><label for="'+id+'">'+esc(label)+'</label><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'" data-unit="'+unit+'"><output for="'+id+'">'+val+unit+'</output></div>',
  seg:(id,opts,val)=>'<div class="seg" id="'+id+'" data-val="'+esc(val)+'">'+opts.map(([v,t])=>'<button type="button" data-v="'+esc(v)+'" aria-pressed="'+(v===val)+'">'+esc(t)+'</button>').join('')+'</div>',
  sw:(id,label,on,sub='')=>'<label class="sw"><span>'+esc(label)+(sub?'<small>'+esc(sub)+'</small>':'')+'</span><input type="checkbox" id="'+id+'"'+(on?' checked':'')+'></label>',
  fld:(label,inner,sub='')=>'<label class="fld"><span>'+esc(label)+'</span>'+inner+(sub?'<small>'+esc(sub)+'</small>':'')+'</label>',
};
function wire(root,onChange){
  $$('input[type=range]',root).forEach(r=>{const f=()=>{const p=(r.value-r.min)/(r.max-r.min)*100;r.style.setProperty('--p',p+'%');const o=r.nextElementSibling;if(o&&o.tagName==='OUTPUT')o.textContent=r.value+(r.dataset.unit||'')};f();r.addEventListener('input',()=>{f();onChange&&onChange(r)})});
  $$('.seg',root).forEach(s=>s.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;s.dataset.val=b.dataset.v;$$('button',s).forEach(x=>x.setAttribute('aria-pressed',x===b));onChange&&onChange(s)}));
  $$('input:not([type=range]),select,textarea',root).forEach(i=>i.addEventListener(i.type==='checkbox'?'change':'input',()=>onChange&&onChange(i)));
}
const segVal=id=>$('#'+id).dataset.val;
function setSeg(id,v){const s=$('#'+id);s.dataset.val=v;$$('button',s).forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===v))}

return {$,$$,esc,fmt,stem,clean,MM,FONT,sleep,icon,hydrate,LIB,loadScript,mu,tess,on,emit,ask,askPassword,toast,download,state,status,result,clearResult,busy,
  DOC,openPdf,openBytes,muOpen,libDoc,needDoc,renderPage,toBlob,parsePages,rotOf,vsize,drawVisual,textPng,UI,wire,segVal,setSeg,TOOLS:{}};
})();

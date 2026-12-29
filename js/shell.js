/* 外框：功能清單、切換功能、開檔、拖曳、範例檔、使用教學、尚無資料狀態 */
'use strict';
(() => {
const {$,$$,esc,fmt,hydrate,DOC,on,openBytes,status,state,busy,ask,toast}=App;
const T=App.TOOLS,ORDER=['edit','redact','organize','merge','split','number','watermark','protect','compress','ocr','word','toimg','img2pdf'];
const GROUPS=['檢視','頁面','加工','轉換'];
const stage=$('#stage');

let hintT=0;
App.hint=()=>{};
App.idle=()=>{
  const t=T[App.cur];if(!t)return;
  $('#b-run').disabled=t.needDoc!==false&&!DOC.pdf;
  if(t.needDoc!==false&&!DOC.pdf)state('empty','尚未選擇檔案','先在中間選擇 PDF，或把檔案拖曳進來。');
  else if(t.stage==='list')state('empty','尚未開始','加入檔案、排好順序後，按「'+t.btn+'」。');
  else state('empty','尚未開始','設定好後按「'+t.btn+'」，完成後會自動下載。');
};

/* ---------- 功能清單（桌機文字清單、手機下拉選單） ---------- */
$('#toollist').innerHTML=GROUPS.map(g=>'<div class="tg">'+g+'</div>'+ORDER.filter(id=>T[id].group===g).map(id=>'<button class="ti" data-t="'+id+'" title="'+esc(T[id].sub)+'"><b>'+esc(T[id].name)+'</b><small>'+esc(T[id].sub)+'</small></button>').join('')).join('');
$('#toolsel').innerHTML=GROUPS.map(g=>'<optgroup label="'+g+'">'+ORDER.filter(id=>T[id].group===g).map(id=>'<option value="'+id+'">'+esc(T[id].name)+'</option>').join('')+'</optgroup>').join('');
$('#toollist').addEventListener('click',e=>{const b=e.target.closest('.ti');if(b)select(b.dataset.t)});
$('#toolsel').addEventListener('change',e=>select(e.target.value));

function show(mode){
  const has=!!DOC.pdf;
  $('#view').hidden=!(mode==='view'&&has);$('#strip').hidden=!(mode==='view'&&has);$('#grid').hidden=!(mode==='grid'&&has);$('#list').hidden=mode!=='list';
  $('#empty').hidden=mode==='list'||has;$('#zoomgrp').hidden=!(mode==='view'&&has);$('#bar').hidden=!(mode==='view'&&has);View.navBtns();
}
function select(id){
  const old=T[App.cur];if(old&&old.leave&&App.cur!==id)old.leave();
  App.cur=id;const t=T[id];
  $$('.ti').forEach(b=>b.setAttribute('aria-current',b.dataset.t===id));$('#toolsel').value=id;
  $('#p-title').textContent=t.name;$('#p-desc').textContent=t.desc||'';
  const body=$('#pbody');body.innerHTML=t.panel();hydrate(body);t.mount&&t.mount(body);
  $('#b-run').textContent=t.btn;
  show(t.stage);View.setPE('none');
  if(t.enter)t.enter();
  if(t.stage==='view'&&DOC.pdf)View.drawAll();
  App.idle();
}
$('#b-run').addEventListener('click',()=>busy(()=>T[App.cur].run()));

/* ---------- 開檔 ---------- */
const fin=$('#f-open');
const pickOpen=()=>{fin.value='';fin.click()};
$('#b-open').onclick=pickOpen;$('#b-open2').onclick=pickOpen;
fin.addEventListener('change',()=>take([...fin.files]));
async function take(files){
  const pdfs=files.filter(f=>/pdf$/i.test(f.type)||/\.pdf$/i.test(f.name)),imgs=files.filter(f=>/^image\//.test(f.type)||/\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name));
  if(!pdfs.length&&imgs.length){select('img2pdf');T.img2pdf.addFiles(imgs);return}
  if(!pdfs.length){status('這些檔案不是 PDF 或圖片。請選擇 .pdf，或 JPG、PNG 圖片。','err');return}
  if(pdfs.length>1){if(App.cur!=='merge')select('merge');await T.merge.addFiles(pdfs);return}
  if(App.cur==='merge'&&DOC.pdf){await T.merge.addFiles(pdfs);return}
  await openFile(pdfs[0]);
}
async function openFile(file,name,force){
  if(!force&&App.pendingEdits()&&!(await ask('要開啟新的檔案嗎？','<p class="t-desc" style="margin:0">目前的編輯還沒存檔，開啟新檔案後會消失。</p>',{ok:'開啟新檔案'})))return;
  status('讀取檔案');
  try{const bytes=file instanceof Uint8Array?file:new Uint8Array(await file.arrayBuffer());await openBytes(bytes,name||file.name)}
  catch(e){status(e.message+' 請確認檔案沒有損壞，再重新選擇一次。','err')}
}
App.openFile=openFile;
on('doc',()=>{
  $('#docname').textContent=DOC.name;$('#docname').title=DOC.name;$('#docmeta').textContent=DOC.n+' 頁・'+fmt(DOC.bytes.length);$('#b-open').textContent='更換檔案';
  if(T[App.cur].stage==='list')select('edit');else select(App.cur);
  maybeTour();
});
/* 拖曳 */
let dragN=0;
addEventListener('dragenter',e=>{if([...e.dataTransfer.types].includes('Files')){dragN++;stage.classList.add('drag')}});
addEventListener('dragleave',()=>{if(--dragN<=0){dragN=0;stage.classList.remove('drag')}});
addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('Files'))e.preventDefault()});
addEventListener('drop',e=>{if(!e.dataTransfer.files.length)return;e.preventDefault();dragN=0;stage.classList.remove('drag');take([...e.dataTransfer.files])});
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='o'){e.preventDefault();pickOpen()}});

/* ---------- 範例檔（內容皆為虛構） ---------- */
const SAMPLES=[
  {f:'都市計畫說明會簡報.pdf',t:'說明會簡報',tool:'edit'},
  {f:'陳情書範例.pdf',t:'陳情書（含虛構個資）',tool:'redact'},
  {f:'掃描公文範例.pdf',t:'掃描公文',tool:'ocr'}];
$('#samples').innerHTML='沒有手邊的檔案？用範例檔試試（內容皆為虛構）：<br>'+SAMPLES.map((s,i)=>'<button class="btn-text" data-i="'+i+'">'+esc(s.t)+'</button>').join('');
$('#samples').addEventListener('click',async e=>{
  const b=e.target.closest('[data-i]');if(!b)return;const s=SAMPLES[b.dataset.i];
  status('讀取範例檔');
  try{const r=await fetch('samples/'+encodeURIComponent(s.f)+'?v=10');if(!r.ok)throw new Error('範例檔下載失敗，請檢查網路後再試。');select(s.tool);await openFile(new Uint8Array(await r.arrayBuffer()),s.f)}
  catch(e){status(e.message,'err')}
});

/* ---------- 使用教學 ---------- */
const STEPS=[
  ['#toollist','左邊是所有功能。點一下就切換，同一份 PDF 可以接著用不同功能處理。','#toolsel'],
  ['.filebox','這裡選擇或更換檔案，也會顯示檔名、頁數和大小。'],
  ['#bar','這裡可以縮放、切換單頁或連續捲動、跳頁和搜尋文字。'],
  ['#stage','中間是頁面。浮水印、頁碼、個資遮罩會直接畫在頁面上預覽；也可以把檔案拖曳進來。'],
  ['#strip','下方縮圖列可以換頁，也可以用鍵盤左右鍵。'],
  ['#right','右邊調整目前功能的設定。編輯時，標註和改字的工具也在這裡。'],
  ['#pfoot','最後按這個按鈕。完成後會自動下載，也可以「在工作區開啟結果」，接著用別的功能。']];
let step=0;
function maybeTour(){let seen=null;try{seen=localStorage.getItem('pdftb-tour')}catch(e){}if(!seen)setTimeout(()=>tour(0),400)}
const visible=el=>el&&!el.hidden&&el.offsetWidth>0&&getComputedStyle(el).display!=='none';
function tour(k){
  const co=$('#coach');step=k;const s=STEPS[k];
  if(!s){co.hidden=true;try{localStorage.setItem('pdftb-tour','1')}catch(e){}return}
  let el=$(s[0]);if(!visible(el)&&s[2])el=$(s[2]);if(!visible(el)){tour(k+1);return}
  el.scrollIntoView({block:'nearest'});
  co.hidden=false;const r=el.getBoundingClientRect(),ring=$('#c-ring'),card=$('#c-card');
  Object.assign(ring.style,{left:r.left-4+'px',top:r.top-4+'px',width:r.width+8+'px',height:r.height+8+'px'});
  $('#c-step').textContent='使用教學 '+(k+1)+' / '+STEPS.length;$('#c-text').textContent=s[1];$('#c-next').textContent=k===STEPS.length-1?'完成':'下一步';
  const cw=Math.min(320,innerWidth-32),ch=card.offsetHeight||160;card.style.width=cw+'px';
  let x=r.right+16,y=r.top;
  if(x+cw>innerWidth-16)x=r.left-cw-16;
  if(x<16){x=Math.min(Math.max(16,r.left),innerWidth-cw-16);y=r.bottom+16;if(y+ch>innerHeight-16)y=r.top-ch-16}
  y=Math.max(16,Math.min(y,innerHeight-ch-16));Object.assign(card.style,{left:x+'px',top:y+'px'});
}
$('#c-next').onclick=()=>tour(step+1);$('#c-skip').onclick=()=>tour(99);
$('#b-help').onclick=()=>tour(0);
addEventListener('resize',()=>{if(!$('#coach').hidden)tour(step)});

/* ---------- 開始 ---------- */
hydrate();
select('edit');
})();

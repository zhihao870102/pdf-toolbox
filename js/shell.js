/* 外框：工具清單、切換工具、開檔、拖曳、歡迎畫面、教學導覽 */
'use strict';
(() => {
const {$,$$,esc,icon,hydrate,DOC,on,openBytes,status,clearResult,busy,ask,toast,renderPage,stem}=App;
const T=App.TOOLS,ORDER=['edit','redact','organize','merge','split','number','watermark','protect','compress','ocr','word','toimg','img2pdf'];
const GROUPS=['檢視','頁面','加工','轉換'],GNAME={檢視:'檢視',頁面:'頁面',加工:'加工',轉換:'轉換'};
const stage=$('#stage');

let hintT=0;
App.hint=(t,ms=6000)=>{const h=$('#hint');h.textContent=t||'';h.hidden=!t||!DOC.pdf&&App.cur!=='merge'&&App.cur!=='img2pdf';clearTimeout(hintT);if(t&&ms)hintT=setTimeout(()=>h.hidden=true,ms)};

/* ---------- 工具清單 ---------- */
$('#toollist').innerHTML=GROUPS.map(g=>'<div class="tg">'+GNAME[g]+'</div>'+ORDER.filter(id=>T[id].group===g).map(id=>'<button class="ti" data-t="'+id+'"><span class="ic">'+icon(T[id].icon)+'</span><span><b>'+esc(T[id].name)+'</b><small>'+esc(T[id].sub)+'</small></span></button>').join('')).join('');
$('#toollist').addEventListener('click',e=>{const b=e.target.closest('.ti');if(b)select(b.dataset.t)});
$('#b-tools').onclick=()=>$('#ws').classList.toggle('noleft');

function show(mode){
  const has=!!DOC.pdf;
  $('#view').hidden=!(mode==='view'&&has);$('#strip').hidden=!(mode==='view'&&has);$('#grid').hidden=!(mode==='grid'&&has);$('#list').hidden=mode!=='list';
  $('#empty').hidden=mode==='list'||has;$('#zoomgrp').hidden=!(mode==='view'&&has);View.navBtns();
}
function select(id){
  const old=T[App.cur];if(old&&old.leave&&App.cur!==id)old.leave();
  App.cur=id;const t=T[id];
  $$('.ti').forEach(b=>b.setAttribute('aria-current',b.dataset.t===id));
  $('#p-title').textContent=t.name;$('#p-desc').textContent=t.desc||'';
  const body=$('#pbody');body.innerHTML=t.panel();hydrate(body);t.mount&&t.mount(body);
  $('#b-run').innerHTML=t.btn;clearResult();
  show(t.stage);View.setPE('none');
  if(t.enter)t.enter();
  if(t.stage==='view'&&DOC.pdf)View.drawAll();
  const cur=$('.ti[aria-current=true]');if(cur&&innerWidth<860)cur.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'});
}
$('#b-run').addEventListener('click',()=>busy(()=>T[App.cur].run()));

/* ---------- 開檔 ---------- */
const fin=$('#f-open');
const pickOpen=()=>{fin.value='';fin.click()};
$('#b-open').onclick=pickOpen;$('#b-open2').onclick=pickOpen;
fin.addEventListener('change',()=>take([...fin.files]));
async function take(files){
  const pdfs=files.filter(f=>/pdf$/i.test(f.type)||/\.pdf$/i.test(f.name)),imgs=files.filter(f=>/^image\//.test(f.type)||/\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name));
  closeWelcome();
  if(!pdfs.length&&imgs.length){select('img2pdf');T.img2pdf.addFiles(imgs);return}
  if(!pdfs.length){toast('請選擇 PDF 或圖片檔。');return}
  if(pdfs.length>1){if(App.cur!=='merge')select('merge');await T.merge.addFiles(pdfs);return}
  if(App.cur==='merge'&&DOC.pdf){await T.merge.addFiles(pdfs);return}
  await openFile(pdfs[0]);
}
async function openFile(file,name,force){
  if(!force&&App.pendingEdits()&&!(await ask('要開啟新的檔案嗎？','<p class="note" style="margin:0;font-size:14px">目前的編輯還沒存檔，開啟新檔案後會消失。</p>',{ok:'開啟'})))return;
  status('讀取中…');
  try{const bytes=file instanceof Uint8Array?file:new Uint8Array(await file.arrayBuffer());await openBytes(bytes,name||file.name);status('')}
  catch(e){status(e.message,'err');toast(e.message,4000)}
}
App.openFile=openFile;
on('doc',()=>{
  $('#docname').textContent=DOC.name+'　'+DOC.n+' 頁';$('#docname').title=DOC.name;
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

/* ---------- 歡迎畫面 ---------- */
const SAMPLES=[
  {f:'都市計畫說明會簡報.pdf',t:'說明會簡報',s:'6 頁・試試標註和改字',tool:'edit'},
  {f:'陳情書範例.pdf',t:'陳情書',s:'含個資・試試遮罩',tool:'redact'},
  {f:'掃描公文範例.pdf',t:'掃描公文',s:'影像檔・試試文字辨識',tool:'ocr'}];
const wel=$('#welcome');
function closeWelcome(){wel.hidden=true}
$('#w-close').onclick=closeWelcome;$('#w-open').onclick=pickOpen;
const cache={};
async function sample(s){if(!cache[s.f]){const r=await fetch('samples/'+encodeURIComponent(s.f)+'?v=4');if(!r.ok)throw new Error('範例檔讀取失敗');cache[s.f]=new Uint8Array(await r.arrayBuffer())}return cache[s.f]}
async function openWelcome(){
  wel.hidden=false;
  $('#w-samples').innerHTML=SAMPLES.map((s,i)=>'<button class="ws1" data-i="'+i+'"><div class="wt"></div><b>'+esc(s.t)+'</b><small>'+esc(s.s)+'</small></button>').join('');
  $('#w-samples').onclick=async e=>{const b=e.target.closest('.ws1');if(!b)return;const s=SAMPLES[b.dataset.i];closeWelcome();select(s.tool);await openFile((await sample(s)).slice(),s.f)};
  try{
    const docs=await Promise.all(SAMPLES.map(async s=>pdfjsLib.getDocument({data:(await sample(s)).slice(),isEvalSupported:false,cMapUrl:App.LIB+'cmaps/',cMapPacked:true}).promise));
    docs.forEach(async(d,i)=>{const c=await renderPage(d,1,.55);$('.ws1[data-i="'+i+'"] .wt').append(c)});
    const hero=$('#w-hero'),d=docs[0],W=hero.clientWidth||600,H=hero.clientHeight||420;
    const spots=[[2,.04,.06,-7],[1,.16,.22,-2.5],[0,.28,.38,3]];
    for(const [pi,x,y,r] of spots){
      const c=await renderPage(d,pi+1,1.1),w=Math.min(W*.62,520),h=w*c.height/c.width,el=document.createElement('div');
      el.className='hp';el.style.cssText='width:'+w+'px;height:'+h+'px;left:'+(x*W)+'px;top:'+(y*(H-h)/.38*.5)+'px;transform:rotate('+r+'deg) translateY(16px);opacity:0';el.append(c);hero.append(el);
      requestAnimationFrame(()=>requestAnimationFrame(()=>{el.style.transform='rotate('+r+'deg)';el.style.opacity=1;el.style.transition+=',opacity .6s'}));
    }
    hero.insertAdjacentHTML('beforeend','<div class="tag">範例：都市計畫說明會簡報</div>');
  }catch(e){console.warn(e)}
}

/* ---------- 教學導覽 ---------- */
const STEPS=[
  ['#toollist','左邊是所有工具。點一下就切換，同一份 PDF 可以接著用不同工具處理。'],
  ['#stage','中間是頁面。直接把 PDF 拖進來也能開啟；浮水印、頁碼、個資遮罩都會直接畫在頁面上預覽。'],
  ['#etools','編輯用的工具在上方：螢光、手繪、方框、塗白、文字、改字。旁邊可以縮放、跳頁、搜尋。','#zoomgrp'],
  ['#strip','下方縮圖列可以快速翻頁。'],
  ['#right','右邊調整目前工具的設定。'],
  ['#pfoot','最後按這個按鈕。完成後會自動下載，也可以「在工作區開啟」結果，接著用別的工具。']];
let step=0;
function maybeTour(){let seen=null;try{seen=localStorage.getItem('pdftb-tour')}catch(e){}if(!seen)setTimeout(()=>tour(0),500)}
function tour(k){
  const co=$('#coach');step=k;
  const s=STEPS[k];if(!s){co.hidden=true;try{localStorage.setItem('pdftb-tour','1')}catch(e){}return}
  let el=$(s[0]);if((!el||el.hidden||!el.offsetWidth)&&s[2])el=$(s[2]);
  if(!el||el.hidden||!el.offsetWidth){tour(k+1);return}
  co.hidden=false;const r=el.getBoundingClientRect(),pad=6,ring=$('#c-ring'),card=$('#c-card');
  Object.assign(ring.style,{left:r.left-pad+'px',top:r.top-pad+'px',width:r.width+pad*2+'px',height:r.height+pad*2+'px'});
  $('#c-step').textContent='教學 '+(k+1)+' / '+STEPS.length;$('#c-text').textContent=s[1];$('#c-next').textContent=k===STEPS.length-1?'開始使用':'下一步';
  const cw=300,ch=card.offsetHeight||150;let x=r.right+16,y=r.top;
  if(x+cw>innerWidth-10)x=r.left-cw-16;if(x<10){x=Math.min(Math.max(10,r.left),innerWidth-cw-10);y=r.bottom+14;if(y+ch>innerHeight-10)y=r.top-ch-14}
  y=Math.max(10,Math.min(y,innerHeight-ch-10));Object.assign(card.style,{left:x+'px',top:y+'px'});
}
$('#c-next').onclick=()=>tour(step+1);$('#c-skip').onclick=()=>tour(99);
$('#b-help').onclick=()=>{if(!DOC.pdf){openWelcome();return}tour(0)};
addEventListener('resize',()=>{if(!$('#coach').hidden)tour(step)});

/* ---------- 開始 ---------- */
hydrate();
select('edit');
openWelcome();
})();

/* 其他工具：頁面整理、合併、分割、頁碼、浮水印、密碼、壓縮、文字辨識、轉 Word、轉圖片、圖片轉 PDF */
'use strict';
(() => {
const {$,$$,esc,icon,fmt,stem,clean,MM,FONT,DOC,on,UI,wire,segVal,setSeg,status,result,needDoc,muOpen,mu,tess,libDoc,renderPage,toBlob,parsePages,vsize,drawVisual,textPng,loadScript,LIB,toast,ask}=App;
const {PDFDocument,degrees}=PDFLib;
const T=App.TOOLS;
const mctx=document.createElement('canvas').getContext('2d');
const measure=(s,pt,w=500)=>{mctx.font=w+' '+pt+'px '+FONT;return mctx.measureText(s).width};

/* 同名檔案加上 (2)、(3)，避免在 ZIP 裡互相覆蓋 */
function zipOf(files){const z=new JSZip(),used={};files.forEach(([n,b])=>{const k=used[n]=(used[n]||0)+1;z.file(k>1?n.replace(/(\.[^.]+)$/,'('+k+')$1'):n,b)});return z}

/* =============== 頁面整理 =============== */
{
  const grid=$('#grid');const O={pages:[],hist:[],thumbs:{},ver:-1};
  const snap=()=>{O.hist.push(JSON.stringify(O.pages));if(O.hist.length>60)O.hist.shift()};
  function reset(){O.pages=[...Array(DOC.n).keys()].map(i=>({i,r:0,sel:false}));O.hist=[];O.thumbs={};O.ver=DOC.ver}
  function draw(){
    grid.innerHTML=O.pages.map(g=>'<div class="gc'+(g.sel?' sel':'')+'" data-i="'+g.i+'"><div class="th"><div class="rot" style="transform:rotate('+g.r+'deg)'+(g.r%180?' scale(.78)':'')+'"></div></div><div class="gb"><span>'+(g.i+1)+'</span><button class="tbtn sm" data-a="l" title="向左轉">'+icon('rotl')+'</button><button class="tbtn sm" data-a="r" title="向右轉">'+icon('rotr')+'</button><button class="tbtn sm" data-a="d" title="刪除">'+icon('trash')+'</button></div></div>').join('');
    $$('.gc',grid).forEach(el=>{const c=O.thumbs[el.dataset.i];if(c)$('.rot',el).append(c)});
    const sel=O.pages.filter(g=>g.sel).length,el=$('#o-cnt');
    if(el)el.innerHTML='<span>目前 <b>'+O.pages.length+'</b> 頁</span><span>已選 <b>'+sel+'</b> 頁</span>'+(O.pages.length<DOC.n?'<span>已刪 <b>'+(DOC.n-O.pages.length)+'</b> 頁</span>':'');
  }
  async function thumbs(){
    const ver=DOC.ver;
    for(let i=0;i<DOC.n;i++){
      if(ver!==DOC.ver||App.cur!=='organize')return;if(O.thumbs[i])continue;
      const pg=await DOC.pdf.getPage(i+1),vp=pg.getViewport({scale:1}),c=await renderPage(DOC.pdf,i+1,Math.min(2,300/Math.max(vp.width,vp.height)));
      O.thumbs[i]=c;const el=$('.gc[data-i="'+i+'"] .rot',grid);if(el)el.append(c);
    }
  }
  grid.addEventListener('click',e=>{
    const card=e.target.closest('.gc');if(!card)return;const g=O.pages.find(x=>x.i==card.dataset.i),b=e.target.closest('button');
    if(!b){g.sel=!g.sel;draw();return}
    snap();if(b.dataset.a==='l')g.r-=90;else if(b.dataset.a==='r')g.r+=90;else O.pages=O.pages.filter(x=>x!==g);draw();
  });
  new Sortable(grid,{animation:180,filter:'button',preventOnFilter:false,ghostClass:'ghost',delay:180,delayOnTouchOnly:true,onStart:snap,onEnd:()=>{O.pages=$$('.gc',grid).map(el=>O.pages.find(g=>g.i==el.dataset.i));draw()}});
  T.organize={id:'organize',group:'頁面',name:'頁面整理',sub:'重排、旋轉、刪除、擷取',icon:'layers',stage:'grid',btn:'輸出 PDF',
    desc:'拖曳縮圖調整順序；點一下選取，再批次旋轉或刪除。',
    panel:()=>UI.sec('頁面','<div class="stat" id="o-cnt"></div><div class="btns"><button class="btn" data-b="all">全選</button><button class="btn" data-b="none">取消選取</button><button class="btn" data-b="rev">順序反轉</button></div>')
      +UI.sec('選取的頁面','<div class="btns"><button class="btn" data-b="l">'+icon('rotl')+'左轉</button><button class="btn" data-b="r">'+icon('rotr')+'右轉</button><button class="btn" data-b="del">'+icon('trash')+'刪除</button></div>')
      +UI.sec('輸出',UI.seg('o-only',[['0','全部頁面'],['1','只輸出選取頁']],'0')+'<div style="height:10px"></div><div class="btns"><button class="btn" data-b="undo">'+icon('undo')+'復原</button></div>'),
    mount(el){wire(el);el.addEventListener('click',e=>{
      const b=e.target.closest('[data-b]');if(!b||!DOC.pdf)return;const a=b.dataset.b,sel=O.pages.filter(g=>g.sel);
      if(a==='undo'){if(O.hist.length)O.pages=JSON.parse(O.hist.pop());draw();return}
      if(a==='all'||a==='none'){O.pages.forEach(g=>g.sel=a==='all');draw();return}
      if((a==='l'||a==='r'||a==='del')&&!sel.length){toast('請先點選頁面。');return}
      snap();if(a==='l'||a==='r')sel.forEach(g=>g.r+=a==='l'?-90:90);else if(a==='del')O.pages=O.pages.filter(g=>!g.sel);else if(a==='rev')O.pages.reverse();draw();
    });draw()},
    enter(){if(!DOC.pdf)return;if(O.ver!==DOC.ver)reset();draw();thumbs();App.hint('拖曳縮圖排序，點一下選取。')},
    leave(){App.hint('')},
    async run(){
      needDoc();const list=segVal('o-only')==='1'?O.pages.filter(g=>g.sel):O.pages;
      if(!list.length)throw new Error(segVal('o-only')==='1'?'沒有選取任何頁面。':'沒有剩下任何頁面。');
      status('處理中…');const src=await libDoc(),out=await PDFDocument.create(),cp=await out.copyPages(src,list.map(g=>g.i));
      cp.forEach((pg,k)=>{const r=((list[k].r%360)+360)%360;if(r)pg.setRotation(degrees((pg.getRotation().angle+r)%360));out.addPage(pg)});
      status('');result({name:stem(DOC.name)+'_整理.pdf',data:await out.save(),pdf:true,note:list.length+' 頁'});
    }};
}

/* =============== 共用：檔案清單（合併、圖片轉 PDF） =============== */
function fileList(kind){
  const L={files:[],id:0},el=$('#list');
  const input=Object.assign(document.createElement('input'),{type:'file',multiple:true,accept:kind==='img'?'image/*':'application/pdf,.pdf'});
  input.addEventListener('change',()=>{L.add([...input.files]);input.value=''});
  L.pick=()=>input.click();
  L.draw=()=>{
    const isImg=kind==='img';
    el.innerHTML='<div class="listhead"><div><h3>'+(isImg?'要轉成 PDF 的圖片':'要合併的檔案')+'</h3><p>'+(L.files.length?'拖曳左邊的把手調整順序，由上到下':'還沒有檔案')+'</p></div><button class="btn" data-a="add">'+icon('plus')+(isImg?'加入圖片':'加入 PDF')+'</button></div>'
      +L.files.map((f,k)=>'<div class="li" data-id="'+f.id+'"><span class="h" title="拖曳排序">'+icon('handle')+'</span><div class="tn">'+(isImg?'<img alt="" src="'+f.url+'">':'')+'</div><div><b>'+(k+1)+'. '+esc(f.name)+'</b><small>'+(isImg?fmt(f.size):f.n+' 頁　'+fmt(f.bytes.length))+'</small>'+(isImg?'':'<input class="rg" type="text" placeholder="頁碼 1-3,5，空白＝全部" value="'+esc(f.range)+'" aria-label="頁碼範圍">')+'</div><div class="ops"><button class="tbtn sm" data-a="u" aria-label="上移">'+icon('up')+'</button><button class="tbtn sm" data-a="d" aria-label="下移">'+icon('down')+'</button><button class="tbtn sm" data-a="x" aria-label="移除">'+icon('x')+'</button></div></div>').join('');
    if(!isImg)L.files.forEach(async f=>{
      if(!f.thumb){try{const pdf=await pdfjsLib.getDocument({data:f.bytes.slice(),isEvalSupported:false,cMapUrl:LIB+'cmaps/',cMapPacked:true,password:f.pw}).promise;f.thumb=await renderPage(pdf,1,.25);pdf.destroy()}catch(e){return}}
      const t=$('.li[data-id="'+f.id+'"] .tn',el);if(t&&!t.firstChild)t.append(cloneCanvas(f.thumb));
    });
    L.onchange&&L.onchange();
  };
  el.addEventListener('click',e=>{
    if(App.cur!==L.tool)return;const b=e.target.closest('button');if(!b)return;
    if(b.dataset.a==='add'){L.pick();return}
    const k=L.files.findIndex(x=>x.id==b.closest('.li').dataset.id);
    if(b.dataset.a==='x')L.files.splice(k,1);else{const j=k+(b.dataset.a==='u'?-1:1);if(j<0||j>=L.files.length)return;[L.files[k],L.files[j]]=[L.files[j],L.files[k]]}
    L.draw();
  });
  el.addEventListener('input',e=>{if(App.cur===L.tool&&e.target.matches('.rg')){const f=L.files.find(x=>x.id==e.target.closest('.li').dataset.id);f.range=e.target.value}});
  new Sortable(el,{animation:160,handle:'.h',draggable:'.li',onEnd:()=>{if(App.cur!==L.tool)return;L.files=$$('.li',el).map(x=>L.files.find(f=>f.id==x.dataset.id));L.draw()}});
  return L;
}
function cloneCanvas(c){const n=document.createElement('canvas');n.width=c.width;n.height=c.height;n.getContext('2d').drawImage(c,0,0);return n}

/* =============== 合併 =============== */
{
  const L=fileList('pdf');L.tool='merge';
  L.add=async files=>{
    const bad=[];
    for(const file of files){
      status('讀取「'+file.name+'」…');
      try{const bytes=new Uint8Array(await file.arrayBuffer()),doc=await libDoc(bytes,file.name,null);L.files.push({id:++L.id,name:file.name,bytes,doc,n:doc.getPageCount(),range:''});L.draw()}
      catch(e){console.warn(e);bad.push('「'+file.name+'」（'+(e.message==='已取消。'?'沒有輸入密碼':'檔案可能損壞或不是 PDF')+'）')}
    }
    if(bad.length)status('沒有加入：'+bad.join('、')+'。'+(bad.length<files.length?'其他檔案已加入清單。':'請重新選擇檔案。'),'err');else status('');
  };
  L.onchange=()=>{const el=$('#m-sum');if(el)el.innerHTML='<span>檔案 <b>'+L.files.length+'</b></span><span>頁數 <b>'+L.files.reduce((a,f)=>a+f.n,0)+'</b></span>'};
  let seeded=-1;
  T.merge={id:'merge',group:'頁面',name:'合併',sub:'多個 PDF 合成一個',icon:'merge',stage:'list',needDoc:false,btn:'合併並下載',
    desc:'加入多個 PDF，拖曳調整順序；每個檔案可以只取部分頁面。',
    panel:()=>UI.sec('檔案','<div class="stat" id="m-sum"></div><button class="btn" id="m-add">'+icon('plus')+'加入 PDF</button>')+UI.sec('輸出',UI.fld('檔名','<input type="text" id="m-name" value="合併檔">')),
    mount(el){$('#m-add').onclick=L.pick;L.onchange()},
    async enter(){if(DOC.pdf&&seeded!==DOC.ver){seeded=DOC.ver;if(!L.files.some(f=>f.bytes===DOC.bytes)){try{const doc=await libDoc();L.files.unshift({id:++L.id,name:DOC.name,bytes:DOC.bytes,pw:DOC.pw,doc,n:doc.getPageCount(),range:''})}catch(e){}}}L.draw()},
    addFiles:files=>L.add(files),
    async run(){
      if(L.files.length<2)throw new Error('請至少加入兩個 PDF。');
      const out=await PDFDocument.create();
      for(const [k,f] of L.files.entries()){
        let idx;try{idx=parsePages(f.range,f.n)}catch(e){throw new Error('第 '+(k+1)+' 個檔案：'+e.message)}
        status('合併中… '+(k+1)+' / '+L.files.length,'',k/L.files.length);(await out.copyPages(f.doc,idx)).forEach(pg=>out.addPage(pg));
      }
      status('');result({name:(clean($('#m-name').value)||'合併檔')+'.pdf',data:await out.save(),pdf:true,note:out.getPageCount()+' 頁'});
    }};
}

/* =============== 分割 =============== */
{
  function groups(){
    const n=DOC.n,mode=segVal('s-mode');let g=[];
    if(mode==='each')g=[...Array(n).keys()].map(i=>[i]);
    else if(mode==='n'){const k=Math.max(1,+$('#s-n').value||1);for(let i=0;i<n;i+=k)g.push([...Array(Math.min(k,n-i)).keys()].map(j=>i+j))}
    else{const parts=$('#s-r').value.split(/[;；\n]/).map(s=>s.trim()).filter(Boolean);g=parts.map(s=>parsePages(s,n))}
    return g;
  }
  const label=g=>g.every((v,j)=>!j||v===g[j-1]+1)?(g.length===1?''+(g[0]+1):(g[0]+1)+'-'+(g[g.length-1]+1)):g.map(v=>v+1).join(',');
  function preview(){
    const el=$('#s-prev');if(!el)return;$('#s-nw').hidden=segVal('s-mode')!=='n';$('#s-rw').hidden=segVal('s-mode')!=='r';
    if(!DOC.pdf){el.textContent='';return}
    try{const g=groups();if(!g.length){el.textContent='輸入範圍後，這裡會顯示分成幾份。';return}el.innerHTML='會分成 <b>'+g.length+'</b> 份：'+esc(g.slice(0,8).map(label).join('、'))+(g.length>8?'…':'')}catch(e){el.textContent=e.message}
  }
  T.split={id:'split',group:'頁面',name:'分割',sub:'拆成好幾份',icon:'scissors',stage:'view',btn:'分割並下載',
    desc:'把一個 PDF 拆成多份，兩份以上會打包成 ZIP。',
    panel:()=>UI.sec('分割方式',UI.seg('s-mode',[['each','每一頁'],['n','每 N 頁'],['r','自訂範圍']],'n')+'<div style="height:12px"></div><div id="s-nw">'+UI.slider('s-n','每份頁數',1,20,2)+'</div><div id="s-rw">'+UI.fld('範圍','<input type="text" id="s-r" placeholder="1-3; 4-10; 11-">','每份用分號隔開')+'</div>')
      +UI.sec('預覽','<p class="note" id="s-prev" style="margin:0"></p>'),
    mount(el){wire(el,preview);preview()},enter:()=>preview(),
    async run(){
      needDoc();const g=groups();if(!g.length)throw new Error('請輸入分割範圍。');
      const src=await libDoc(),base=stem(DOC.name),files=[];
      for(const [k,x] of g.entries()){status('分割中… '+(k+1)+' / '+g.length,'',k/g.length);const out=await PDFDocument.create();(await out.copyPages(src,x)).forEach(pg=>out.addPage(pg));files.push([base+'_p'+label(x).replace(/,/g,'_')+'.pdf',await out.save()])}
      if(files.length===1){status('');return result({name:files[0][0],data:files[0][1],pdf:true})}
      status('打包 ZIP…');const z=zipOf(files);
      status('');result({name:base+'_分割.zip',data:await z.generateAsync({type:'blob'}),note:files.length+' 個檔案'});
    }};
}

/* =============== 頁碼 =============== */
{
  const FMT={n:n=>''+n,nN:(n,N)=>n+' / '+N,dash:n=>'- '+n+' -',zh:n=>'第 '+n+' 頁',zhN:(n,N)=>'第 '+n+' 頁，共 '+N+' 頁'};
  let pos='bc';
  const opt=()=>({f:$('#n-fmt').value,from:Math.max(1,+$('#n-from').value||1),start:+$('#n-start').value||0,size:+$('#n-size').value,m:+$('#n-mar').value*MM,outer:$('#n-outer').checked});
  function place(o,W,H,num,w,h){let p=pos;if(o.outer&&p[1]!=='c')p=p[0]+(num%2?'r':'l');return[p[1]==='c'?(W-w)/2:p[1]==='r'?W-o.m-w:o.m,p[0]==='t'?o.m:H-o.m-h]}
  function overlay(P){
    if(!DOC.pdf)return '';const o=opt();if(P.i<o.from-1)return '';
    const N=o.start+(DOC.n-o.from),num=o.start+(P.i-o.from+1),t=FMT[o.f](num,N),w=measure(t,o.size,400),h=o.size*1.3,[x,y]=place(o,P.W,P.H,num,w,h);
    return '<rect x="'+(x-3)+'" y="'+(y-2)+'" width="'+(w+6)+'" height="'+(h+4)+'" fill="none" stroke="#b56f4b" stroke-width=".8" stroke-dasharray="3 2"/><text x="'+x+'" y="'+(y+o.size*1.02)+'" font-size="'+o.size+'" fill="#000" style="font-family:'+esc(FONT)+'">'+esc(t)+'</text>';
  }
  T.number={id:'number',group:'加工',name:'加頁碼',sub:'可跳過封面、中文格式',icon:'hash',stage:'view',btn:'加頁碼並下載',
    desc:'頁面上會即時預覽頁碼的位置。',overlay,
    panel:()=>UI.sec('格式',UI.fld('樣式','<select id="n-fmt"><option value="n">1</option><option value="nN">1 / 10</option><option value="dash">- 1 -</option><option value="zh" selected>第 1 頁</option><option value="zhN">第 1 頁，共 10 頁</option></select>')+UI.slider('n-size','字級',6,24,11,1,' pt'))
      +UI.sec('位置','<div style="display:flex;gap:16px;align-items:center"><div class="pos" id="n-pos">'+['tl','tc','tr','ml','mc','mr','bl','bc','br'].map(p=>'<button type="button" data-p="'+p+'" aria-label="'+p+'"'+(p[0]==='m'?' disabled':'')+' aria-pressed="'+(p===pos)+'"></button>').join('')+'</div><div style="flex:1">'+UI.sw('n-outer','雙面列印外側',false,'單頁右、雙頁左')+'</div></div><div style="height:8px"></div>'+UI.slider('n-mar','邊界',3,40,10,1,' mm'))
      +UI.sec('編號','<div class="row2" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'+UI.fld('從第幾頁開始標','<input type="number" id="n-from" value="1" min="1">')+UI.fld('起始數字','<input type="number" id="n-start" value="1" min="0">')+'</div>'),
    mount(el){wire(el,()=>View.drawAll());$('#n-pos').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(!b)return;pos=b.dataset.p;$$('#n-pos button').forEach(x=>x.setAttribute('aria-pressed',x===b));View.drawAll()})},
    enter(){App.hint('頁碼的位置會直接畫在頁面上預覽。')},leave(){App.hint('')},
    async run(){
      needDoc();const o=opt(),doc=await libDoc(),pages=doc.getPages();if(o.from>pages.length)throw new Error('「從第幾頁開始標」超過總頁數。');
      const N=o.start+(pages.length-o.from);
      for(let i=o.from-1;i<pages.length;i++){
        const pg=pages[i],num=o.start+(i-o.from+1),t=await textPng(FMT[o.f](num,N),o.size,'#000000',400),img=await doc.embedPng(t.buf),{W,H}=vsize(pg);
        let [x,y]=place(o,W,H,num,t.w,t.h);drawVisual(pg,img,x,H-y-t.h,t.w,t.h);
        if(i%5===0)status('加頁碼中… '+(i+1)+' / '+pages.length,'',i/pages.length);
      }
      status('');result({name:stem(DOC.name)+'_頁碼.pdf',data:await doc.save(),pdf:true});
    }};
}

/* =============== 浮水印 =============== */
{
  const COLORS=['#e5484d','#111111','#6e6e77','#0091ff','#30a46c'];let color='#e5484d';
  const opt=()=>({text:$('#w-text').value.trim()||' ',size:+$('#w-size').value,op:+$('#w-op').value/100,ang:+$('#w-ang').value,tile:segVal('w-mode')==='t'});
  function centers(W,H,w,h,o){
    if(!o.tile)return[[W/2,H/2]];
    const a=o.ang*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),sx=w*c+h*s+o.size*1.2,sy=w*s+h*c+o.size*1.2,out=[];
    for(let y=sy/2,r=0;y<H+sy/2;y+=sy,r++)for(let x=(r%2?sx/2:0);x<W+sx/2;x+=sx)out.push([x,y]);return out;
  }
  function overlay(P){
    if(!DOC.pdf)return '';const o=opt(),ls=o.text.split('\n'),w=Math.max(...ls.map(l=>measure(l,o.size,700))),h=o.size*1.3*ls.length;
    return '<g opacity="'+o.op+'" fill="'+color+'" font-size="'+o.size+'" font-weight="700" text-anchor="middle" style="font-family:'+esc(FONT)+'" pointer-events="none">'+centers(P.W,P.H,w,h,o).map(([cx,cy])=>'<text transform="rotate('+(-o.ang)+' '+cx+' '+cy+')" dominant-baseline="central">'+ls.map((l,k)=>'<tspan x="'+cx+'" y="'+(cy+(k-(ls.length-1)/2)*o.size*1.3)+'">'+esc(l)+'</tspan>').join('')+'</text>').join('')+'</g>';
  }
  T.watermark={id:'watermark',group:'加工',name:'浮水印',sub:'文字、透明度、角度',icon:'drop',stage:'view',btn:'加浮水印並下載',
    desc:'調整時頁面會即時預覽。',overlay,
    panel:()=>UI.sec('文字',UI.fld('內容（可換行）','<textarea id="w-text" rows="2">僅供參考</textarea>')+'<div class="swatches" id="w-sw">'+COLORS.map(c=>'<button type="button" style="background:'+c+'" data-c="'+c+'" aria-pressed="'+(c===color)+'" aria-label="顏色"></button>').join('')+'<input type="color" id="w-cc" value="'+color+'" aria-label="自訂顏色"></div>')
      +UI.sec('外觀',UI.slider('w-size','字級',12,200,64,1,'')+UI.slider('w-op','不透明度',5,100,22,1,'%')+UI.slider('w-ang','角度',-90,90,45,1,'°'),'w')
      +UI.sec('排列',UI.seg('w-mode',[['c','頁面中央'],['t','滿版平鋪']],'c')),
    mount(el){
      wire(el,i=>{if(i.id==='w-cc')setC(i.value);View.drawAll()});
      const setC=c=>{color=c;$$('#w-sw [data-c]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c===c));View.drawAll()};
      $('#w-sw').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b)setC(b.dataset.c)});
      el.addEventListener('click',e=>{if(e.target.closest('[data-reset=w]')){[['w-size',64],['w-op',22],['w-ang',45]].forEach(([id,v])=>{const r=$('#'+id);r.value=v;r.dispatchEvent(new Event('input'))})}});
    },
    enter(){App.hint('浮水印會直接畫在頁面上預覽。')},leave(){App.hint('')},
    async run(){
      needDoc();const o=opt();if(!o.text.trim())throw new Error('請輸入浮水印文字。');
      status('處理中…');const doc=await libDoc(),t=await textPng(o.text,o.size,color,700),img=await doc.embedPng(t.buf);
      const a=o.ang*Math.PI/180,ox=t.w/2*Math.cos(a)-t.h/2*Math.sin(a),oy=t.w/2*Math.sin(a)+t.h/2*Math.cos(a);
      doc.getPages().forEach(pg=>{const {W,H}=vsize(pg);for(const [cx,cy] of centers(W,H,t.w,t.h,o))drawVisual(pg,img,cx-ox,(H-cy)-oy,t.w,t.h,o.ang,o.op)});
      status('');result({name:stem(DOC.name)+'_浮水印.pdf',data:await doc.save(),pdf:true});
    }};
}

/* =============== 密碼 =============== */
{
  const sync=()=>{const add=segVal('k-mode')==='add';$('#k-add').hidden=!add;$('#k-del').hidden=add;$('#b-run').innerHTML=add?'加上密碼並下載':'解除並下載'};
  T.protect={id:'protect',group:'加工',name:'密碼保護',sub:'加密、限制權限、解除',icon:'lock',stage:'view',btn:'加上密碼並下載',
    desc:'使用 AES-256 加密。',
    panel:()=>UI.sec('要做什麼',UI.seg('k-mode',[['add','加上密碼'],['del','解除密碼']],'add'))
      +'<div id="k-add">'+UI.sec('密碼',UI.fld('開啟密碼','<input type="password" id="k-user" autocomplete="new-password">','空白＝不用密碼就能開，只限制權限')+UI.fld('權限密碼','<input type="password" id="k-owner" autocomplete="new-password">','修改權限用；空白會自動產生一組'))
      +UI.sec('允許的動作',UI.sw('k-print','列印',true)+UI.sw('k-copy','複製文字',true)+UI.sw('k-edit','修改與加註解',true))+'</div>'
      +'<div id="k-del" hidden>'+UI.sec('說明','<p class="note" style="margin:0">需要開啟密碼的檔案會請你輸入密碼；只有限制權限的檔案會直接解除。請只用在你有權處理的檔案。</p>')+'</div>',
    mount(el){wire(el,i=>{if(i.id==='k-mode')sync()});sync()},
    async run(){
      needDoc();const d=await muOpen();
      if(segVal('k-mode')==='del'){if(/^none$/i.test(d.getMetaData('encryption')||'')&&!DOC.pw)throw new Error('這個 PDF 沒有設定密碼或權限限制。');status('');return result({name:stem(DOC.name)+'_解除密碼.pdf',data:d.saveToBuffer('encrypt=none,garbage,compress').asUint8Array().slice(),pdf:true})}
      const user=$('#k-user').value,print=$('#k-print').checked,copy=$('#k-copy').checked,edit=$('#k-edit').checked,limited=!(print&&copy&&edit);
      let owner=$('#k-owner').value||(limited?'':user),note='';
      if(/[,=]/.test(user+owner))throw new Error('密碼不能包含逗號或等號。');
      if(!user&&!limited)throw new Error('請輸入開啟密碼，或取消勾選要限制的動作。');
      if(!owner){owner=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(36)).join('');note='權限密碼已自動產生，要解除限制請用「解除密碼」'}
      const P=(0xFFFFF0C0|(print?4|2048:0)|(copy?16|512:0)|(edit?8|32|256|1024:0))|0;
      status('');result({name:stem(DOC.name)+'_加密.pdf',data:d.saveToBuffer('encrypt=aes-256,user-password='+user+',owner-password='+owner+',permissions='+P+',garbage,compress').asUint8Array().slice(),note});
    }};
}

/* =============== 壓縮 =============== */
T.compress={id:'compress',group:'加工',name:'壓縮',sub:'掃描檔、照片多的檔案',icon:'compress',stage:'view',btn:'壓縮並下載',
  desc:'把每一頁轉成影像重新組成 PDF。',
  panel:()=>UI.sec('品質',UI.seg('c-q',[['150,0.8','清晰'],['120,0.7','一般'],['96,0.55','最小']],'120,0.7')+'<p class="note">清晰 150 dpi、一般 120 dpi、最小 96 dpi。</p>')+UI.sec('注意','<p class="note" style="margin:0">壓縮後文字會變成圖片，無法再選取或搜尋，可以之後再用「文字辨識」補回。文字型的 PDF 壓縮後可能反而變大。</p>'),
  mount:el=>wire(el),
  async run(){
    needDoc();const [dpi,q]=segVal('c-q').split(',').map(Number),out=await PDFDocument.create();
    for(let i=1;i<=DOC.n;i++){
      status('壓縮中… '+i+' / '+DOC.n,'',(i-1)/DOC.n);const pg=await DOC.pdf.getPage(i),vp=pg.getViewport({scale:1});
      const c=await renderPage(DOC.pdf,i,dpi/72),jpg=await out.embedJpg(new Uint8Array(await (await toBlob(c,'image/jpeg',q)).arrayBuffer()));c.width=c.height=0;
      out.addPage([vp.width,vp.height]).drawImage(jpg,{x:0,y:0,width:vp.width,height:vp.height});
    }
    const bytes=await out.save(),b=DOC.bytes.length,a=bytes.length;
    status('');result({name:stem(DOC.name)+'_壓縮.pdf',data:bytes,pdf:true,note:a<b?'比原檔小 '+Math.round((1-a/b)*100)+'%（原檔 '+fmt(b)+'）':'比原檔（'+fmt(b)+'）還大，建議保留原檔'});
  }};

/* =============== 文字辨識 =============== */
T.ocr={id:'ocr',group:'轉換',name:'文字辨識',sub:'掃描檔變成可搜尋',icon:'scan',stage:'view',btn:'辨識並下載',
  desc:'辨識掃描頁的中英文，加上看不見的文字層，外觀不變。',
  panel:()=>UI.sec('設定',UI.seg('o-dpi',[['150','較快'],['200','標準'],['300','小字較準']],'200')+'<div style="height:10px"></div>'+UI.sw('o-skip','已經有文字的頁面跳過',true))+UI.sec('說明','<p class="note" style="margin:0">每頁約 3～15 秒，看電腦速度。第一次使用要下載約 6 MB 的辨識引擎。辨識結果可能有錯字。</p>'),
  mount:el=>wire(el),
  async run(){
    needDoc();status('載入處理引擎…');
    const m=await mu(),d=await muOpen(),L=await libDoc(),k=+segVal('o-dpi')/72,skip=$('#o-skip').checked,n=d.countPages();let w=null,done=0,cur=0;
    for(let i=0;i<n;i++){
      const pg=d.loadPage(i);if(skip&&pg.toStructuredText().asText().replace(/\s/g,'').length>20)continue;cur=i+1;
      if(!w){status('下載辨識引擎（第一次比較久）…');w=await tess(lg=>{if(lg.status==='recognizing text')status('辨識第 '+cur+' / '+n+' 頁… '+Math.round(lg.progress*100)+'%','',(cur-1+lg.progress)/n)})}
      status('辨識第 '+cur+' / '+n+' 頁…','',(cur-1)/n);
      const pix=pg.toPixmap(m.Matrix.scale(k,k),m.ColorSpace.DeviceRGB,false,true);
      const r=await w.recognize(new Blob([pix.asPNG()],{type:'image/png'}),{pdfTitle:'OCR',pdfTextOnly:true},{pdf:true,text:false});
      const tp=await PDFDocument.load(new Uint8Array(r.data.pdf)),[e]=await L.embedPdf(tp,[0]),lp=L.getPage(i),{W,H}=vsize(lp);drawVisual(lp,e,0,0,W,H);done++;
    }
    if(!done)throw new Error('每一頁都已經有文字，不需要辨識。要強制重新辨識，請關掉「已經有文字的頁面跳過」。');
    status('存檔中…');const bytes=await L.save();status('');result({name:stem(DOC.name)+'_可搜尋.pdf',data:bytes,pdf:true,note:'辨識了 '+done+' 頁'});
  }};

/* =============== 轉 Word =============== */
{
  const hex=c=>Array.isArray(c)&&c.length>=3?c.slice(0,3).map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join(''):'000000';
  const joinable=(a,b)=>/[A-Za-z0-9,.;:!?)]$/.test(a)&&/^[A-Za-z0-9(]/.test(b);
  T.word={id:'word',group:'轉換',name:'轉 Word',sub:'文字、字級、圖片',icon:'word',stage:'view',btn:'轉換並下載',
    desc:'依頁轉成 Word，方便複製改寫。',
    panel:()=>UI.sec('範圍',UI.fld('頁碼','<input type="text" id="w2-r" placeholder="空白＝全部，例如 1-3,5">'))+UI.sec('掃描頁',UI.sw('w2-ocr','先做文字辨識',true))+UI.sec('說明','<p class="note" style="margin:0">轉出來是依段落排列的文字與圖片，<b>不會保留表格框線與精確版面</b>；表格多、排版複雜的檔案會跑版。</p>'),
    mount:el=>wire(el),
    async run(){
      needDoc();status('載入處理引擎…');const m=await mu();await loadScript(LIB+'docx.umd.js');
      const {Document,Packer,Paragraph,TextRun,ImageRun}=docx,d=await muOpen(),idx=parsePages($('#w2-r').value,d.countPages()),useOcr=$('#w2-ocr').checked,sections=[];let w=null,ocrN=0;
      for(const [n,i] of idx.entries()){
        status('轉換第 '+(i+1)+' 頁…','',n/idx.length);
        const pg=d.loadPage(i),bd=pg.getBounds(),W=bd[2]-bd[0],H=bd[3]-bd[1],blocks=[];let cur=null,line=null,chars=0;
        pg.toStructuredText('preserve-images,preserve-whitespace').walk({
          onImageBlock(b,t,img){try{let px=img.toPixmap(),png;try{png=px.asPNG()}catch(e){px=px.convertToColorSpace(m.ColorSpace.DeviceRGB);png=px.asPNG()}if(b[2]-b[0]>8&&b[3]-b[1]>8)blocks.push({img:png,b:[...b]})}catch(e){}},
          beginTextBlock(b){cur={b:[...b],lines:[]}},beginLine(){line=[]},
          onChar(c,o,f,sz,q,col){line.push({c,hs:Math.max(2,Math.round(sz*2)),b:f.isBold(),i:f.isItalic(),col:hex(col)});if(c.trim())chars++},
          endLine(){if(line&&line.length)cur.lines.push(line)},endTextBlock(){if(cur&&cur.lines.length)blocks.push(cur)}});
        const paras=[];
        if(useOcr&&chars<10&&blocks.some(b=>b.img)){
          w=w||await tess();status('第 '+(i+1)+' 頁是掃描檔，文字辨識中…','',n/idx.length);
          const k=200/72,pix=pg.toPixmap(m.Matrix.scale(k,k),m.ColorSpace.DeviceRGB,false,true),r=await w.recognize(new Blob([pix.asPNG()],{type:'image/png'}),{},{blocks:true,text:false});
          for(const bl of r.data.blocks||[])for(const pa of bl.paragraphs){const t=pa.lines.map(l=>l.text.replace(/\s+/g,(s,o,str)=>/[A-Za-z0-9]/.test(str[o-1]||'')&&/[A-Za-z0-9]/.test(str[o+s.length]||'')?' ':'').trim()).join('');if(t)paras.push(new Paragraph({children:[new TextRun({text:t,size:24})],spacing:{after:120}}))}
          ocrN++;
        }else{
          blocks.sort((a,b)=>a.b[1]-b.b[1]||a.b[0]-b.b[0]);
          for(const bl of blocks){
            if(bl.img){const maxW=(W-72)*96/72,ww=(bl.b[2]-bl.b[0])*96/72,s=Math.min(1,maxW/ww);paras.push(new Paragraph({children:[new ImageRun({type:'png',data:bl.img,transformation:{width:Math.round(ww*s),height:Math.round((bl.b[3]-bl.b[1])*96/72*s)}})]}));continue}
            const runs=[];let prev='';
            for(const ln of bl.lines){const txt=ln.map(c=>c.c).join('');if(prev&&joinable(prev,txt.trimStart()))runs.push({c:' ',hs:ln[0].hs,b:false,i:false,col:'000000'});
              for(const c of ln){const r=runs[runs.length-1];if(r&&r.hs===c.hs&&r.b===c.b&&r.i===c.i&&r.col===c.col)r.c+=c.c;else runs.push({...c})}prev=txt.trimEnd()}
            const kids=runs.filter(r=>r.c).map(r=>new TextRun({text:r.c,size:r.hs,bold:r.b,italics:r.i,color:r.col==='000000'?undefined:r.col}));
            if(kids.length)paras.push(new Paragraph({children:kids,spacing:{after:120}}));
          }
        }
        sections.push({properties:{page:{size:{width:Math.round(W*20),height:Math.round(H*20)},margin:{top:720,bottom:720,left:720,right:720}}},children:paras.length?paras:[new Paragraph('')]});
      }
      status('產生 Word 檔…');const blob=await Packer.toBlob(new Document({styles:{default:{document:{run:{font:'Microsoft JhengHei'}}}},sections}));
      status('');result({name:stem(DOC.name)+'.docx',data:blob,note:ocrN?ocrN+' 頁是辨識出來的文字，可能有錯字':''});
    }};
}

/* =============== 轉圖片 =============== */
T.toimg={id:'toimg',group:'轉換',name:'轉圖片',sub:'PNG 或 JPG',icon:'photo',stage:'view',btn:'轉換並下載',
  desc:'把頁面轉成圖片，多頁會打包成 ZIP。',
  panel:()=>UI.sec('格式',UI.seg('p-fmt',[['png','PNG'],['jpg','JPG']],'png')+'<div style="height:10px"></div>'+UI.seg('p-dpi',[['72','72'],['150','150'],['200','200'],['300','300 dpi']],'150'))+UI.sec('範圍',UI.fld('頁碼','<input type="text" id="p-r" placeholder="空白＝全部，例如 1-3,5">')),
  mount:el=>wire(el),
  async run(){
    needDoc();const idx=parsePages($('#p-r').value,DOC.n),jpg=segVal('p-fmt')==='jpg',dpi=+segVal('p-dpi'),base=stem(DOC.name),files=[];
    for(const [k,i] of idx.entries()){status('轉換中… '+(k+1)+' / '+idx.length,'',k/idx.length);const c=await renderPage(DOC.pdf,i+1,dpi/72);files.push([base+'_p'+String(i+1).padStart(3,'0')+(jpg?'.jpg':'.png'),await toBlob(c,jpg?'image/jpeg':'image/png',.9)]);c.width=c.height=0}
    if(files.length===1){status('');return result({name:files[0][0],data:files[0][1]})}
    status('打包 ZIP…');const z=zipOf(files);status('');result({name:base+'_圖片.zip',data:await z.generateAsync({type:'blob'}),note:files.length+' 張'});
  }};

/* =============== 圖片轉 PDF =============== */
{
  const L=fileList('img');L.tool='img2pdf';
  L.add=files=>{files.forEach(f=>L.files.push({id:++L.id,name:f.name,size:f.size,file:f,url:URL.createObjectURL(f)}));L.draw()};
  L.onchange=()=>{const el=$('#i-sum');if(el)el.innerHTML='<span>圖片 <b>'+L.files.length+'</b> 張</span>'};
  T.img2pdf={id:'img2pdf',group:'轉換',name:'圖片轉 PDF',sub:'JPG、PNG 依序組成',icon:'photos',stage:'list',needDoc:false,btn:'轉成 PDF',
    desc:'加入圖片並排好順序，一張圖一頁。',
    panel:()=>UI.sec('圖片','<div class="stat" id="i-sum"></div><button class="btn" id="i-add">'+icon('plus')+'加入圖片</button>')
      +UI.sec('頁面',UI.seg('i-size',[['a4','A4 自動'],['a4p','A4 直'],['a4l','A4 橫'],['fit','原尺寸']],'a4')+'<div style="height:10px"></div>'+UI.slider('i-mar','邊界',0,30,10,1,' mm'))
      +UI.sec('輸出',UI.fld('檔名','<input type="text" id="i-name" value="圖片合併">')),
    mount(el){wire(el);$('#i-add').onclick=L.pick;L.onchange()},enter(){L.draw()},addFiles:files=>L.add(files),
    async run(){
      if(!L.files.length)throw new Error('請先加入圖片。');
      const out=await PDFDocument.create(),size=segVal('i-size'),m=+$('#i-mar').value*MM,A4=[595.28,841.89];
      for(const [k,f] of L.files.entries()){
        status('處理中… '+(k+1)+' / '+L.files.length,'',k/L.files.length);
        let bmp;try{bmp=await createImageBitmap(f.file,{imageOrientation:'from-image'})}catch(e){throw new Error('無法讀取圖片「'+f.name+'」。')}
        const c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;const x=c.getContext('2d'),png=/png|gif/i.test(f.file.type);
        if(!png){x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height)}x.drawImage(bmp,0,0);bmp.close&&bmp.close();
        const buf=new Uint8Array(await (await toBlob(c,png?'image/png':'image/jpeg',.92)).arrayBuffer()),img=png?await out.embedPng(buf):await out.embedJpg(buf);
        let PW,PH;if(size==='fit'){PW=c.width*72/150+2*m;PH=c.height*72/150+2*m}else{const l=size==='a4l'||(size==='a4'&&c.width>c.height);[PW,PH]=l?[A4[1],A4[0]]:A4}
        const s=Math.min((PW-2*m)/c.width,(PH-2*m)/c.height),w=c.width*s,h=c.height*s;out.addPage([PW,PH]).drawImage(img,{x:(PW-w)/2,y:(PH-h)/2,width:w,height:h});c.width=c.height=0;
      }
      status('');result({name:(clean($('#i-name').value)||'圖片合併')+'.pdf',data:await out.save(),pdf:true,note:L.files.length+' 頁'});
    }};
}
})();

/* 個資遮罩：規則移植自桌面版 redact.py。找到的候選畫在頁面上，套用時用 MuPDF 真正刪除被遮的內容 */
'use strict';
(() => {
const {$,$$,esc,icon,DOC,on,UI,wire,status,result,needDoc,muOpen,mu,tess,stem,toast}=App;
const {drawP,drawAll,tmp,setPE}=View;
const R={cands:[],data:null,id:0,box:false,opt:null,found:false};
/* ---------- 規則（與桌面版相同） ---------- */
const SURNAMES=new Set([..."陳林黃張李王吳劉蔡楊許鄭謝洪郭邱曾廖賴徐周葉蘇莊呂江何蕭羅高潘簡朱鍾游彭詹胡施沈余盧梁趙顏柯翁魏孫戴范方宋鄧杜傅侯曹薛丁卓阮馬董温溫唐藍石蔣古紀姚連馮歐程湯黄田康姜白汪鄒尤巫鐘黎涂龔嚴韓袁金童陸夏柳凃邵錢伍倪溥于譚駱熊任甘秦顧毛章史官萬俞雷粘饒闕凌崔尹孔辛武辜陶段龍韋葛池孟褚殷麥賀賈莫文管關向包丘梅利裴樊房全佘左花魯安鮑郝穆塗邢蒲成谷常閻練盛鄔耿聶符申祝繆岳曲籃齊應單舒畢喬龎翟牛鄞留季覃卜項喻商滕焦車買虞苗戚牟雲巴力艾樂臧司柴"]);
const COMPOUND=["歐陽","司馬","諸葛","上官","司徒","張簡","范姜","皇甫","端木","公孫","慕容","令狐","尉遲","長孫","夏侯","東方"];
const LABEL_LIST=("姓名|所有權人|所有人|申請人或其代表|申請人|申请人|代表人|負責人|负责人|立同意書人|立書人|立切結書人|立約人|委託人|受託人|代理人|聯絡人|連絡人|联络人|承辦人|地主|權利人|義務人|管理人|管理者|陳情人代表|陳情人|陈情人|陳述人|發言人|出席人|簽名|簽章|簽署人|同意人|使用人|承租人|出租人|繼承人|被繼承人|戶長|住戶|業主|起造人|設計人|監造人|承造人|買受人|出賣人|讓與人|受讓人|法定代理人|訴願人|異議人|提案人|連署人|主任委員|主委|總幹事|理事長|會長|社長|主席|召集人|里長|村長|鄰長").split('|').sort((a,b)=>b.length-a.length);
const LABELS=LABEL_LIST.join('|');
const TITLES="先生|女士|小姐|君|委員|議員|里長|鄰長|村長|代表|理事長|主委|技師|建築師|律師|地政士|等\\d+[人戶户]|等[一二三四五六七八九十百]+[人戶户]";
const BAD_END=new Set([..."區市縣鄉鎮里村鄰路街段巷弄號樓站局處會部院所課科組股室人者費額率量數表圖書案法項款條年月日時分元坪頃尺米"]);
const TRAIL=new Set([...BAD_END,..."等及與和之的於在為是有也都將已並或電住地"]);
const STOP=new Set("林口 高雄 金門 馬祖 花蓮 石門 平鎮 龍潭 田中 安平 方案 高度 計畫 許可 連結 時間 項目 方式 金額 高程 文化 水利 成果 範圍 周邊 路線 溫度 白色 黃色 藍色 金色 田地 石材 古蹟 江河 何時 余額 萬華 文山 安樂 關西 關山 梅山 池上 成功 向上 包含 常見 應該 單位 全部 全區 利用 利益 成本 成立 申請 管理 關於 向量 項次 章節 史蹟 任何 方向 方法 高速 高鐵 高架 連接 連續 連絡 程序 程度 金融 安全 文字 文件 白天 田園 石化 古代 紀錄 紀念 施工 施行 施設 游泳 簡報 簡介 簡易 曾經 許多 謝謝 葉片 呂宋".split(' '));
const NOT_NAME_HEAD=["陳情","申請","代表","聯絡","連絡","管理","所有","負責","委託","同意","簽名","簽章","蓋章","主任","公開","公告","公民","公司","政府","機關","社區","土地","地址","電話","住址","說明","附件","備註"];
const H='一-鿿';
const RE_LABEL=new RegExp('(?:'+LABELS+')(?:[（(](?:簽章|簽名|蓋章|盖章)[）)])?[：:]?','g');
const RE_TITLE=new RegExp('(['+H+']{2,4})(?:'+TITLES+')','g');
const RE_PHONE=new RegExp('(['+H+']{2,4})(?=[：:]?[（(]?0\\d{1,3}[)）]?[-\\d]{6,})','g');
const RE_HAN_RUN=new RegExp('^['+H+']{1,4}');
const RE_HAN_ONLY=new RegExp('^['+H+']{2,4}$');
const RE_LABEL_ONLY=new RegExp('^(?:'+LABELS+')(?:[（(](?:簽章|簽名|蓋章|盖章)[）)])?[：:]?$');
const RE_SPLIT=new RegExp('[^'+H+']+');
const RANK={'名單':0,'檔名':0,'前後比對':0,'線索':1,'推測':2};
const isHan=c=>!!c&&c>='一'&&c<='鿿';
const surnameLen=s=>COMPOUND.includes(s.slice(0,2))?2:SURNAMES.has(s[0])?1:0;
const badName=n=>NOT_NAME_HEAD.includes(n.slice(0,2))||STOP.has(n.slice(0,2))||STOP.has(n.slice(-2))||NOT_NAME_HEAD.includes(n.slice(-2))||LABEL_LIST.some(lb=>lb.startsWith(n)||n.startsWith(lb));
function _take(c,boundary){
  const k=surnameLen(c);if(!k)return 0;
  if(k===2){if(c.length>=4&&!TRAIL.has(c[3]))return 4;return c.length>=3&&!TRAIL.has(c[2])?3:0}
  if(c.length>=4&&SURNAMES.has(c[1])&&boundary&&!TRAIL.has(c[3])&&!TRAIL.has(c[2]))return 4;
  if(c.length>=3&&!TRAIL.has(c[2])&&!TRAIL.has(c[1]))return 3;
  if(c.length>=2&&!TRAIL.has(c[1])&&!STOP.has(c.slice(0,2)))return 2;
  return 0;
}
function _tail(g){
  const n=g.length;
  if(n>=4&&SURNAMES.has(g[n-4])&&SURNAMES.has(g[n-3]))return 4;
  if(n>=4&&COMPOUND.includes(g.slice(n-4,n-2)))return 4;
  if(n>=3&&surnameLen(g.slice(-3))&&!STOP.has(g.slice(n-3,n-1)))return 3;
  if(n>=2&&SURNAMES.has(g[n-2])&&!STOP.has(g.slice(-2))&&!TRAIL.has(g[n-1]))return 2;
  return 0;
}
const takeName=(c,b)=>{const k=_take(c,b);return k&&badName(c.slice(0,k))?0:k};
const tailName=g=>{const k=_tail(g);return k&&badName(g.slice(-k))?0:k};
function maskIdx(name){const n=name.length,k=COMPOUND.includes(name.slice(0,2))&&n>2?2:1;if(n<=k)return[];if(n===k+1)return[n-1];const o=[];for(let i=k;i<n-1;i++)o.push(i);return o}
function findNames(s,names,fuzzy){
  const hits=[];
  for(const [name,src] of names){
    const L=name.length;let st=s.indexOf(name);
    while(st>=0){hits.push([st,st+L,src]);st=s.indexOf(name,st+1)}
    if(fuzzy&&L>=3)for(let i=0;i+L<=s.length;i++){const w=s.slice(i,i+L);if(w!==name&&[...w].filter((c,j)=>c!==name[j]).length===1&&[...w].every(isHan))hits.push([i,i+L,src])}
  }
  for(const m of s.matchAll(RE_LABEL)){
    const e=m.index+m[0].length,run=s.slice(e).match(RE_HAN_RUN);
    if(run){const c=run[0],k=takeName(c,e+c.length>=s.length||!isHan(s[e+c.length]));if(k)hits.push([e,e+k,'線索'])}
  }
  for(const rx of [RE_TITLE,RE_PHONE])for(const m of s.matchAll(rx)){const k=tailName(m[1]),e=m.index+m[1].length;if(k)hits.push([e-k,e,'線索'])}
  if(RE_HAN_ONLY.test(s)&&s.length>=3&&takeName(s,true)===s.length&&!BAD_END.has(s[s.length-1])&&!STOP.has(s.slice(0,2))&&!STOP.has(s.slice(1))&&!STOP.has(s.slice(-2)))hits.push([0,s.length,'推測']);
  hits.sort((a,b)=>(RANK[a[2]]??1)-(RANK[b[2]]??1)||a[0]-b[0]);
  const kept=[];for(const h of hits)if(kept.every(k=>h[1]<=k[0]||h[0]>=k[1]))kept.push(h);
  return kept;
}
function startsWithName(s){const run=s.match(RE_HAN_RUN);if(!run)return 0;const c=run[0],k=takeName(c,c.length>=s.length||!isHan(s[c.length]));return k&&(k===s.length||!isHan(s[k])||s[k]==='等')?k:0}
function namesFromFile(fn){return fn.replace(/\.[^.]+$/,'').split(RE_SPLIT).filter(t=>t.length>=2&&t.length<=4&&takeName(t,true)===t.length&&!BAD_END.has(t[t.length-1])&&!STOP.has(t))}
const NUM='\\d一二三四五六七八九十';
const RE_IDNO=/(?<![A-Za-z0-9])[A-Z][A-D1289]\d{8}(?!\d)/g;
const RE_MOBILE=/(?<![\d-])09\d{2}[-－—]?\d{3}[-－—]?\d{3}(?!\d)/g;
const RE_TEL=/(?<![\dA-Za-z-])[（(]?0[2-8]\d{0,2}[)）]?[-－—]?\d{3,4}[-－—]?\d{4}(?!\d)/g;
const DOOR='(?:\\d{1,4}巷)?(?:\\d{1,4}弄)?\\d{1,4}(?:[-之]\\d{1,4})?號(?:之\\d{1,3})?(?:(?:地下)?['+NUM+']{1,3}樓(?:之\\d{1,3})?)?(?:[A-Za-z\\d]{1,4}室)?';
const RE_ADDR=new RegExp('(?:['+H+']{2,3}[縣市])?(?:['+H+']{1,3}[鄉鎮市區])?(?:['+H+']{1,4}[村里])?(?:\\d{1,3}鄰)?['+H+']{1,6}(?:路|街|大道)(?:['+NUM+']{1,3}段)?('+DOOR+')','gd');
const RE_ADDR_V=new RegExp('(?:['+H+']{2,3}[縣市])?(?:['+H+']{1,3}[鄉鎮市區])?['+H+']{1,4}[村里](?:\\d{1,3}鄰)?['+H+']{0,4}('+DOOR+')','gd');
function lastDigits(s,a,b,k){let seen=0;for(let i=b-1;i>=a;i--)if(/\d/.test(s[i])&&++seen===k)return i;return a}
function findPii(s,want){
  const out=[];
  if(want.id)for(const m of s.matchAll(RE_IDNO))out.push([m.index,m.index+10,m.index+4,m.index+10,'idno','身分證字號',true,'保留前 4 碼，遮後 6 碼']);
  if(want.phone){
    for(const m of s.matchAll(RE_MOBILE)){const e=m.index+m[0].length;out.push([m.index,e,lastDigits(s,m.index,e,6),e,'phone','手機',true,'保留前 4 碼，遮後 6 碼'])}
    for(const m of s.matchAll(RE_TEL)){const d=m[0].replace(/\D/g,''),e=m.index+m[0].length;if(d.length>=9&&d.length<=10&&!d.startsWith('09')&&!d.startsWith('0800'))out.push([m.index,e,lastDigits(s,m.index,e,6),e,'phone','市話',false,'市話常是機關或公司的電話，預設不遮'])}
  }
  if(want.addr)for(const rx of [RE_ADDR,RE_ADDR_V])for(const m of s.matchAll(rx)){
    let a=m.index;const [g0,g1]=m.indices[1];while(a<g0&&'址：:住居所在'.includes(s[a]))a++;
    out.push([a,m.index+m[0].length,g0,g1,'addr','地址',true,'保留到路名，遮後面的巷弄門牌']);
  }
  const kept=[];for(const h of out)if(kept.every(k=>h[1]<=k[0]||h[0]>=k[1]))kept.push(h);
  return kept;
}
const norm=c=>{if(/[‐‑‒–—―−－]/.test(c))return'-';const n=c.normalize('NFKC');return n.length===1?n:c};
const union=bs=>[Math.min(...bs.map(b=>b[0])),Math.min(...bs.map(b=>b[1])),Math.max(...bs.map(b=>b[2])),Math.max(...bs.map(b=>b[3]))];

/* ---------- 一頁的偵測 ---------- */
function cand(pg,kind,src,text,boxes,masks,on,note=''){return{id:++R.id,p:pg,kind,src,text,box:union(boxes),masks,on,note}}
function detectLines(pg,lines,names,want,ocr){
  const out=[],pre=ocr?'圖片':'',warn=ocr?'（影像辨識的位置是估的，請確認）':'';
  lines.forEach((L,idx)=>{
    const s=L.s,b=L.b;
    for(const [a,e,ma,mb,kind,src,on,note] of findPii(s,want))out.push(cand(pg,kind,pre+src,s.slice(a,e),b.slice(a,e),[union(b.slice(ma,mb))],on,note+warn));
    if(want.name){
      for(const [a,e,src] of findNames(s,names,ocr)){const n=s.slice(a,e);out.push(cand(pg,'name',pre+src,n,b.slice(a,e),maskIdx(n).map(i=>b[a+i]),src!=='推測',warn))}
      if(RE_LABEL_ONLY.test(s)){
        const r0=union(b),hgt=r0[3]-r0[1];
        const next=lines.filter((L2,j)=>j!==idx&&L2.b[0][0]>=r0[0]&&L2.b[0][0]-r0[2]<260&&Math.abs((L2.b[0][1]+L2.b[0][3])/2-(r0[1]+r0[3])/2)<hgt*1.5).sort((x,y)=>x.b[0][0]-y.b[0][0]);
        const L2=next[0]||lines[idx+1];
        if(L2){const k=startsWithName(L2.s);if(k){const n=L2.s.slice(0,k);out.push(cand(pg,'name',pre+'線索',n,L2.b.slice(0,k),maskIdx(n).map(i=>L2.b[i]),true,warn))}}
      }
    }
  });
  const seen=new Set();return out.filter(c=>{const k=c.box.map(Math.round).join();if(seen.has(k))return false;seen.add(k);return true});
}
function detectSeals(px,w,h,n,k){
  const C=Math.max(3,Math.round(k*3)),gw=Math.ceil(w/C),gh=Math.ceil(h/C),g=new Uint8Array(gw*gh);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*n,r=px[i],gg=px[i+1],bb=px[i+2];if(r>140&&r-gg>60&&r-bb>50)g[((y/C)|0)*gw+((x/C)|0)]++}
  const red=new Uint8Array(gw*gh);for(let i=0;i<g.length;i++)red[i]=g[i]>=C*C*.12?1:0;
  const seen=new Uint8Array(gw*gh),out=[];
  for(let i=0;i<red.length;i++){
    if(!red[i]||seen[i])continue;const st=[i];seen[i]=1;let x0=1e9,y0=1e9,x1=-1,y1=-1,cnt=0;
    while(st.length){const j=st.pop(),x=j%gw,y=(j/gw)|0;cnt++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
      for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=gw||yy>=gh)continue;const q=yy*gw+xx;if(red[q]&&!seen[q]){seen[q]=1;st.push(q)}}}
    const bw=(x1-x0+1)*C/k,bh=(y1-y0+1)*C/k;
    if(bw>=18&&bh>=18&&bw<=230&&bh<=230&&bw/bh>.35&&bw/bh<2.8&&cnt>=10)out.push([x0*C/k-2,y0*C/k-2,(x1+1)*C/k+2,(y1+1)*C/k+2]);
  }
  return out;
}

/* ---------- 讀取每頁的文字（必要時辨識） ---------- */
async function readPages(d,opt){
  const m=await mu(),n=d.countPages(),data=[];let worker=null;
  for(let i=0;i<n;i++){
    status('讀取第 '+(i+1)+' / '+n+' 頁…','',i/n);
    const pg=d.loadPage(i),lines=[];let cur=null,hasImg=false,chars=0;
    pg.toStructuredText('preserve-images').walk({
      onImageBlock(){hasImg=true},
      beginLine(){cur={s:'',b:[]}},
      onChar(c,o,f,sz,q){if(!c.trim())return;chars++;cur.s+=norm(c);cur.b.push([Math.min(q[0],q[4]),Math.min(q[1],q[3]),Math.max(q[2],q[6]),Math.max(q[5],q[7])])},
      endLine(){if(cur&&cur.s)lines.push(cur)}});
    const D={lines,ocr:false,seals:[]};
    const needOcr=opt.ocr&&hasImg&&chars<15,needSeal=opt.seal&&hasImg;
    if(needOcr||needSeal){
      const k=needOcr?200/72:1.5,pix=pg.toPixmap(m.Matrix.scale(k,k),m.ColorSpace.DeviceRGB,false,true);
      if(needSeal)D.seals=detectSeals(pix.getPixels(),pix.getWidth(),pix.getHeight(),pix.getNumberOfComponents(),k);
      if(needOcr){
        status('第 '+(i+1)+' / '+n+' 頁是掃描檔，文字辨識中（第一次要下載約 6 MB 的辨識引擎）…','',i/n);
        worker=worker||await tess();
        const r=await worker.recognize(new Blob([pix.asPNG()],{type:'image/png'}),{},{blocks:true,text:false});
        D.ocr=true;D.lines=[];
        for(const bl of r.data.blocks||[])for(const pa of bl.paragraphs)for(const ln of pa.lines){
          const L={s:'',b:[]};for(const w of ln.words)for(const sy of w.symbols){const t=(sy.text||'').trim();if(!t)continue;for(const ch of t){L.s+=norm(ch);L.b.push([sy.bbox.x0/k,sy.bbox.y0/k,sy.bbox.x1/k,sy.bbox.y1/k])}}
          if(L.s)D.lines.push(L);
        }
      }
      pix.destroy&&pix.destroy();
    }
    data.push(D);
  }
  return data;
}


/* ---------- 頁面上的標示 ---------- */
const KIND={name:'人名',idno:'身分證',phone:'電話',addr:'地址',seal:'印章',manual:'手動框選'};
const COL={name:'#ff6b6b',idno:'#c084fc',phone:'#60a5fa',addr:'#4ade80',seal:'#fb923c',manual:'#94a3b8'};
function overlay(P){
  const i=P.i;let h='<defs><pattern id="hz'+i+'" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#fff" fill-opacity=".35"/><line x1="0" y1="0" x2="0" y2="6" stroke="#e5484d" stroke-width="1.6"/></pattern></defs>';
  for(const c of R.cands.filter(c=>c.p===i)){
    const col=COL[c.kind]||'#e5484d',b=c.box;
    h+='<g class="m" data-id="'+c.id+'"><title>'+esc((KIND[c.kind]||'')+'：'+c.text+(c.note?'｜'+c.note:''))+'</title>';
    if(c.kind!=='manual')h+='<rect x="'+(b[0]-1.5)+'" y="'+(b[1]-1.5)+'" width="'+(b[2]-b[0]+3)+'" height="'+(b[3]-b[1]+3)+'" fill="'+col+'" fill-opacity=".1" stroke="'+col+'" stroke-width=".9"/>';
    for(const m of c.masks)h+='<rect x="'+m[0]+'" y="'+m[1]+'" width="'+(m[2]-m[0])+'" height="'+(m[3]-m[1])+'" fill="'+(c.on?'#000':'url(#hz'+i+')')+'" stroke="'+(c.on?'#000':'#e5484d')+'" stroke-width=".6"/>';
    h+='</g>';
  }
  return h;
}
function toggle(id,on){const c=R.cands.find(c=>c.id==id);if(!c)return;c.on=on??!c.on;drawP(c.p);list()}
let drag=null;
function down(e,P,x,y){
  if(R.box){drag={P,x,y};return true}
  const g=e.target.closest('.m');if(g){toggle(g.dataset.id);return}
}
function move(e,P,x,y){if(!drag)return;drag.x1=x;drag.y1=y;tmp(P).innerHTML='<rect x="'+Math.min(x,drag.x)+'" y="'+Math.min(y,drag.y)+'" width="'+Math.abs(x-drag.x)+'" height="'+Math.abs(y-drag.y)+'" fill="#000" fill-opacity=".6"/>'}
function up(e,P){
  if(!drag)return;const d=drag;drag=null;if(d.x1==null){drawP(P.i);return}
  const b=[Math.min(d.x,d.x1),Math.min(d.y,d.y1),Math.max(d.x,d.x1),Math.max(d.y,d.y1)];
  if(b[2]-b[0]>=3&&b[3]-b[1]>=3)R.cands.push({id:++R.id,p:P.i,kind:'manual',src:'手動框選',text:'手動框選',box:b,masks:[b],on:true,note:''});
  drawP(P.i);list();
}
function setBox(v){R.box=v;const b=$('#r-box');if(b)b.setAttribute('aria-pressed',v);setPE(v?'draw':'click');App.hint(v?'在頁面上拖曳框出要遮的範圍，再按一次「手動框選」結束。':R.cands.length?'黑塊＝會遮、斜線＝不遮，點一下切換。':'')}

/* ---------- 右側面板 ---------- */
function panel(){
  return UI.sec('要找的項目',UI.sw('r-name','人名',true,'依標籤、稱謂、電話旁等線索判斷')+UI.sw('r-id','身分證字號',true)+UI.sw('r-phone','電話',true,'手機預設遮，市話預設不遮')+UI.sw('r-addr','地址',true,'保留到路名')+UI.sw('r-seal','紅色印章',true,'預設不遮，請自己點選')+UI.sw('r-ocr','掃描頁先做文字辨識',true))
    +UI.sec('已知姓名',UI.fld('一行一個，會在全文比對（選填）','<textarea id="r-list" rows="3" placeholder="例如：陳美玲"></textarea>')+'<div class="btns"><button class="btn" id="r-find">'+icon('search')+'開始尋找</button><button class="btn" id="r-box" aria-pressed="false">'+icon('square')+'手動框選</button></div>')
    +UI.sec('找到的項目','<div id="r-sum"><p class="note" style="margin:0">按「開始尋找」。找到的項目會標在頁面上：黑塊＝會遮，斜線＝不遮，點一下切換。</p></div>')
    +UI.sec('遮法','<p class="note" style="margin:0">王曉明→王■明；兩個字遮第二個字；四個字遮中間兩個。身分證、手機留前 4 碼，地址留到路名。套用後被遮的文字會從檔案裡真正刪除。<br><b>自動判斷一定會有漏抓和誤判</b>，套用前請逐頁看過；手寫字請用「手動框選」。</p>');
}
function mount(el){
  wire(el,i=>{if(/^r-(name|id|phone|addr|seal|ocr)$/.test(i.id))R.found=false});
  $('#r-find').onclick=()=>App.busy(find);
  $('#r-box').onclick=()=>{if(!DOC.pdf){toast('請先開啟一個 PDF。');return}setBox(!R.box)};
  $('#r-sum').addEventListener('change',e=>{if(e.target.dataset.id)toggle(e.target.dataset.id,e.target.checked)});
  $('#r-sum').addEventListener('click',e=>{const l=e.target.closest('label');if(!l||e.target.tagName==='INPUT')return;const c=R.cands.find(c=>c.id==$('input',l).dataset.id);if(c)View.go(c.p,c.box[1]-80)});
  $('#r-sum').addEventListener('click',e=>{const b=e.target.closest('[data-all]');if(!b)return;const on=b.dataset.all==='1';R.cands.forEach(c=>c.on=on);drawAll();list()});
  list();
}
function list(){
  const el=$('#r-sum');if(!el||!R.found&&!R.cands.length)return;
  const by={};R.cands.forEach(c=>{const k=c.kind;by[k]=by[k]||[0,0];by[k][0]++;if(c.on)by[k][1]++});
  el.innerHTML=R.cands.length?'<div class="stat">'+Object.entries(by).map(([k,[n,o]])=>'<span><i class="dot" style="background:'+COL[k]+'"></i>'+esc(KIND[k])+' <b>'+o+'/'+n+'</b></span>').join('')+'</div><div class="btns" style="margin-bottom:8px"><button class="btn" data-all="1">全部遮</button><button class="btn" data-all="0">全部不遮</button></div><div class="cl">'
    +R.cands.slice().sort((a,b)=>a.p-b.p||a.box[1]-b.box[1]).map(c=>'<label><input type="checkbox" data-id="'+c.id+'"'+(c.on?' checked':'')+'><span>'+esc(c.text)+'<small>第 '+(c.p+1)+' 頁・'+esc(c.src||KIND[c.kind])+(c.note?'・'+esc(c.note):'')+'</small></span></label>').join('')+'</div>'
    :'<p class="note" style="margin:0">沒有找到個資。可以用「手動框選」自己框。</p>';
}

/* ---------- 尋找 ---------- */
async function find(){
  needDoc();
  const opt={name:$('#r-name').checked,id:$('#r-id').checked,phone:$('#r-phone').checked,addr:$('#r-addr').checked,seal:$('#r-seal').checked,ocr:$('#r-ocr').checked};
  status('載入處理引擎…');const d=await View.mdoc();
  if(!R.data||R.opt!==opt.ocr+','+opt.seal){R.data=await readPages(d,opt);R.opt=opt.ocr+','+opt.seal}
  const names=new Map();
  namesFromFile(DOC.name).forEach(x=>names.set(x,'檔名'));
  $('#r-list').value.split(/[\n,，、]/).map(x=>x.replace(/\s/g,'')).filter(x=>x.length>=2).forEach(x=>names.set(x,'名單'));
  const run=nm=>{const sorted=[...nm].sort((a,b)=>b[0].length-a[0].length);return R.data.flatMap((D,i)=>detectLines(i,D.lines,sorted,opt,D.ocr))};
  let c=run(names);
  const known=new Map(names);c.filter(x=>x.kind==='name'&&!x.src.endsWith('推測')).forEach(x=>{if(x.text.length>=2&&x.text.length<=4&&!badName(x.text)&&!known.has(x.text))known.set(x.text,'前後比對')});
  if(known.size>names.size)c=run(known);
  const manual=R.cands.filter(x=>x.kind==='manual');
  R.cands=[...c,...R.data.flatMap((D,i)=>D.seals.map(b=>cand(i,'seal','紅色印章','印章',[b],[b],false,'印章整顆遮住；預設不遮'))),...manual];
  R.found=true;drawAll();list();setBox(false);
  const on=R.cands.filter(x=>x.on).length;
  App.state('done','尋找完成','找到 '+R.cands.length+' 個，其中 '+on+' 個預設會遮。請逐頁確認後，按「套用遮罩並下載」。');
  if(R.cands.length){const f=R.cands.slice().sort((a,b)=>a.p-b.p)[0];View.go(f.p,f.box[1]-80)}
}

/* ---------- 套用 ---------- */
async function run(){
  needDoc();const on=R.cands.filter(c=>c.on);
  if(!on.length)throw new Error(R.found?'沒有任何要遮的項目。':'請先按「開始尋找」，或用「手動框選」框出要遮的地方。');
  status('套用遮罩中…');
  const d=await muOpen(),by={};on.forEach(c=>(by[c.p]=by[c.p]||[]).push(c));
  for(const [i,list] of Object.entries(by)){const pg=d.loadPage(+i);for(const c of list)for(const m of c.masks){const a=pg.createAnnotation('Redact');a.setRect(m)}pg.applyRedactions(true,2)}
  const bytes=d.saveToBuffer('garbage,compress').asUint8Array().slice();
  status('');result({name:stem(DOC.name)+'_遮罩.pdf',data:bytes,pdf:true,note:'遮了 '+on.length+' 處，請打開檢查'});
}

on('doc',()=>{R.cands=[];R.data=null;R.found=false;const el=$('#r-sum');if(el)el.innerHTML='<p class="note" style="margin:0">按「開始尋找」。</p>'});
App.TOOLS.redact={id:'redact',group:'加工',name:'個資遮罩',sub:'人名、身分證、電話、地址',icon:'shield',stage:'view',btn:'套用遮罩並下載',
  desc:'自動找出個資，確認後真正刪除被遮的內容。',panel,mount,overlay,down,move,up,
  enter(){setBox(false)},leave(){R.box=false;App.hint('')},run};
})();

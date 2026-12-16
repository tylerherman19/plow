'use strict';
const $=id=>document.getElementById(id),cv=$('scope'),ctx=cv.getContext('2d'),base=document.createElement('canvas');
const data=Streets.data,feed=Fleet.state,key='plymouth.radar.pin';
let saved=null;
try{const p=JSON.parse(localStorage.getItem(key));if(Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&typeof p[2]==='string')saved=p}catch{}
let c=ctx,W,H,R,D,cx=saved?.[0]||0,cy=saved?.[1]||0,span=saved?1710:6500,sel=saved,targets=[],track=null,cut=null,running=null,saveError=false;
const clockFormat=new Intl.DateTimeFormat('en-US',{hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZoneName:'short',timeZone:'America/Chicago'});
const shortFormat=new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/Chicago'});
const short=t=>shortFormat.format(t);
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const X=x=>W/2+(x-cx)*R,Y=y=>H/2+(y-cy)*R,dist=(x,y)=>Math.hypot(x,y);
function line(p,col,w=1,fill=false){c.beginPath();for(let [x,y] of p)c.lineTo(x,y);if(fill){c.fillStyle=col;c.fill()}else{c.lineWidth=w;c.strokeStyle=col;c.stroke()}}
function circle(x,y,r,col,lw=1,fill=false){c.beginPath();c.arc(x,y,r,0,Math.PI*2);if(fill){c.fillStyle=col;c.fill()}else{c.strokeStyle=col;c.lineWidth=lw;c.stroke()}}
function txt(s,x,y,sz,col,how='left',font='"DM Mono",monospace',outline=false){c.font=sz+'px '+(font==='Mono'?'"DM Mono",monospace':font);c.textAlign=how;c.textBaseline='middle';if(outline){c.strokeStyle='#061213';c.lineWidth=3.3;c.strokeText(s,x,y)}c.fillStyle=col;c.fillText(s,x,y)}
function visible(f){return X(f.x1)>=-10&&X(f.x0)<W+10&&Y(f.y1)>=-10&&Y(f.y0)<H+10}
function layer(k,col,w,fill=false){
 c.beginPath();
 for(const [,pts,bounds] of data[k]){
  if(!visible(bounds))continue;
  c.moveTo(X(pts[0][0]),Y(pts[0][1]));
  for(let i=1;i<pts.length;i++)c.lineTo(X(pts[i][0]),Y(pts[i][1]))
 }
 if(fill){c.fillStyle=col;c.fill()}else{c.strokeStyle=col;c.lineWidth=w;c.stroke()}
}
function labels(){
 const used=[],names=new Set();
 function label(name,x,y,angle,color){
  if(!name||names.has(name)||x<23||x>W-23||y<48||y>H-28)return;
  const half=3.2*name.length,dx=Math.abs(Math.cos(angle))*half+12,dy=Math.abs(Math.sin(angle))*half+12;
  if(x<dx-10||x>W-dx+10||used.some(q=>Math.abs(q.x-x)<dx+q.dx&&Math.abs(q.y-y)<dy+q.dy))return;
  names.add(name);used.push({x,y,dx,dy});
  c.save();c.translate(x,y);c.rotate(angle);txt(name.toUpperCase(),0,0,10.5,color,'center','Mono',true);c.restore()
 }
 for(const [n,x,y] of data.lake)label(n,X(x),Y(y),0,'#729db6');
 for(const k of ['main','street'])for(const [n,p,f] of data[k]){
  if(!visible(f)||n===sel?.[2]||R*f.len<Math.max(70,n.length*6))continue;
  const i=Math.floor(p.length/2),a=p[Math.max(0,i-2)],b=p[Math.min(p.length-1,i+2)];
  let rot=Math.atan2(b[1]-a[1],b[0]-a[0]);if(Math.abs(rot)>Math.PI/2)rot+=Math.PI;
  label(n,X(p[i][0]),Y(p[i][1])-7,rot,k==='main'?'#a0b5ad':'#88a59f')
 }
}
function paint(){
 W=cv.clientWidth;H=cv.clientHeight;D=Math.min(2.5,devicePixelRatio||1);
 if(!W||!H)return;
 R=Math.min(W,H)/span;
 for(const el of [base,cv])if(el.width!==Math.round(W*D)||el.height!==Math.round(H*D)){el.width=Math.round(W*D);el.height=Math.round(H*D)}
 c=base.getContext('2d');c.setTransform(D,0,0,D,0,0);c.lineCap='round';c.lineJoin='round';c.fillStyle='#061213';c.fillRect(0,0,W,H);
 layer('park','#0e2420',1,true);layer('water','#0b222f',1,true);layer('water','#224653',.8);
 if(R>.10)layer('path','#1c3331',.72);
 layer('street',R<.06?'#273e39':'#39524d',clamp(R*7,.75,7));layer('main','#526862',clamp(R*14,1.4,13));
 if(R>.12)layer('main','#162926',R*6);
 const a=W/2,b=H/2,step=[.0625,.125,.25,.5,1,2,3,5].find(i=>i*1609.34*R>=Math.min(W,H)*.17)||5,rad=step*1609.34*R;
 c.setLineDash([3,6]);line([[0,b],[W,b]],'#547b6966');line([[a,0],[a,H]],'#547b6966');c.setLineDash([]);
 for(let i=1;i*rad<dist(a,b);i++){
 let r=i*rad;circle(a,b,r,'#64988172',.8);
 for(let j=0;j<360;j+=i===1?5:2){let t=j*Math.PI/180,k=j%30===0?7:j%10===0?4:1.9;line([[a+Math.sin(t)*(r-k),b-Math.cos(t)*(r-k)],[a+Math.sin(t)*r,b-Math.cos(t)*r]],j%10?'#60907872':'#79a28bb5',.8)}
 if(b-r>30)txt(String(i*step)+' MI',a,b-r,10,'#89ab9e','center','Mono',true);
 if(i===2)for(let j of [30,60,120,150,210,240,300,330]){let t=j*Math.PI/180;txt(String(j).padStart(3,'0'),a+(r-14)*Math.sin(t),b-(r-14)*Math.cos(t),9,'#71988b','center','Mono',true)}
 }
 labels();c=ctx;c.setTransform(D,0,0,D,0,0);c.lineJoin='round';c.lineCap='round';draw()
}
function isSaved(){return sel&&saved&&dist(sel[0]-saved[0],sel[1]-saved[1])<2&&sel[2]===saved[2]}
function draw(){
 if(!W||document.hidden)return;
 c.drawImage(base,0,0,W,H);
 const now=Date.now(),at=cut??now,from=now-feed.windowMs;
 let latest=null,positions=new Map(),batches=[[],[],[]];targets=[];
 function inspect(p){
  if(sel&&Math.abs(p.x-sel[0])<=33&&dist(p.x-sel[0],p.y-sel[1])<=33&&(!latest||p.t>latest.t))latest=p
 }
 for(const [id,pts] of feed.tracks){
  let prev=null;
  for(const p of pts){
   if(p.t<from)continue;if(p.t>at)break;
   inspect(p);
   if(prev&&(track===null||id===track)){
    const dt=(p.t-prev.t)/1000,d=dist(p.x-prev.x,p.y-prev.y);
    if(dt>0&&dt<=55&&d<255&&d<=dt*26+12){
     const age=(at-p.t)/1000;
     batches[age<900?0:age<3600?1:2].push([X(prev.x),Y(prev.y),X(p.x),Y(p.y)])
    }
   }
   prev=p
  }
  if(prev)positions.set(id,prev)
 }
 if(cut===null)for(const [id,p] of feed.current){
  if(p.t<from||p.t>now+15000)continue;inspect(p);
  if(!positions.has(id)||p.t>=positions.get(id).t)positions.set(id,p)
 }
 for(let i of [2,1,0]){
  c.beginPath();for(let [x,y,u,v] of batches[i]){c.moveTo(x,y);c.lineTo(u,v)}
  c.strokeStyle=['#86f2b1','#2bb593','#527a90'][i];c.lineWidth=[2.6,2.1,1.75][i]*clamp(R*7,.57,1.25);if(i===0){c.shadowColor='#64ff9e99';c.shadowBlur=6}c.stroke();c.shadowBlur=0;
 }
 const reserved=[];
 if(sel){
 let x=X(sel[0]),y=Y(sel[1]);
 if(x>0&&x<W&&y>0&&y<H){
 let gold='#ffcb7b';circle(x,y,9,'#091413',4);circle(x,y,9,gold,1.6);circle(x,y,3,gold,1,true);
 let tx=Math.max(12,Math.min(W-sel[2].length*7.1-18,x+30)),ty=y>H-90?y-32:y+28;
 line([[x+6,y+(ty>y?7:-7)],[x+21,ty],[tx-3,ty]],gold,1);txt(sel[2].toUpperCase(),tx,ty,11.5,gold,'left','Mono',true)
 reserved.push([tx-6,ty-12,sel[2].length*7+12,23])
 }}
 let total=0;
 for(const [id,p] of positions){
   const age=Math.max(0,Math.floor((at-p.t)/1000));
   if(age>900)continue;if(age<=90)total++;
   const x=X(p.x),y=Y(p.y);
   if(x>=0&&x<W&&y>=0&&y<H)targets.push({id,x,y,p,age})
 }
 targets.sort((u,v)=>Number(v.id===track)-Number(u.id===track)||u.age-v.age);
 for(const t of targets){
 const {id,x,y,p,age}=t;
 const bright=track===id?'#ffda83':age>90?'#ffca7d':'#beffdf',moving=age<=90&&p.speed>0&&p.angle!=null;
 const r=(p.angle||0)*Math.PI/180;
 c.save();c.translate(x,y);c.rotate(r);if(span>7000)c.scale(.72,.72);
 circle(0,0,10,'#03130fed',1,true);circle(0,0,10,bright,1.1);
 if(moving){line([[0,-8],[0,-27]],'#03120e',3.6);line([[0,-8],[0,-27]],bright,1.4);
 line([[-5.5,5],[0,-7],[5.5,5],[0,2]],bright,1,true);
 for(let j=1;j<=4;j++)circle(0,j*5+9,1.4,'rgba(185,255,211,'+(.9-.18*j)+')',1,true)
 }else{c.fillStyle=bright;c.fillRect(-3,-3,6,6)}c.restore()
 }
 const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
 reserved.push(...targets.map(o=>[o.x-11,o.y-11,22,22]),[W-60,H-160,60,160],[W-103,0,103,50]);
 for(const t of targets){
 const {id,x,y,p,age}=t;
 if(track!==null&&track!==id)continue;
 const dir=x<W*.5?-1:1,vert=y<H*.5?-1:1;
 for(const [sx,sy] of [[dir,vert],[-dir,vert],[dir,-vert],[-dir,-vert]]){
   const tx=sx<0?x-114:x+30,ty=y+sy*55,box=[tx-5,ty-11,88,49];
   if(tx<10||tx>W-86||ty<48||ty>H-60||reserved.some(q=>overlap(box,q)))continue;
   t.bbox=box;reserved.push(box);
   line([[x+sx*8,y+sy*8],[x+sx*21,y+sy*25],[sx<0?tx+77:tx-5,ty]],'#96d6af',.9);
   c.fillStyle='#061514ee';c.fillRect(...box);
   txt('PLW '+p.label,tx,ty,14,id===track?'#ffda83':age>90?'#ffca7d':'#beffdf');
   const hd=p.angle==null?'---':String(Math.round(p.angle)%360).padStart(3,'0')+'°';
   txt(age>90?'LAST FIX':p.speed==null?'GPS FIX':p.speed===0?'STOPPED':hd+'  '+Math.round(p.speed)+' MPH',tx,ty+16,11,'#d4f4df');
   txt(age>90?Math.floor(age/60)+'m OLD':age+'s AGO',tx,ty+30,10,'#96bda8');break
 }
 }
 txt('N',W-30,68,12,'#d5e7db','center','Mono',true);line([[W-30,78],[W-35,93],[W-30,90],[W-25,93]],'#ccdbd3',1,true);
 readout(now,at,latest,total)
}
function ageText(ms){
 const s=Math.max(0,Math.floor(ms/1000));
 if(s<60)return s+'s ago';
 if(s<3600)return Math.floor(s/60)+'m '+s%60+'s ago';
 return Math.floor(s/3600)+'h '+Math.floor(s/60)%60+'m ago'
}
function put(id,msg){const e=$(id);if(e.textContent!==msg)e.textContent=msg}
function readout(now,at,latest,total){
 const liveFail=feed.liveError||(feed.liveAt&&now-feed.liveAt>20000),histFail=feed.historyError||(feed.historyAt&&now-feed.historyAt>90000);
 const replay=cut!==null;
 const status=replay?'REPLAY':liveFail?'FEED DELAY':!feed.liveAt?'CONNECTING':total?'LIVE':targets.length?'LAST KNOWN':'NO RECENT FIX';
 put('clock',clockFormat.format(at));put('status',status);
 $('status').dataset.state=replay?'replay':status==='LIVE'?'live':'warn';
 put('start',short(now-feed.windowMs));$('range').value=10800-Math.round((now-at)/1000);$('range').setAttribute('aria-valuetext',short(at));
 $('play').disabled=$('range').disabled=!feed.historyAt;
 put('count',targets.length+' TRUCK'+(targets.length===1?'':'S')+' IN VIEW');
 let note=data.failed&&data.loaded+data.failed===data.total?'Street coverage incomplete. Reload to retry.':!data.loaded?'Loading streets…':liveFail&&!replay?'Position updates delayed. Retrying…':histFail?'Trail history delayed. Retrying…':feed.loading?'Loading three hours of trails…':saveError?'Storage unavailable. Pin applies to this tab only.':'';
 $('notice').hidden=!note;put('notice',note);
 $('focus').hidden=track===null||!!note;
 if(track!==null)put('focus','PLW '+(feed.current.get(track)?.label||feed.tracks.get(track)?.[0]?.label||track)+'  ·  Show all');
 $('pin').hidden=!sel;put('pin',isSaved()?'Unpin':'Save pin');$('pin').setAttribute('aria-pressed',String(!!isSaved()));
 put('name',sel?sel[2]:'Find your street');$('name').title=sel?.[2]||'';
 put('age',latest?ageText(at-latest.t):'');
 put('last',!sel?'Search or tap a road to check recent truck activity.':latest?'Truck '+latest.label+' near pin at '+short(latest.t)+(latest.salt?' · Spreader on':''):histFail?'Incomplete GPS history':feed.loading?'Checking for GPS reports…':replay?'No report near pin yet in this replay.':'No report within 33 m in the past 3 hours.');
 put('hint',!sel?'Save a pin to open here next time on this device.':'GPS within 33 m of pin. Blade position is unknown.');
}
function select(p,zoom){
 sel=p;track=null;saveError=false;
 if(zoom){cx=p[0];cy=p[1];span=1710}
 paint()
}
$('pin').onclick=()=>{
 saved=isSaved()?null:sel;
 try{if(saved)localStorage.setItem(key,JSON.stringify(saved));else localStorage.removeItem(key);saveError=false}catch{saveError=true} draw()
};
$('center').onclick=()=>{if(saved)select(saved,true);else if(sel)select(sel,true);else{span=6500;cx=cy=0;paint()}};
$('city').onclick=()=>{cx=cy=0;span=14200;track=null;paint()};
$('focus').onclick=()=>{track=null;draw()};
function pick(x,y){
 for(const t of targets){
  const box=t.bbox;
  if(dist(x-t.x,y-t.y)<14||box&&x>=box[0]&&x<=box[0]+box[2]&&y>=box[1]&&y<=box[1]+box[3]){
   track=track===t.id?null:t.id;draw();return
  }
 }
 let best=20,found;
 for(const k of ['main','street'])for(const [n,pts,f] of data[k]){
   if(!visible(f))continue;
   for(let i=1;i<pts.length;i++){
    const [u,v]=pts[i-1],dx=pts[i][0]-u,dy=pts[i][1]-v;
    const t=clamp(((x-X(u))*dx+(y-Y(v))*dy)/(R*(dx*dx+dy*dy)||1),0,1);
    const a=u+dx*t,b=v+dy*t,d=dist(X(a)-x,Y(b)-y);
    if(d<best){found=[a,b,n];best=d}
   }
 }
 if(found)select(found,span>3400);else{track=null;draw()}
}
const touches=new Map();
let gesture=null,frame;
function schedule(){
 cx=clamp(cx,-7200,6900);cy=clamp(cy,-6350,5570);
 if(!frame)frame=requestAnimationFrame(()=>{frame=null;paint()})
}
function zoom(f,x=W/2,y=H/2){
 const next=clamp(span*f,390,15500);
 cx+=(x-W/2)*(1-next/span)/R;cy+=(y-H/2)*(1-next/span)/R;span=next;schedule()
}
$('plus').onclick=()=>zoom(.65);$('minus').onclick=()=>zoom(1.54);
cv.onwheel=e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY*.002,-.5,.5)),e.offsetX,e.offsetY)};
cv.onkeydown=e=>{
 const delta={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
 if(delta){cx+=delta[0]*span*.15;cy+=delta[1]*span*.15;schedule()}
 else if(['+','='].includes(e.key))zoom(.65);else if(e.key==='-')zoom(1.54);else if(e.key==='Enter')pick(W/2,H/2);else return;
 e.preventDefault()
};
function fingers(){
 let [a,b]=touches.values();b=b||a;
 return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.max(1,dist(a[0]-b[0],a[1]-b[1]))]
}
function resetGesture(tap){gesture={start:fingers(),cx,cy,span,R,tap}}
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);touches.set(e.pointerId,[e.offsetX,e.offsetY]);resetGesture(touches.size===1)};
cv.onpointermove=e=>{
 if(!touches.has(e.pointerId))return;
 touches.set(e.pointerId,[e.offsetX,e.offsetY]);
 const [x,y,d]=fingers(),g=gesture,[a,b,s]=g.start;
 if(g.tap&&dist(x-a,y-b)<5)return;
 g.tap=false;span=clamp(g.span*s/d,390,15500);
 cx=g.cx+((a-W/2)-(x-W/2)*span/g.span)/g.R;
 cy=g.cy+((b-H/2)-(y-H/2)*span/g.span)/g.R;schedule()
};
cv.onpointercancel=cv.onpointerup=e=>{
 if(!touches.delete(e.pointerId))return;
 if(e.type==='pointerup'&&gesture.tap)pick(e.offsetX,e.offsetY);
 if(touches.size)resetGesture(false);else gesture=null
};
const norm=s=>s.toLowerCase().replace(/avenue/g,'ave').replace(/boulevard/g,'blvd').replace(/lane/g,'ln').replace(/road/g,'rd').replace(/street/g,'st').replace(/north/g,'n').replace(/[.\s-]/g,'');
function search(){
 const q=norm($('query').value),matches=$('matches');matches.replaceChildren();
 if(!q){matches.textContent='Enter part of a street name.';return}
 const found=[],roads=[...data.street,...data.main];
 for(const [n,p] of roads){
  if(!norm(n).includes(q))continue;
  const i=Math.floor(p.length/2),[x,y]=p[i];
  if(found.some(a=>a.n===n&&dist(a.x-x,a.y-y)<420))continue;
  found.push({n,x,y,weight:(norm(n).startsWith(q)?0:30000)+dist(x-cx,y-cy)})
 }
 found.sort((a,b)=>a.weight-b.weight);
 for(const {n,x,y} of found.slice(0,35)){
   const btn=document.createElement('button'),sub=document.createElement('small');
   btn.textContent=n;
   sub.textContent=(y<-1400?'North':y>1400?'South':'Central')+(x<-1450?' west':x>1450?' east':'');
   const near=roads.find(([r,p,b])=>r!==n&&b.x1>=x-90&&b.x0<=x+90&&b.y1>=y-90&&b.y0<=y+90&&p.some(([u,v])=>dist(u-x,v-y)<90));
   if(near)sub.textContent='by '+near[0];
   btn.append(sub);btn.onclick=()=>{select([x,y,n],true);$('search').close()};matches.append(btn)
 }
 if(!found.length)matches.textContent=data.loaded+data.failed<data.total?'Still loading streets…':'No local match. Try a shorter street name.'
}
$('find').onclick=()=>{$('query').value='';search();$('search').showModal();$('query').focus()};
$('close').onclick=()=>$('search').close();
$('query').oninput=search;
$('query').onkeydown=e=>{if(e.key==='Enter')$('matches').querySelector('button')?.click()};
function stop(){
 clearInterval(running);running=null;$('play').innerHTML='<svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor"><path d="M5 2 18 10 5 18Z"/></svg>';$('play').setAttribute('aria-label','Play replay')
}
$('range').oninput=e=>{stop();cut=+e.target.value===10800?null:Date.now()-feed.windowMs+e.target.value*1000;draw()};
$('end').onclick=()=>{stop();cut=null;track=null;draw()};
$('play').onclick=()=>{
 if(running)return stop();
 if(!cut)cut=Date.now()-feed.windowMs;
 $('play').setAttribute('aria-label','Pause replay');$('play').innerHTML='<svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor"><path d="M4 2H8V18H4ZM12 2H16V18H12Z"/></svg>';
 running=setInterval(()=>{cut+=15000;if(cut>=Date.now()){cut=null;stop()}draw()},100)
};
stop();paint();new ResizeObserver(paint).observe(cv);
document.fonts.ready.then(paint);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else paint()});
setInterval(()=>{if(cut&&cut<Date.now()-feed.windowMs)cut=Date.now()-feed.windowMs;if(!running)draw()},1000);
Fleet.start(draw);
let tileTimer;
Streets.load(cx,cy,()=>{
 if(!tileTimer)tileTimer=setTimeout(()=>{
   tileTimer=null;schedule();
   if($('search').open&&(!$('matches').children.length||data.loaded+data.failed===data.total))search()
 },160)
});
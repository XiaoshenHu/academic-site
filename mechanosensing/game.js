(function(){
const root=document.getElementById('ms4');if(!root||root.dataset.ready)return;root.dataset.ready='1';
const q=id=>root.querySelector('#'+id),svg=q('ms4-joint'),canvas=q('ms4-tissue'),mx=canvas.getContext('2d'),NS='http://www.w3.org/2000/svg';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,N=9,TAU=Math.PI*2;
const colors=['#367f6d','#b78b40','#b85551'];
const names=['图左股骨关节软骨','图右股骨关节软骨','图左胫骨关节软骨','图右胫骨关节软骨'];
const curves=[
 {p:[[102,174],[113,193],[139,206],[163,201],[185,182]],sign:1},
 {p:[[205,182],[229,202],[253,206],[279,193],[288,174]],sign:1},
 {p:[[100,240],[121,232],[144,234],[166,239],[178,244]],sign:-1},
 {p:[[212,244],[225,239],[248,234],[271,232],[291,240]],sign:-1}
];
const state=Array.from({length:4},()=>Array.from({length:N},()=>({d:0,b:0})));
const membrane=[{i:0,fluid:0},{i:0,fluid:0}];
let active=false,ever=false,selected=0,pos=.58,side=0,load=0,visual=0,peak=0,episode=0,fixed=null,hold=0,last=0,lastDraw=0,frame=0,running=false,until=0,pulse=0,demo=false,demoStart=0,phase=-1,tissue='cart',timer=0,lastHold=0;
let pressedPointer = null;
const el=(tag,attrs={})=>{const e=document.createElementNS(NS,tag);for(const k of Object.keys(attrs))e.setAttribute(k,attrs[k]);return e};
const attr=(e,k,v)=>e.setAttribute(k,String(v));
const label=(id,t)=>{let e=q(id);if(e.textContent!==t)e.textContent=t};
const rgb=a=>'rgb('+a.map(n=>Math.round(clamp(n,0,255))).join(',')+')';
const cmix=(a,b,t)=>a.map((n,k)=>mix(n,b[k],t));
function point(c,t){
 const a=curves[c].p,v=clamp(t)*(a.length-1),j=Math.min(a.length-2,Math.floor(v)),u=v-j;
 const p=a[Math.max(0,j-1)],b=a[j],d=a[j+1],e=a[Math.min(a.length-1,j+2)];
 const f=k=>.5*(2*b[k]+(-p[k]+d[k])*u+(2*p[k]-5*b[k]+4*d[k]-e[k])*u*u+(-p[k]+3*b[k]-3*d[k]+e[k])*u*u*u);
 return[f(0),f(1)]
}
function normal(c,t){const a=point(c,t-.012),b=point(c,t+.012),dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,s=curves[c].sign;return[-dy/l*s,dx/l*s]}
function field(c,t,key){const f=clamp(t)*(N-1),a=Math.floor(f),b=Math.min(N-1,a+1);return mix(state[c][a][key],state[c][b][key],f-a)}
function local(){return{d:field(selected,pos,'d'),b:field(selected,pos,'b'),i:membrane[side].i,fluid:membrane[side].fluid}}
function weight(c,t){
 const p=point(c,t),s=point(selected,pos);
 return Math.exp(-Math.pow((p[0]-s[0])/20,2))*(c===selected?1:c%2===selected%2?.30:0)
}
const path=p=>p.map((a,i)=>(i?'L':'M')+a[0].toFixed(2)+','+a[1].toFixed(2)).join(' ');
const cartilage=[],plate=[],lesions=[],targets=[];
for(let i=0;i<4;i++){
 const a=el('path',{fill:'url(#ms4-cartgrad)','stroke':'#55998a','stroke-width':'.75'});q('ms4-cartilage').append(a);cartilage.push(a);
 const b=el('path',{stroke:'#a69d85','stroke-width':'2','stroke-linecap':'round',fill:'none',opacity:'.35'});q('ms4-plates').append(b);plate.push(b);
 const g=el('g');q('ms4-lesions').append(g);lesions.push(g);
 const h=el('path',{class:'ms4-hit','data-zone':i});q('ms4-hits').append(h);targets.push(h);
}
// Fine irregular trabecular network; deterministic and clipped inside the bone.
const trab=q('ms4-trabecular');
if(trab){
 let seed=3221;const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
 for(const box of [[105,124,180,83],[108,240,179,82]]){
  const [x,y,w,h]=box,grid=[];
  for(let r=0;r<=6;r++){grid[r]=[];for(let c=0;c<=12;c++)grid[r][c]=[x+c*w/12+(rand()-.5)*12,y+r*h/6+(rand()-.5)*9]}
  for(let r=0;r<=6;r++)for(let c=0;c<=12;c++){
   const p=grid[r][c],list=[];if(c<12&&rand()>.2)list.push(grid[r][c+1]);if(r<6&&rand()>.14)list.push(grid[r+1][c]);if(r<6&&c<12&&rand()>.48)list.push(grid[r+1][c+1]);
   for(const b of list){const dx=(p[0]+b[0])/2+(rand()-.5)*5,dy=(p[1]+b[1])/2+(rand()-.5)*5;trab.append(el('path',{d:'M'+p.join(' ')+' Q'+dx+' '+dy+' '+b.join(' '),fill:'none',stroke:'#aa9878','stroke-width':.45+rand()*1.05,opacity:.17+rand()*.28,'stroke-linecap':'round'}))}
  }
 }
}
function drawCartilage(c){
 const sections=[],center=[],bone=[];
 let seg={a:[],b:[]};
 function end(){if(seg.a.length>1)sections.push(seg);seg={a:[],b:[]}}
 for(let j=0;j<=80;j++){
  const t=j/80,p=point(c,t),n=normal(c,t),d=field(c,t,'d'),w=weight(c,t),taper=.15+.85*Math.pow(Math.max(0,Math.sin(Math.PI*t)),.48);
  const nominal=9.6*taper;
  const h=Math.max(.32,nominal*(1-Math.pow(d,1.04)*.97)*(1-.43*visual*w)+Math.sin(t*105)*d*1.3);
  // Retain the original loading region even once part of its cartilage is gone.
  center.push([p[0]+n[0]*nominal*.45,p[1]+n[1]*nominal*.45]);bone.push([p[0]-n[0]*2.7,p[1]-n[1]*2.7]);
  if(d>.84){end();continue}
  seg.a.push(p);seg.b.push([p[0]+n[0]*h,p[1]+n[1]*h])
 }
 end();
 attr(cartilage[c],'d',sections.map(s=>path(s.a)+' '+path(s.b.reverse()).replace(/^M/,'L')+'Z').join(' '));
 attr(targets[c],'d',path(center));attr(plate[c],'d',path(bone));
 const max=Math.max(...state[c].map(s=>s.b));attr(plate[c],'stroke-width',2+max*10);attr(plate[c],'opacity',.23+max*.67);
 const g=lesions[c];g.replaceChildren();
 state[c].forEach((s,j)=>{
  const p=point(c,j/(N-1)),n=normal(c,j/(N-1)),x=p[0]+n[0]*3.7,y=p[1]+n[1]*3.7,sign=curves[c].sign;
  if(s.d>.07)g.append(el('ellipse',{cx:x,cy:y,rx:8+s.d*9,ry:4+s.d*4,fill:'url(#ms4-damage)',opacity:s.d*.73}));
  if(s.d>.18&&s.d<=.84){
   g.append(el('path',{d:'M'+(x-4)+' '+(y+3*sign)+' l4 '+(-5*sign)+' l3 '+(3*sign)+' l2 '+(-7*sign),stroke:'#875949','stroke-width':.9+s.d*1.35,'stroke-linecap':'round',fill:'none',opacity:clamp(s.d*1.8)}))
  }
  if(s.d>.75){
   const boneX=p[0]-n[0]*1.3,boneY=p[1]-n[1]*1.3;
   g.append(el('ellipse',{cx:boneX,cy:boneY,rx:3+s.d*4.8,ry:1.5+s.d*1.2,fill:'#c4ad8d',stroke:'#a88b6c','stroke-width':'.48',opacity:clamp(s.d)}))
  }
 })
}
function drawMembrane(){
 const base=[231,170,163],hot=[183,77,79];
 const smooth=(pts,move)=>{let d=(move?'M':'L')+pts[0].join(' ');for(let j=1;j<pts.length-1;j++){const a=pts[j],b=pts[j+1];d+=' Q'+a.join(' ')+' '+[(a[0]+b[0])/2,(a[1]+b[1])/2].join(' ')}return d+' L'+pts[pts.length-1].join(' ')};
 for(let z=0;z<2;z++){
  const s=membrane[z],flip=z===0?1:-1,line=q('ms4-syn'+z),vessels=q('ms4-vessels'+z),fluid=q('ms4-fluid'+z);
  const x=p=>195+flip*(p-195),p=[[103,143],[91,155],[86,169],[84,184],[83,199],[84,214],[87,231],[91,249],[98,265]];
  const outer=p.map(a=>[x(a[0]-1.8-s.fluid*4),a[1]]);
  const inner=p.map((a,j)=>[x(a[0]+1.8+(2+7.5*s.i+3*s.i*Math.sin(j*2.5))*Math.sin(Math.PI*j/(p.length-1))),a[1]]);
  attr(line,'d',smooth(outer,true)+smooth(inner.reverse(),false)+' Z');attr(line,'fill',rgb(cmix(base,hot,s.i)));attr(line,'stroke',rgb(cmix([198,127,125],[150,56,56],s.i)));attr(line,'stroke-width',.65+s.i*.65);attr(line,'opacity',.78+s.i*.21);
  attr(fluid,'opacity',.10+s.fluid*.53);attr(vessels,'opacity',.10+s.i*.70);
 }
 label('ms4-fluid-label',Math.max(...membrane.map(s=>s.fluid))>.22?'积液增多':'滑液');
}
function drawJoint(now){
 for(let c=0;c<4;c++)drawCartilage(c);
 drawMembrane();
 const p=point(selected,pos),n=normal(selected,pos),z=peak<.34?0:peak<.66?1:2,color=colors[z],show=active||now<pulse;
 for(const id of ['ms4-halo','ms4-ring','ms4-dot']){attr(q(id),'cx',p[0]+n[0]*4);attr(q(id),'cy',p[1]+n[1]*4)}
 attr(q('ms4-halo'),'r',13+visual*24);attr(q('ms4-halo'),'fill',color);attr(q('ms4-halo'),'opacity',show?(.07+visual*.17):0);
 attr(q('ms4-ring'),'r',11+visual*17);attr(q('ms4-ring'),'stroke',color);attr(q('ms4-ring'),'opacity',show?.65:0);
 attr(q('ms4-dot'),'fill',color);attr(q('ms4-dot'),'opacity',show?1:0);
 attr(q('ms4-synfocus'),'opacity',tissue==='syn'?.9:0);attr(q('ms4-synfocus'),'cx',side===0?84:306);
 const ax=p[0]-n[0]*(29+visual*17),ay=p[1]-n[1]*(29+visual*17),bx=p[0]-n[0]*6,by=p[1]-n[1]*6,tx=n[1]*5,ty=-n[0]*5;
 attr(q('ms4-arrow'),'d','M'+ax+' '+ay+'L'+bx+' '+by+'M'+(bx-n[0]*6+tx)+' '+(by-n[1]*6+ty)+'L'+bx+' '+by+'L'+(bx-n[0]*6-tx)+' '+(by-n[1]*6-ty));
 attr(q('ms4-arrow'),'stroke',color);attr(q('ms4-arrow'),'opacity',active?.85:0)
}
function update(dt){
 if(active&&load>.66&&episode<.96){
  const dose=Math.min(.96-episode,dt*.33*clamp((load-.66)/.34));episode+=dose;
  const p=point(selected,pos);
  for(let c=0;c<4;c++)for(let j=0;j<N;j++){
   const t=j/(N-1),v=point(c,t),w=Math.exp(-Math.pow((v[0]-p[0])/(15+9*Math.sqrt(episode)),2))*(selected===c?1:selected%2===c%2?.10:0);
   state[c][j].d=clamp(state[c][j].d+dose*w);
  }
 }
 const damages=[Math.max(...state[0].map(x=>x.d),...state[2].map(x=>x.d)),Math.max(...state[1].map(x=>x.d),...state[3].map(x=>x.d))];
 for(let z=0;z<2;z++){
  const s=membrane[z],target=clamp(Math.max(0,damages[z]-.10)*1.01+Math.max(0,damages[1-z]-.3)*.22);
  s.i+=Math.max(0,target-s.i)*dt*.48;
  s.fluid+=Math.max(0,s.i*.80-s.fluid)*dt*.27;
 }
 for(let c=0;c<4;c++)for(let j=0;j<N;j++){
  const s=state[c][j],target=clamp(Math.max(0,s.d-.22)*1.18*(.38+membrane[c%2].i*.75));
  s.b+=Math.max(0,target-s.b)*dt*.20;
 }
}
function drawMicro(now){
 if(!mx)return;
 const [W,H]=[canvas.width,canvas.height],s=local(),d=s.d,b=s.b,i=s.i,f=s.fluid;
 mx.clearRect(0,0,W,H);mx.fillStyle='#f5f8f5';mx.fillRect(0,0,W,H);
 function oval(x,y,rx,ry,fill,rotation=0){mx.fillStyle=fill;mx.beginPath();mx.ellipse(x,y,rx,ry,rotation,0,TAU);mx.fill()}
 function txt(s,x,y){mx.fillStyle='#54756a';mx.font='600 10px system-ui,sans-serif';mx.fillText(s,x,y)}
 const x0=12,x1=W-12;
 if(tissue==='cart'){
  const compression=visual*.25,bottom=190,top=Math.min(bottom-6,39+compression*80*(1-d)+Math.pow(d,1.19)*145),th=bottom-top;
  const topAt=x=>Math.min(bottom-1,top+Math.sin(x*.09)*d*5+Math.sin(x*.04)*d*3);
  const shape=()=>{mx.beginPath();mx.moveTo(x0,topAt(x0));for(let x=x0;x<=x1;x+=3)mx.lineTo(x,topAt(x));mx.lineTo(x1,bottom);mx.lineTo(x0,bottom);mx.closePath()};
  let g=mx.createLinearGradient(0,top,0,bottom);g.addColorStop(0,'#d5e8da');g.addColorStop(.48,'#a6cbb8');g.addColorStop(1,'#669c8b');
  shape();mx.fillStyle=g;mx.fill();mx.save();shape();mx.clip();
  for(let j=0;j<122;j++){
   const x=x0+(j*67)%Math.floor(x1-x0),u=(j*41%109)/109,y=top+th*u,broken=(j*13%97)/97<Math.pow(d,.9)*.98;
   if(broken&&d>.45&&j%4!==0)continue;
   mx.strokeStyle=broken?'rgba(151,103,83,.17)':'rgba(239,247,225,.57)';mx.lineWidth=u<.25?1.15:.8;
   mx.beginPath();mx.moveTo(x,y);
   if(u<.25)mx.bezierCurveTo(x+8,y-2,x+20,y+2,x+29,y);else if(u>.70)mx.bezierCurveTo(x-3,y+7,x+5,y+14,x+2,y+22);else mx.bezierCurveTo(x+7,y-5,x-2,y+13,x+18,y+12);
   mx.stroke()
  }
  // Progression: healthy cells → shrunken cells/fragmented debris → pronounced depletion.
  const deathFraction=Math.pow(d,.87)*.97;
  for(let j=0;j<40;j++){
   const x=x0+10+(j*83)%(W-44),u=.11+(j*29%81)/100,y=top+u*th;
   const rank=(j*17%41)/41,dead=rank<deathFraction,stress=!dead&&rank<Math.min(1,deathFraction+.16*d);
   if(dead){
    if(d>.36&&j%3!==0)continue;
    mx.save();mx.translate(x,y);mx.scale(Math.max(.28,1-d*.65),Math.max(.34,1-d*.58));
    oval(0,0,5.0,3.5,'#ae786060');oval(-1,-1,1.7,1.6,'#93534d');oval(2,1,.95,.95,'#8d5751');
    if(d>.34){oval(6,-2,.9,.9,'#a66b57');oval(-5,3,.9,.9,'#a66b57')}
    mx.restore();continue;
   }
   const rx=u<.30?8.7:6.2,ry=u<.30?3.9:6.9;
   mx.save();mx.translate(x,y);mx.scale(1+compression*.6,1-compression*.95);
   oval(0,0,rx+2.8,ry+2.6,stress?'#a6745c40':'#427c642c');
   oval(0,0,rx,ry,stress?'#c6a18b':'#e4eac5');
   oval(1,0,2.5,1.9,stress?'#995f53':'#638870');mx.restore()
  }
  for(let j=0;j<30;j++){
   const x=x0+8+(j*55)%(W-38),t=(now/1900+j*.151)%1,y=active?top+(1-t)*th*.72:top+t*th*.72,red=j<Math.floor(i*15);
   oval(x+Math.sin(t*TAU+j)*3,y,red?2.1:1.45,red?2.1:1.45,red?'#c96c60c9':ever&&(active||now<pulse)?'#edfff2e0':'#edf8ec66')
  }
  mx.restore();mx.strokeStyle='#59957f';mx.lineWidth=1.4;mx.beginPath();mx.moveTo(x0,topAt(x0));for(let x=x0;x<=x1;x+=3)mx.lineTo(x,topAt(x));mx.stroke();
  const bone=mx.createLinearGradient(0,bottom,0,H);bone.addColorStop(0,'#c8c0ab');bone.addColorStop(1,'#e0d9c7');mx.fillStyle=bone;mx.fillRect(x0,bottom,x1-x0,H-bottom-6);
  mx.strokeStyle='#9c91717a';mx.lineWidth=1.1;for(let j=0;j<45;j++){const x=x0+(j*43)%(W-30),y=bottom+8+(j*13)%(H-bottom-16);mx.beginPath();mx.moveTo(x-4,y-6);mx.lineTo(x,y);mx.lineTo(x+7,y-6);mx.moveTo(x,y);mx.lineTo(x+6,y+8);mx.stroke()}
  mx.fillStyle=rgb(cmix([172,163,136],[130,113,88],b));mx.fillRect(x0,bottom,x1-x0,4+b*16);
  if(d>.12){mx.strokeStyle='#965c50';mx.lineWidth=1.2+d*1.9;mx.lineCap='round';for(let j=0;j<Math.ceil(d*5);j++){const x=46+j*(W-85)/5,y=topAt(x),dep=Math.max(1,Math.min(th-2,19+d*85));mx.beginPath();mx.moveTo(x,y);mx.lineTo(x-5,y+dep*.27);mx.lineTo(x+1,y+dep*.54);mx.lineTo(x-3,y+dep);mx.stroke()}}
  if(d>.75){
   const gap=Math.min(W*.53,Math.max(0,(d-.75)/.25)*W*.53),cx=W*.52;
   if(gap>2){mx.fillStyle='#f1f7f2';mx.beginPath();mx.moveTo(cx-gap/2,top-3);mx.quadraticCurveTo(cx-gap*.42,bottom-4,cx-gap*.25,bottom);mx.lineTo(cx+gap*.30,bottom);mx.quadraticCurveTo(cx+gap*.48,bottom-2,cx+gap/2,top-3);mx.closePath();mx.fill();mx.strokeStyle='#9f8463';mx.lineWidth=1.6;mx.beginPath();mx.moveTo(cx-gap*.26,bottom);mx.lineTo(cx+gap*.30,bottom);mx.stroke()}
  }
  txt('SYNOVIAL FLUID',17,19);txt('SUBCHONDRAL BONE',17,H-14);
 }else{
  // Normal synovial lining vs chronic inflammatory hyperplasia and vascularity.
  const top=75-i*32,bot=H-15,fold=x=>top+Math.sin(x*.055)*(6+i*12)+Math.sin(x*.12)*i*6;
  const fluid=mx.createLinearGradient(0,0,0,top);fluid.addColorStop(0,'#eff9fa');fluid.addColorStop(1,'#cee8e7');mx.fillStyle=fluid;mx.fillRect(x0,6,x1-x0,top+20);
  const shape=()=>{mx.beginPath();mx.moveTo(x0,fold(x0));for(let x=x0;x<=x1;x+=3)mx.lineTo(x,fold(x));mx.lineTo(x1,bot);mx.lineTo(x0,bot);mx.closePath()};
  let g=mx.createLinearGradient(0,top,0,bot);g.addColorStop(0,rgb(cmix([233,184,170],[207,117,113],i)));g.addColorStop(.5,'#e2baa7');g.addColorStop(1,'#f0dfca');
  shape();mx.fillStyle=g;mx.fill();mx.save();shape();mx.clip();
  for(let j=0;j<72;j++){const x=x0+(j*59)%(W-27),y=top+25+(j*41)%(H-top-32);mx.strokeStyle='#fbede0a0';mx.lineWidth=1.25;mx.beginPath();mx.moveTo(x,y);mx.bezierCurveTo(x+10,y-6,x+17,y+4,x+26,y+3);mx.stroke()}
  for(let j=0;j<4+Math.floor(i*7);j++){
   const x=22+j*47%(W-44),y=top+54+j*19%(H-top-76);
   mx.strokeStyle='rgba(169,66,70,'+(.36+i*.48)+')';mx.lineWidth=4+i*4;mx.lineCap='round';mx.beginPath();mx.moveTo(x,y+25);mx.bezierCurveTo(x-10,y,x+14,y-15,x+24,y-26);mx.stroke();
   mx.lineWidth=1.6+i*1.6;mx.beginPath();mx.moveTo(x+5,y);mx.quadraticCurveTo(x+26,y+7,x+30,y-5);mx.stroke()
  }
  const rows=1+Math.floor(i*4);
  for(let r=0;r<rows;r++)for(let j=0;j<35;j++){
   const x=x0+5+j*(W-33)/34,y=fold(x)+3+r*6;
   oval(x,y,4.6,3.5,rgb(cmix([207,132,129],[177,75,74],i)));oval(x+1,y,.9,1.3,'#8b5351')
  }
  for(let j=0;j<Math.floor(i*48);j++){
   const x=x0+8+j*67%(W-38),y=top+18+j*37%(H-top-40);
   oval(x,y,3.1,3.1,'#c6676290');oval(x,y,1.2,1.2,'#8d4647')
  }
  mx.restore();mx.lineWidth=1.5;mx.strokeStyle=rgb(cmix([197,133,130],[171,69,69],i));mx.beginPath();mx.moveTo(x0,fold(x0));for(let x=x0;x<=x1;x+=3)mx.lineTo(x,fold(x));mx.stroke();
  for(let j=0;j<Math.floor(i*19)+4;j++){const x=x0+8+j*61%(W-36),t=(now/2500+j*.21)%1,y=15+t*Math.max(8,fold(x)-22);oval(x,y,1.7,1.7,j<Math.floor(i*19)?'#c36d62af':'#83b8b2a0')}
  txt('SYNOVIAL CAVITY',17,18);txt('VASCULAR SUBLINING',17,H-19)
 }
}
function viewset(v){
 tissue=v;root.querySelectorAll('[data-tissue]').forEach(e=>{const on=e.dataset.tissue===v;e.setAttribute('aria-pressed',String(on));e.classList.toggle('selected',on)});
 label('ms4-tissuehead',v==='cart'?'分层软骨组织':'滑膜组织与血管');drawMicro(performance.now())
}
function drawStatus(now){
 const s=local(),level=load<.34?0:load<.66?1:2,c=colors[level];
 let title='健康关节 · 稳态',detail='轻按软骨，查看力学响应；持续按压及反复过载可引发累积性退变。',col='var(--viz-text)';
 if(active){title=['生理刺激','负荷适应',s.d>.83?'重度机械过载 · 软骨缺损':s.d>.5?'机械过载 · 进行性退变':'机械过载 · 损伤累积'][level];detail=['短暂压缩与液体交换，卸载后组织逐步回弹。','局部软骨可逆性形变，细胞和基质承受机械负荷。','异常负荷累积局部软骨损伤；随后炎症响应与滑膜改变逐步发展。'][level];if(level===2&&s.d>.83)detail='持续过载已造成明显的模拟软骨缺损、细胞大量死亡及局部骨面暴露；滑膜和软骨下骨反应随后持续发展。';col=c}
 else if(s.i>.53){title='慢性滑膜炎与退变';detail='反复损伤使滑膜炎症持续累积，示意滑膜增厚、血管增生及关节积液，同时伴随软骨和骨组织退变。';col=colors[2]}
 else if(s.d>.12){title='累积性局部损伤';detail='卸载后变形逐步恢复，但结构损伤保留，滑膜炎症及软骨下骨重塑逐渐发展。';col=colors[2]}
 else if(ever){title='卸载 · 回弹';detail='解除负荷后组织回弹，液体重新分布；已有慢性损伤和炎症不会因轻按而立即消失。';col=colors[0]}
 label('ms4-state',title);q('ms4-state').style.color=col;label('ms4-detail',detail);label('ms4-site',tissue==='syn'?(side===0?'图左侧滑膜':'图右侧滑膜'):ever?names[selected]:'选择软骨或观察滑膜');
 label('ms4-load',Math.round(load*100)+'%');
 const duration=active?Math.max(0,now-hold):lastHold;
 label('ms4-holdtime',(duration/1000).toFixed(1)+' s');label('ms4-peak',Math.round(peak*100)+'%');
 const survive=clamp(1-Math.pow(s.d,.87)*.97);
 label('ms4-survival',String(Math.round(survive*100)));q('ms4-survivalbar').style.width=survive*100+'%';q('ms4-loadbar').style.width=load*100+'%';q('ms4-loadbar').style.background=c;
 label('ms4-integrity',String(Math.round((1-s.d)*100)));q('ms4-intbar').style.width=(1-s.d)*100+'%';
 const levels=v=>v<.10?'低':v<.35?'轻度':v<.65?'中度':'明显';
 label('ms4-infl',levels(s.i));q('ms4-inbar').style.width=s.i*100+'%';
 label('ms4-eff',s.fluid<.06?'未见':s.fluid<.28?'轻微':s.fluid<.55?'增多':'明显');q('ms4-effbar').style.width=s.fluid*100+'%';
 label('ms4-bone',s.b<.06?'未见':s.b<.28?'早期':s.b<.58?'累积':'明显');q('ms4-bbar').style.width=s.b*100+'%';
 label('ms4-tissuecaption',tissue==='cart'?(s.d>.8?'软骨大面积变薄与局部缺损，存活细胞明显减少，可见细胞碎片和骨面暴露。':s.d>.14?'局部基质裂隙、软骨细胞应激与软骨下骨板增厚。':'表层水平胶原、过渡层网状基质与深层垂直排列。'):(s.i>.18?'炎症性内层增厚、血管丰富及免疫细胞聚集（示意）。':'正常滑膜内层、富含血管的滑膜下组织与滑液。'));
 root.querySelectorAll('.ms4-step').forEach((e,j)=>{const on=[ever,ever&&(active||now<pulse||s.d>.05),s.d>.08,s.i>.15||s.b>.10][j];e.style.borderColor=on?(j<2?colors[0]:colors[2]):'var(--viz-border)';e.style.opacity=on?'1':'.57'})
}
function draw(now){drawJoint(now);drawMicro(now);drawStatus(now)}
const plan=[{ms:350,on:true},{ms:900,on:false},{ms:1500,on:true},{ms:850,on:false},{ms:5500,on:true},{ms:950,on:false},{ms:5500,on:true},{ms:1000,on:false},{ms:5500,on:true},{ms:7500,on:false}];
function start(now,c,t,value=null){active=true;ever=true;selected=c;side=c%2;pos=t;hold=now;fixed=value;load=value===null?.16:value;peak=load;episode=0;pulse=now+1300;q('ms4-zone').value=String(c);lastHold=0;visual=Math.max(visual,.075);draw(now);run()}
function release(now){if(!active)return;pressedPointer=null;lastHold=Math.max(0,now-hold);active=false;fixed=null;load=0;until=now+7500;pulse=now+1200;run()}
function tick(now){
 const dt=last?Math.min(.12,(now-last)/1000):.016;last=now;
 if(demo){
  let elapsed=now-demoStart,acc=0,p=-1;for(let j=0;j<plan.length;j++){if(elapsed<acc+plan[j].ms){p=j;break}acc+=plan[j].ms}
  if(p<0){demo=false;release(now);until=now+1500;label('ms4-demo','播放完整过程')}
  else if(p!==phase){phase=p;if(plan[p].on)start(now,0,.60);else{release(now)}}
 }
 if(active){load=fixed===null?clamp(.16+(now-hold)*.00028):fixed;peak=Math.max(peak,load);pulse=now+1200;if(!demo&&now-hold>10000)release(now)}
 visual=mix(visual,active?load:0,Math.min(1,dt*(active?9:4.5)));update(dt);
 if(now-lastDraw>=32||!lastDraw){draw(now);lastDraw=now}
 if(active||demo||now<until||visual>.008)frame=requestAnimationFrame(tick);else{frame=0;running=false;last=0;draw(now)}
}
function run(){if(!running){running=true;last=0;frame=requestAnimationFrame(tick)}}
function pick(e,z){
 const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const mat=svg.getScreenCTM(),p=mat?pt.matrixTransform(mat.inverse()):{x:0,y:0};
 let best=Infinity,t=.5;for(let j=0;j<=100;j++){const a=point(z,j/100),d=Math.pow(p.x-a[0],2)+Math.pow(p.y-a[1],2);if(d<best){best=d;t=j/100}}return t
}
function endPointerLoad(event) {
  if (event.pointerId === pressedPointer) release(performance.now());
}
targets.forEach((target, zone) => {
  target.addEventListener('pointerdown', event => {
    if (demo || active || event.button !== 0) return;
    event.preventDefault();
    pressedPointer = event.pointerId;
    start(performance.now(), zone, pick(event, zone));
    try { target.setPointerCapture(event.pointerId); } catch { /* The window listeners still release the load. */ }
  });
  target.addEventListener('lostpointercapture', endPointerLoad);
});
window.addEventListener('pointerup', endPointerLoad);
window.addEventListener('pointercancel', endPointerLoad);
svg.addEventListener('contextmenu',e=>{if(active||e.target.classList&&e.target.classList.contains('ms4-hit'))e.preventDefault()});
root.querySelectorAll('[data-tissue]').forEach(e=>e.addEventListener('click',()=>{viewset(e.dataset.tissue);draw(performance.now())}));
root.querySelectorAll('[data-syn]').forEach(e=>e.addEventListener('click',()=>{if(active||demo)return;side=Number(e.dataset.syn);if(selected%2!==side)selected=side;viewset('syn');draw(performance.now())}));
root.querySelectorAll('[data-load]').forEach(e=>e.addEventListener('click',()=>{if(active||demo)return;const f=Number(e.dataset.load);start(performance.now(),Number(q('ms4-zone').value),.60,f);clearTimeout(timer);timer=setTimeout(()=>release(performance.now()),f>.66?2200:450)}));
function reset(){clearTimeout(timer);cancelAnimationFrame(frame);frame=0;active=ever=demo=running=false;fixed=pressedPointer=null;last=lastDraw=until=pulse=load=peak=visual=episode=lastHold=0;selected=side=0;pos=.58;phase=-1;state.forEach(row=>row.forEach(s=>{s.d=s.b=0}));membrane.forEach(s=>{s.i=s.fluid=0});q('ms4-zone').value='0';label('ms4-demo','播放完整过程');viewset('cart');draw(performance.now())}
q('ms4-reset').addEventListener('click',reset);
q('ms4-demo').addEventListener('click',()=>{if(demo){demo=false;release(performance.now());label('ms4-demo','播放完整过程')}else{const preferred=tissue;reset();viewset(preferred);demo=true;demoStart=performance.now();phase=-1;label('ms4-demo','停止演示');run()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){demo=false;release(performance.now());cancelAnimationFrame(frame);clearTimeout(timer);frame=0;running=false;last=0;label('ms4-demo','播放完整过程')}else if(ever)run()});
reset();
})();

(() => {
  const root = document.documentElement;
  const validTheme = theme => theme === 'dark' || theme === 'light';
  try {
    const savedTheme = localStorage.getItem('pref-theme');
    if (validTheme(savedTheme)) root.dataset.theme = savedTheme;
  } catch { /* The system preference still applies if storage is unavailable. */ }

  if (window.parent === window || location.origin === 'null') return;
  const main = document.querySelector('main');
  let lastHeight = 0;

  function reportHeight(force = false) {
    const height = Math.ceil(main.getBoundingClientRect().height);
    if (height <= 0 || (!force && height === lastHeight)) return;
    lastHeight = height;
    window.parent.postMessage({ type: 'bjmr:mechanosensing-height', height }, location.origin);
  }

  window.addEventListener('message', event => {
    if (event.source !== window.parent || event.origin !== location.origin ||
        event.data?.type !== 'bjmr:mechanosensing-theme' || !validTheme(event.data.theme)) return;
    root.dataset.theme = event.data.theme;
    reportHeight(true);
  });
  if ('ResizeObserver' in window) new ResizeObserver(() => reportHeight()).observe(main);
  else window.addEventListener('resize', () => reportHeight());
  document.fonts?.ready.then(() => reportHeight());
  reportHeight();
})();

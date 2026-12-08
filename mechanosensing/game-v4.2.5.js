(function(){
const root=document.getElementById('ms4');if(!root||root.dataset.ready)return;root.dataset.ready='1';
const q=id=>root.querySelector('#'+id),svg=q('ms4-joint'),canvas=q('ms4-tissue'),mx=canvas.getContext('2d'),NS='http://www.w3.org/2000/svg';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,N=9,TAU=Math.PI*2;
const colors=['#367f6d','#b78b40','#b85551'];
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
let parentVisible = true;
let suspendedAt = null;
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
const cartilage=[],plate=[],lesions=[],targets=[],highlights=[];
for(let i=0;i<4;i++){
 const a=el('path',{fill:i<2?'url(#ms4-cartgrad)':'url(#ms42-carttib)',stroke:'#559584','stroke-width':'.75'});q('ms4-cartilage').append(a);cartilage.push(a);const gleam=el('path',{fill:'none',stroke:'#e9f7ed','stroke-width':'.85',opacity:'.7','stroke-linecap':'round'});q('ms42-cart-highlight').append(gleam);highlights.push(gleam);
 const b=el('path',{stroke:'#a69d85','stroke-width':'2','stroke-linecap':'round',fill:'none',opacity:'.35'});q('ms4-plates').append(b);plate.push(b);
 const g=el('g');q('ms4-lesions').append(g);lesions.push(g);
 const h=el('path',{class:'ms4-hit','data-zone':i});q('ms4-hits').append(h);targets.push(h);
}
// Fine irregular trabecular network; deterministic and clipped inside the bone.
// Organic marrow spaces in the cancellous bone, following flared epiphyseal regions.
// Seeded texture is static; the separately modeled subchondral plate remains dynamic.
const trab=q('ms4-trabecular');
if(trab){
 let seed=418217;const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647};
 const pathPore=(cx,cy,rx,ry,angle)=>{
  const pts=[];for(let j=0;j<7;j++){const a=j*TAU/7+(rnd()-.5)*.20,r=.76+rnd()*.43,x=Math.cos(a)*rx*r,y=Math.sin(a)*ry*r;pts.push([cx+x*Math.cos(angle)-y*Math.sin(angle),cy+x*Math.sin(angle)+y*Math.cos(angle)])}
  let d='M'+[(pts[6][0]+pts[0][0])/2,(pts[6][1]+pts[0][1])/2].map(x=>x.toFixed(2)).join(' ');
  for(let j=0;j<7;j++){let a=pts[j],b=pts[(j+1)%7];d+='Q'+a.map(x=>x.toFixed(2)).join(' ')+' '+[(a[0]+b[0])/2,(a[1]+b[1])/2].map(x=>x.toFixed(2)).join(' ')}
  return d+'Z';
 };
 // Draw smaller peripheral pores and larger cancellous spaces in the central epiphysis.
 for(const box of [[105,105,180,100],[110,240,171,102]]){
  const [x0,y0,w,h]=box;
  for(let r=0;r<12;r++)for(let c=0;c<21;c++){
   if(rnd()<.10)continue;
   const x=x0+(c+.5)*w/21+(rnd()-.5)*6,y=y0+(r+.5)*h/12+(rnd()-.5)*6;
   const central=1-Math.min(1,Math.abs(x-195)/85),rx=(2.4+rnd()*2.7)*(1+central*.12),ry=(2.4+rnd()*4.3),ang=(rnd()-.5)*1.1+(x-195)/230;
   trab.append(el('path',{d:pathPore(x,y,rx,ry,ang),fill:'url(#ms42-pore)',stroke:'#f5e6cb','stroke-width':.35+rnd()*.42,opacity:.48+rnd()*.47}));
  }
 }
 // A few fine oblique bone trabeculae create transitions near the medulla without a repeated grid.
 for(let j=0;j<23;j++){
  const y=102+(j%6)*6,x=146+(j*19)%101;trab.append(el('path',{d:'M'+x+' '+(y-18)+' Q'+(x-9+((j%3)*8))+' '+y+' '+(x-14+((j%4)*10))+' '+(y+14),stroke:'#f3e5cb','stroke-width':.55+rnd()*.65,fill:'none',opacity:.38}));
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
 attr(highlights[c],'d',sections.map(s=>path(s.b)).join(' '));
 attr(cartilage[c],'d',sections.map(s=>path(s.a)+' '+path(s.b.slice().reverse()).replace(/^M/,'L')+'Z').join(' '));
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
 const base=[232,174,169],hot=[180,79,78],villi=q('ms42-villi');
 villi.replaceChildren();
 const smooth=(pts,move)=>{let d=(move?'M':'L')+pts[0].join(' ');for(let j=1;j<pts.length-1;j++){const a=pts[j],b=pts[j+1];d+=' Q'+a.join(' ')+' '+[(a[0]+b[0])/2,(a[1]+b[1])/2].join(' ')}return d+' L'+pts[pts.length-1].join(' ')};
 for(let z=0;z<2;z++){
  const s=membrane[z],flip=z===0?1:-1,line=q('ms4-syn'+z),vessels=q('ms4-vessels'+z),fluid=q('ms4-fluid'+z);
  const x=p=>195+flip*(p-195),p=[[103,143],[96,151],[91,157],[87,165],[85,175],[84,184],[83,194],[82.7,205],[84,215],[86,226],[88.5,236],[91,248],[98,265]];
  const outer=p.map(a=>[x(a[0]-1.8-s.fluid*4.5),a[1]]);
  const inner=p.map((a,j)=>[x(a[0]+1.8+(1.6+6.3*s.i+3.3*s.i*Math.sin(j*2.11))*Math.sin(Math.PI*j/(p.length-1))),a[1]]);
  attr(line,'d',smooth(outer,true)+smooth(inner.reverse(),false)+' Z');
  attr(line,'fill',rgb(cmix(base,hot,s.i)));attr(line,'stroke',rgb(cmix([196,128,125],[151,62,59],s.i)));attr(line,'stroke-width',.65+s.i*.45);attr(line,'opacity',.80+s.i*.18);
  // Distension of the lateral recess follows the cumulative synovial response.
  const bulge=s.fluid*5.5;const f='M'+x(106)+' 143 Q'+x(78-bulge)+' 153 '+x(78-bulge)+' 181 Q'+x(71-bulge)+' 209 '+x(84-bulge)+' 240 Q'+x(87-bulge)+' 257 '+x(98)+' 265 L'+x(123)+' 243 L'+x(114)+' 204 L'+x(126)+' 171Z';
  attr(fluid,'d',f);attr(fluid,'opacity',.12+s.fluid*.55);attr(vessels,'opacity',.18+s.i*.70);
  // Irregular, localized villous projections rather than a uniformly thick red stripe.
  if(s.i>.21){
   for(let j=0;j<6;j++){
    const amount=clamp((s.i-.21)*1.55),y=169+j*14.4,cx=x(89+(j%3)*1.2),len=(1.8+(j*13%6))*amount;
    const f1=x(91+len*.65),tip=x(93+len*.94);villi.append(el('path',{d:'M'+cx+' '+(y-3.5)+' C'+f1+' '+(y-5.5)+' '+tip+' '+(y-5)+' '+tip+' '+(y-1.5)+' C'+tip+' '+(y+1.5)+' '+f1+' '+(y+4)+' '+cx+' '+(y+3.7)+'Z',fill:rgb(cmix(base,hot,s.i*.83)),stroke:'#a65d57','stroke-width':.5,opacity:.44+amount*.36}))
   }
  }
 }
}
// In the late-stage accelerated model, small marginal bony protrusions represent possible osteophytes.
function drawMarginalBone(){
 const g=q('ms42-osteophytes');g.replaceChildren();
 for(let z=0;z<2;z++){
  const b=Math.max(...state[z].map(s=>s.b),...state[z+2].map(s=>s.b)),severity=clamp((b-.54)/.46);
  if(severity<=0)continue;
  const x=p=>z===0?p:390-p,extent=severity*9;
  const d='M'+x(101)+' 240 Q'+x(96-extent)+' '+(237-severity*5)+' '+x(99-extent)+' '+(244+severity*3)+' Q'+x(99)+' 249 '+x(106)+' 248Z';
  g.append(el('path',{d,fill:'url(#ms4-bonegrad)',stroke:'#ac8c70','stroke-width':.7,opacity:.94}));
  const upper='M'+x(103)+' 175 Q'+x(97-extent*.70)+' '+(174-severity*4)+' '+x(97-extent*.35)+' '+(181+severity*2)+' Q'+x(104)+' 185 '+x(109)+' 185Z';
  g.append(el('path',{d:upper,fill:'url(#ms4-bonegrad)',stroke:'#ac8c70','stroke-width':.55,opacity:.75}));
 }
}
function drawJoint(now){
 for(let c=0;c<4;c++)drawCartilage(c);
 drawMembrane();drawMarginalBone();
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
 const s=local(),d=clamp(s.d),b=clamp(s.b),inflammation=clamp(s.i),fluid=clamp(s.fluid);
 const W=540,H=300,L=13,R=W-13,B=H-12;
 let seed=21931;
 const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
 const range=(lo,hi)=>lo+(hi-lo)*random();
 const rgba=(r,g,b,a)=>'rgba('+r+','+g+','+b+','+a+')';
 function oval(x,y,rx,ry,color,angle=0,stroke=null,width=.7){
  if(rx<=0||ry<=0)return;
  mx.beginPath();mx.ellipse(x,y,rx,ry,angle,0,TAU);mx.fillStyle=color;mx.fill();
  if(stroke){mx.strokeStyle=stroke;mx.lineWidth=width;mx.stroke()}
 }
 function line(color,width,draw){mx.beginPath();draw();mx.strokeStyle=color;mx.lineWidth=width;mx.lineCap='round';mx.lineJoin='round';mx.stroke()}
 const labelSize=window.innerWidth<=420?19:16;
 const contrastPaper='rgba(249,252,248,.66)', changePaper='rgba(253,255,253,.87)';
 function annotate(text,x,y,color='#355c50',align='left',paper){
  mx.save();
  mx.font='500 '+labelSize+'px system-ui,sans-serif';
  mx.textAlign=align;
  if(paper){
   const width=mx.measureText(text).width;
   const left=x-width*({left:0,center:.5,right:1}[align]);
   mx.fillStyle=paper;
   mx.fillRect(left-4,y-labelSize+1,width+8,labelSize+3);
  }
  mx.fillStyle=color;
  mx.fillText(text,x,y);
  mx.restore()
 }
 function topPath(f,lower=B){mx.beginPath();mx.moveTo(L,f(L));for(let x=L+2;x<R;x+=2)mx.lineTo(x,f(x));mx.lineTo(R,f(R));mx.lineTo(R,lower);mx.lineTo(L,lower);mx.closePath()}
 function between(upper,lower){
  mx.beginPath();mx.moveTo(L,upper(L));for(let x=L+2;x<R;x+=2)mx.lineTo(x,upper(x));mx.lineTo(R,upper(R));
  mx.lineTo(R,lower(R));for(let x=R-2;x>L;x-=2)mx.lineTo(x,lower(x));mx.lineTo(L,lower(L));mx.closePath()
 }
 function bath(){
  const g=mx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#f3faf9');g.addColorStop(.45,'#e9f5f3');g.addColorStop(1,'#dbece8');
  mx.fillStyle=g;mx.fillRect(0,0,W,H);
  for(let j=0;j<24;j++){
   const x=range(20,R-10),y=range(17,H-20),a=.035+random()*.06;
   oval(x,y,range(2,7),range(1,3),rgba(137,183,174,a),range(-.7,.7));
  }
 }
 function brush(x,y,len,amp,angle,color,width){
  mx.save();mx.translate(x,y);mx.rotate(angle);line(color,width,()=>{mx.moveTo(0,0);mx.bezierCurveTo(len*.23,amp,len*.56,-amp*.8,len,amp*.19)});mx.restore()
 }
 mx.save();
 mx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
 mx.clearRect(0,0,W,H);bath();
 if(tissue==='cart'){
  const compression=visual*.25;
  const interfaceY=224, boneY=239;
  const healthyTop=45+compression*72*(1-d);
  const globalTop=Math.min(interfaceY-13,healthyTop+Math.pow(d,1.18)*164);
  const defect=clamp((d-.57)/.31),defectHalf=30+defect*125,center=W*.52;
  const wav=(x)=>Math.sin(x*.087)*1.8+Math.sin(x*.035+1.1)*2.3+Math.sin(x*.34+.5)*1.2;
  function exposed(x){return d>.80&&Math.abs(x-center)<Math.pow(clamp((d-.80)/.20),.75)*defectHalf*.73}
  function surface(x){
   if(exposed(x))return interfaceY;
   let weight=Math.exp(-Math.pow((x-center)/defectHalf,2));
   let v=globalTop+(interfaceY-globalTop)*defect*.90*weight;
   return Math.min(interfaceY-2,v+d*wav(x));
  }
  function depthY(x,u){const y=surface(x);return y+(interfaceY-y)*u}
  // Trabecular marrow: organic rounded spaces within a denser plate immediately under the calcified interface.
  const marrow=mx.createLinearGradient(0,boneY,0,H);
  marrow.addColorStop(0,'#b4a58b');marrow.addColorStop(.3,'#dec8aa');marrow.addColorStop(1,'#e9dbc5');
  mx.fillStyle=marrow;mx.fillRect(L,boneY,R-L,B-boneY);
  mx.save();mx.beginPath();mx.rect(L,boneY,R-L,B-boneY);mx.clip();
  for(let j=0;j<36;j++){
   const x=range(L-8,R+5),y=range(boneY+14,B+5),rx=range(4,14)*(1-b*.25),ry=range(3,9)*(1-b*.32),a=range(-.55,.55);
   oval(x,y,rx+3,ry+3,'#b5a184',a);
   oval(x,y,rx,ry,'#d8b58b',a,'#a18a6e',.7);
   oval(x+rx*.07,y-ry*.1,rx*.6,ry*.48,'#edd5ae',a);
  }
  for(let j=0;j<46;j++){
   const x=range(L,R),y=range(boneY+10,B);
   brush(x,y,range(8,17),range(2,5),range(-1.7,1.7),rgba(249,231,194,.5),range(.7,1.5));
  }
  mx.restore();
  const plateDepth=5+b*18;
  const plateG=mx.createLinearGradient(0,boneY,0,boneY+plateDepth);plateG.addColorStop(0,rgb(cmix([183,172,144],[131,105,77],b)));plateG.addColorStop(1,rgb(cmix([205,192,166],[168,137,105],b)));
  mx.fillStyle=plateG;mx.fillRect(L,boneY,R-L,plateDepth);
  line('#a89677',1.1,()=>{mx.moveTo(L,boneY);mx.lineTo(R,boneY)});
  // Calcified cartilage follows the surviving uncalcified articular cartilage. A true full-thickness erosion opens onto bone.
  let bands=[],seg=[];
  for(let x=L;x<=R;x+=2){if(exposed(x)){if(seg.length>1)bands.push(seg);seg=[]}else seg.push(x)}
  if(seg.length>1)bands.push(seg);
  for(const xs of bands){
   let a=xs[0],z=xs[xs.length-1];
   mx.beginPath();mx.moveTo(a,interfaceY);for(const x of xs)mx.lineTo(x,interfaceY+Math.sin(x*.065)*1.2);
   mx.lineTo(z,boneY);mx.lineTo(a,boneY);mx.closePath();
   const c=mx.createLinearGradient(0,interfaceY,0,boneY);c.addColorStop(0,'#95aa91');c.addColorStop(1,'#d5c3a5');mx.fillStyle=c;mx.fill();
   line('#7f8e76',1.2,()=>{mx.moveTo(a,interfaceY+Math.sin(a*.065)*1.2);for(const x of xs)mx.lineTo(x,interfaceY+Math.sin(x*.065)*1.2)});
   for(let j=0;j<11;j++){
    const x=range(a,z),y=range(interfaceY+3,boneY-3);
    oval(x,y,range(1.3,2.5),range(1,1.8),'#8ca087',range(-.7,.7),'#708f79',.35);
   }
  }
  // Visible uncalcified cartilage, drawn as three depth-dependent layers, with the superficial surface smoothed by unloading.
  const lower=x=>interfaceY;
  between(surface,lower);
  const matrix=mx.createLinearGradient(0,44,0,interfaceY);
  matrix.addColorStop(0,rgb(cmix([212,233,222],[221,195,167],d*.55)));
  matrix.addColorStop(.28,rgb(cmix([169,212,197],[192,179,137],d*.48)));
  matrix.addColorStop(.68,rgb(cmix([128,183,164],[167,163,121],d*.50)));
  matrix.addColorStop(1,rgb(cmix([92,152,135],[143,137,99],d*.55)));
  mx.fillStyle=matrix;mx.fill();
  mx.save();between(surface,lower);mx.clip();
  // A delicate brighter superficial layer and loose mesh in the middle; deep fibers align toward the bone.
  for(const [lo,hi,col] of [[0,.14,'rgba(243,250,237,.34)'],[.14,.47,'rgba(196,226,198,.15)'],[.47,1,'rgba(72,136,113,.10)']]){
   between(x=>depthY(x,lo),x=>depthY(x,hi));mx.fillStyle=col;mx.fill()
  }
  for(let j=0;j<260;j++){
   const x=range(L-6,R+6),u=random(),y=depthY(x,u),alive=random()>.75*Math.pow(d,1.03);
   if(!alive&&d>.38)continue;
   const angle=u<.16?range(-.15,.15):u>.57?range(1.33,1.8):range(-1.2,1.35);
   const len=u<.16?range(20,43):u>.57?range(12,36):range(10,25);
   brush(x,y,len,range(.6,3.1),angle,alive?rgba(242,251,224,range(.22,.52)):rgba(148,112,78,.23),range(.35,.95));
  }
  // Fine territories around chondrocytes: superficial flattened, middle rounded, deep short columns.
  let cells=[];
  for(let j=0;j<18;j++)cells.push([L+12+j*(R-L-24)/17+range(-3,3),range(.055,.13),'flat',range(-.16,.16)]);
  for(let j=0;j<28;j++)cells.push([L+10+(j%14)*(R-L-20)/13+range(-11,11),.22+Math.floor(j/14)*.18+range(-.065,.070),'round',range(-.7,.7)]);
  for(let j=0;j<11;j++){
   const x=L+18+j*(R-L-36)/10+range(-5,5);
   for(let k=0;k<3;k++)cells.push([x+range(-2.7,2.7),.60+k*.125+range(-.025,.025),'deep',range(-.18,.18)])
  }
  for(const cell of cells){
   const [x,u,zone,ang]=cell,th=interfaceY-surface(x);
   const rank=random(),dead=rank<Math.pow(d,.87)*.97,stress=!dead&&rank<Math.min(1,Math.pow(d,.87)*.97+.20*d);
   if(th<11||exposed(x)||u*th<3||(1-u)*th<3)continue;
   const y=depthY(x,u),scale=Math.max(.25,Math.min(1.1,th/115));
   const size=range(.84,1.13),rx=(zone==='flat'?8.7:zone==='deep'?5.7:6.7)*scale*size,ry=(zone==='flat'?3.15:zone==='deep'?7.1:5.9)*scale*size;
   mx.save();mx.translate(x,y);mx.rotate(ang);mx.scale(1+compression*.58,1-compression*.82);
   oval(0,0,rx+2,ry+2,stress?'#9a725d39':'#497f6b35',0,'#e6f1d9ad',.48);
   oval(0,0,rx+.7,ry+.7,dead?'#d2b59a8f':'#b3d0a7',0,dead?'#8c886b':'#6c9b7c',.55);
   if(dead){
    oval(0,0,rx*.79,ry*.74,'#dfdbba6b');
    if(rank>.18||d<.6){oval(-rx*.22,-ry*.17,Math.max(.8,rx*.23),Math.max(.6,ry*.22),'#92726e',-.4);oval(rx*.31,ry*.2,rx*.12,ry*.14,'#b17666')}
   }else{
    oval(0,0,rx*.84,ry*.78,stress?'#cea68d':'#dbe7bd',0,stress?'#af876c':'#88a67b',.65);
    oval(rx*.1,0,rx*.31,ry*.32,stress?'#815e55':'#416f68',-.16);
    oval(rx*.18,-ry*.10,Math.max(.55,rx*.105),Math.max(.48,ry*.105),stress?'#e0ac8a':'#a6c6a3');
    if(zone==='deep')line('#eff2ce',.55,()=>{mx.moveTo(-rx*.7,-ry*.20);mx.quadraticCurveTo(-rx*.8,ry*.16,-rx*.3,ry*.53)})
   }
   mx.restore();
  }
  // Fluid motion and soluble mediator particles; stable cell geometry, only fluid exchange moves.
  for(let j=0;j<25;j++){
   const x=L+9+(j*73)%(R-L-18),u=(now/2200+j*.137)%1,th=interfaceY-surface(x);
   if(th<12)continue;
   const y=surface(x)+(active?(1-u):u)*th*.83,hot=j<Math.floor(inflammation*10);
   oval(x+Math.sin(u*TAU+j)*2.1,y,hot?1.9:1.25,hot?1.9:1.25,hot?'#b86d5d90':ever&&(active||now<pulse)?'#f8fff1d9':'#f2f9e85c');
  }
  // Fibrillation and progressive crack branches, confined to remaining cartilage.
  if(d>.08){
   for(let j=0;j<Math.ceil(d*9);j++){
    const x=L+28+j*(R-L-56)/Math.max(1,Math.ceil(d*9)-1)+range(-12,12),y=surface(x),th=interfaceY-y;
    if(th<5)continue;const dep=Math.min(th-1,5+Math.pow(d,1.3)*103)*range(.55,1.05),bend=range(-8,6),a=x+bend;
    line(rgba(113,82,62,.82),.55+d*2.1,()=>{mx.moveTo(x,y);mx.lineTo(a,y+dep*.25);mx.lineTo(a+range(-4,6),y+dep*.59);mx.lineTo(a-2,y+dep)});
    if(d>.40)line(rgba(133,96,69,.69),.55+d*.9,()=>{mx.moveTo(a,y+dep*.39);mx.lineTo(a+range(5,12),y+dep*.7);mx.lineTo(a+range(9,16),y+dep*.78)})
   }
  }
  mx.restore();
  // Draw the joint-facing boundary in individual surviving sections; the defect reveals a realistic uneven raw bone surface.
  for(const xs of bands){
   line(d>.18?'#70927e':'#689581',d>.55?1.35:1.2,()=>{mx.moveTo(xs[0],surface(xs[0]));for(const x of xs)mx.lineTo(x,surface(x))});
   if(d<.34)line('#e0f4e1b5',1.1,()=>{mx.moveTo(xs[0],surface(xs[0])+1.7);for(const x of xs)mx.lineTo(x,surface(x)+1.7)});
  }
  if(d>.80){
   let left=null,right=null;
   for(let x=L;x<=R;x++){if(exposed(x)){if(left===null)left=x;right=x}}
   if(left!==null&&right!==null){
    // Full-thickness denudation: remove the calcified band too, leaving a recessed exposed bone interface.
    let raw=mx.createLinearGradient(0,interfaceY,0,boneY);raw.addColorStop(0,'#c4b18e');raw.addColorStop(1,'#a78e6b');
    mx.fillStyle=raw;mx.beginPath();mx.moveTo(left,interfaceY+4);mx.lineTo(right,interfaceY+4);for(let x=right;x>=left;x-=2)mx.lineTo(x,boneY-1-Math.sin(x*.19)*1.3);mx.closePath();mx.fill();
    mx.fillStyle='#e7f1ec';mx.fillRect(left,interfaceY-1,right-left,5);
    line('#9c8262',1.1,()=>{mx.moveTo(left,boneY-2);for(let x=left+2;x<=right;x+=2)mx.lineTo(x,boneY-2-Math.sin(x*.19)*1.3)});
   }
  }
  annotate('滑液',20,23,'#48746a');
  if(d<.51){
   for(const [layer,depth] of [['表层',.075],['过渡层',.35],['深层',.72]]){
    const y=depthY(R-5,depth);
    line('#648a7b75',.7,()=>{mx.moveTo(R-87,y);mx.lineTo(R-9,y)});
    annotate(layer,R-11,y-3,'#355c50','right',contrastPaper);
   }
   annotate('潮线',R-9,interfaceY-3,'#566f5f','right',contrastPaper);
   const calcifiedX=R-93,calcifiedY=(interfaceY+boneY)/2;
   line('#9b84669c',.8,()=>{mx.moveTo(calcifiedX,calcifiedY);mx.lineTo(R-80,250);mx.lineTo(R-74,250)});
   oval(calcifiedX,calcifiedY,1.5,1.5,'#806d50');
   annotate('钙化软骨',R-70,255,'#6c5944','left',contrastPaper);
  }
  else if(d>.80){
   line('#9b846699',.8,()=>{mx.moveTo(center,interfaceY-44);mx.lineTo(center,boneY-8)});
   oval(center,boneY-8,1.6,1.6,'#9b8466');
   annotate('全层缺损',center,interfaceY-51,'#855f46','center',changePaper);
  }
  annotate('软骨下骨',20,H-12,'#6c5944','left',contrastPaper);
 }else{
  // Folded intima and loose, richly vascular sublining; no basement membrane is implied.
  const i=inflammation,base=92-17*i,bot=H-12;
  const villi=[[60,19,17],[122,23,23],[205,23,21],[279,38,24],[363,21,18],[440,36,22],[497,19,13]];
  function fold(x){
   let y=base+4*Math.sin(x*.032+.7)+2.2*Math.sin(x*.076);
   for(const [center,height,width] of villi)y-=Math.exp(-Math.pow((x-center)/width,2))*height*(.16+i*.92);
   return y
  }
  function intimaDepth(x){return 7+23*i*(.62+.22*Math.sin(x*.049+.4)+.16*Math.cos(x*.103))}
  const sub=x=>fold(x)+intimaDepth(x);
  const synG=mx.createLinearGradient(0,base-33,0,bot);
  synG.addColorStop(0,rgb(cmix([233,198,183],[211,134,133],i)));
  synG.addColorStop(.42,rgb(cmix([240,214,194],[222,169,151],i*.84)));
  synG.addColorStop(1,'#eadac5');
  topPath(fold,bot);mx.fillStyle=synG;mx.fill();
  mx.save();topPath(fold,bot);mx.clip();
  // Loose collagen matrix, interspersed with spindle-like stromal cells and adipose tissue in the deeper sublining.
  for(let j=0;j<185;j++){
   const x=range(L-6,R),y=range(base-6,bot),a=range(-.7,.7),len=range(9,33);
   if(y<sub(x)+2)continue;
   brush(x,y,len,range(1,4),a,rgba(251,230,212,range(.26,.58)),range(.4,1.35))
  }
  for(let j=0;j<44;j++){
   const x=range(L+6,R-6),y=range(base+15,bot-8);
   if(y<sub(x)+7)continue;
   const a=range(-.9,.9),rx=range(2.5,5.9);
   oval(x,y,rx+2,.97+random()*1.1,'#d5a99a7a',a);
   oval(x,y,rx*.67,range(.65,1.36),'#985f68',a)
  }
  for(let j=0;j<15;j++){
   const x=range(L+6,R-6),y=range(bot-18,bot+7),r=range(7,15);
   oval(x,y,r+1.5,r*.70+1.5,'#e9c5a3',-.13);
   oval(x,y,r,r*.70,'#f5e5cf',-.13,'#d1b493',.55);
   oval(x+r*.67,y+1.8,1.15,1.7,'#a87a67',.15)
  }
  // Organic, asymmetric vessel paths. Pale inner lumen and spaced erythrocytes make vessels readable rather than repeated Y icons.
  const vessels=[
   [49,245,55,208,85,160,117,144],[143,251,156,209,137,175,160,141],
   [219,256,217,221,248,199,271,168],[335,253,338,212,316,164,343,140],
   [421,261,410,220,438,172,461,137],[495,258,475,224,502,199,502,171],
   [80,206,96,191,106,176,130,178],[242,213,265,218,299,202,307,183],
   [360,211,378,192,399,196,418,178],[441,194,464,186,468,169,486,161]
  ];
  for(let j=0;j<vessels.length;j++){
   if(j>7+Math.floor(i*2))continue;
   let [x0,y0,x1,y1,x2,y2,x3,y3]=vessels[j];let shaft=(j>=6?1.9:3.8)+i*(j>=6?1.5:3.6);
   const ty=-16*i,curve=()=>{mx.moveTo(x0,y0+ty*.18);mx.bezierCurveTo(x1,y1+ty*.4,x2,y2+ty*.7,x3,y3+ty)};
   line(rgba(156,69,77,.57+i*.33),shaft+1.9,curve);
   line(rgba(226,152,141,.90),Math.max(1.2,shaft-1),curve);
   const count=j>=6?3:6;
   for(let k=1;k<=count;k++){
    let t=k/(count+1),v=1-t,x=v*v*v*x0+3*v*v*t*x1+3*v*t*t*x2+t*t*t*x3,y=v*v*v*(y0+ty*.18)+3*v*v*t*(y1+ty*.4)+3*v*t*t*(y2+ty*.7)+t*t*t*(y3+ty);
    oval(x,y,shaft*.24,shaft*.31,'#ac565c',-.3);oval(x-.14,y-.30,shaft*.10,shaft*.13,'#d48680')
   }
  }
  for(const [x,y,w,h,a] of [[109,229,11,6,.4],[196,168,6,4,-.6],[288,247,9,5,-.3],[386,147,7,4,.4],[474,229,7,4,-.5]]){
   let scale=1+i*.85;
   mx.save();mx.translate(x,y-8*i);mx.rotate(a);oval(0,0,w*scale,h*scale,'#b76f71',0,'#9d555d',1);
   oval(0,0,w*scale*.71,h*scale*.65,'#f7d9ce');
   for(let j=0;j<4;j++)oval((j-1.5)*w*.25*scale,Math.sin(j*1.3)*h*.2,w*.17*scale,h*.21*scale,'#ac585f',.24);
   mx.restore()
  }
  // Increasing lymphocyte/macrophage infiltration distributed unevenly in intima and vascular sublining.
  for(let j=0;j<Math.round(7+i*112);j++){
   const anchor=j%3,center=[146,323,436][anchor],x=clamp(center+range(-72,72),L+4,R-4),y=clamp(sub(x)+range(5,96),sub(x)+4,bot-9);
   const r=(j%7===0?range(3.2,4.7):range(2,3)),a=range(-.7,.7);
   oval(x,y,r+1.3,r*.90+1,'#f3c9b5a8',a);
   oval(x,y,r*.70,r*.70,j%7===0?'#765765':'#755060',a);
   oval(x+.56,y-.35,r*.16,r*.16,'#c29aa7')
  }
  // Irregular intimal band and staggered synoviocytes. The lining thickens with inflammation.
  between(fold,sub);mx.fillStyle=rgb(cmix([225,169,161],[196,103,111],i));mx.globalAlpha=.69;mx.fill();mx.globalAlpha=1;
  const rows=Math.floor(2+i*3.5);
  for(let r=0;r<rows;r++){
   for(let j=0;j<45;j++){
    const x=L+5+j*(R-L-10)/44+((r%2)-.5)*6+range(-2,2);if(x<L+2||x>R-2)continue;
    const depth=intimaDepth(x),y=fold(x)+(r+.50)/rows*depth+range(-1.3,1.3),a=Math.atan2(fold(x+2)-fold(x-2),4)+range(-.27,.27),ry=clamp(depth/rows*.50,2,4.3),rx=range(4.1,6.1);
    oval(x,y,rx+1.25,ry+.8,'#f2b7a76d',a);
    oval(x,y,rx,ry,rgb(cmix([207,143,147],[181,88,101],i)),a,'#985f65',.40);
    oval(x+.30,y-.22,rx*.39,ry*.55,'#754f5c',a);
    oval(x+.65,y-.64,.8,.64,'#bc8b9a',a)
   }
  }
  mx.restore();line(rgb(cmix([185,123,124],[157,66,79],i)),1.4,()=>{mx.moveTo(L,fold(L));for(let x=L+2;x<R;x+=2)mx.lineTo(x,fold(x));mx.lineTo(R,fold(R))});
  // Soluble inflammatory mediators in the cavity, not depicted as blood or whole cells leaving vessels.
  for(let j=0;j<Math.round(7+i*35);j++){
   const x=L+9+(j*63)%(R-L-18),v=(now/3200+j*.13)%1,y=16+v*Math.max(3,fold(x)-23);
   oval(x+Math.sin(v*TAU+j)*2.1,y,1.1+i*.75,1.1+i*.75,j<Math.round(i*35)?'#bf74748c':'#91bab0a3')
  }
  const effusion=fluid>.22;
  annotate(effusion?'关节腔积液':'关节腔',20,23,'#48746a','left',effusion?changePaper:undefined);
  const liningX=R-75,liningTop=fold(liningX);
  line('#9959658c',.8,()=>{mx.moveTo(liningX,liningTop-8);mx.lineTo(liningX,liningTop+intimaDepth(liningX)*.45)});
  const thickened=i>.42;
  annotate(thickened?'滑膜内衬增厚':'滑膜内衬',liningX,liningTop-11,'#894a56','center',thickened?changePaper:undefined);
  annotate('滑膜下层',20,H-12,'#754950','left',contrastPaper);
 }
 mx.restore()
}
function viewset(v){
 tissue=v;root.querySelectorAll('[data-tissue]').forEach(e=>{const on=e.dataset.tissue===v;e.setAttribute('aria-pressed',String(on));e.classList.toggle('selected',on)});
 drawMicro(performance.now())
}
function tissueCaption(s){
 if(tissue==='cart'){
  if(s.d>.80)return '软骨全层缺损，软骨下骨暴露。';
  if(s.d>.50)return '软骨变薄，基质裂隙加深，存活细胞减少。';
  if(s.d>.14)return '局部基质出现裂隙，部分软骨细胞受损。';
  if(visual>.12)return '软骨受压变薄，各层仍可辨认。';
  return '可见表层、过渡层、深层及钙化软骨。';
 }
 if(s.fluid>.22)return '滑膜内衬增厚，血管扩张、免疫细胞增多，伴关节积液。';
 if(s.i>.18)return '滑膜内衬增厚，滑膜下血管扩张、免疫细胞增多。';
 return '关节腔下方可见滑膜内衬，滑膜下层富含血管。';
}
function drawStatus(now){
 const s=local(),level=load<.34?0:load<.66?1:2,c=colors[level];
 let title='稳态',col='var(--viz-text)';
 if(active){
  title=level<2?'加载中':s.d>.83?'软骨缺损':s.d>.5?'退变中':'过载';
  col=c;
 }
 else if(s.i>.53){title='慢性退变';col=colors[2]}
 else if(s.d>.12){title='局部损伤';col=colors[2]}
 else if(ever){title='卸载';col=colors[0]}
 label('ms4-state',title);q('ms4-state').style.color=col;
 label('ms4-tissuecaption',tissueCaption(s));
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
}
function draw(now){drawJoint(now);drawMicro(now);drawStatus(now)}
const plan=[{ms:350,on:true},{ms:900,on:false},{ms:1500,on:true},{ms:850,on:false},{ms:5500,on:true},{ms:950,on:false},{ms:5500,on:true},{ms:1000,on:false},{ms:5500,on:true},{ms:7500,on:false}];
function start(now,c,t,value=null){active=true;ever=true;selected=c;side=c%2;pos=t;hold=now;fixed=value;load=value===null?.16:value;peak=load;episode=0;pulse=now+1300;q('ms4-zone').value=String(c);lastHold=0;visual=Math.max(visual,.075);draw(now);run()}
function release(now){if(!active)return;pressedPointer=null;lastHold=Math.max(0,now-hold);active=false;fixed=null;load=0;until=now+7500;pulse=now+1200;run()}
function tick(now){
 const dt=last?Math.min(.12,(now-last)/1000):.016;last=now;
 if(demo){
  let elapsed=now-demoStart,acc=0,p=-1;for(let j=0;j<plan.length;j++){if(elapsed<acc+plan[j].ms){p=j;break}acc+=plan[j].ms}
  if(p<0){demo=false;release(now);until=now+1500;label('ms4-demo','演示')}
  else if(p!==phase){phase=p;if(plan[p].on)start(now,0,.60);else{release(now)}}
 }
 if(active){load=fixed===null?clamp(.16+(now-hold)*.00028):fixed;peak=Math.max(peak,load);pulse=now+1200;if(!demo&&now-hold>10000)release(now)}
 visual=mix(visual,active?load:0,Math.min(1,dt*(active?9:4.5)));update(dt);
 if(now-lastDraw>=32||!lastDraw){draw(now);lastDraw=now}
 if(active||demo||now<until||visual>.008)frame=requestAnimationFrame(tick);else{frame=0;running=false;last=0;draw(now)}
}
function run(){if(suspendedAt===null&&!running){running=true;last=0;frame=requestAnimationFrame(tick)}}
function pick(e,z){
 const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const mat=svg.getScreenCTM(),p=mat?pt.matrixTransform(mat.inverse()):{x:0,y:0};
 let best=Infinity,t=.5;for(let j=0;j<=100;j++){const a=point(z,j/100),d=Math.pow(p.x-a[0],2)+Math.pow(p.y-a[1],2);if(d<best){best=d;t=j/100}}return t
}
function endPointerLoad(event) {
  if (event.pointerId === pressedPointer) release(performance.now());
}
targets.forEach((target, zone) => {
  target.addEventListener('pointerdown', event => {
    if (suspendedAt !== null || demo || active || event.button !== 0) return;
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
root.querySelectorAll('[data-load]').forEach(e=>e.addEventListener('click',()=>{if(suspendedAt!==null||active||demo)return;const f=Number(e.dataset.load);start(performance.now(),Number(q('ms4-zone').value),.60,f);clearTimeout(timer);timer=setTimeout(()=>release(performance.now()),f>.66?2200:450)}));
function reset(){clearTimeout(timer);cancelAnimationFrame(frame);frame=0;active=ever=demo=running=false;fixed=pressedPointer=null;last=lastDraw=until=pulse=load=peak=visual=episode=lastHold=0;selected=side=0;pos=.58;phase=-1;state.forEach(row=>row.forEach(s=>{s.d=s.b=0}));membrane.forEach(s=>{s.i=s.fluid=0});q('ms4-zone').value='0';label('ms4-demo','演示');viewset('cart');draw(performance.now())}
q('ms4-reset').addEventListener('click',reset);
q('ms4-demo').addEventListener('click',()=>{if(suspendedAt!==null)return;if(demo){demo=false;release(performance.now());label('ms4-demo','演示')}else{const preferred=tissue;reset();viewset(preferred);demo=true;demoStart=performance.now();phase=-1;label('ms4-demo','停止');run()}});
function syncVisibility() {
  const now = performance.now();
  if (document.hidden || !parentVisible) {
    if (suspendedAt !== null) return;
    suspendedAt = now;
    const pointer = pressedPointer, target = targets[selected];
    demo = false;
    release(now);
    if (pointer !== null && target.hasPointerCapture(pointer)) target.releasePointerCapture(pointer);
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    frame = 0;
    running = false;
    last = 0;
    label('ms4-demo', '演示');
    drawStatus(now);
    return;
  }
  if (suspendedAt === null) return;
  const pausedFor = now - suspendedAt;
  if (until > suspendedAt) until += pausedFor;
  if (pulse > suspendedAt) pulse += pausedFor;
  suspendedAt = null;
  if (ever) run();
}
document.addEventListener('visibilitychange', syncVisibility);
window.addEventListener('message', event => {
  if (window.parent === window || location.origin === 'null' ||
      event.source !== window.parent || event.origin !== location.origin ||
      event.data?.type !== 'bjmr:mechanosensing-visibility' || typeof event.data.visible !== 'boolean') return;
  parentVisible = event.data.visible;
  syncVisibility();
});
reset();
syncVisibility();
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

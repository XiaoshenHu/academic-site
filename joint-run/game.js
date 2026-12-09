/* Joint Run Lab 1.0 — original game mechanics. See ASSET_CREDITS.md for licensed artwork. */
'use strict';
(function (root) {
 const W=480,H=270,GROUND=213,PLAYER_X=92;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const TYPES={
  rock:{w:34,h:18,damage:18,label:'石块',kind:'jump'},
  crate:{w:25,h:25,damage:23,label:'木箱',kind:'jump'},
  rough:{w:66,h:7,damage:12,label:'碎石路',kind:'rhythm'},
  puddle:{w:56,h:4,damage:15,label:'湿滑路段',kind:'rhythm'},
  gap:{w:44,h:2,damage:28,label:'小沟渠',kind:'jump'}
 };
 function rng(seed){let a=(seed>>>0)||1;return()=>{a=(a*1664525+1013904223)>>>0;return a/4294967296}}
 class RunnerEngine {
  constructor(seed=42){this.reset(seed)}
  reset(seed=this.seed||42){
   this.seed=seed;this.random=rng(seed);this.mode='ready';this.world=0;this.distance=0;this.health=100;this.combo=0;this.maxCombo=0;this.tokens=0;this.speed=130;this.rhythm=false;this.p={height:0,vy:0,grounded:true,jumpTime:0,runClock:0,hit:0};this.t=0;this.message='';this.messageTime=0;this.events=[];this.obstacles=[];this.pickups=[];this.lastObstacleX=0;this.shield=0;this.particles=[];
   this.addObstacle('rock',285);this.addObstacle('crate',452);this.addObstacle('rough',644);this.addObstacle('puddle',832);this.addObstacle('gap',1025);this.addPickup(190,28);this.addPickup(548,53);this.addPickup(924,28);this.fillWorld();
  }
  get level(){return this.distance>=650?3:this.distance>=300?2:this.distance>=120?1:0}
  get stage(){return ['暖身绿道','林间小径','山路挑战','稳态探险'][this.level]}
  notify(message,kind='good'){this.message=message;this.messageTime=2.8;this.events.push({kind,message})}
  start(){if(this.mode==='ready'||this.mode==='paused')this.mode='running'}
  pause(){if(this.mode==='running')this.mode='paused'}
  addObstacle(type,x){const t=TYPES[type];this.obstacles.push({type,x,w:t.w,h:t.h,done:false,hit:false,label:t.label});this.lastObstacleX=Math.max(this.lastObstacleX,x)}
  addPickup(x,alt=30){this.pickups.push({x,alt,taken:false})}
  fillWorld(){
   const end=this.world+W*2.5;let guard=0;
   while(this.lastObstacleX<end&&guard++<15){
    const prev=this.lastObstacleX,spacing=148+this.random()*76+this.level*10,x=prev+spacing;
    const choices=this.level===0?['rock','crate','rough','puddle','gap']:this.level===1?['rock','crate','rough','puddle','gap','rock']:['crate','rough','gap','puddle','rock','gap'];
    const type=choices[Math.floor(this.random()*choices.length)];this.addObstacle(type,x);
    if(this.random()<.48)this.addPickup(prev+TYPES[this.obstacles[this.obstacles.length-2]?.type||'rock'].w+45+this.random()*27,this.random()<.48?53:29);
   }
  }
  hit(ob){
   if(ob.hit||ob.done)return;
   ob.hit=true;ob.done=true;let dmg=TYPES[ob.type].damage;
   if(this.shield>0){dmg=Math.ceil(dmg*.62);this.shield=0}
   this.health=clamp(this.health-dmg,0,100);this.combo=0;this.p.hit=.8;
   this.notify(ob.label+' · 模拟冲击 −'+dmg,'hit');
   this.spark('hit',PLAYER_X,GROUND-8,11);
   if(this.health<=0){this.mode='over';this.message='关节稳态值已耗尽，休整后再出发。';this.events.push({kind:'over',message:this.message})}
  }
  clearObstacle(ob){
   if(ob.done)return;ob.done=true;this.combo++;this.maxCombo=Math.max(this.maxCombo,this.combo);
   const steady=TYPES[ob.type].kind==='rhythm'&&this.rhythm;
   this.notify(steady?'平稳通过 · 节奏控制':'顺利跨越 · '+ob.label,'clear');
  }
  pickup(p){
   if(p.taken)return;p.taken=true;this.tokens++;this.health=clamp(this.health+8,0,100);this.shield=1;
   this.notify('稳态补给 +8 · 获得一次缓冲','pickup');this.spark('good',PLAYER_X,GROUND-p.alt,13);
  }
  spark(kind,x,y,count){
   for(let i=0;i<count;i++){this.particles.push({x,y,vx:(this.random()-.5)*70,vy:-(12+this.random()*47),life:.32+this.random()*.24,kind})}
   if(this.particles.length>90)this.particles.splice(0,this.particles.length-90)
  }
  step(dt,input={}){
   if(this.mode!=='running')return;
   dt=clamp(dt,0,.05);if(!dt)return;
   this.t+=dt;this.rhythm=!!input.rhythm;const base=130+Math.min(104,this.distance*.145);
   this.speed=base*(this.rhythm?.67:1);
   const hero=this.p,oldWorld=this.world,previousHeight=hero.height;
   if(input.jumpPressed&&hero.grounded){
    hero.grounded=false;hero.vy=231;hero.jumpTime=0;hero.height=.1;this.events.push({kind:'jump'});this.spark('dust',PLAYER_X,GROUND-2,5)
   }
   if(!hero.grounded){
    hero.jumpTime+=dt;const gravity=input.jumpHeld&&hero.vy>0&&hero.jumpTime<.18?420:690;
    hero.vy-=gravity*dt;hero.height+=hero.vy*dt;
    if(hero.height<=0){
     hero.height=0;hero.vy=0;hero.grounded=true;this.spark('dust',PLAYER_X,GROUND-2,this.rhythm?3:5);
     if(this.rhythm&&previousHeight>0&&this.messageTime<.4)this.notify('平稳落地 · 继续前进','good');
    }
   }
   hero.hit=Math.max(0,hero.hit-dt);hero.runClock+=this.speed*dt*.073;
   this.world+=this.speed*dt;this.distance=Math.floor(this.world/10);
   const footX=this.world+PLAYER_X,oldX=oldWorld+PLAYER_X;
   for(const ob of this.obstacles){
    if(ob.done)continue;
    const overlaps=footX+10>=ob.x&&oldX-10<=ob.x+ob.w;
    if(overlaps){
     const t=TYPES[ob.type],clears=hero.height>(ob.type==='gap'?8:ob.h+3)||t.kind==='rhythm'&&this.rhythm;
     if(!clears)this.hit(ob);
    }
    if(footX-12>ob.x+ob.w&&!ob.done)this.clearObstacle(ob);
    if(this.mode==='over')break;
   }
   if(this.mode==='running')for(const p of this.pickups){
    if(p.taken)continue;const dy=p.alt-(hero.height+20);
    if(Math.abs(p.x-footX)<17&&Math.abs(dy)<24)this.pickup(p);
   }
   this.obstacles=this.obstacles.filter(o=>o.x+o.w>this.world-75);
   this.pickups=this.pickups.filter(p=>p.x>this.world-65&&!p.taken);
   this.fillWorld();this.messageTime=Math.max(0,this.messageTime-dt);
   for(const p of this.particles){p.x+=(p.vx-this.speed*.22)*dt;p.y+=p.vy*dt;p.vy+=115*dt;p.life-=dt}
   this.particles=this.particles.filter(p=>p.life>0);
  }
 }
 const ASSET_NAMES=['runner-sheet','sky','forest','mountain','terrain','tree','bush','rock','crate','sign','house','shrooms','stability-1','stability-2','stability-3','stability-4','stability-5'];
 const draw=(ctx,img,x,y,w,h)=>{if(img)ctx.drawImage(img,Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
 function tile(ctx,im,sx,sy,x,y,w=24,h=24){if(im)ctx.drawImage(im,sx,sy,16,16,Math.round(x),Math.round(y),w,h)}
 function repeat(ctx,im,offset,y,dw,dh,alpha=1,source=null){
  if(!im)return;const first=Math.floor(offset/dw);
  ctx.save();ctx.globalAlpha=alpha;
  for(let i=first;i*dw-offset<W;i++){
   const x=Math.round(i*dw-offset),w=Math.ceil(dw+1);
   ctx.save();
   if(i%2!==0){ctx.translate(x+w,Math.round(y));ctx.scale(-1,1);
    if(source)ctx.drawImage(im,...source,0,0,w,Math.round(dh));else ctx.drawImage(im,0,0,w,Math.round(dh));
   }else if(source)ctx.drawImage(im,...source,x,Math.round(y),w,Math.round(dh));
   else draw(ctx,im,x,y,w,dh);
   ctx.restore();
  }
  ctx.restore()
 }
 function decoration(ctx,e,img){
  // Deterministically spaced stock prop art, independent of gameplay geometry.
  const phase=e.world*.54;
  for(let i=Math.floor(phase/178)-1;i<=Math.floor((phase+W)/178)+1;i++){
   const x=i*178-phase+(i%2===0?36:72),scale=i%3===0?1.05:.85;
   draw(ctx,img.tree,x,GROUND-img.tree.height*scale,img.tree.width*scale,img.tree.height*scale);
   draw(ctx,img.bush,x+95,GROUND-24,46,25);
   if(i%4===2)draw(ctx,img.house,x+20,GROUND-72,58,72);
  }
  // Near foliage gently overlaps the soil, leaving collision objects easy to read.
  for(let i=Math.floor(e.world*.82/99)-1;i<=Math.floor((e.world*.82+W)/99)+1;i++){
   const x=i*99-e.world*.82+23;
   if(i%3!==1)draw(ctx,img.bush,x,GROUND-16,30,18);
   else draw(ctx,img.shrooms,x,GROUND-12,14,13);
  }
 }
 function drawWorld(ctx,e,img){
  ctx.save();ctx.setTransform(2,0,0,2,0,0);ctx.imageSmoothingEnabled=false;
  ctx.clearRect(0,0,W,H);
  const sky=ctx.createLinearGradient(0,0,0,GROUND);sky.addColorStop(0,'#c4e9e5');sky.addColorStop(.66,'#e5f0dc');sky.addColorStop(1,'#d9e7cf');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
  // Real artwork is reused as four separately moving layers.
  repeat(ctx,img.sky,e.world*.055,0,460,151,.68,[0,0,384,126]);
  const glow=ctx.createLinearGradient(0,0,0,GROUND);glow.addColorStop(0,'rgba(235,249,226,.18)');glow.addColorStop(1,'rgba(244,232,193,.28)');ctx.fillStyle=glow;ctx.fillRect(0,0,W,GROUND);
  repeat(ctx,img.mountain,e.world*.12,85,250,182,.55);
  if(img.forest)repeat(ctx,img.forest,e.world*.29,88,132,276,.78);
  decoration(ctx,e,img);
  // Forest trail on the original SunnyLand grass-and-earth tiles.
  const tileSize=24,first=Math.floor(e.world/tileSize)-1;
  for(let i=first;i<=Math.floor((e.world+W)/tileSize)+1;i++){
   const x=i*tileSize-e.world,worldX=i*tileSize+tileSize/2;
   tile(ctx,img.terrain,48,16,x,GROUND,tileSize,tileSize);
   tile(ctx,img.terrain, i%4===0?112:48,i%4===0?16:48,x,GROUND+tileSize,tileSize,tileSize);
   tile(ctx,img.terrain, i%3===0?48:16,80,x,GROUND+tileSize*2,tileSize,tileSize);
  }
  // Thin foreground shading and a soft, readable path boundary.
  ctx.fillStyle='rgba(44,66,47,.20)';ctx.fillRect(0,GROUND+52,W,5);
  for(const o of e.obstacles){
   const x=o.x-e.world;if(x>W+70||x+o.w<-45)continue;
   if(o.type==='gap'){
    // Brush away the top of a short gap; existing water pixels fill it.
    ctx.fillStyle='#4d858a';ctx.fillRect(Math.round(x),GROUND-1,o.w,38);
    if(img.sky)ctx.drawImage(img.sky,0,119,120,38,Math.round(x),GROUND+8,o.w,30);
    ctx.fillStyle='rgba(47,102,99,.34)';ctx.fillRect(Math.round(x),GROUND+1,o.w,8);
    tile(ctx,img.terrain,16,16,x-7,GROUND,11,24);tile(ctx,img.terrain,80,16,x+o.w-4,GROUND,11,24);
    draw(ctx,img.sign,x-17,GROUND-19,13,15);
   }else if(o.type==='puddle'){
    ctx.fillStyle='#315e66';ctx.fillRect(Math.round(x+2),GROUND-3,o.w-4,8);
    if(img.sky)ctx.drawImage(img.sky,0,122,140,18,Math.round(x+4),GROUND-3,o.w-8,5);
    ctx.fillStyle='#b8e6dc';ctx.fillRect(Math.round(x+7),GROUND-3,Math.round(o.w*.26),1);
   }else if(o.type==='rough'){
    for(let k=0;k<4;k++)draw(ctx,img.rock,x+k*15,GROUND-(6+(k%2)*3),17,8+(k%2)*3);
    ctx.fillStyle='rgba(171,131,95,.50)';ctx.fillRect(Math.round(x),GROUND+1,o.w,4);
   }else if(o.type==='rock')draw(ctx,img.rock,x,GROUND-o.h-1,o.w,o.h+1);
   else if(o.type==='crate')draw(ctx,img.crate,x,GROUND-o.h,o.w,o.h);
   if(!o.done&&x>=PLAYER_X+28&&x<PLAYER_X+112&&e.mode==='running'){
    ctx.save();ctx.globalAlpha=.93;ctx.fillStyle=TYPES[o.type].kind==='rhythm'?'#e9f3cf':'#f5de9a';
    const cx=x+o.w/2,cy=GROUND-o.h-18;ctx.beginPath();ctx.arc(cx,cy,6,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#395e46';ctx.font='bold 8px sans-serif';ctx.textAlign='center';ctx.fillText(TYPES[o.type].kind==='rhythm'?'↓':'↑',cx,cy+3);ctx.restore()
   }
  }
  // Animated green tokens from the original gem sprites; distance remains the only score.
  for(const p of e.pickups){
   const x=p.x-e.world,y=GROUND-p.alt+Math.sin(e.t*5+p.x*.03)*2;
   if(x<-20||x>W+20)continue;const sprite=img['stability-'+(1+Math.floor(e.t*8)%5)];
   ctx.save();ctx.globalAlpha=.20;ctx.fillStyle='#d8ffdc';ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.fill();ctx.restore();
   draw(ctx,sprite,x-9,y-8,18,15);
  }
  // Foot shadow independent of jumping animation.
  ctx.save();ctx.globalAlpha=.19*(1-clamp(e.p.height/85,0,.65));ctx.fillStyle='#243e36';ctx.beginPath();ctx.ellipse(PLAYER_X,GROUND+2,15-e.p.height*.06,3,0,0,Math.PI*2);ctx.fill();ctx.restore();
  if(e.rhythm&&e.mode==='running'){
   ctx.save();ctx.globalAlpha=.56;ctx.strokeStyle='#e5f1bd';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(PLAYER_X,GROUND-1,20,5,0,0,Math.PI*2);ctx.stroke();ctx.restore()
  }
  const hero=e.p;let row=0,frame=Math.floor(e.t*5)%5;
  if(e.mode==='running'||e.mode==='paused'){if(hero.grounded){row=1;frame=Math.floor(hero.runClock)%8}else{row=2;frame=hero.vy>95?0:hero.vy>0?1:hero.vy>-110?2:3}}
  if(e.mode==='over'){row=0;frame=0}
  ctx.save();if(hero.hit>.0&&Math.floor(hero.hit*24)%2===0)ctx.globalAlpha=.58;
  if(img['runner-sheet'])ctx.drawImage(img['runner-sheet'],frame*32,row*32,32,32,Math.round(PLAYER_X-32),Math.round(GROUND-64-hero.height),64,64);
  ctx.restore();
  if(e.shield){ctx.strokeStyle='rgba(192,235,177,.76)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(PLAYER_X,GROUND-27-hero.height,24,0,Math.PI*2);ctx.stroke()}
  for(const p of e.particles){ctx.globalAlpha=clamp(p.life*2.2,0,1);ctx.fillStyle=p.kind==='hit'?'#f4ad73':p.kind==='good'?'#d9f9b0':'#ead2a2';ctx.fillRect(Math.round(p.x),Math.round(p.y),2,2)}
  ctx.globalAlpha=1;
  if(hero.hit>0){ctx.strokeStyle='rgba(236,120,85,'+(hero.hit*.45)+')';ctx.lineWidth=3;ctx.strokeRect(1.5,1.5,W-3,H-3)}
  ctx.restore()
 }
 function main() {
  const q = id => document.getElementById(id);
  const canvas = q('game-canvas');
  if (!canvas) return;
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) {
   q('game-status').textContent = '当前浏览器不支持 Canvas。';
   return;
  }

  const game = new RunnerEngine(12345);
  const img = {};
  const input = { jumpPressed: false, jumpHeld: false, rhythm: false };
  const heldJump = new Set();
  const heldRhythm = new Set();
  const jumpKeys = new Set(['Space', 'ArrowUp', 'KeyW']);
  const rhythmKeys = new Set(['ArrowDown', 'KeyS', 'ShiftLeft', 'ShiftRight']);
  const gameRoot = document.documentElement;
  const embedded = window.parent !== window;
  const sameOrigin = location.origin !== 'null';
  let panelVisible = true;
  let loaded = false;
  let frame = 0;
  let previousFrame = 0;
  let manualClock = false;
  let muted = true;
  let audio = null;
  let best = 0;
  let lastMode = '';
  let lastSave = 0;
  let lastHeight = 0;

  const validTheme = theme => theme === 'dark' || theme === 'light';
  if (embedded) gameRoot.dataset.embedded = '';
  try {
   const theme = localStorage.getItem('pref-theme');
   if (validTheme(theme)) gameRoot.dataset.theme = theme;
   const storedBest = Number(localStorage.getItem('bjmr-joint-run-best'));
   if (Number.isSafeInteger(storedBest) && storedBest > 0) best = lastSave = storedBest;
  } catch { /* Running the game does not require local storage. */ }

  function set(id, value) {
   const element = q(id);
   const text = String(value);
   if (element.textContent !== text) element.textContent = text;
  }

  function save() {
   if (best <= lastSave) return;
   try {
    localStorage.setItem('bjmr-joint-run-best', String(best));
    lastSave = best;
   } catch { /* Keep the best distance for this session. */ }
  }

  function sound(kind) {
   if (muted || !audio) return;
   const tones = { jump: [360, 540], clear: [470, 610], pickup: [520, 780], hit: [145, 90], over: [170, 82] };
   const tone = tones[kind];
   if (!tone) return;
   try {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const now = audio.currentTime;
    oscillator.type = kind === 'hit' ? 'triangle' : 'sine';
    oscillator.frequency.setValueAtTime(tone[0], now);
    oscillator.frequency.linearRampToValueAtTime(tone[1], now + .12);
    gain.gain.setValueAtTime(.055, now);
    gain.gain.exponentialRampToValueAtTime(.001, now + .16);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + .17);
   } catch { /* Audio is optional. */ }
  }

  function overlay(show, title, copy, label) {
   q('overlay').hidden = !show;
   set('overlay-title', title);
   set('overlay-copy', copy);
   set('start-btn', label);
   q('start-btn').disabled = !loaded;
  }

  function sync(force = false) {
   if (game.mode === 'over' && lastMode !== 'over') clearControls();
   best = Math.max(best, game.distance);
   set('score', game.distance);
   set('best', best);
   set('health-value', Math.round(game.health) + '%');
   q('health-bar').style.width = game.health + '%';
   q('health-track').setAttribute('aria-valuenow', String(Math.round(game.health)));
   q('health-bar').style.background = game.health > 65 ? '#76c9a2' : game.health > 32 ? '#f0c477' : '#e5796b';
   set('speed-label', game.rhythm ? '平稳节奏' : game.level >= 2 ? '加速跑' : '自动前进');
   set('combo', game.combo);
   set('stage-label', game.stage);
   set('event-label', game.messageTime > 0 || game.mode === 'over' ? game.message : '');
   const status = { ready: '准备就绪', running: '游戏进行中', paused: '已暂停', over: '挑战结束' };
   set('game-status', status[game.mode]);
   q('pause-btn').setAttribute('aria-label', game.mode === 'paused' ? '继续游戏' : '暂停游戏');
   q('pause-btn').disabled = game.mode === 'ready' || game.mode === 'over';
   q('rhythm-btn').disabled = !loaded || game.mode !== 'running';
   q('rhythm-btn').setAttribute('aria-pressed', String(input.rhythm));
   q('sound-btn').setAttribute('aria-pressed', String(!muted));
   if (!force && lastMode === game.mode) return;
   lastMode = game.mode;
   gameRoot.dataset.mode = game.mode;
   if (game.mode === 'ready') {
    overlay(true, '准备出发', '', '点击开始');
   } else if (game.mode === 'running') {
    overlay(false, '', '', '');
   } else if (game.mode === 'paused') {
    overlay(true, '已暂停', '', '继续');
    save();
   } else {
    overlay(true, '跑了 ' + game.distance + ' m', '最佳 ' + best + ' m', '再跑一次');
    save();
   }
  }

  function drawFrame() {
   if (loaded) drawWorld(context, game, img);
  }

  function clearControls() {
   heldJump.clear();
   heldRhythm.clear();
   input.jumpPressed = input.jumpHeld = input.rhythm = false;
   game.rhythm = false;
   q('rhythm-btn').setAttribute('aria-pressed', 'false');
  }

  function stopLoop() {
   if (frame) cancelAnimationFrame(frame);
   frame = previousFrame = 0;
  }

  function renderStep(seconds) {
   game.step(seconds, input);
   input.jumpPressed = false;
   for (const event of game.events.splice(0)) sound(event.kind);
  }

  function loop() {
   if (!frame && !manualClock && game.mode === 'running') frame = requestAnimationFrame(tick);
  }

  function tick(now) {
   frame = 0;
   if (game.mode !== 'running' || !loaded) return;
   const seconds = previousFrame ? Math.min(.05, (now - previousFrame) / 1000) : .016;
   previousFrame = now;
   renderStep(seconds);
   sync();
   drawFrame();
   loop();
  }

  function reset() {
   save();
   stopLoop();
   game.reset((Date.now() >>> 0) || 1);
   clearControls();
  }

  function go() {
   if (!loaded || !panelVisible || document.hidden || game.mode === 'running') return;
   if (game.mode === 'over') reset();
   game.start();
   previousFrame = 0;
   sync(true);
   drawFrame();
   canvas.focus({ preventScroll: true });
   loop();
  }

  function retry() {
   if (!loaded) return;
   reset();
   sync(true);
   drawFrame();
  }

  function pause() {
   if (game.mode !== 'running') return;
   game.pause();
   stopLoop();
   clearControls();
   sync(true);
   drawFrame();
  }

  function togglePause() {
   if (game.mode === 'running') pause();
   else if (game.mode === 'paused') go();
  }

  function jumpDown(source) {
   if (game.mode !== 'running') {
    go();
    return;
   }
   if (!input.jumpHeld) input.jumpPressed = true;
   heldJump.add(source);
   input.jumpHeld = true;
  }

  function jumpUp(source) {
   heldJump.delete(source);
   input.jumpHeld = Boolean(heldJump.size);
  }

  function rhythmDown(source) {
   if (game.mode !== 'running') return;
   heldRhythm.add(source);
   input.rhythm = true;
   q('rhythm-btn').setAttribute('aria-pressed', 'true');
  }

  function rhythmUp(source) {
   heldRhythm.delete(source);
   input.rhythm = Boolean(heldRhythm.size);
   q('rhythm-btn').setAttribute('aria-pressed', String(input.rhythm));
  }

  function bindPointer(element, down, up, available) {
   let pointerId = null;
   const source = Symbol();
   element.addEventListener('pointerdown', event => {
    if (pointerId !== null || event.button !== 0 || !available(event)) return;
    event.preventDefault();
    pointerId = event.pointerId;
    try { element.setPointerCapture(pointerId); } catch { /* Window listeners still release. */ }
    down(source);
   });
   function release(event) {
    if (pointerId === null || (event && event.pointerId !== pointerId)) return;
    const activePointer = pointerId;
    pointerId = null;
    up(source);
    if (element.hasPointerCapture(activePointer)) element.releasePointerCapture(activePointer);
   }
   element.addEventListener('lostpointercapture', release);
   window.addEventListener('pointerup', release);
   window.addEventListener('pointercancel', release);
   window.addEventListener('blur', () => release());
  }

  function bindControl(button, down, up) {
   bindPointer(button, down, up, () => !button.disabled);
   const source = Symbol();
   const isActivation = event => event.code === 'Enter' || event.code === 'Space';
   button.addEventListener('keydown', event => {
    if (!isActivation(event)) return;
    event.preventDefault();
    if (!event.repeat) down(source);
   });
   button.addEventListener('keyup', event => {
    if (!isActivation(event)) return;
    event.preventDefault();
    up(source);
   });
   button.addEventListener('blur', () => up(source));
   button.addEventListener('click', event => {
    if (event.detail !== 0) return;
    down(source);
    up(source);
   });
  }

  q('start-btn').addEventListener('click', go);
  q('pause-btn').addEventListener('click', togglePause);
  q('retry-btn').addEventListener('click', retry);
  q('sound-btn').addEventListener('click', () => {
   muted = !muted;
   if (!muted) {
    try {
     const Audio = window.AudioContext || window.webkitAudioContext;
     if (Audio) {
      audio ||= new Audio();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      sound('clear');
     }
    } catch { /* Audio is optional. */ }
   }
   sync();
  });
  bindControl(q('rhythm-btn'), rhythmDown, rhythmUp);
  const board = q('game-stage');
  const canUseBoard = event => loaded && panelVisible && !document.hidden && !event.target.closest('button');
  let boardPressMode = null;
  bindPointer(board, jumpDown, jumpUp, event => game.mode === 'running' && canUseBoard(event));
  board.addEventListener('pointerdown', event => {
   if (!event.isPrimary) return;
   boardPressMode = event.button === 0 && game.mode !== 'running' && canUseBoard(event) ? game.mode : null;
  });
  board.addEventListener('pointercancel', () => { boardPressMode = null; });
  board.addEventListener('click', event => {
   const pressMode = boardPressMode;
   boardPressMode = null;
   if (pressMode === game.mode && canUseBoard(event)) go();
  });
  document.addEventListener('keydown', event => {
   if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
       ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target?.tagName)) return;
   if (jumpKeys.has(event.code)) {
    if (event.code === 'Space' && event.target?.tagName === 'BUTTON') return;
    event.preventDefault();
    if (!event.repeat) jumpDown(event.code);
   } else if (rhythmKeys.has(event.code) && game.mode === 'running') {
    event.preventDefault();
    rhythmDown(event.code);
   } else if ((event.code === 'KeyP' || event.code === 'Escape') && ['running', 'paused'].includes(game.mode)) {
    event.preventDefault();
    if (!event.repeat) togglePause();
   } else if (event.code === 'KeyR' && !event.repeat) retry();
  });
  document.addEventListener('keyup', event => {
   if (jumpKeys.has(event.code)) jumpUp(event.code);
   if (rhythmKeys.has(event.code)) rhythmUp(event.code);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('blur', () => {
   boardPressMode = null;
   clearControls();
  });
  window.addEventListener('pagehide', () => { pause(); save(); });

  const main = document.querySelector('main');
  function reportHeight(force = false) {
   const height = Math.ceil(main.getBoundingClientRect().height);
   if (height <= 0 || (!force && height === lastHeight)) return;
   lastHeight = height;
   window.parent.postMessage({ type: 'bjmr:joint-run-height', height }, location.origin);
  }

  if (embedded && sameOrigin) {
   window.addEventListener('message', event => {
    if (event.source !== window.parent || event.origin !== location.origin) return;
    const data = event.data;
    if (data?.type === 'bjmr:joint-run-theme' && validTheme(data.theme)) {
     gameRoot.dataset.theme = data.theme;
     reportHeight(true);
    } else if (data?.type === 'bjmr:joint-run-visibility' && typeof data.visible === 'boolean') {
     panelVisible = data.visible;
     if (panelVisible) reportHeight(true);
     else pause();
    }
   });
   if ('ResizeObserver' in window) new ResizeObserver(() => reportHeight()).observe(main);
   else window.addEventListener('resize', () => reportHeight());
   document.fonts?.ready.then(() => reportHeight());
   reportHeight();
  }

  window.render_game_to_text = () => JSON.stringify({
   coordinateSystem: 'Canvas logical pixels from the upper left, x right, y down',
   loaded, mode: game.mode, distance: game.distance, health: game.health, combo: game.combo,
   best, tokens: game.tokens, shield: game.shield, speed: Math.round(game.speed),
   stage: game.stage, rhythm: game.rhythm, panelVisible,
   player: { x: PLAYER_X, y: GROUND - game.p.height, height: game.p.height, vy: game.p.vy, grounded: game.p.grounded },
   obstacles: game.obstacles.filter(item => item.x >= game.world - 50 && item.x <= game.world + W)
    .map(item => ({ type: item.type, x: Math.round(item.x - game.world), width: item.w, height: item.h, hit: item.hit, done: item.done })),
   pickups: game.pickups.filter(item => item.x >= game.world - 25 && item.x <= game.world + W)
    .map(item => ({ x: Math.round(item.x - game.world), y: GROUND - item.alt })),
  });
  window.advanceTime = milliseconds => {
   if (!Number.isFinite(milliseconds) || milliseconds <= 0) return;
   manualClock = true;
   stopLoop();
   let remaining = Math.min(milliseconds, 10000) / 1000;
   while (remaining > 0 && game.mode === 'running') {
    const step = Math.min(1 / 60, remaining);
    renderStep(step);
    remaining -= step;
   }
   sync();
   drawFrame();
  };

  sync(true);
  set('overlay-copy', '正在加载离线像素素材…');
  Promise.all(ASSET_NAMES.map(name => new Promise((resolve, reject) => {
   const image = new Image();
   image.onload = () => { img[name] = image; resolve(); };
   image.onerror = () => reject(new Error(name));
   image.src = 'assets/' + name + '.png';
  }))).then(() => {
   loaded = true;
   sync(true);
   drawFrame();
  }).catch(error => {
   set('overlay-title', '素材加载失败');
   set('overlay-copy', '缺少素材：' + error.message);
   set('game-status', '素材加载失败');
  });
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={RunnerEngine,drawWorld,ASSET_NAMES,TYPES,W,H,PLAYER_X,GROUND};
 if(typeof document!=='undefined')main();
})(typeof globalThis!=='undefined'?globalThis:this);

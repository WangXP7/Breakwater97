// Anchor is the centre of the fighter's floor contact. All poses face +X.
import cuts from './cast.json' with {type:'json'}
import {drawFighter as classic} from './fallback.js'

let atlas
export function setCast(image) { atlas=image }
export function castReady() { return !!atlas?.naturalWidth }
const {sin,cos,hypot,atan2,PI}=Math
const blend=(a,b,p)=>a+(b-a)*p
const mix=(a,b,p)=>[blend(a[0],b[0],p),blend(a[1],b[1],p)]
const smooth=t=>{t=Math.max(0,Math.min(t,1));return t*t*(3-2*t)}
const wave=(t,a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)))
const idOf=a=>a.kind==='boss'?6+(a.variant||0):({hero:0,girl:1,tank:2,punk:3,guard:4,shooter:5}[a.kind]??0)
// Stature, torso width, glove set, trousers, shoulder breadth, head height, stance, movement.
const body=[
  [1.03,46,0,0,23,33,40,1],
  [.98,40,1,1,18,34,42,1.1],
  [1.12,57,2,2,28,34,46,.76],
  [.998,43,3,3,21,34,40,1.13],
  [1.035,49,4,2,24,34,41,.85],
  [1.01,46,4,0,22,34,39,1],
  [1.145,55,4,2,27,36,44,.74],
  [1.105,46,0,0,23,35,42,1],
  [1.145,48,4,3,22,36,41,.89]
]

function stamp(c,key,x,y,w,h) {
  c.drawImage(atlas,...cuts[key],x,y,w,h)
}
export function portraitArt(c,index,x,y,size) {
  if(!castReady())return false
  stamp(c,'portrait'+index,x,y,size,size)
  return true
}

// Circle intersection with a chosen bend direction. A folded pose and a fully
// extended limb are both legitimate. Avoid jitter when the targets coincide.
function hinge(root,end,a,b,side) {
  const dx=end[0]-root[0],dy=end[1]-root[1],span=Math.max(.01,hypot(dx,dy))
  const along=Math.min(span,Math.max(0,(a*a-b*b+span*span)/(2*span)))
  const across=side*Math.sqrt(Math.max(0,a*a-along*along))
  return [root[0]+(along*dx-across*dy)/span,root[1]+(along*dy+across*dx)/span]
}

export function pose(a,time) {
  const id=idOf(a),[scale,width,arm,leg,bulk,head,spread,pace]=body[id]
  const act=a.anim||'idle',p=a.phase||0
  const ready=act==='idle',running=act==='run',dashing=act==='dash',guard=act==='guard'
  const tech=a.motion?.tech??-1
  const sweep=act==='cast'&&tech===2
  const jab=act==='punch',cross=act==='cross',kick=act==='kick'||sweep,heavy=act==='heavy'
  const cast=act==='cast',ult=act==='ult',hurt=act==='hurt',ko=act==='ko'
  const moving=running||dashing
  const t=time*pace+(a.id||0)*.63
  const sway=sin(t*4.9),breath=sin(t*4.9+.67)
  const gather=wave(p,0,.17,.17,.36),drive=wave(p,.15,.39,.47,.94)
  const recoil=wave(p,.4,.58,.58,1),snap=wave(p,.19,.385,.475,.86)
  const attack=jab||cross||heavy||cast||ult||kick
  const weight=id===2||id===6
  const lean0=[.145,.104,.196,.218,.115,.12,.056,.095,.035][id]
  let x=-6+sway*1.8,y=-84+breath*(weight?1.3:2.1)+(weight?4:id===3?3:0)
  let lean=lean0+breath*.018, tilt=.03, turn=0
  let rear=[-spread,-10],front=[spread-1,-10],ra=.01,fa=-.02
  let near=[9,-112],far=[45,-132]
  if(id===1){near=[6,-126];far=[50,-114]}
  if(id===2){near=[6,-108];far=[47,-124]}
  if(id===3){near=[-2,-109];far=[47,-116]}
  if(id===4){near=[11,-127];far=[41,-125]}
  if(id===5){near=[4,-110];far=[53,-122]}
  if(id===6){near=[0,-100];far=[49,-118]}
  if(id===7){near=[7,-122];far=[50,-104]}
  if(id===8){near=[-31,-77];far=[51,-112]}
  near=[near[0]+breath*2,near[1]+sway*2.2]
  far=[far[0]+sway*2,far[1]-breath*2.5]
  let fall=0,neck=.02,elbowTarget=null,elbowBlend=0
  if(running){
    const stride=(a.stride??time*15.8)+(a.id||0)*.78
    const step=sin(stride),lift=cos(stride),bounce=lift*lift
    x=-8+4*step;y=-75-8*bounce;lean=.38+.08*step*step;tilt=-.17
    front=[-11+step*50,-10-39*Math.max(0,lift)]
    rear=[-11-step*50,-10-39*Math.max(0,-lift)]
    fa=.24-step*.33+.7*Math.max(0,lift)
    ra=.24+step*.33+.7*Math.max(0,-lift)
    near=[14-51*step,-99-18*Math.max(0,-step)+8*step]
    far=[30+43*step,-105-20*Math.max(0,step)-5*step]
    turn=step*4
  }else if(dashing){
    const sink=wave(p,0,.16,.67,1)
    y=-79+25*sink;lean=.37+sink*.59;tilt=-.36
    rear=[-50-20*sink,-11];front=[37+17*sink,-10];ra=.42*sink
    near=[-34-15*sink,-79+20*sink];far=[52,-106+31*sink]
  }else if(guard){
    y+=9;x-=3;lean=.24;tilt=.16
    near=[26,-136];far=[44,-136];front[0]+=4
  }else if(attack){
    const hard=heavy||ult
    x+=(hard?21:13)*drive-10*gather
    y+=gather*(hard?13:5)+drive*3-recoil*2
    lean+=(hard?.28:.17)*drive-.17*gather
    tilt-=.15*drive;turn=(cross||hard?11:-4)*drive
    if(kick){
      x=-5-3*drive;y=-83+gather*5;lean-=.53*drive;tilt=.08*drive
      rear=[-spread+21*drive,-10]
      front=mix(front,[23,-68],gather)
      front=mix(front,[92,id===1?-132:-107],snap)
      fa=-.59*snap+.42*gather;ra=.08*drive
      near=mix(near,[-59,-85],drive);far=mix(far,[20,-129],drive)
      if(sweep){
        lean-=.14*drive;tilt-=.22*drive
        front=mix(front,[87,-122+52*smooth((p-.29)/.39)],snap)
        near=mix(near,[-74,-113],drive);far=mix(far,[9,-145],drive)
      }
    }else if(ult){
      near=mix(near,[-34,-99],gather);far=mix(far,[11,-94],gather)
      if(tech===1){
        // Lightning is called from above, with weight planted on the back foot.
        x-=21*drive;lean-=.41*drive
        y-=5*drive;tilt-=.11*drive
        near=mix(near,[-36,-171],snap);far=mix(far,[66,-113],drive)
      }else if(tech===2){
        x+=4*drive;y+=10*drive;lean+=.14*drive
        near=mix(near,[110,-104],snap);far=mix(far,[35,-82],drive)
      }else if(id===7||id===8){
        near=mix(near,[45,-164],drive);far=mix(far,[89,-119],snap)
      }else{
        near=mix(near,[77,-104],snap);far=mix(far,[99,-132],snap)
      }
      rear[0]-=10*drive;front[0]+=12*drive
    }else if(cast&&tech===1){
      // Brace, then drive both hands towards the floor.
      x-=6*drive;y+=21*drive;lean+=.34*drive
      near=mix(near,[-27,-151],gather);far=mix(far,[35,-159],gather)
      near=mix(near,[43,-43],snap);far=mix(far,[75,-61],snap)
      rear[0]-=17*drive;front[0]+=13*drive
    }else if(jab||cast){
      far=mix(far,[25,-112],gather);far=mix(far,[102,cast?-113:-127],snap)
      near=mix(near,cast?[68,-104]:[11,-126],drive)
      front[0]+=9*drive;ra=.24*drive
    }else{
      near=mix(near,heavy?[-42,-131]:[-26,-103],gather)
      near=mix(near,[heavy?98:92,heavy?-101:-123],snap)
      far=mix(far,[54,-135],drive)
      front[0]+=12*drive;rear[0]+=5*drive;ra=.41*drive
      if(heavy&&tech===0){
        // Keep the forearm folded across the cheek, lead with the outside elbow.
        elbowTarget=[69,-96];elbowBlend=drive
        near=mix(near,[38,-107],drive);far=mix(far,[66,-117],drive)
        lean+=.16*drive;y+=6*drive
      }else if(heavy&&tech===1){
        x+=6*drive;y+=10*drive;lean+=.23*drive
        near=mix(near,[114,-91],snap);far=mix(far,[42,-99],drive)
        rear[0]-=15*drive;front[0]+=5*drive
      }else if(heavy&&a.motion?.slam){
        near=mix(near,[15,-166],gather);near=mix(near,[74,-57],drive)
        far=mix(far,[63,-61],drive);y+=14*drive;lean+=.26*drive
      }
    }
  }else if(hurt||ko){
    const h=ko?1:1-smooth((p-.13)/.85)
    fall=ko?smooth(p/.79):0
    x-=13*h;y+=8*h;lean-=.56*h;tilt=-.2*h
    near=mix(near,[-51,-87],h);far=mix(far,[32,-98],h)
    if(ko){
      x=blend(x,1,fall);y=blend(y,-13,fall)-20*sin(PI*fall)
      lean=blend(lean,-1.52,fall);tilt=-.52*fall
      rear=mix(rear,[77,-13],fall);front=mix(front,[62,-11],fall)
      front[1]-=33*sin(PI*fall)
      ra=.96*fall;fa=1.14*fall
      near=mix(near,[1,-17],fall);far=mix(far,[-91,-13],fall)
      y-=6*fall;front[1]-=5*fall;rear[1]-=4*fall
    }
  }else if(act==='heal'){
    const h=wave(p,0,.16,.8,1)
    lean-=.22*h;neck=-.29*h
    near=mix(near,[13,-129],h);far=mix(far,[32,-95],h)
  }
  // The ankle follows the real heel/toe arc. Keep both soles planted in idle.
  const ground=(pt,r)=>{pt[1]=Math.min(pt[1],-10*cos(r)-(r>0?19:-9)*sin(r))}
  if(!ko){ground(front,fa);ground(rear,ra)}
  const torso=(i,j)=>[x+i*cos(lean)-j*sin(lean),y+i*sin(lean)+j*cos(lean)]
  const nearRoot=torso(-width*.339+turn,-37)
  const farRoot=torso(width*.308-turn*.26,-38)
  const face=torso(4,-48)
  return {id,scale,width,arm,leg,bulk,head,lean,x,y,turn,torso,nearRoot,farRoot,near,far,
    elbowTarget,elbowBlend,front,rear,fa,ra,face,tilt:tilt+.34*lean+neck,fall,sway,ready,moving,kick,attack}
}

function segment(c,key,start,end,width,cap,tip,back=false) {
  const dx=end[0]-start[0],dy=end[1]-start[1]
  c.save()
  c.translate(...start)
  c.rotate(atan2(-dx,dy))
  // Draw into both joints. Texture pivots sit inside the adjoining pieces.
  c.drawImage(back?shade:atlas,...cuts[key],-width*.5,-cap,width,hypot(dx,dy)+cap+tip)
  c.restore()
}
let shade
function ensureShadow(){
  if(shade)return
  shade=document.createElement('canvas')
  shade.width=atlas.naturalWidth;shade.height=atlas.naturalHeight
  const g=shade.getContext('2d')
  g.drawImage(atlas,0,0)
  g.globalCompositeOperation='source-atop'
  g.fillStyle='#15153575';g.fillRect(0,0,shade.width,shade.height)
}
function drawLeg(c,m,front) {
  const {id,leg,x,y}=m
  const ankle=front?m.front:m.rear
  const hip=[x+(front?8:-8)*(1-m.fall),y-1]
  const knee=hinge(hip,ankle,45,41,-1)
  const width=([27,22,31,26,29,26,30,26,27][id])*(front?1:.97)
  const boot=leg===2?31:leg===1?26:29
  segment(c,'leg'+leg,hip,knee,width,8,7,!front)
  segment(c,'leg'+(leg+4),knee,ankle,width*.84,6,4,!front)
  c.save()
  c.translate(...ankle)
  c.rotate(front?m.fa:m.ra)
  c.drawImage(front?atlas:shade,...cuts[id<5?'leg'+(leg+8):'elite'+(id+3)],-boot*.31,10-boot*.7,boot,boot*.7)
  c.restore()
}
function drawArm(c,m,near,a) {
  const shoulder=near?m.nearRoot:m.farRoot
  const hand=near?m.near:m.far
  const bend=hinge(shoulder,hand,30,34,1)
  const elbow=near&&m.elbowTarget?mix(bend,m.elbowTarget,m.elbowBlend):mix(bend,near?[-22,-13]:[-68,-18],m.fall)
  const w=m.bulk*(near?1:.94)
  // Back-facing forearm stays in shadow and crosses the torso behind the collar.
  const extra=m.id>=5
  segment(c,extra?'elite'+(m.id-5):'arm'+m.arm,shoulder,elbow,w,w*.51,5,!near)
  segment(c,extra?'elite'+(m.id-1):'arm'+(m.arm+5),elbow,hand,w*.84,6,w*.37,!near)
  if(m.id===5&&!near&&a.windup>0){
    c.save()
    c.translate(...hand)
    c.fillStyle='#ffae34';c.shadowBlur=10;c.shadowColor='#ff5722'
    c.beginPath();c.arc(5,0,2+a.windup*5,0,PI*2);c.fill()
    c.restore()
  }
  if(near&&a.anim==='heal'&&a.phase>.1&&a.phase<.86){
    c.save();c.translate(...hand);c.rotate(1.18+a.phase*.65)
    c.fillStyle='#140e23';c.fillRect(-5,-16,10,18)
    c.fillStyle='#fb4427';c.fillRect(-4,-15,8,16)
    c.fillStyle='#fff3cc';c.fillRect(-4,-15,8,2);c.fillRect(-4,-8,8,3)
    c.restore()
  }
}
function coat(c,m) {
  c.save()
  c.translate(m.x,m.y);c.rotate(m.lean*.37)
  const tug=(m.moving?28:0)+m.sway*3
  c.fillStyle=['#741a27','#a13c1c','#422781'][m.id-6]
  c.strokeStyle='#150e29';c.lineWidth=2
  c.beginPath();c.moveTo(-15,-15);c.quadraticCurveTo(-18,7,-39-tug,31-tug*.45)
  c.lineTo(-10,26);c.lineTo(-4,18);c.lineTo(-2,24);c.lineTo(24,24)
  c.lineTo(12,-8);c.closePath();c.fill();c.stroke()
  c.strokeStyle='#f7b04d';c.lineWidth=1.4
  c.beginPath();c.moveTo(-31-tug,28-tug*.45);c.lineTo(-11,23);c.lineTo(-8,20);c.stroke()
  c.restore()
}
export function drawFighter(c,a,time=0) {
  if(!castReady())return classic(c,a,time)
  ensureShadow()
  const m=pose(a,time)
  const {scale,id,width,x,y}=m
  c.save()
  c.imageSmoothingEnabled=true
  c.scale(a.face===-1?-scale:scale,scale)
  if(id>=6&&m.fall<.6)coat(c,m)
  drawLeg(c,m,false)
  drawArm(c,m,false,a)
  c.save();c.translate(x,y);c.rotate(m.lean*.44)
  c.fillStyle=['#131c39','#231943','#252131','#22142d'][m.leg]
  c.beginPath();c.ellipse(-1,-.5,width*.356,10,0,0,PI*2);c.fill()
  c.strokeStyle=['#2d3757','#43265a','#514750','#44304a'][m.leg]
  c.lineWidth=1.4;c.beginPath();c.moveTo(-width*.31,3);c.lineTo(-3,6);c.lineTo(1,4);c.stroke()
  c.restore()
  drawLeg(c,m,true)
  c.save()
  c.translate(x,y);c.rotate(m.lean)
  stamp(c,'coat'+id,-width*.52,-58,width,60)
  // Turn the shoulder with the chest, keeping the jacket opening covered.
  if(m.turn>4){
    c.fillStyle=['#dc480b','#076f79','#b66131','#a51931','#1c3355','#443649','#a52125','#cf4a0a','#42216b'][id]
    c.beginPath();c.ellipse(-width*.35,-38,width*.13,10,0,0,PI*2);c.fill()
  }
  c.restore()
  c.save()
  c.translate(...m.face);c.rotate(m.tilt)
  const [,,sw,sh]=cuts['head'+id]
  const h=m.head,w=h*sw/sh*(id===1?1.14:1)
  stamp(c,'head'+id,-w*(id===1?.56:id===8?.53:.435),-h+1,w,h)
  c.restore()
  drawArm(c,m,true,a)
  c.restore()
}

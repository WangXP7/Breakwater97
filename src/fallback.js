// Joint coordinates use stage pixels. Local art faces right with the floor at y=0.
const ink = '#171427'
const palettes = {
  // cloth, midtone, lit fold, piping, trousers, fold, rim
  hero:    ['#983629','#ef5a20','#ff9c2c','#ffe48a','#12182f','#263756','#486184'],
  girl:    ['#166370','#16a594','#43e3b4','#c4fff0','#201c36','#473765','#896495'],
  tank:    ['#5a342c','#9c5131','#e97b35','#ffcb61','#24212e','#46455a','#75758a'],
  punk:    ['#6f2147','#b42c50','#ea4767','#ffae76','#1e172e','#392b4a','#614061'],
  guard:   ['#26315a','#394f81','#5879a2','#91cada','#14182a','#2d3a4d','#465e74'],
  shooter: ['#3b3942','#726549','#bf9858','#ffcb77','#1b1826','#393245','#584e60'],
  boss:    ['#6e1629','#c62937','#ff563d','#ffda72','#17152a','#39223d','#794254'],
  ember:   ['#772335','#d24425','#ff7c30','#fff192','#201525','#4d2a38','#985548'],
  frost:   ['#443990','#8566eb','#d8acff','#faffff','#171837','#3d3263','#907abb']
}
const complexions = [
  ['#843632','#ca6141','#f29964','#ffd79d'],
  ['#913e44','#d46c56','#ffb47e','#ffe0b3'],
  ['#522038','#914036','#bf6446','#ee975e']
]
const art = new Map()
const sin = Math.sin, cos = Math.cos, PI = Math.PI
const lerp = (a,b,t) => a+(b-a)*t
function ease(x) {
  const t = Math.min(1,Math.max(0,x))
  return t*t*(3-2*t)
}
function mix(a,b,t) {return [lerp(a[0],b[0],t),lerp(a[1],b[1],t)]}

// Select the bend toward the leading knee or the trailing elbow.
function joint(a,b,l1,l2,side) {
  const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.max(1,Math.hypot(dx,dy))
  const u=(l1*l1-l2*l2+d*d)/(2*d)
  const v=side*Math.sqrt(Math.max(0,l1*l1-u*u))
  return [a[0]+(dx*u-dy*v)/d,a[1]+(dy*u+dx*v)/d]
}

function motion(a,time) {
  const k=a.kind, act=a.anim||'idle'
  const tank=k==='tank', girl=k==='girl', boss=k==='boss'
  const t=Math.floor(time*15)/15
  const phase=a.phase||0
  const wave=sin(t*5.4), step=sin(t*16), lift=cos(t*16)
  const hit=ease((phase-.15)/.25)*(1-ease((phase-.5)/.48))
  const prep=ease(phase/.14)*(1-ease((phase-.15)/.2))
  const punch=act==='punch',cross=act==='cross',kick=act==='kick'
  const heavy=act==='heavy',cast=act==='cast',ult=act==='ult'
  const running=act==='run',dash=act==='dash',guard=act==='guard'
  const hurt=act==='hurt',ko=act==='ko',heal=act==='heal'
  const attack=punch||cross||heavy||cast||ult
  const spine=tank?18:girl?12:15
  const alive=ko?0:1
  const stagger=hurt?1-ease((phase-.12)/.88):0
  const fall=ko?ease(phase/.72):0
  const bob=wave*(girl?2.4:1.7)*alive
  let x=-5+wave*1.6*alive, y=-76+bob+(tank?4:0)
  let lean=.105+wave*.025*alive,tilt=0
  let rear=[-37,-9],front=[30,-9],ra=0,fa=0
  let far=[34,-119+bob*1.2],near=[-5,-107+bob*1.45]
  if (girl) {near=[-3,-104+bob];far=[38,-115+bob];front[0]+=5}
  if (tank) {near=[-8,-99+bob];far=[41,-112+bob];rear[0]-=3;front[0]+=4}
  if (boss) {near=[-7,-93+bob];far=[40,-108+bob];lean=.015}
  if (k==='shooter') {far=[32,-116+bob]; near=[12,-105+bob]}
  if (running) {
    x=-5;y=-71-7*Math.abs(lift);lean=.48
    front=[-12+step*52,-9-(35-14*step)*Math.max(0,lift)]
    rear=[-12-step*52,-9-(35+14*step)*Math.max(0,-lift)]
    fa=.14-step*.33+Math.max(0,lift)*.67
    ra=.14+step*.33+Math.max(0,-lift)*.67
    near=[16-50*step,-103+29*step]
    far=[21+40*step,-103-23*step]
  } else if (attack) {
    const swing=(heavy||ult?1.25:1)*hit
    x+=16*swing-9*prep; y+=4*hit+7*prep
    lean+=.24*swing-.26*prep;tilt=-lean*.55
    rear=[-37+hit*7,-9-hit*5];ra=hit*.45
    front=[30+13*hit,-9]
    if (punch||cast) {
      far=mix(mix(far,[18,-112],prep),[91,-118],hit)
      near=mix(near,[10,-112],hit)
    } else {
      near=mix(mix(near,[-33,-93],prep),[heavy?96:91,heavy?-105:-122],hit)
      far=mix(far,ult?[91,-109]:[47,-94],hit)
    }
  } else if (kick) {
    x+=9*hit-8*prep;y+=6*prep-4*hit;lean-=.61*hit
    front=mix(mix(front,[2,-49],prep),[94,-100],hit)
    fa=-.85*hit+.66*prep
    rear=[-37+22*hit,-9];ra=.11*hit
    near=mix(near,[-65,-90],hit);far=mix(far,[16,-120],hit)
    tilt=.34*hit
  } else if (guard) {
    x-=4;y+=11;lean=.25
    near=[15,-128+bob];far=[32,-131+bob]
  } else if (dash) {
    lean=.82;x+=6;y+=21;tilt=-.52
    near=[-32,-59];far=[59,-79];rear=[-62,-18];front=[38,-9];ra=.8
  } else if (hurt||ko) {
    const f=stagger+fall
    lean-=.49*stagger+.89*fall
    x-=10*stagger+6*fall;y+=7*stagger+14*fall
    near=mix(near,ko?[-20,-48]:[-53,-79],f);far=mix(far,ko?[-82,-121]:[29,-98],f)
    front=mix(front,[28,6],fall);rear=mix(rear,[14,-13],fall)
    front[1]-=sin(fall*PI)*28
    tilt=-.37*f
  } else if (heal) {
    const h=sin(phase*PI)
    near=mix(near,[-7,-128],h); far=mix(far,[18,-133],h)
    lean-=.22*h;tilt=-.12*h
  }
  // Keep heels and toes out of the floor while the shoe pivots.
  function ground(foot,angle) {
    const toe=(angle>0?19:-8)*sin(angle)
    foot[1]=Math.min(foot[1],-9*cos(angle)-toe)
  }
  if (!ko) {ground(front,fa);ground(rear,ra)}
  const torso=(i,j)=>[x+i*cos(lean)-j*sin(lean),y+i*sin(lean)+j*cos(lean)]
  const twist=(cross||heavy||ult)?hit:0
  const shoulderL=torso(-spine+27*twist,-44)
  const shoulderR=torso(spine-15*twist,-45)
  return {x,y,lean,tilt,front,rear,fa,ra,far,near,shoulderL,shoulderR,torso,
    hit,fall,sway:wave*alive,run:running,dash,ko}
}

export function drawFighter(c,a,time=0) {
  const m=motion(a,time)
  const k=a.kind || 'hero',act=a.anim
  const girl=k==='girl',tank=k==='tank',guard=k==='guard',punk=k==='punk'
  const boss=k==='boss',gun=k==='shooter',hero=k==='hero'
  const [shade,color,lit,trim,trouser,fold,rim] = palettes[boss?['boss','ember','frost'][a.variant||0]:k]||palettes.hero
  const [deep,sun,skin,white]=complexions[girl?1:tank||gun?2:0]
  const band=hero||girl,wide=tank?1.34:girl?.83:boss?1.1:1
  const hair=girl?'#0a5456':punk?color:boss?'#b5a8ac':'#272039'
  const gloss=girl?'#20b59e':punk?lit:boss?'#fff6db':'#4b435e'
  const fist=band?'#e9e4d4':tank?color:fold
  const wrap=band?'#918c9c':tank?shade:trouser
  const glint=band?'#fffce4':tank?lit:rim

  function p(fill,d,stroke,width=2) {
    let path=art.get(d)
    if (!path) {path=new Path2D(d);art.set(d,path)}
    if (fill) {c.fillStyle=fill;c.fill(path)}
    if (stroke) {c.lineWidth=width;c.strokeStyle=stroke;c.stroke(path)}
  }
  function o(fill,d,lw) {p(fill,d,ink,lw)}
  function line(col,d,lw=1.2) {p(null,d,col,lw)}
  function at(pt,r,sx,sy,fn) {
    c.save(); c.translate(pt[0],pt[1]); c.rotate(r); c.scale(sx,sy)
    fn()
    c.restore()
  }
  function bone(start,end,base,sx,fn) {
    const dx=end[0]-start[0],dy=end[1]-start[1]
    at(start,Math.atan2(-dx,dy),sx,Math.hypot(dx,dy)/base,fn)
  }
  function leg(front) {
    const hip=[m.x+(front?7:-7)*wide,m.y-1]
    const ankle=front?m.front:m.rear
    const knee=joint(hip,ankle,42,37,-1)
    const kick=front && act==='kick'
    const width=(girl?.77:tank?1.24:1)*(front?1:.92)
    const main=front?fold:trouser, hi=front?rim:fold
    bone(hip,knee,42,width,()=>{
      o(main,'M-9 -4 Q-15 3 -12 16 L-15 22 -11 25 -13 34 -8 41 2 48 9 47 11 42 10 38 14 33 12 20 11 3 6 -6Z')
      p(trouser,'M-9 -1L5 1 -4 12 6 9 -8 24 2 20 -6 33 -2 42 -11 33 -9 25 -13 21 -10 17Z')
      p(hi,'M9 5L10 21 12 31 8 35 4 31 2 17 5 22 4 13Z M-4 36L9 39 7 42Z')
      if (!girl && !boss) {
        o(hi,'M-13 11L-2 12 -1 24 -5 26 -14 24Z',1.5)
        p(main,'M-12 16L-3 17 -2 22 -6 25 -12 23Z')
        line(ink,'M-13 15L-7 18 -2 16')
        p(front?trim:color,'M-8 14H-5V16H-8Z')
      } else {
        p(color,'M-11 0L-5 3 -10 18 -7 36 -11 32 -13 21Z')
        if(girl) {
          p(skin,'M-11 17L11 15 12 28 -11 31 -10 23Z')
          p(sun,'M-11 17L11 15 11 18 -1 21 -2 29 -11 30Z')
          p(ink,'M-12 15L12 13 12 16 -12 19Z M-12 29L12 27 13 30 -12 33Z')
        }
      }
    })
    bone(knee,ankle,37,width,()=>{
      o(main,'M-9 -4L2 -7 10 -4 12 1 9 8 12 14 10 16 10 25 7 32 8 36 -8 37 -11 32 -9 28 -13 21 -11 16 -14 11 -9 6Z')
      p(trouser,'M-8 -3L-4 -4 4 2 -7 9 1 7 -6 15 3 24 -6 22 5 32 -9 30 -8 27 -12 20 -10 16 -12 10 -7 6Z')
      p(hi,'M-1 -5L9 -3 10 1 7 4 6 0Z M8 6L10 14 6 12 8 23 3 20 4 10Z M-5 25L7 29 4 31Z')
      if (guard||tank||girl) {
        o(girl?shade:trouser,'M-10 8L8 6 11 11 8 34 -8 34 -10 21Z')
        p(girl?color:rim,'M0 12L8 9 6 31 3 29Z M-9 11L0 13 -5 17 -9 16Z')
        line(ink,'M-9 21L6 18 M-9 25L5 22',1.5)
      }
      o(trouser,'M-10 30L8 30 8 38 -8 38Z',1.3)
      line(hi,'M-7 33L6 33')
    })
    at(ankle,front?m.fa:m.ra,kick?1.1:1,1,()=>{
      o(hero||girl?color:fold,'M-8 -5L4 -6 7 -2 12 1 18 2 20 6 19 9 -8 9 -10 7 -9 1Z')
      p(hero||girl?shade:trouser,'M-7 -4L-2 -1 -2 3 9 5 -8 6Z')
      p(front?'#eee5c9':'#a8a0a0','M-8 5L0 6 18 5 18 8 -8 8Z M-3 3L5 -2 9 0 1 4Z')
      p(hero?trim:rim,'M-8 -2L-3 0 -3 2 -8 1Z M12 1L17 2 18 4 11 3Z')
      line(ink,'M3 -2L6 2 M6 -1L9 2 M-6 6V8')
    })
  }

  function coatTails() {
    at([m.x,m.y-5],m.lean*.5,wide,1,()=>{
      o(shade,'M-18 -13Q-22 7 -39 28L-34 27 -44 45 -18 39 -12 33 -10 38 0 32 6 4 16 28 27 24 15 -9Z')
      p(color,'M-14 -4L-5 -5 -12 17 -28 35 -24 21 -34 26Z M11 8L14 0 23 19 19 21Z')
      line(trim,'M-39 41L-20 36 -16 32 M17 25L24 22',1.5)
    })
  }
  function torso() {
    at([m.x,m.y],m.lean,wide,1,()=>{
      o(trouser,'M-16 -8L15 -8 16 8 8 12 -12 8 -17 4Z')
      p(fold,'M-12 2L8 1 12 6 -2 5 -9 8Z')
      // Layers of fabric wrap around the rib cage.
      o(ink,'M-13 -51L-22 -43 -18 -29 -15 -6 15 -6 18 -23 23 -34 18 -48 7 -54Z')
      p(girl?'#e4e2da':fold,'M-2 -48L14 -47 20 -35 10 -38 16 -31 -3 -34 3 -30 -3 -22 11 -26 14 -18 -7 -14Z')
      p(girl?'#bab6be':trouser,'M-6 -45L16 -40 21 -34 17 -28 5 -28 -1 -31 13 -31 6 -34Z')
      if(tank) {
        p(skin,'M-6 -51L14 -49 19 -35 15 -27 13 -15 -9 -13 -15 -40Z')
        p(deep,'M-12 -43L-5 -33 8 -31 15 -36 14 -30 5 -28 -1 -22 11 -24 11 -22 2 -19 9 -17 -7 -15Z')
        p(white,'M-4 -42L9 -40 11 -36 1 -37Z')
      }
      if(girl) {
        p(skin,'M-12 -20L14 -19 12 -6 -12 -7Z')
        p(sun,'M-9 -20L14 -19 13 -17 4 -16 -1 -10 0 -7 -10 -8Z')
      }
      o(shade,'M10 -51L17 -50 22 -43 24 -35 21 -24 18 -12 22 -9 12 -7 14 -22 16 -34Z',1.6)
      p(lit,'M14 -49L20 -44 22 -36 18 -28 18 -36Z')
      if (!tank) {
        o(color,'M-9 -57L1 -51 3 -42 1 -31 3 -27 -2 -18 1 -11 -8 -9 -19 -10 -22 -17 -19 -28 -24 -39 -21 -47Z')
        p(shade,'M-20 -45L-12 -42 -6 -34 -5 -29 0 -30 -11 -24 -2 -23 -7 -15 -2 -12 -16 -11 -21 -18 -16 -27Z')
        p(lit,'M-19 -46L-13 -51 -5 -51 -1 -43 -9 -44 -3 -34 -9 -38Z M-9 -20L-3 -21 -5 -17 -11 -14Z')
        line(trim,'M-1 -48L1 -42 -1 -32 1 -27 -4 -18 -2 -13',1.4)
        p(trouser,'M-19 -15L-2 -15 0 -10 -19 -10Z')
        p(trim,'M-6 -41L-2 -39 -3 -35 -6 -37Z')
      } else {
        o(shade,'M-20 -46L-11 -55 -7 -51 -8 -42 3 -11 -4 -8 -19 -34Z')
        line(trim,'M-9 -49L-11 -42 0 -12',1.5)
      }
      if(guard||gun) {
        o(trouser,'M-20 -39L18 -40 22 -31 16 -20 -12 -20Z')
        p(rim,'M-14 -37L17 -38 19 -32 4 -33 -6 -30Z')
        p(fold,'M-14 -28L18 -32 14 -23 2 -22 -4 -25Z')
        line(trim,'M6 -29L14 -31 M7 -26L15 -28')
      }
      // Belt buckle, harness, zip and stand-up collar.
      o(ink,'M-15 -9L16 -9 16 -2 -16 -3Z',1.3)
      p(fold,'M-14 -8L15 -8 15 -6 -14 -6Z')
      o(trim,'M5 -10H14V-2H5Z',1.4)
      p(shade,'M8 -8H12V-4H8Z')
      p(lit,'M-9 -10H-5V-2H-9Z M0 -10H2V-2H0Z')
      o(sun,'M-5 -64L8 -62 10 -48 5 -42 -7 -51Z')
      p(deep,'M-5 -63L7 -60 9 -51 5 -49 -5 -52Z')
      if(!tank) {
        o(color,'M-12 -47L-17 -60 -13 -63 0 -55 4 -44 -4 -48Z',1.8)
        p(shade,'M-14 -58L-2 -52 2 -46 -10 -51Z')
        line(lit,'M-14 -61L-1 -54',2)
      }
    })
  }

  const head=m.torso(4,-66)
  const headAngle=m.tilt+m.lean*.5
  function ponytail() {
    at([head[0]-10,head[1]-8],-.09*m.sway+(m.run||m.dash?.65:0),1,1,()=>{
      o(hair,'M2 3Q-4 -15 -17 -9C-33 0 -19 20 -42 29L-34 30 -43 36Q-24 37 -18 26L-20 33Q-9 25 -11 11Q-12 0 2 3Z')
      p(ink,'M-10 -1Q-17 4 -14 15Q-13 31 -35 34Q-21 28 -21 19L-27 25Q-20 16 -18 6Z')
      p(gloss,'M-3 -4Q-15 -11 -20 2L-18 2 -22 12Q-21 -2 -3 -4Z')
      o(trim,'M-4 -4L1 -6 4 2 -3 4Z',1.4)
    })
  }
  function face() {
    at(head,headAngle,girl?1:tank?1.1:.98,1,()=>{
      o(skin,'M-9 -7L-2 -13 10 -10 13 -5 12 0 15 4 12 5 12 9 9 14 3 13 -6 8 -10 2Z')
      p(sun,'M-9 -4L8 -8 12 -4 3 -3 1 1 5 4 10 5 5 6 6 10 10 12 4 12 -7 6Z')
      p(deep,'M-8 -1L-2 -4 -1 4 3 10 -6 6Z')
      p(white,'M9 -6L12 -4 9 -3 6 -3Z M11 1L14 4 11 4Z M5 3L9 3 7 5Z')
      o(sun,'M-5 0Q-11 -4 -8 3L-5 6 -3 5',1.3)
      line(deep,'M-7 1L-5 2 -5 4')
      if (act==='hurt'||m.ko) {
        line(ink,'M5 0L10 1 6 2',1.6)
        o(deep,'M5 8L11 7 10 10 6 10Z',1)
      } else {
        p('#fffbe4','M4 -1L11 0 10 2 7 2Z')
        p(ink,'M2 -4L7 -2 12 -2 11 0 10 0 10 2 8 2 8 0 4 -1Z M5 8L12 7 10 9Z')
        if(girl) p('#a4293f','M6 8L11 7 10 9 8 9Z')
      }
      if(girl) {
        o(hair,'M-9 3L-14 -3Q-17 -16 -4 -17L1 -20 2 -17Q15 -17 14 -5L12 -3 10 -9 8 -5 3 -2 4 -7 -1 1 -2 9 -5 2 -5 -2Z')
        p(gloss,'M-13 -5Q-10 -18 2 -15L-1 -12 6 -15 2 -10 -3 -9 -1 -12 -7 -10Z')
        line(trim,'M-6 5L-6 9',2)
      } else if(tank) {
        o(ink,'M-8 0L-11 -2 -9 -11 -5 -15 12 -15 13 -9 7 -7 1 -8 -2 1 -5 -2Z')
        p(gloss,'M-8 -9L-4 -14 10 -14 4 -11 -2 -11Z')
        p(ink,'M-3 4L5 9 11 10 12 8 12 12 10 16 2 15 -3 11Z')
        p(hair,'M-1 8L5 11 9 12 5 13Z')
      } else if (guard||gun) {
        o(trouser,'M-11 4L-14 0 -13 -9Q-7 -20 9 -14L14 -7 17 -5 16 -3 1 -3 -3 5Z')
        p(rim,'M-11 -4Q-10 -15 3 -14L11 -9 0 -11Z')
        line(color,'M-12 -3L-1 -6 15 -6',2)
        o('#21324b','M-2 -3L15 -4 13 3 4 4 -2 1Z',1.5)
        p(guard?'#77daf1':'#ffa234','M2 -2L13 -3 12 -1 7 0 4 2Z')
        o(fold,'M-3 2L4 4 12 3 13 10 8 15 0 13 -5 8Z',1.6)
        line(rim,'M3 7L10 6 M5 10L10 9',1.5)
      } else if(boss) {
        o(hair,'M-6 -2L-12 -1 -17 -8 -12 -7 -19 -14 -9 -13 -10 -19 0 -16 5 -19 5 -16Q17 -15 14 -5L11 -4 7 -8 5 -5 -1 -6 -2 3Z')
        p(gloss,'M-14 -12L-1 -12 -6 -16 5 -14 5 -16 11 -12 13 -7 6 -10 -2 -8Z')
        line(deep,'M3 -4L5 4')
        p(ink,'M-4 5L4 10 6 12 11 11 10 16 6 17Z')
      } else if(punk) {
        o(color,'M-11 3L-13 -6 -18 -8 -12 -10 -13 -18 -7 -15 -4 -22 1 -16 8 -20 9 -15 16 -15 11 -7 1 -6 -2 1 -6 -2Z')
        p(lit,'M-9 -13L-5 -10 -4 -16 1 -12 6 -17 6 -12 12 -14 8 -9 0 -9Z')
        line(trim,'M-7 5L-7 8',2)
      } else {
        o(hair,'M-9 6L-15 0 -10 0 -17 -7 -11 -7 -14 -15 -6 -12 -5 -20 1 -16 8 -20 7 -15 15 -16 12 -11 18 -10 11 -4 10 -8 5 -4 4 -9 -1 -2 -2 4 -6 -2 -9 0Z')
        p(ink,'M-11 -12L-4 -9 -1 -14 1 -10 10 -14 5 -9 13 -11 6 -6 6 -10 -1 -3 -3 1 -6 -4 -10 -3 -7 -6Z')
        p(gloss,'M-11 -12L-5 -10 -4 -17 0 -13 6 -17 2 -12 10 -14 5 -10 0 -10 -2 -12 -5 -8Z')
        line(rim,'M-10 -7L-6 -6',1.1)
      }
    })
  }
  function hand() {
    if(gun) {
      o(trouser,'M-6 -8L1 -11 18 -11 21 -9 28 -9 28 -2 17 -1 13 5 6 6 -4 4Z')
      p(rim,'M-5 -7L3 -10H17V-6H1L-1 -1Z M19 -8H26V-6H19Z')
      line(trim,'M4 -8V-4 M7 -8V-4 M10 -8V-4')
      o(fold,'M14 -11H19V-1H14Z',1.2)
      return
    }
    o(fist,'M-4 -5L2 -9 9 -9 13 -6 14 1 11 6 3 7 -4 4Z')
    p(wrap,'M-3 0L0 -4 3 0 10 1 13 -1 10 5 3 6 -3 4Z')
    p(glint,'M0 -5L3 -8 9 -8 11 -6 8 -4 8 -6 4 -4 4 -6Z')
    line(wrap,'M0 -5L3 -2 9 -2 13 -4 M8 -8L11 -2')
    line(ink,'M1 0L5 -2 9 0 8 2 5 3',1.25)
    line(glint,'M1 0L5 -1 8 0')
  }
  function arm(near) {
    let s=near?m.shoulderL:m.shoulderR
    let h=near?m.near:m.far
    const bend=mix(joint(s,h,29,25,1),near?[-36,-67]:[-57,-104],m.fall)
    const width=(near?1:.94)*(tank?1.41:girl?.8:boss?1.15:1)
    const sleeve=guard||gun||boss||girl
    bone(s,bend,29,width,()=>{
      o(sleeve?color:skin,'M-8 -3Q-3 -10 6 -5Q11 -3 8 9L10 17 7 25 5 30 0 34 -6 32 -8 25 -9 20 -8 12Q-12 2 -8 -3Z')
      p(sleeve?shade:deep,'M-7 -3L0 -5 -3 6 1 11 -4 10 0 18 -2 23 4 29 -2 32 -6 28 -8 18 -7 13Z')
      p(sleeve?lit:white,'M-4 -4Q2 -8 6 -2L6 4 4 1 0 0 -4 2Z M6 12L8 17 5 21 4 16Z')
      p(sleeve?shade:sun,'M-5 12L1 15 7 10 2 19 -1 22 -4 18Z')
      if(hero) {
        o(color,'M-9 -2Q-5 -10 3 -7L8 -4 10 1Q2 -3 -3 2L-8 8Z',1.4)
        p(lit,'M-8 -2L-4 -6 2 -6 7 -3 -1 -3 -6 1Z')
        line(trim,'M-8 6Q-4 -5 6 -2',1.2)
      }
      if(!sleeve) {
        o(hero?trouser:shade,'M-9 8Q-1 13 8 8L9 13Q0 18 -9 14Z',1.3)
        line(hero?lit:trim,'M-7 11L0 13 6 11',1.3)
      } else {
        o(fold,'M-10 -2L-5 -7 3 -7 9 -3 10 5 6 10 -10 8Z',1.4)
        p(rim,'M-9 2L-6 -5 3 -6 7 -3 -4 -2Z')
        p(trim,'M-6 1L0 3 6 0 5 4 0 6 -6 4Z')
      }
    })
    bone(bend,h,25,width,()=>{
      o(sleeve?shade:skin,'M-5 -3Q0 -7 6 -2L9 5 6 15 5 24 -6 24 -8 13 -9 5Z')
      p(sleeve?lit:white,'M0 -4L5 -1 7 6 4 10 3 3 -2 -1Z')
      p(sleeve?trouser:sun,'M-6 -2L-5 1 -2 7 1 16 -5 14 -8 5Z')
      o(fist,'M-9 6Q-2 10 9 6L7 18 6 26 -6 26 -7 19Z',1.6)
      p(wrap,'M-8 8L-1 10 -3 13 2 15 -1 17 1 24 -5 25Z')
      line(glint,'M4 10L7 9 5 21',1.7)
      line(wrap,'M-6 14L7 11 M-5 17L6 14 M-5 18L5 20 M-5 23L5 22')
      if (!band) p(lit,'M-4 12L5 10 4 14 -3 16Z')
    })
    const angle=gun?0:Math.atan2(h[1]-bend[1],h[0]-bend[0])*.86
    at(h,angle,width,width,hand)
  }
  c.save()
  c.lineJoin='round';c.lineCap='round'
  const scale=tank?1.11:girl?.95:boss?1.13:punk?.97:1
  c.scale((a.face===-1?-1:1)*scale,scale)
  if (m.ko) {
    c.translate(34*m.fall,6*m.fall-15*sin(PI*m.fall))
    c.rotate(-.88*m.fall)
  }
  if(girl) ponytail()
  if(boss||gun) coatTails()
  leg(false)
  arm(false)
  leg(true)
  torso()
  face()
  arm(true)
  c.restore()
}

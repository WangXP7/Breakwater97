// No button is disabled by a cooldown: it must still accept buffered taps.
const touch=globalThis.matchMedia?.('(pointer:coarse),(max-width:800px)')
let visible,controls
export function refreshTouch(layer,p) {
 if(!touch?.matches)return
 if(!visible?.isConnected){
  visible=layer.querySelector('.touch')
  if(!visible)return
  controls=Object.fromEntries([...visible.querySelectorAll('[data-press]')].map(b=>[b.dataset.press,b]))
 }
 const update=(action,value,off,highlight,ratio=0)=>{
  const button=controls[action],text=button.lastElementChild
  const turn=Math.round(ratio*72)*5+'deg'
  if(text.textContent!==value)text.textContent=value
  if(button.dataset.turn!==turn){
   button.dataset.turn=turn
   button.style.setProperty('--cd',turn)
  }
  button.classList.toggle('cooling',off)
  button.classList.toggle('charged',highlight)
 }
 for(const k of ['heavy','skill','dash']){
  const time=p[k+'Cd']
  const short=k==='dash'&&p.stamina<24
  update(k,time>0?Math.max(.1,time).toFixed(1):short?'力竭':'',time>0||short,false,time/p[k+'Max'])
 }
 update('heal','×'+p.heals,!p.heals||p.hp>=p.maxHp,p.anim==='heal')
 update('ult',p.energy>=100?'MAX':Math.floor(p.energy)+'%',p.energy<100,p.energy>=100,1-p.energy/100)
 update('attack',p.counter>0?p.counterKind==='parry'?'反击':'追击':'',false,p.counter>0)
 update('guard','',p.locked,p.anim==='guard')
 update('sprint','',p.locked,p.regenDelay>0&&p.anim==='run')
}

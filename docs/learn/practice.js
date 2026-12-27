import {cases,observe,judge,report,renderCard} from './model.mjs'
const el = id => document.getElementById(id)
const set = (id,value) => { el(id).textContent = value }
const press = (id,state) => el(id).setAttribute('aria-pressed',String(state))
const modes = ['before','after','fixed']
const tabs = [...document.querySelectorAll('[data-id]')]
let previousNote=''
let index=0, mode='after', attempts={}, solved=false, cardMode='task', custom=false
const completed=new Set()
const current=()=>cases[index]

function show(modeName) {
  mode=modeName
  const c=current(), info=observe(c,mode)
  for(const id of modes) press(id,id===mode)
  set('buy',info.label)
  el('buy').classList.toggle('compact',index===0 && mode==='before')
  set('delivery',info.note)
  const n=attempts[mode]||0
  set('count',n+' '+c.noun+(n===1?'':'s'))
  const logs=modes.filter(id=>attempts[id]).map(id=>{
    const count=attempts[id]
    return el(id).textContent+' — 1 tap, '+count+' '+c.noun+(count===1?'':'s')
  })
  set('log',logs.join('\n')||'No taps yet. Try the button in the sample store.')
  el('log').classList.toggle('checked',logs.length>0)
  el('choices').disabled=!attempts.after || solved
  el('choices').hidden=solved
  set('hint',solved?(index===2?'You checked the result. Write down what you observed.':'You checked the result. Try the next task without a hint.'):!attempts.after?
    (mode==='before'?'Switch to AI edit and try the updated button.':'Try the AI edit once to unlock the choices.'):
    'Each tap starts a fresh trial. Compare the results before you decide.')
  el('next').hidden=!solved
  set('next',index===2?'Write a handoff':'Next case · '+cases[(index+1)%3].title)
  set('progress',completed.size+' of 3 cases solved this visit')
}
function message(text,done=false) {
  solved=done
  if (done) completed.add(index)
  set('result',text)
  el('result').classList.toggle('good',done)
}
function start(i) {
  index=i
  attempts={}
  const c=current()
  message('')
  tabs.forEach((t,j)=>t.setAttribute('aria-pressed',String(i===j)))
  set('brief',c.goal+' '+c.preserve)
  for(const id of ['item','price','detail']) set(id,c[id])
  set('explain',c.problem+' '+c.repair)
  set('code',c.code)
  el('why').hidden=true
  el('why').open=false
  el('fixed').hidden=true
  show('after')
}
for (const tab of tabs) tab.onclick=()=>start(Number(tab.dataset.id))
for (const id of modes) el(id).onclick=()=>show(id)
el('reset').onclick=()=>start(index)
el('buy').onclick=()=>{
  const c=current()
  attempts[mode]=observe(c,mode).events.length
  if (mode==='fixed' && attempts.fixed===1){
    message('One tap, one '+c.noun+'. You kept '+c.changed+' and '+c.lost+'.',true)
  }
  show(mode)
  if (solved && mode==='fixed') el('next').focus()
}
for(const choice of ['keep','undo','repair']) el(choice).onclick=()=>{
  const answer=judge(current(),choice)
  message(answer.text,answer.done)
  el('why').hidden=false
  if (answer.mode==='fixed') el('fixed').hidden=false
  show(answer.mode)
  if (solved) el('next').focus()
  else if (answer.mode!=='after') el('buy').focus()
}
el('next').onclick=()=>{
  if (index===2) location.hash='tools'
  else { start(index+1);el('title').focus() }
}
el('about').onclick=()=>el('help').showModal()
el('close').onclick=()=>el('help').close()

const fields=['goal','preserve','verify','proof','state']
function render() {
  const r=report(Object.fromEntries(fields.map(id=>[id,el(id).value.trim()])))
  set('verdict',({failed:'A check failed. ',unknown:'Still unverified. ','reported pass':'You reported a pass. '})[r.status]+r.next)
  for(const id of ['task','handoff','json']) press(id,id===cardMode)
  set('output',renderCard(r,cardMode))
  el('approved').checked=false
  el('copy').disabled=el('save').disabled=true
  set('notice','')
}
function clearPrevious(){
  previousNote=''
  el('oldNote').hidden=true
  set('previous','')
}
function useCase(){
  clearPrevious()
  const c=current()
  for(const id of ['goal','preserve','verify']) el(id).value=c[id]
  el('goal').value='Practice only. '+c.goal
  el('state').value=solved?'passed':attempts.after && c.duplicate?'failed':'unknown'
  el('proof').value=solved?'Simulation. '+el('result').textContent:attempts.after?'Simulation. '+el('log').textContent:''
  custom=false
  cardMode='handoff'
  render()
}
for (const id of fields) el(id).oninput=()=>{
  custom=true
  if (['goal','preserve','verify'].includes(id) && (el('proof').value || el('state').value!=='unknown')) {
    el('state').value='unknown'
    if(el('proof').value)previousNote=el('proof').value
    el('proof').value=''
    el('oldNote').hidden=!previousNote
    set('previous',previousNote)
  }
  render()
}
for(const id of ['task','handoff','json']) el(id).onclick=()=>{cardMode=id;render()}
el('blank').onclick=()=>{
  if(custom && !confirm('Clear these notes and start a new task?'))return
  clearPrevious()
  for(const id of fields)el(id).value=id==='state'?'unknown':''
  custom=true
  cardMode='task'
  render()
  el('goal').focus()
}
el('useCase').onclick=()=>{
  if(!custom || confirm('Replace your notes with this practice result?')) useCase()
}
el('approved').onchange=()=>{el('copy').disabled=el('save').disabled=!el('approved').checked}
el('copy').onclick=async()=>{
  if(!el('approved').checked)return
  const text=el('output').textContent
  try {
    await navigator.clipboard.writeText(text)
    if(el('output').textContent===text)set('notice','Copied the preview.')
  } catch {set('notice','Select the preview text to copy it, or download it.')}
}
el('save').onclick=()=>{
  if(!el('approved').checked)return
  const a=document.createElement('a')
  a.download=cardMode==='json'?'check.json':cardMode+'.txt'
  a.href=URL.createObjectURL(new Blob([el('output').textContent],{type:'text/plain'}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function navigate() {
  const tools=location.hash==='#tools'
  el('tools').hidden=!tools
  el('practice').hidden=tools
  for(const id of ['practice','tools']) {
    const link=el(id+'Nav')
    if(link.hash===(tools?'#tools':'#practice'))link.setAttribute('aria-current','page')
    else link.removeAttribute('aria-current')
  }
  if(tools && !custom) useCase()
  if(tools || location.hash==='#practice')el(tools?'toolsTitle':'title').focus({preventScroll:true})
  window.scrollTo(0,0)
}
window.onhashchange=navigate
start(0)
navigate()

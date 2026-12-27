import {cases,observe,judge,verified,report,renderCard} from './model.mjs'
const el = id => document.getElementById(id)
const set = (id,value) => { el(id).textContent = value }
const press = (id,state) => el(id).setAttribute('aria-pressed',String(state))
const modes = ['before','after','fixed']
const tabs = [...document.querySelectorAll('[data-id]')]
let previousNote='', index=0, cardMode='task', custom=false
const fresh=()=>({mode:'after',attempts:{},choice:null,reason:null,feedback:''})
const sessions=cases.map(fresh)
const current=()=>cases[index]
const label=id=>el(id).textContent
const countText=(c,n)=>n+' '+c.noun+(n===1?'':'s')
const lines=(c,s)=>modes.filter(id=>id in s.attempts).map(id=>
  label(id)+' — 1 tap, '+countText(c,s.attempts[id])).join('\n')
const finished=()=>cases.filter((c,i)=>verified(c,sessions[i])).length
function draw(){
  const s=sessions[index], c=current(), mode=s.mode
  const done=verified(c,s), tested='after' in s.attempts
  const chosen=s.choice===c.decision
  const ready=chosen && (c.target in s.attempts)
  const data=observe(c,mode)
  for(const id of modes)press(id,id===mode)
  el('fixed').hidden=!(chosen && c.target==='fixed')
  set('buy',data.label)
  el('buy').classList.toggle('compact',index===0 && mode==='before')
  set('delivery',data.note)
  set('count',mode in s.attempts?'1 tap · '+countText(c,s.attempts[mode]):'Not tested')
  set('log',lines(c,s)||'Try the store button. Each tap starts a fresh test.')
  el('log').classList.toggle('checked',tested)
  const active=chosen?c.target:'after'
  const reviewing=mode!==active
  const pending=chosen && !ready
  set('step',reviewing?'Comparing '+label(mode)+'. Return to '+label(active)+' to continue.':
    done?'Checked · '+label(active):pending?c[s.choice]:!tested?'Tap “'+data.label+'” once.':ready?'Which observation supports your choice?':'Review the test result.')
  set('checkTitle',reviewing?'Compare versions':done?'Case complete':ready?'Check your reasoning':pending?'Test your decision':tested?'Review the result':'Test the edit')
  set('hint',reviewing?'You are looking at '+label(mode)+'. Your decision stays saved.':done?c.takeaway:ready?'Choose the statement that matches your test.':pending?c[s.choice]:tested?'Compare the result with the request.':'Try the AI edit first. No real orders or emails.')
  el('choices').hidden=!tested || chosen || reviewing
  el('reasons').hidden=!ready || done || reviewing
  el('return').hidden=!reviewing
  set('return','Return to '+label(active))
  const undoPreview=reviewing && !chosen && s.choice==='undo' && mode==='before'
  set('result',undoPreview?s.feedback:reviewing?'Viewing '+label(mode)+'. The test log keeps each version separate.':done?c.success:s.feedback)
  el('result').classList.toggle('good',done && !reviewing)
  el('why').hidden=!done || reviewing
  const total=finished()
  el('next').hidden=!done || reviewing
  const next=cases.findIndex((item,i)=>!verified(item,sessions[i]))
  set('next',next<0?'Write a handoff':'Next case · '+cases[next].title)
  set('progress',total+' of 3 cases solved')
  el('summary').hidden=total!==cases.length
  tabs.forEach((tab,i)=>{
    pressTab(tab,i===index)
    tab.textContent=(verified(cases[i],sessions[i])?'✓ ':i+1+'. ')+cases[i].title
  })
}
function pressTab(tab,active){tab.setAttribute('aria-pressed',String(active))}
function start(i){
  index=i
  const c=current()
  set('brief',c.goal+' '+c.preserve)
  for(const id of ['item','price','detail'])set(id,c[id])
  set('explain',c.problem)
  set('code',c.code)
  el('why').open=false
  set('question',c.question)
  el('answers').replaceChildren(...c.reasons.map((text,n)=>{
    const button=document.createElement('button')
    button.textContent=text
    button.onclick=()=>{
      const s=sessions[index]
      s.reason=n
      s.feedback=n===c.answer?'':['Compare the delivery days on Original and Repair.', 'Count the notes in each row. Did the schedule change?', 'Check the fee on the button. This is a simulation.'][index]
      draw()
      if(verified(c,s))el('next').focus()
      else el('result').scrollIntoView({block:'nearest'})
    }
    return button
  }))
  draw()
}
for(const tab of tabs)tab.onclick=()=>start(Number(tab.dataset.id))
for(const id of modes)el(id).onclick=()=>{sessions[index].mode=id;draw()}
el('return').onclick=()=>{
  const s=sessions[index]
  s.mode=s.choice===current().decision?current().target:'after'
  draw()
  el('buy').focus()
}
el('reset').onclick=()=>{sessions[index]=fresh();start(index);el('buy').focus()}
el('buy').onclick=()=>{
  const s=sessions[index], c=current()
  s.attempts[s.mode]=observe(c,s.mode).events.length
  draw()
  if(!el('reasons').hidden)el('answers').firstElementChild.focus()
  else if(!el('choices').hidden)el('keep').focus()
  else if(!el('return').hidden)el('return').focus()
}
for(const choice of ['keep','undo','repair'])el(choice).onclick=()=>{
  const s=sessions[index], a=judge(current(),choice)
  s.choice=choice
  s.feedback=a.correct?'':a.text
  s.mode=a.mode
  draw()
  if(!el('reasons').hidden)el('answers').firstElementChild.focus()
  else if(a.correct)el('buy').focus()
  else if(!el('return').hidden)el('return').focus()
  else el('result').scrollIntoView({block:'nearest'})
}
el('next').onclick=()=>{
  const next=cases.findIndex((c,i)=>!verified(c,sessions[i]))
  if(next<0)location.hash='tools'
  else {start(next);el('title').focus()}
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
  const s=sessions[index]
  const passed=verified(c,s)
  el('state').value=passed?'passed':'after' in s.attempts && s.attempts.after!==1?'failed':'unknown'
  el('proof').value=passed?'Simulation. '+c.success:'after' in s.attempts?'Simulation. '+lines(c,s):''
  set('context','Practice handoff · '+c.title)
  custom=false
  cardMode='handoff'
  render()
}
for (const id of fields) el(id).oninput=()=>{
  set('context','Your own task · Practice results stay separate.')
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
  set('context','Your own task · Practice results stay separate.')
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
  if(tools){
    if(!custom)useCase()
    else{
      set('context','Your draft is still open. To load '+current().title+', choose “Use my current practice result” below.')
      render()
    }
  }
  if(tools || location.hash==='#practice')el(tools?'toolsTitle':'title').focus({preventScroll:true})
  window.scrollTo(0,0)
}
window.onhashchange=navigate
start(0)
navigate()

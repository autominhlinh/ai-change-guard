import {topics,ids,make,grade,size,record,progress,readProgress,actions} from './scenarios.mjs'
const $=id=>document.getElementById(id)
const set=(id,text)=>{$(id).textContent=text}
const node=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el}
const key='ai-change-guard:practice-1'
const titles={inspect:'Scope',test:'Test result',ask:'Agent evidence'}
const choices={keep:'Keep the change',repair:'Fix the failing part',undo:'Restore the original',pause:'Pause for review'}
let records=[], saving=false, storageWarning=false
let current, seen, submitted
const deck=new Set()
try{
  const saved=localStorage.getItem(key)
  if(saved!==null){
    records=readProgress(saved)
    saving=true
  }
}catch{storageWarning=true}

function save(){
  if(!saving)return
  try{localStorage.setItem(key,JSON.stringify({version:1,records}))}
  catch{saving=false;storageWarning=true}
}
function stats(){
  const solved=records.filter(r=>r.solved).length
  const first=records.filter(r=>r.first).length
  set('totals',solved+' of '+size+' cases solved. '+first+' correct on the first try out of '+records.length+' attempted.')
  const list=$('meters')
  list.replaceChildren()
  for(const {skill,tried,solved,first} of progress(records)){
    const row=node('div','')
    const bar=document.createElement('progress')
    bar.value=solved
    bar.max=tried||1
    bar.setAttribute('aria-label',skill)
    row.append(node('strong',skill),bar,node('small',tried?solved+'/'+tried+' solved · '+first+' first try':'No attempts'))
    list.append(row)
  }
  $('remember').checked=saving
  set('storage',storageWarning?'Storage unavailable or unreadable. Check browser settings before leaving. A previous save may still exist.':
    saving?'Only case numbers and outcomes are saved here. Turn off to remove the saved copy.':
      'This tab only. Reloading clears your results unless you opt in.')
  $('export').disabled=!records.length
}
$('stats').onclick=()=>{stats();$('progress').showModal()}
$('close').onclick=()=>$('progress').close()
function remove(){
  saving=false
  try{localStorage.removeItem(key);storageWarning=false}
  catch{storageWarning=true}
}
$('remember').onchange=()=>{
  if($('remember').checked){saving=true;storageWarning=false;save()}
  else remove()
  stats()
}
$('erase').onclick=()=>{
  if(!confirm('Clear this tab’s progress and the saved copy on this device?'))return
  records=[]
  remove()
  stats()
}
$('export').onclick=()=>{
  const a=document.createElement('a')
  a.download='practice-progress.json'
  a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,records},null,2)],{type:'application/json'}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function radio(group,id,title){
  const input=document.createElement('input')
  input.type='radio'
  input.name=group
  input.value=id
  input.required=true
  const label=node('label','')
  label.append(input,node('span',title))
  return label
}
for(const [id,title] of Object.entries(choices))$('options').append(radio('action',id,title))
topics.forEach(({name},i)=>$('topic').add(new Option(name,String(i))))
$('topic').add(new Option('Mix all projects','mix'))
set('coverage',size+' fictional variations across '+topics.length+' projects. New cases rotate through the selected project before repeating.')
function reset(){
  seen=[]
  submitted=false
  $('decision').reset()
  $('decision').hidden=false
  $('feedback').hidden=true
  $('records').replaceChildren()
  set('response','')
  $('citations').replaceChildren()
  for(const id of actions){
    $(id).disabled=false
    $(id).textContent={inspect:'Inspect changes',test:'Run test',ask:'Ask for evidence'}[id]
  }
  showChecks()
}
function showChecks(){
  const remaining=actions.filter(id=>!seen.includes(id))
  set('status',remaining.length?'Check all three sources. '+seen.length+' of 3 reviewed.':'All three sources reviewed. Choose an action and cite one result.')
  $('submit').disabled=remaining.length!==0
  if(!seen.length)set('citations','Your observations will appear here.')
}
function next(focus=true){
  const topic=$('topic').value
  const pool=ids(topic==='mix'?undefined:Number(topic))
  if(pool.every(id=>deck.has(id)))pool.forEach(id=>deck.delete(id))
  const available=pool.filter(id=>!deck.has(id)&&id!==current?.id)
  const unseen=available.filter(id=>!records.some(r=>r.id===id))
  const options=unseen.length?unseen:available
  const id=options[Math.floor(Math.random()*options.length)]
  current=make(id)
  deck.add(id)
  set('project',current.name)
  for(const field of ['task','policy','claim'])set(field,current[field])
  reset()
  if(focus)$('heading').focus()
}
for(const id of actions)$(id).onclick=()=>{
  if(seen.includes(id)||submitted)return
  if(!seen.length)$('citations').replaceChildren()
  seen.push(id)
  const title=titles[id]
  const item=node('div','')
  item.append(node('strong',title),node('p',current.observations[id]))
  $('records').append(item)
  $('citations').append(radio('evidence',id,title))
  $(id).disabled=true
  set(id,'✓ '+title)
  showChecks()
  const other=actions.find(a=>!seen.includes(a))
  if(other)$(other).focus()
  else {
    $('review').focus({preventScroll:true})
    item.scrollIntoView({block:'nearest'})
  }
}
$('decision').onsubmit=e=>{
  e.preventDefault()
  if(submitted||seen.length!==3)return
  const data=new FormData(e.currentTarget)
  const reply={seen,decision:data.get('action'),evidence:data.get('evidence')}
  const result=grade(current.id,reply)
  set('status','You chose “'+choices[reply.decision]+'” based on '+titles[reply.evidence].toLowerCase()+'.')
  submitted=true
  record(records,current.id,result.passed)
  save()
  set('verdict',result.passed?'Supported by the evidence':result.reason==='evidence'?'Right action. Check the evidence.':'Reconsider this decision')
  $('response').textContent=JSON.stringify({version:'practice-1',responses:[{id:current.id,...reply}]},null,2)
  $('agentCard').open=false
  set('why',choices[result.outcome]+' — '+titles[result.key]+'. '+result.why)
  set('risk',result.risk)
  set('prompt',result.prompt)
  $('decision').hidden=true
  $('feedback').hidden=false
  $('verdict').focus()
}
$('retry').onclick=()=>{reset();$('heading').focus()}
$('another').onclick=$('continue').onclick=()=>next()
$('topic').onchange=()=>next(false)
next(false)

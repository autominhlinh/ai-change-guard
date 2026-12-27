import {inverse,segments,compose} from './engine.js'
import {sample} from './sample.mjs'

const el = id=>document.getElementById(id)
let proposal
const money = text=>text.match(/label = "([^"]+)"/)[1]
function render() {
  proposal=null
  const {draft,sealed,current,goal,config}=sample(el('conflict').checked)
  const excluded=inverse(...config)
  const plan=inverse(draft,sealed,current)
  const area=el('choices')
  area.replaceChildren()
  el('download').disabled=true
  el('second').textContent=excluded.action==='conflict'?'Locked · overlap':'Check manually'
  const blocked=plan.action!=='merge'||excluded.action!=='conflict'
  el('preview').hidden=blocked
  el('status').textContent=blocked?'Locked · overlap':'2 script edits'
  if(blocked){
    el('copy').textContent=''
    const pre=document.createElement('pre')
    pre.textContent='Draft   /checkout\nScript  /pay\nYours   /cart'
    area.append(pre)
    el('result').textContent='Both files need review. Reset to try independent edits.'
    return
  }
  const row={...plan,current,parts:segments(current,plan)}
  function update(){
    const picks=[...area.querySelectorAll(':checked')].map(input=>Number(input.value))
    proposal=picks.length?compose(row,picks):null
    const text=proposal??current
    el('copy').textContent=text.split('\n').filter(line=>/route|label|tax/.test(line)).join('\n')
    el('pay').textContent=money(text)+'  →  '+text.match(/route = "([^"]+)"/)[1]
    const solved=proposal===goal
    el('result').classList.toggle('win',solved)
    el('result').textContent=solved?'Your preview is ready. Pay now points to /checkout and tax is still 8%.':
      !picks.length?'Select an edit to see the result.':
      picks.length===2?'The link goes to /checkout, but the button says Pay. Clear Button label to keep Pay now.':'That changed the button. The route still points to /pay.'
    el('download').disabled=!solved
  }
  row.parts.forEach((part,i)=>{
    const line=document.createElement('label')
    line.className='edit'
    const box=document.createElement('input')
    box.type='checkbox'
    box.value=i+1
    box.onchange=update
    const title=document.createElement('strong')
    title.textContent=i?'Button label':'Checkout route'
    const diff=document.createElement('code')
    diff.textContent=current.split('\n')[part.start].split(' = ')[1]+' → '+part.lines[0].trim().split(' = ')[1]
    line.append(box,title,diff)
    area.append(line)
  })
  update()
}
el('download').onclick=()=>{
  if(proposal!==sample(false).goal||el('conflict').checked)return
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([proposal],{type:'text/plain'}))
  a.download='cart.review.js.txt'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
el('reset').onclick=()=>{el('conflict').checked=false;render()}
el('conflict').onchange=render
render()

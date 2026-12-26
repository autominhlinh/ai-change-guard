import { inverse, segments, compose } from './engine.js'

const byId = id => document.getElementById(id)
const draft = 'const route = "/checkout"\nconst currency = "USD"\nconst label = "Pay"\nconst country = "US"\nconst tax = 0.06\n'
const sealed = draft.replace('/checkout','/pay').replace('"Pay"','"Pay now"')
const checked = new Set()
let proposal

function render() {
  const overlap = byId('conflict').checked
  const current = sealed.replace('0.06','0.08').replace('/pay',overlap?'/cart':'/pay')
  const recovery = inverse(draft,sealed,current)
  const blocked = recovery.action==='conflict'
  const area = byId('choices')
  area.replaceChildren()
  byId('later').textContent = overlap?'09:16 · Tax and route':'09:16 · Tax rate'
  byId('status').textContent = blocked?'Conflict':'Ready'
  byId('status').classList.toggle('blocked',blocked)
  byId('preview').hidden = blocked
  byId('download').disabled = true
  proposal = null
  if (blocked) {
    const p = document.createElement('p')
    p.textContent = 'You edited the same route after the agent. Compare all three versions manually. Export is blocked for the entire checkpoint.'
    const versions = document.createElement('pre')
    versions.textContent = 'Draft    /checkout\nAgent    /pay\nYours    /cart'
    area.append(p,versions)
    byId('result').textContent = 'No files changed.'
    return
  }
  const row = {...recovery,current,parts:segments(current,recovery)}
  function update() {
    proposal = checked.size?compose(row,[...checked]):null
    byId('copy').textContent = proposal ?? current
    byId('download').disabled = !proposal
    byId('result').textContent = checked.size?
      checked.size+' of 2 edits reversed · Your tax rate stays at 8%.':'Select a change to undo.'
  }
  row.parts.forEach((part,i)=>{
    const label = document.createElement('label')
    const box = document.createElement('input')
    box.type = 'checkbox'
    box.checked = checked.has(i+1)
    box.addEventListener('change',()=>{
      if(box.checked) checked.add(i+1)
      else checked.delete(i+1)
      update()
    })
    const title = document.createElement('b')
    title.textContent = i===0?'Undo route change':'Undo button text'
    const diff = document.createElement('code')
    diff.textContent = current.split('\n')[part.start].split(' = ')[1]+' → '+part.lines[0].trim().split(' = ')[1]
    label.append(box,title,diff)
    area.append(label)
  })
  update()
}
byId('download').onclick = ()=>{
  if(!proposal) return
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([proposal],{type:'text/plain'}))
  a.download = 'checkout.review.js.txt'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
byId('conflict').onchange = render
function reset() {
  byId('conflict').checked=false
  checked.clear()
  checked.add(1)
  render()
}
byId('reset').onclick = reset
reset()

'use strict'
const get=id=>document.getElementById(id)
const tabs=['saved','current','copy']
let round=0, stage=0, view='current'
const compare=new Set()
function preview(name){
  view=name
  compare.add(name)
  for(const key of tabs)get(key).setAttribute('aria-pressed',String(key===name))
  const raised=round===0&&name==='current'
  get('fee').textContent=raised?'$6.00':'$1.00'
  get('total').textContent=raised?'$18.00':'$13.00'
  get('order').style.width=name==='saved'?'55%':'100%'
  get('caption').textContent={saved:'Before the edit · saved locally',current:'On disk · after the interruption',copy:'Recovery copy · working files untouched'}[name]
}

function file(name,status,alert=false){
  const row=document.createElement('div')
  row.className='file'
  const label=document.createElement('span')
  label.textContent=status
  if(alert)label.className='alert'
  row.append(name,label)
  get('files').append(row)
}

function choice(label,action){
  const button=document.createElement('button')
  button.textContent=label
  button.onclick=()=>{
    if(typeof action==='string')get('feedback').textContent=action
    else action()
  }
  get('actions').append(button)
}

function show(next,focus=true){
  stage=next
  get('step').textContent=(round?'02  /  New agent':'01  /  Quota interruption')+'   ·   '+(stage===3?'Result':'Step '+(stage+1)+' of 3')
  get('feedback').textContent=''
  get('actions').replaceChildren()
  get('files').replaceChildren()
  get('copy').hidden=round===1||stage<2
  const heading=(title,text)=>{
    get('title').textContent=title
    get('story').textContent=text
    if(focus)get('title').focus()
  }
  if(stage===0){
    compare.clear()
    preview('current')
    heading(round?'A teammate offers a fresh task.':'“Done. Only the button changed.”',
      round?'Same request, separate checkout. The designer left a handoff note. Check both views before accepting the task.':
        'That was the last message. Switch between Checkpoint and Working files. Does the bill still match?')
    file('button.css','Allowed to change')
    file('fee.js','Watch only')
    const decide=raised=>{
      if(compare.size<2)get('feedback').textContent='Look at the checkpoint and the working files first.'
      else if(raised===!!round)get('feedback').textContent='Check the service fee in each view. The two drinks cost $12 in both.'
      else show(1)
    }
    choice('The total stayed the same',()=>decide(false))
    choice('The total went up',()=>decide(true))
  }else if(stage===1){
    heading(round?'The files match the offer.':'The fee rose by $5.',
      round?'The designer saved a note. The files have stayed the same since the offer. One check remains before you take over.':
      'The agent changed a watched file. Edits are on hold. Keep the wider button and investigate the fee without touching the working files.')
    file('button.css','Wider button')
    file('fee.js',round?'Unchanged':'$1 → $6',!round)
    if(round){
      choice('Start editing right away','Another writer may still be working. A matching note cannot confirm they stopped.')
      choice('Check who is still writing',()=>show(2))
    }else{
      choice('Restore both files in place','That would lose the wider button and could overwrite later work. Try a separate copy.')
      choice('Preview just the fee fix in a copy',()=>{compare.clear();preview('copy');show(2)})
    }
  }else if(stage===2){
    heading(round?'The designer has stopped.':'Which version should you test?',
      round?'You confirmed the previous writer stopped. You reviewed the saved scope. Claim the task and check the files again.':
      'Switch between Copy and Working files. The original still has a $6 fee. A copy lets you test the fix while the original stays on hold.')
    file('button.css','Wide')
    file('fee.js',round?'No drift':'Copy · $1')
    if(round){
      choice('Claim and recheck',()=>show(3))
      choice('Reuse the old writer’s session','Claim with a new writer identity so the previous agent cannot save another checkpoint.')
    }else{
      choice('Test the copy',()=>{
        if(!compare.has('current')||view!=='copy')get('feedback').textContent='Compare Working files with Copy, then return to Copy to test it.'
        else show(3)
      })
      choice('Accept the original','The original still charges $18. Keep the hold until someone reviews the fee change.')
    }
  }else{
    heading(round?'Ready to resume.':'The copy passes. The hold stays.',
      round?'A fresh check matched the offer after the claim. Only the button is in scope. Run the checkout test again before finishing.':
      'The copy has a wide button and a $13 total. You preserved the original for review. Try a second task where another agent offers a clean handoff.')
    file('Working files',round?'Match · $13':'Hold · $18',!round)
    file(round?'Next step':'Recovery copy',round?'Test checkout':'Wide · $13')
    choice(round?'Practice again':'Switch agents →',()=>{round=1-round;show(0)})
  }
}
for(const tab of tabs)get(tab).onclick=()=>preview(tab)
get('reset').onclick=()=>{round=0;show(0);get('current').focus()}
show(0,false)

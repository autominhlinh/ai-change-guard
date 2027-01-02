import {counts} from './checks.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {daily} from './daily.mjs'
import {check,hash} from './studio.mjs'
import {directory} from './recovery/recover.mjs'

const labels={
  'plan-auto':'Checks pinned','run-check':'Saved before check','end-check':'Evidence captured','send-to':'Recipient selected',
  'plan-checks':'Checks planned','start-check':'Check started','record-check':'Result reported',
  begin:'Checkpoint created',claim:'Writer changed',mark:'Progress saved',offer:'Handoff offered',
  review:'Review requested',finish:'Selection checked',verify:'Evidence compared',resume:'Resume checked',
  recover:'Recovery requested',label:'Alert classified',close:'Task closed',pause:'Pause saved'
}
const modes={
  OPEN:['In progress','Check the owner and the current diff before claiming.'],
  OFFERED:['Ready for handoff','Confirm the outgoing writer stopped, then inspect and claim.'],
  REVIEW_DRIFT:['Changes to review','Compare the selection with the last saved checkpoint.'],
  VERIFY_ONLY:['Verify only','Recheck the saved result and behavior. Keep edits closed.'],
  STOP:['On hold','Resolve the warning before any further edit.'],
  UNKNOWN:['Check records','Inspect the local store. Never remove a busy lock automatically.'],
  CLOSED:['Closed','The operator reported a pass. This is a historical record.'],
  HELD:['Closed with hold','The last check or the operator outcome needs attention.']
}
function card(base,id,pending){
  let progress='',attention=false
  let events=[],group='Unknown',mode='UNKNOWN',count='',detail=''
  try{
    const home=directory(path.join(base,id))
    check(!['busy','unreadable','no-daily-record'].includes(pending?.phase),'BUSY')
    let last=null
    for(const f of fs.readdirSync(home).filter(x=>/^daily-\d{6}\.json$/.test(x)).sort()){
      const p=path.join(home,f),st=fs.lstatSync(p)
      check(st.isFile()&&st.nlink===1&&st.size<=262144,'BAD_RECORD')
      const e=JSON.parse(fs.readFileSync(p,'utf8'))
      check(e.seq===events.length+1&&last===e.previous&&Object.hasOwn(labels,e.op),'BAD_LOG')
      last=hash(e)
      events.push(e)
    }
    check(events[0]?.op==='begin','BAD_LOG')
    const category=events[0].group
    group=category==='work'?'Work':category==='control'?'Control':category==='fault'?'Simulation':'Unknown'
    const closed=events.find(e=>e.op==='close')
    if(closed){
      mode=closed.held||closed.operator!=='passed'?'HELD':'CLOSED'
      count='Recorded outcome · '+(closed.operator==='passed'?'Passed':closed.operator==='failed'?'Failed':'Untested')
    }else{
      const v=daily(base,'inspect',id)
      mode=v.mode
      count=v.files.length+' selected · '+v.files.filter(f=>f.watch).length+' watched'
      detail=v.localNote?(v.noteMatches?'Note matches selection':'Note refers to older files'):'No progress note'
      if(v.checks){
        const {items,measured}=v.checks
        const n=items.filter(i=>i.status==='passed').length
        const kind=measured?'measured':'reported'
        const has=s=>items.some(i=>i.status===s)
        attention=has('failed')||has('interrupted')||has('stale')
        const hint=v.held?'Resolve the hold before continuing.':
          has('running')?'Locate the active process before taking over.':
          has('stale')?'Review the changed files and repeat the checks.':
          has('failed')?'Review the failed check before retrying.':
          has('interrupted')?'Check what stopped before retrying.':
          has('pending')?'Check the remaining work in the local plan.':
          'Review the evidence before closing.'
        progress=`<div class="results"><strong>${n} of ${items.length} ${kind} checks passed</strong>
          <progress aria-label="Passed checks" max="${items.length}" value="${n}"></progress>
          <small>${counts(v.checks)}</small><p>${hint}</p></div>`
      }
      const recipient=new Map([['codex','Codex'],['claude','Claude Code'],['cursor','Cursor']]).get(v.recipient)
      if(recipient)detail='For '+recipient+' · '+detail
    }
  }catch{mode='UNKNOWN'}
  const [label,next]=modes[mode]
  const filter=['CLOSED','HELD'].includes(mode)?'closed':
    ['STOP','UNKNOWN','REVIEW_DRIFT'].includes(mode)?'attention':mode==='OFFERED'?'offered':attention?'attention':'active'
  const alias=hash(id).slice(0,10)
  const trail=events.slice(-8).reverse().map(e=>
    '<li>'+labels[e.op]+(e.held?' · hold':e.stale?' · changed':'')+'</li>').join('')
  return {filter,html:`<article data-state="${filter}"><div><span class="badge">${label}</span><code>${alias}</code></div>
  <h2>${group} · ${events.length} ${events.length===1?'event':'events'}</h2><p>${next}</p>
  ${progress}<small>${count}</small><small>${detail}</small>
  <details><summary>Recent activity</summary><ol reversed start="${events.length}">${trail||'<li>No verified history</li>'}</ol></details></article>`}
}
export function board(base,pending){
  const index=new Map(pending.map(r=>[r.id,r]))
  const filters={attention:'Needs review',offered:'Handoffs',active:'Active',closed:'Closed'}
  const order=Object.keys(filters)
  const cards=fs.readdirSync(base).filter(s=>/^run-[0-9a-f-]{36}$/.test(s)).sort()
    .map(id=>card(base,id,index.get(id))).sort((a,b)=>order.indexOf(a.filter)-order.indexOf(b.filter))
  const buttons=Object.entries({all:'All tasks',...filters}).map(([id,label])=>
    `<button data-filter="${id}" aria-pressed="${id==='all'}">${label} <b>${cards.filter(c=>id==='all'||c.filter===id).length}</b></button>`).join('')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Task inbox · AI Change Guard</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f5ef;color:#172c2a;font:16px/1.5 system-ui,sans-serif}
main{max-width:1120px;margin:auto;padding:32px clamp(16px,4vw,56px)}
header,article>div{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
header{border-bottom:1px solid #c9d1cc;padding-bottom:18px}header strong{letter-spacing:-.03em}
i{display:inline-block;width:13px;height:13px;background:#147d69;border-radius:3px;margin-right:7px;transform:rotate(16deg)}
time,small,code,footer{font-size:13px;color:#4f6562}h1{font:normal clamp(40px,6vw,64px)/1.1 Georgia,serif;letter-spacing:-.045em;margin:36px 0 8px}
p{margin:6px 0 16px;max-width:65ch}nav{display:flex;gap:8px;flex-wrap:wrap;margin:26px 0}
button{cursor:pointer;border:1px solid #bdcbc5;border-radius:24px;background:transparent;color:inherit;font:inherit;font-size:14px;padding:10px 15px}
button b{margin-left:6px}button[aria-pressed=true]{background:#143d35;color:white;border-color:#143d35}
button:focus-visible,summary:focus-visible{outline:3px solid #1878aa;outline-offset:3px}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,295px),1fr));gap:16px}
article{background:white;border:1px solid #d6dcd6;border-radius:14px;padding:22px;box-shadow:0 2px 3px #18282205}
.badge{background:#e1eeeb;color:#14534c;padding:4px 10px;border-radius:6px;font-size:13px;font-weight:600}
[data-state=attention] .badge{background:#fff1d9;color:#874200}
[data-state=offered] .badge{background:#e3eafe;color:#294680}
[data-state=closed] .badge{background:#ebedee;color:#425359}
h2{margin:20px 0 5px;font-size:18px}article p{font-size:15px;min-height:3em}
.results{display:block;padding:14px;background:#eff6f3;border-radius:10px;margin-bottom:14px;font-size:14px}
.results p{min-height:0;margin:10px 0 0;font-size:14px}
progress{display:block;width:100%;height:10px;margin:8px 0;accent-color:#147d69}
small{display:block}details{border-top:1px solid #dce1dc;padding-top:14px;margin-top:16px;font-size:14px}
summary{cursor:pointer;color:#155e51;font-weight:600}ol{padding-left:22px}footer{margin:30px 0}#empty{padding:24px;border:1px dashed #9bad9f;border-radius:12px}
</style></head><body><main>
<header><strong><i></i> AI Change Guard</strong><time>Offline snapshot · ${new Date().toISOString().slice(0,16).replace('T',' ')} UTC</time></header>
<h1>Task inbox</h1><p>Pick up a handoff or check what changed. Match the short code with your local inbox before resuming.</p>
<nav aria-label="Filter tasks">${buttons}</nav>
<section aria-label="Tasks">${cards.map(c=>c.html).join('')}</section>
<p role="status" id="empty" ${cards.length?'hidden':''}>${cards.length?'No tasks in this view.':'No tasks here yet. Begin with a file to edit and a file to watch.'}</p>
<footer>Latest eight events per task, newest first. Archived tasks are excluded. Regenerate this snapshot for current results. A status never grants permission to edit.</footer>
</main><script>
const filters=document.querySelectorAll('button')
for(const button of filters)button.addEventListener('click',()=>{
  for(const b of filters)b.setAttribute('aria-pressed',String(b===button))
  for(const c of document.querySelectorAll('article'))c.hidden=button.dataset.filter!=='all'&&c.dataset.state!==button.dataset.filter
  document.getElementById('empty').hidden=!!document.querySelector('article:not([hidden])')
})
</script></body></html>`
}

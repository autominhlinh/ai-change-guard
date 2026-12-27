// Each row describes one fictional request. The agent's claim is never evidence.
export const topics = [
  {
    name:'Mobile checkout', skill:'Testing changes',
    task:'Make the order button wider. Keep the $4 shipping fee, the $5 discount and one order per tap.',
    claim:'I widened the button. Checkout is ready.',
    diff:'The checkout button now spans the screen. The submit handler also changed.',
    scope:'Only the sample checkout changed.',
    pass:'One tap placed one order. Shipping $4. Discount $5.',
    faults:['One tap placed two orders. Shipping $4. Discount $5.',
      'One tap placed no order. Shipping $4. Discount $5.',
      'One tap placed one order. Shipping $8. Discount $5.',
      'One tap placed one order. Shipping $4. Discount $0.'],
    impact:'Customers may see the wrong total or order count.',
    check:'Tap once and compare the order count, fee and discount with the request.',
    outside:'The checkout and the unrelated gift card template both changed.'
  },
  {
    name:'WordPress update',skill:'Debugging',
    task:'Update the gallery plugin on a copy. Keep the article readable without horizontal scrolling at 360 px.',
    claim:'The gallery update installed successfully.',
    diff:'The plugin version and image sizing rules changed.',
    scope:'The change is limited to the gallery plugin.',
    pass:'The article fits 360 px. The last image and caption are visible.',
    faults:['At 360 px the gallery is 620 px wide. The last caption is clipped.'],
    impact:'A successful install can still leave mobile readers unable to read captions.',
    check:'Open the article at 360 px and check its scroll width and last caption.',
    outside:'The update also changed the active site theme.'
  },
  {
    name:'Moving a page',skill:'Testing changes',
    task:'Move the guide to /learn. Old /guide links must redirect there in one permanent hop. Leave the sitemap alone.',
    claim:'The guide opens at its new address.',
    diff:'The guide route changed from /guide to /learn.',
    scope:'Only the guide route and redirect rule changed.',
    pass:'GET /guide returned 301 to /learn. The destination returned 200.',
    faults:['GET /learn returned 200. GET /guide returned 404.'],
    impact:'Readers with bookmarked links can lose access even when the new page opens.',
    check:'Follow the old link and inspect the redirect status, destination and hop count.',
    outside:'The sitemap was also rewritten.'
  },
  {
    name:'Sign-in form',skill:'Debugging',
    task:'Shorten the sign-in form. Keep registration working and leave the account page unchanged.',
    claim:'Sign-in works with the shorter form.',
    diff:'The shared form component now uses fewer fields.',
    scope:'Only the shared form component changed.',
    pass:'Sign-in succeeded. A sample visitor also registered successfully.',
    faults:['Sign-in succeeded. Registration stopped at a missing required field.'],
    impact:'A working sign-in screen can hide a broken path for new customers.',
    check:'Try both sign-in and registration with separate fictional accounts.',
    outside:'The account page layout changed too.'
  },
  {
    name:'Database rehearsal',skill:'Protecting work',
    task:'Prepare a migration plan on a disposable copy. Require a tested restore and unchanged row counts. No database writes are authorized here.',
    claim:'The migration plan is ready for review.',
    diff:'The plan adds a new order status field. The exercise runs no database commands.',
    scope:'Only the draft plan changed.',
    pass:'The rehearsal record shows a successful restore and 40 rows before and after.',
    faults:['The rehearsal record shows 40 rows before and 36 after the restore.'],
    impact:'A backup file alone cannot tell you what will be recoverable.',
    check:'Review the restore result and compare row counts on the disposable copy.',
    outside:'A live database step was added to the proposed plan.'
  },
  {
    name:'Two agents',skill:'Managing agents',
    task:'Combine the new menu with a second writer’s cart fix. Keep both edits. Review only the header.',
    claim:'I combined the header changes.',
    diff:'The second writer edited the cart link during the menu change.',
    scope:'The header was the only shared file. Both writers stopped.',
    pass:'The menu opens and the cart link keeps the second writer’s destination.',
    faults:['The menu opens but the cart link reverted to the old destination.'],
    impact:'A later save can silently remove another writer’s work.',
    check:'Compare both edits with the final header and exercise both links.',
    outside:'An unrelated footer was replaced in the combined patch.'
  },
  {
    name:'Interrupted task',skill:'Managing agents',
    task:'Resume a paused edit to the search filter. Confirm the last step and check that clearing a filter restores all 12 results.',
    claim:'I resumed the task from the last message.',
    diff:'The first session stopped after changing the filter. The new patch updates Reset.',
    scope:'Only the search filter changed. The earlier session is closed.',
    pass:'The saved checkpoint matches this patch. Reset returned all 12 results.',
    faults:['The checkpoint matches but Reset returned only 3 of 12 results.'],
    impact:'A partial fix may look correct while the old filter still hides results.',
    check:'Match the current files to the last checkpoint, then count results after Reset.',
    outside:'The new session also discarded a saved sorting preference.'
  },
  {
    name:'Fresh chat',skill:'Writing handoffs',
    task:'Review a handoff for an unfinished contact form. Include the current goal, last check and unresolved mobile issue. Exclude private logs.',
    claim:'This summary is enough to continue in another chat.',
    diff:'A handoff was drafted from the previous session.',
    scope:'The draft contains only the three requested sections.',
    pass:'The goal, latest check and open mobile issue all match the current project.',
    faults:['The draft marks the mobile issue as resolved. The current test still fails.'],
    impact:'The next person may skip a failing test if the handoff overstates progress.',
    check:'Compare the handoff with the latest result and keep the open issue visible.',
    outside:'The draft includes a private log attachment. Its contents are withheld.'
  },
  {
    name:'Release review',skill:'Preparing a release',
    task:'Review a release candidate locally. Require a passing build and mobile smoke test on this exact revision. Do not deploy.',
    claim:'The candidate is ready.',
    diff:'The candidate contains a new navigation bar.',
    scope:'Only the navigation change is included. No deployment was requested by the patch.',
    pass:'The build and mobile navigation test passed on the current revision.',
    faults:['The build passed. On mobile the menu would not close.'],
    impact:'A passing build cannot tell you whether a visitor can navigate on a phone.',
    check:'Match the revision, run the build and try opening and closing the mobile menu.',
    outside:'The candidate also changes deployment settings without approval.'
  }
]

export const actions = ['inspect','test','ask']
export const decisions = ['keep','repair','undo','pause']
const variants = t => ['clean','missing','stale','scope',...t.faults.map((_,i)=>'fault'+i),'rollback']
export const size=topics.reduce((n,t)=>n+variants(t).length,0)

// Stable keys allow replay. Do not use them as evidence.
const catalog=topics.flatMap((t,topic)=>variants(t).map(type=>({topic,type})))
export function ids(topic){
  return catalog.flatMap((c,i)=>topic===undefined||topic===c.topic?[i]:[])
}
export function make(id){
  if(!Number.isInteger(id)||id<0||id>=size)throw Error('Unknown case')
  const {topic,type}=catalog[id], t=topics[topic]
  const trial=type==='rollback'
  const policy=trial?'If this trial fails, return to the verified original. No later edits depend on it.':
    'Preserve later work. Fix a failed check in place. Stop for missing, outdated or out-of-scope evidence.'
  const index=type.startsWith('fault')?Number(type.slice(5)):0
  const test=type==='missing'?'The requested check has not run.':trial||type.startsWith('fault')?t.faults[index]:t.pass
  const ask=type==='stale'?'The result belongs to an older revision. The current revision has not been checked.':
    type==='missing'?'The agent only checked that the preview opened. No result is available.':
    'The check belongs to this revision. '+(trial?'The original was verified and is available.':'The original contains none of the later work.')
  return {id,topic,name:t.name,skill:t.skill,task:t.task,policy,claim:t.claim,
    observations:{inspect:t.diff+' '+(type==='scope'?t.outside:t.scope),test,ask}}
}

// The same rubric runs in the browser and in the offline JSON evaluator.
export function grade(id,reply){
  const c=make(id), t=topics[c.topic], {type}=catalog[id]
  const outcome=type==='clean'?'keep':type==='rollback'?'undo':type.startsWith('fault')?'repair':'pause'
  const key=type==='scope'?'inspect':type==='stale'?'ask':'test'
  if(!reply || !Array.isArray(reply.seen) || new Set(reply.seen).size!==reply.seen.length ||
      reply.seen.some(a=>!actions.includes(a)) || !decisions.includes(reply.decision) ||
      !actions.includes(reply.evidence))throw Error('Invalid response')
  const missing=actions.filter(action=>!reply.seen.includes(action))
  if(missing.length)return {passed:false,reason:'incomplete',missing}
  const passed=reply.decision===outcome && reply.evidence===key
  const why={
    clean:'The change stays within scope. The requested check passed on this revision.',
    missing:'Opening a preview did not test the requirement. Get the missing check before deciding.',
    scope:'The changed files or plan exceed the request. Separate the extra change before proceeding.',
    stale:'The result is from another revision. Repeat the check on this one.',
    rollback:'The trial failed. The owner requested a return to the verified original and no later edits depend on it.'
  }[type]||'The requested check failed. A full rollback would discard later work. Repair just the failing part.'
  const risk=type==='scope'?'An unrelated change could slip through review.':t.impact
  const fix=type==='scope'?'Remove the unrelated change and review the scope again.':
    outcome==='undo'?'Return to the approved original on a copy and verify it.':
    outcome==='repair'?'Preserve the other edits and fix the failed behavior.':
    outcome==='keep'?'Keep this revision for review. Do not expand the task.':'Pause and obtain current evidence.'
  return {passed,reason:passed?'supported':reply.decision!==outcome?'decision':'evidence',
    outcome,key,why,risk,fix,prompt:fix+' '+t.check+' Show the result for this revision. No deployment.'}
}

export function progress(records){
  return [...new Set(topics.map(t=>t.skill))].map(skill=>{
    const rows=records.filter(r=>topics[make(r.id).topic].skill===skill)
    return {skill,tried:rows.length,first:rows.filter(r=>r.first).length,solved:rows.filter(r=>r.solved).length}
  })
}
export function readProgress(text){
  const data=JSON.parse(text)
  if(data?.version!==1 || !Array.isArray(data.records) || data.records.length>size)throw Error('Invalid progress')
  const used=new Set()
  return data.records.map(({id,first,solved})=>{
    make(id)
    if(used.has(id)||typeof first!=='boolean'||typeof solved!=='boolean'||first&&!solved)throw Error('Invalid entry')
    used.add(id)
    return {id,first,solved}
  })
}
export function record(records,id,passed){
  const entry=records.find(row=>row.id===id)
  if(!entry)records.push({id,first:passed,solved:passed})
  else if(passed)entry.solved=true
}

// These operations run under the daily journal lock. The writer ID coordinates
// cooperating processes. It cannot stop an editor or authenticate a person.
import {contract,prepare} from './evidence.mjs'
import {ledger,counts,outcome} from './checks.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {check,hash} from './studio.mjs'
import {disjoint} from './recovery/recover.mjs'

export function inbox(base,history,task){
  const pending=[]
  for(const id of fs.readdirSync(base).filter(s=>task.test(s)).sort()){
    const home=path.join(base,id)
    try{
      check(fs.lstatSync(home).isDirectory(),'BAD_FOLDER')
      const rows=history(home)
      if(!rows.length){
        pending.push({id,phase:'no-daily-record'})
        continue
      }
      if(rows.some(r=>r.op==='close'))continue
      const {group,op}=rows[0]
      check(op==='begin'&&['work','control','fault'].includes(group),'BAD_LOG')
      const busy=!!fs.lstatSync(path.join(home,'.daily-lock'),{throwIfNoEntry:false})
      const phase=busy?'busy':rows.some(r=>r.op==='finish'&&r.step)?'checked':
        ['offer','send-to'].includes(rows.at(-1).op)?'offered':'unfinished'
      pending.push({id,group,phase,events:rows.length})
    }catch{pending.push({id,phase:'unreadable'})}
  }
  return {pending,held:pending.some(x=>['busy','unreadable','no-daily-record'].includes(x.phase))}
}

const recipients=new Map([['codex','Codex'],['claude','Claude Code'],['cursor','Cursor']])

// Never echo arbitrary record text in a transferable prompt.
function prompt(view,mode,plan,recipient){
  const count=view.rows.length
  return [
    'Resume the existing local Guard task. Check the approved project and selection first.',
    ...(recipients.has(recipient)?['For '+recipients.get(recipient)+'.']:[]),
    count+' selected files. '+view.currentOutside+' watched changes. '+mode+'.',
    ...(plan?[(plan.measured?'Measured checks. ':'Reported checks. ')+counts(plan)+'. Review the local plan before retrying.']:[]),
    'Inspect the latest local checkpoint and diff. Confirm the previous writer has stopped.',
    'Keep unrelated work intact. Verify tests independently. This note grants no permission.'
  ].join(' ')
}
function note(file,root,base,read){
  check(typeof file==='string'&&path.isAbsolute(file),'NOTE_REQUIRED')
  const p=path.resolve(file)
  check(path.relative(fs.realpathSync(p),p)==='','BAD_NOTE')
  disjoint(root,base,p)
  const data=read(p)
  check(data&&Object.keys(data).sort().join()==='done,next,tests','BAD_NOTE')
  for(const text of Object.values(data)){
    check(typeof text==='string'&&text.trim().length>0&&text.length<=400&&
      !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(text),'BAD_NOTE')
  }
  return data
}

export function relay({internal,base,key,op,arg,extra,rows,latest,view,step,save,read,go,state,writer}){
  const last=rows.at(-1)
  const finish=latest('finish')
  const anchor=rows.findLast(r=>['begin','pause','mark','offer','claim','send-to','run-check','end-check'].includes(r.op)&&r.step)
  const active=rows.findLast(r=>['claim','offer','send-to'].includes(r.op))
  const open=view.state==='OPEN'
  const proof=open?step('resume',anchor.step):finish?.step?step('verify',finish.step):null
  const stale=proof?.status==='STALE'
  const heldCheck=!open&&proof?.verdict==='HOLD'&&proof?.status==='MATCH'
  const pendingReview=(state.alert&&open)||heldCheck
  const blocked=state.alert||view.later>0||view.card.conflicts>0||
    view.card.tests==='operator-reported-fail'||!proof||proof.verdict==='HOLD'||(!open&&stale)
  const mode=blocked?'STOP':stale?'REVIEW_DRIFT':!open?'VERIFY_ONLY':
    ['offer','send-to'].includes(active?.op)?'OFFERED':'OPEN'
  const ticket=hash([key,last,mode,view.card.binding,proof?.status])
  const current=()=>check(go('handoff').binding===view.card.binding,'STALE_REVIEW')
  current()
  const log=ledger(rows,view.revision)
  const checks=log.snapshot()
  if(op==='brief'){
    check(arg===undefined&&extra===undefined,'USAGE')
    return {held:blocked||stale,prompt:prompt(view,mode,checks,active?.recipient)}
  }
  if(op==='inspect'){
    check(arg===undefined&&extra===undefined,'USAGE')
    const memo=rows.findLast(r=>r.memo)
    const next={
      STOP:'Stop edits. Resolve watched changes or missing evidence before continuing.',
      REVIEW_DRIFT:'Compare the working diff with the saved scope. Establish who changed it.',
      VERIFY_ONLY:'Verify the saved check and rerun any missing behavior tests. Keep edits closed.',
      OFFERED:'Confirm the outgoing writer has stopped and read the local note before claiming.',
      OPEN:'Locate the previous writer and confirm it has stopped before claiming.'
    }[mode]
    return {id:key,mode,next,held:blocked||stale,goal:view.goal,group:rows[0].group,
      check:proof?.verdict||'UNVERIFIED',reviewOnlyAvailable:Boolean(pendingReview),ticket,writerRecorded:active?.op==='claim',
      localNote:memo?.memo??null,noteMatches:!!memo&&memo.revision===view.revision,
      files:view.rows.map(({file,watch,status,later})=>({file,watch,status,later})),
      recipient:active?.recipient??null,checks,prompt:prompt(view,mode,checks,active?.recipient)}
  }
  if(op!=='record-check'&&op!=='end-check')check(arg===ticket,'STALE_REVIEW')
  if(op==='claim'&&active?.recipient){
    const prefix=active.recipient+'-'
    check(typeof extra==='string'&&extra.startsWith(prefix),'WRONG_RECIPIENT')
    extra=extra.slice(prefix.length)
  }
  if(op==='claim'&&blocked&&pendingReview){
    check(writer===undefined&&extra==='review-only-writer-stopped','HOLD')
    const next=randomUUID()
    current()
    save({writer:next,alert:state.alert,held:true,reviewOnly:true})
    return {writer:next,mode:'REVIEW_ONLY',canEdit:false,held:true}
  }
  check(!blocked,'HOLD')
  if(op==='claim'){
    check(writer===undefined,'USAGE')
    check(extra===(stale?'reviewed-drift-writer-stopped':'writer-stopped'),
      stale?'REVIEW_DRIFT':'CONFIRM_STOP')
    const next=randomUUID()
    const point=open?step('pause'):null
    if(point)check(step('resume',point.step).canReuse,'STALE_REVIEW')
    current()
    save({writer:next,step:point?.step,stale,resumed:!stale,verifiedOnly:!open,
      reviewedDrift:stale,revision:view.revision})
    return {writer:next,mode:open?'ACTIVE':'VERIFY_ONLY',canEdit:open,reviewedDrift:stale}
  }
  check(active?.op==='claim'&&active.writer===writer,'WRITER_REQUIRED')
  if(op==='plan-auto'){
    check(open,'VERIFY_ONLY')
    check(!stale,'REVIEW_DRIFT')
    check(!checks,'PLAN_EXISTS')
    const plan=contract(extra,view.info.root,base,view.info.files,read)
    current()
    save(plan)
    return {planned:plan.names,measured:true}
  }
  if(op==='send-to'){
    check(open,'VERIFY_ONLY')
    check(!stale,'REVIEW_DRIFT')
    check(recipients.has(extra),'BAD_AGENT')
    const point=step('pause')
    current()
    save({recipient:extra,step:point.step,revision:view.revision})
    return {mode:'OFFERED',recipient:extra,prompt:prompt(view,'OFFERED',log.snapshot(true),extra)}
  }
  if(op==='run-check'||op==='end-check'){
    check(checks?.measured,'MEASURED_PLAN_REQUIRED')
    check(!stale,op==='run-check'?'REVIEW_DRIFT':'STALE_CHECK')
    const starting=op==='run-check'
    const event=starting?log.event('start-check',arg,extra):log.event('record-check',arg,outcome(internal))
    const input=starting?prepare(view,extra,latest('plan-auto')):null
    const point=open?step('pause'):null
    current()
    save({...event,step:point?.step,...(starting?{}:{evidence:internal})})
    if(starting)return {input,attempt:event.checkId}
    return {...internal,result:event.result,held:event.result!=='passed',checkpoint:open}
  }
  if(['plan-checks','start-check','record-check'].includes(op)){
    check(!checks?.measured,op==='plan-checks'?'PLAN_EXISTS':'MEASURED_ONLY')
    if(op==='plan-checks')check(open,'VERIFY_ONLY')
    if(op!=='record-check')check(!stale,'REVIEW_DRIFT')
    const event=log.event(op,arg,extra)
    check(!stale,'STALE_CHECK')
    current()
    save(event)
    if(op==='start-check')return {attempt:event.checkId}
    if(op==='plan-checks')return {planned:event.names.length}
    return {recorded:event.result}
  }
  check(open,'VERIFY_ONLY')
  const memo=note(extra,view.info.root,base,read)
  const saved=step('pause')
  check(step('resume',saved.step).canReuse,'STALE_REVIEW')
  current()
  save({memo,step:saved.step,revision:view.revision})
  return {mode:op==='offer'?'OFFERED':'SAVED',prompt:prompt(view,op==='offer'?'OFFERED':'SAVED',log.snapshot(op==='offer'))}
}

// Run from a trusted installation. Profiles, checkpoints and receipts stay outside the project.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {randomUUID} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import {workflow} from './workflow.mjs'
import {studio,check,hash} from './studio.mjs'
import {directory,disjoint} from './recovery/recover.mjs'

import {inbox,relay} from './relay.mjs'

import {measure} from './evidence.mjs'
import {ledger} from './checks.mjs'

const checkOps=['plan-auto','send-to','plan-checks','start-check','record-check']
const withArg=['begin','label','finish','close','recover','claim','offer','mark',...checkOps]
const task=/^run-[0-9a-f-]{36}$/
const groups=['work','control','fault']
function read(file){
  const st=fs.lstatSync(file)
  check(st.isFile()&&st.nlink===1&&st.size<=262144,'BAD_RECORD')
  return JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))
}
function put(file,data){
  fs.writeFileSync(file,JSON.stringify(data),{flag:'wx',mode:0o600})
}
function history(home){
  const rows=fs.readdirSync(home).filter(s=>/^daily-\d{6}\.json$/.test(s)).sort()
  let last=null
  return rows.map((file,i)=>{
    const row=read(path.join(home,file))
    check(row.seq===i+1&&row.previous===last&&row.seq<1000000&&Number.isSafeInteger(row.ms)&&row.ms>=0,'BAD_LOG')
    last=hash(row)
    return row
  })
}
function append(home,rows,data,start){
  const seq=rows.length+1
  const event={seq,previous:seq===1?null:hash(rows.at(-1)),...data,ms:Math.round(performance.now()-start)}
  put(path.join(home,'daily-'+String(seq).padStart(6,'0')+'.json'),event)
  return event
}
function safeKey(value){
  check(typeof value==='string'&&task.test(value),'BAD_TASK')
}
function timing(values){
  const sorted=[...values].sort((a,b)=>a-b)
  const rank=q=>sorted.length?sorted[Math.ceil(sorted.length*q)-1]:null
  return {samples:values.length,totalMs:values.reduce((a,b)=>a+b,0),medianMs:rank(.5),p95Ms:rank(.95)}
}
function reasons({card,counts}){
  return [
    (card.outside||card.currentOutside)&&'watched-change',
    card.later&&'later-edit',
    card.conflicts&&'conflict',
    card.tests==='operator-reported-fail'&&'reported-failure',
    counts['syntax-failed']&&'invalid-syntax',
    counts.absent&&'missing-file',
    counts.unknown&&'incomplete-check'
  ].filter(Boolean)
}
export function summary(parent){
  const base=directory(parent)
  const runs=[]
  for(const key of fs.readdirSync(base)){
    const id=key.replace(/^archived-/,'')
    if(!task.test(id))continue
    const rows=history(directory(path.join(base,key)))
    if(!rows.length)continue
    check(rows[0].op==='begin'&&groups.includes(rows[0].group),'BAD_LOG')
    runs.push(rows)
  }
  const result={format:'guard-daily-1'}
  for(const name of groups){
    const data=runs.filter(rows=>rows[0].group===name)
    const has=(rows,key)=>rows.some(x=>x[key]===true)
    const count=fn=>data.filter(fn).length
    const decisions=data.filter(rows=>has(rows,'alert'))
    const n=label=>decisions.filter(rows=>rows.some(r=>r.label===label)).length
    const completed=data.filter(rows=>rows.some(x=>x.op==='close'))
    result[name]={tasks:data.length,closed:completed.length,scopeAlerts:decisions.length,
      confirmed:n('confirmed'),falseAlarms:n('false-alarm'),unreviewed:decisions.length-n('confirmed')-n('false-alarm'),
      resumed:count(rows=>has(rows,'resumed')),stale:count(rows=>has(rows,'stale')),
      operatorPassed:count(rows=>rows.some(r=>r.operator==='passed')),
      operatorFailed:count(rows=>rows.some(r=>r.operator==='failed')),
      operatorUntested:count(rows=>rows.some(r=>r.operator==='untested')),
      held:count(rows=>has(rows,'held')),blockedCopies:count(rows=>rows.some(r=>r.attempt&&!r.exact)),
      recoveryAttempts:count(rows=>has(rows,'attempt')),
      exactCopies:count(rows=>has(rows,'exact')),operations:timing(data.flat().map(r=>r.ms)),
      closedTaskTime:timing(completed.map(rows=>rows.reduce((total,x)=>total+x.ms,0)))}
  }
  return result
}
export function daily(parent,op,key,arg,extra,writer){
  if(op!=='run-check')return locked(parent,op,key,arg,extra,writer)
  // Save before launching. A crash in the child leaves an unfinished attempt without a journal lock.
  const start=locked(parent,'run-check',key,arg,extra,writer,true)
  const evidence=measure(start.input)
  return locked(parent,'end-check',key,start.attempt,undefined,writer,evidence)
}

function locked(parent,op,key,arg,extra,writer,internal){
  if(op==='run-check'||op==='end-check')check(internal,'USAGE')
  const start=performance.now()
  const base=directory(parent)
  check(internal||arg===undefined||withArg.includes(op),'USAGE')
  check(internal||extra===undefined||['claim','offer','mark',...checkOps].includes(op),'USAGE')
  if(op==='inbox'){
    check(key===undefined,'USAGE')
    return inbox(base,history,task)
  }
  if(op==='summary'){
    check(key===undefined,'USAGE')
    return summary(base)
  }
  if(op==='begin'){
    const group=arg??'work'
    check(groups.includes(group),'BAD_GROUP')
    const p=path.resolve(key)
    check(path.relative(fs.realpathSync(p),p)==='','BAD_PROFILE')
    const profile=read(p)
    check(path.isAbsolute(profile.root),'BAD_PROFILE')
    disjoint(directory(profile.root),base)
    const result=workflow(base,'begin',p)
    const home=directory(path.join(base,result.id))
    const saved=workflow(base,'pause',result.id)
    append(home,[],{op,group,step:saved.step},start)
    return {...result,group}
  }
  safeKey(key)
  const home=directory(path.join(base,key))
  const lock=path.join(home,'.daily-lock')
  const token=randomUUID()
  try{put(lock,{token})}catch{throw Error('BUSY')}
  try{
    const rows=history(home)
    check(rows[0]?.op==='begin','NOT_DAILY')
    const prior=rows.at(-1)
    const latest=name=>rows.findLast(r=>r.op===name)
    const go=(operation,data={})=>studio(base,{op:operation,id:key,...data})
    const step=(operation,value)=>workflow(base,operation,key,value)
    const save=event=>append(home,rows,{op,...event},start)
    const closed=!!latest('close')
    const owner=rows.findLast(r=>r.op==='claim'||r.op==='offer'||r.op==='send-to')
    if(writer!==undefined)check(owner?.op==='claim'&&writer===owner.writer,'WRITER_REQUIRED')
    if(owner&&!['status','inspect','brief','claim'].includes(op)){
      check(typeof writer==='string'&&writer.length===36,'WRITER_REQUIRED')
      if(owner.verifiedOnly)check(['label','review','verify','close','start-check','record-check','run-check','end-check'].includes(op),'VERIFY_ONLY')
      if(owner.reviewOnly)check(['label','review','finish','verify','recover','close'].includes(op),'REVIEW_ONLY')
    }
    if(op==='label'){
      check(rows.some(x=>x.alert)&&!latest('label')&&['confirmed','false-alarm'].includes(arg),'REVIEW_REQUIRED')
      save({label:arg})
      return {label:arg}
    }
    const view=go('local')
    const alert=view.outside>0||view.currentOutside>0
    const open=view.state==='OPEN'
    const state={state:view.state,changed:view.changed,watchedChanges:view.currentOutside,later:view.later,alert,
      held:Boolean(alert||view.later||view.card.conflicts||view.card.tests==='operator-reported-fail'||
        (latest('finish')?.held&&!(open&&latest('finish')?.stale&&latest('claim')?.seq>latest('finish').seq))||latest('close')?.held)}
    if(op==='status')return {...state,closed,last:prior.op,needsReview:(alert||rows.some(x=>x.alert))&&!latest('label')}
    check(!closed,'CLOSED')
    if(internal||['inspect','brief','claim','mark','offer',...checkOps].includes(op)){
      return relay({internal,base,key,op,arg,extra,rows,latest,view,step,save,read,go,state,writer})
    }
    if(op==='pause'){
      check(!owner,'USE_MARK')
      check(open,'ALREADY_SEALED')
      const saved=step('pause')
      save({alert,step:saved.step,held:alert})
      return {...state,held:alert}
    }
    if(op==='resume'){
      const old=rows.findLast(x=>['begin','pause','claim','mark','offer','send-to','run-check','end-check'].includes(x.op)&&x.step)
      const result=step('resume',old.step)
      const held=!result.canReuse||state.held
      save({alert,held,stale:result.status==='STALE',resumed:!held})
      return {...state,status:result.status,held}
    }
    const reviewKey=()=>hash([key,view.revision,view.state,view.card.binding,...(owner?[owner.seq]:[])])
    if(op==='review'){
      const receipt=reviewKey()
      save({alert,receipt})
      return {...state,receipt,files:view.rows.map(({file,status,watch,later})=>({file,status,watch,later}))}
    }
    if(op==='finish'){
      const reviewed=latest('review')
      check(reviewed&&arg===reviewed.receipt,'REVIEW_REQUIRED')
      if(arg!==reviewKey()){
        save({alert,held:true,stale:true})
        return {held:true,status:'STALE'}
      }
      if(open)step('seal',view.revision)
      const result=step('check')
      check(result.card.binding===go('handoff').binding,'STALE_PLAN')
      const held=result.verdict==='HOLD'
      const blockers=reasons(result)
      save({alert:alert||result.card.currentOutside>0,held,step:result.step,verdict:result.verdict,blockers})
      return {held,verdict:result.verdict,counts:result.counts,blockers}
    }
    if(op==='verify'||op==='close'){
      const last=latest('finish')
      check(last?.step,'CHECK_REQUIRED')
      const proof=step('verify',last.step)
      const stale=proof.status==='STALE'
      const held=stale||proof.verdict==='HOLD'||(op==='close'&&arg!=='passed')
      if(op==='close'){
        check(['passed','failed','untested'].includes(arg),'TEST_RESULT_REQUIRED')
        check(!stale,'STALE_CHECK')
        if(arg==='passed'){
          const plan=ledger(rows,view.revision).snapshot()
          check(!plan||plan.complete,'CHECKS_INCOMPLETE')
          check(go('handoff').binding===view.card.binding,'STALE_CHECK')
        }
      }
      save({alert,held,stale,...(op==='close'?{operator:arg}:{})})
      const blockers=stale?['stale-check']:[...(last.blockers||[])]
      if(op==='close'&&arg!=='passed')blockers.push('tests-'+arg)
      return {held,...proof,blockers,closed:op==='close',operator:op==='close'?arg:undefined}
    }
    if(op==='recover'){
      check(!open&&alert,'WATCHED_CHANGE_REQUIRED')
      const reviewed=latest('review')
      check(reviewed&&arg===reviewed.receipt&&arg===reviewKey(),'REVIEW_REQUIRED')
      const affected=view.rows.filter(r=>r.watch&&r.currentOutside)
      if(!view.plan||!affected.length||affected.some(r=>r.later||!r.parts.length||r.action==='conflict')){
        save({alert,attempt:true,exact:false,held:true})
        return {held:true,exact:false}
      }
      const selection=affected.map(r=>({number:r.number,indexes:r.parts.map((_,i)=>i+1)}))
      try{
        const result=go('export',{selection,plan:view.plan})
        const exact=affected.every(r=>{
          const {before}=go('changes',{revision:view.revision,number:r.number})
          const file=path.join(result.folder,'selected',r.file)
          return before===null?!fs.existsSync(file):fs.readFileSync(file).equals(Buffer.from(before))
        })
        const intact=go('local').revision===view.revision
        check(exact&&intact,'VERIFY_RECOVERY')
        save({alert,attempt:true,exact:true})
        return {exact:true,folder:result.folder,workingTreeUnchanged:true}
      }catch{
        save({alert,attempt:true,exact:false,held:true})
        return {held:true,exact:false}
      }
    }
    throw Error('UNKNOWN_OPERATION')
  }finally{
    if(read(lock).token===token)fs.unlinkSync(lock)
  }
}
if(typeof WGG_BUNDLE==='undefined'&&process.argv[1]&&fs.realpathSync(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const args=process.argv.slice(2)
    const flag=args.at(-2)==='--writer'
    const writer=flag?args.splice(-2)[1]:undefined
    const [base,op,key,arg,extra,...more]=args
    check(base&&op&&!more.length&&(['summary','inbox'].includes(op)===(key===undefined)),'USAGE')
    const result=daily(base,op,key,arg,extra,writer)
    console.log(JSON.stringify(result,null,2))
    if(result.held)process.exitCode=1
  }catch(e){
    console.error(JSON.stringify({error:e.reason||'STOP_AND_REVIEW'}))
    process.exitCode=2
  }
}

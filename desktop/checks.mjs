// Reduce the existing locked journal. No second database or executable test strings.
import {randomUUID} from 'node:crypto'
import {check} from './studio.mjs'

function validate(names){
  check(Array.isArray(names)&&names.length>0&&names.length<=24&&
    names.every(n=>typeof n==='string'&&n.length<=32&&/^[a-z]/.test(n)&&!(/[^a-z0-9-]/.test(n)))&&
    new Set(names).size===names.length,'BAD_CHECK_PLAN')
}

export function ledger(rows,revision){
  const measured=rows.some(r=>r.op==='plan-auto')
  const items=new Map()
  const interrupt=()=>{
    for(const item of items.values())if(item.status==='running')item.status='interrupted'
  }
  const invalidate=value=>{
    for(const item of items.values()){
      if(item.revision&&item.revision!==value)item.status='stale'
    }
  }
  const running=id=>[...items.values()].find(i=>i.status==='running'&&i.checkId===id)
  for(const row of rows){
    if(row.op==='claim'||row.op==='offer'||row.op==='send-to')interrupt()
    if(row.revision)invalidate(row.revision)
    if(row.op==='plan-checks'||row.op==='plan-auto'){
      check(!items.size,'BAD_LOG')
      validate(row.names)
      for(const name of row.names)items.set(name,{name,status:'pending'})
    }
    if(row.op==='start-check'||row.op==='run-check'){
      check(measured===(row.op==='run-check'),'BAD_LOG')
      const item=items.get(row.name)
      check(item&&item.status!=='running'&&row.revision&&typeof row.checkId==='string','BAD_LOG')
      Object.assign(item,{status:'running',evidence:null,revision:row.revision,checkId:row.checkId})
    }
    if(row.op==='record-check'||row.op==='end-check'){
      const item=running(row.checkId)
      check(item&&row.revision===item.revision&&['passed','failed','interrupted'].includes(row.result),'BAD_LOG')
      check(measured===(row.op==='end-check'),'BAD_LOG')
      if(row.op==='end-check'){
        check(row.evidence&&row.result===outcome(row.evidence),'BAD_LOG')
        item.evidence=row.evidence
      }
      item.status=row.result
    }
  }
  function snapshot(releasing=false){
    if(!items.size)return null
    const list=Array.from(items.values(),({name,status,revision:saved,evidence})=>{
      if(saved&&saved!==revision)status='stale'
      if(releasing&&status==='running')status='interrupted'
      return measured?{name,status,evidence:evidence??null}:{name,status}
    })
    return {items:list,measured,complete:list.every(i=>i.status==='passed'&&(!measured||i.evidence?.exitCode===0))}
  }
  function event(op,arg,extra){
    if(op==='plan-checks'){
      check(!items.size,'PLAN_EXISTS')
      const names=typeof extra==='string'?extra.split(','):[]
      validate(names)
      return {names}
    }
    if(op==='start-check'){
      const item=items.get(extra)
      check(item,'UNKNOWN_CHECK')
      check(item.status!=='running','CHECK_RUNNING')
      return {name:extra,revision,checkId:randomUUID()}
    }
    check(op==='record-check'&&['passed','failed','interrupted'].includes(extra),'BAD_RESULT')
    const item=running(arg)
    check(item,'UNKNOWN_ATTEMPT')
    check(item.revision===revision,'STALE_CHECK')
    return {checkId:arg,revision,result:extra}
  }
  return {snapshot,event}
}

export function outcome(evidence){
  return evidence.exitCode===0?'passed':evidence.exitCode===1?'failed':'interrupted'
}

// Only fixed vocabulary and counts may cross the handoff boundary.
export function counts(plan){
  if(!plan)return ''
  return ['passed','failed','pending','running','interrupted','stale']
    .map(s=>[s,plan.items.filter(i=>i.status===s).length])
    .filter(([,n])=>n).map(([s,n])=>n+' '+s).join(', ')
}

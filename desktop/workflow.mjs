// Each task uses one private session and an operator-owned selection.
// Do not execute project code or accept commands from the project.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {studio,check,hash} from './studio.mjs'
import {directory,disjoint,capture} from './recovery/recover.mjs'

function read(file){
  const st=fs.lstatSync(file)
  check(st.isFile()&&st.nlink===1&&st.size<=65536,'BAD_RECORD')
  return JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))
}
const put=(f,data)=>fs.writeFileSync(f,JSON.stringify(data),{flag:'wx',mode:0o600})
const ref=/^run-[0-9a-f-]{36}$/
const timestamp=()=>new Date().toISOString()
export function workflow(parent,op,id,extra){
  const base=directory(parent)
  const go=(operation,props={})=>studio(base,{op:operation,id,...props})
  if(op==='begin'){
    const file=path.resolve(id)
    const q=read(file)
    const root=directory(q.root)
    disjoint(root,base)
    disjoint(root,file)
    check(Object.keys(q).sort().join()==='files,goal,root,scope','BAD_PROFILE')
    const start=go('start',q)
    return {id:start.id,state:'OPEN',selected:start.count}
  }
  check(ref.test(id),'BAD_ID')
  const home=directory(path.join(base,id))
  const r=go('local'),card=r.card
  const summary={id,card,checkedAt:timestamp()}
  const item=k=>{
    check(/^step-[0-9a-f-]{36}$/.test(k),'BAD_STEP')
    return path.join(home,k+'.json')
  }
  if(op==='status')return {...summary,review:r.revision}
  if(op==='seal'){
    check(r.state==='OPEN'&&extra===r.revision,'STALE_PLAN')
    go('seal',{revision:extra})
    return {id,card:go('handoff')}
  }
  if(op==='resume'){
    const old=read(item(extra))
    check(old.op==='pause'&&old.id===id,'BAD_STEP')
    const match=hash(old.card)===hash(card)
    return {...summary,status:match?'MATCH':'STALE',canReuse:match&&card.state==='OPEN'&&!card.currentOutside}
  }
  let result
  if(op==='pause'){
    result={...summary,op}
  }else if(op==='check'){
    check(r.state!=='OPEN','SEAL_FIRST')
    const {files,root}=r.info
    const texts=capture(directory(root),files)
    check(hash(texts)===r.revision,'STALE_PLAN')
    const observations=files.map((name,i)=>{
      if(texts[i]===null)return 'absent'
      if(!/\.[cm]?js$/i.test(name))return 'text-only'
      const env=process.platform==='win32'?{SystemRoot:process.env.SystemRoot}:{}
      const child=spawnSync(process.execPath,['--input-type='+(/\.cjs$/i.test(name)?'commonjs':'module'),'--check'],{
        input:texts[i],timeout:8000,windowsHide:true,env,cwd:home,stdio:['pipe','ignore','ignore']})
      return child.status===0?'syntax-ok':child.status===1?'syntax-failed':'unknown'
    })
    const counts=Object.fromEntries(['syntax-ok','syntax-failed','text-only','absent','unknown'].map(k=>[k,observations.filter(x=>x===k).length]))
    const blocked=card.outside||card.currentOutside||card.later||card.conflicts||card.tests==='operator-reported-fail'||counts['syntax-failed']||counts.absent||counts.unknown
    result={...summary,op,counts,verdict:blocked?'HOLD':counts['text-only']?'MANUAL_REVIEW':'SYNTAX_ONLY'}
  }else if(op==='verify'){
    const prior=read(item(extra))
    check(prior.id===id&&prior.op==='check','BAD_STEP')
    const match=hash(prior.card)===hash(card)
    return {id,status:match?'MATCH':'STALE',verdict:match?prior.verdict:'HOLD',checkedAt:prior.checkedAt}
  }else throw Error()
  check(hash(go('handoff'))===hash(card),'STALE_PLAN')
  const step='step-'+randomUUID()
  put(item(step),result)
  return {...result,step}
}
if(typeof WGG_BUNDLE==='undefined'&&process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const [base,op,id,arg,...more]=process.argv.slice(2)
    check(!more.length&&!!id&&(['seal','resume','verify'].includes(op)===(arg!==undefined)))
    const result=workflow(base,op,id,arg)
    console.log(JSON.stringify(result))
    if(result.status==='STALE'||result.verdict==='HOLD'||result.canReuse===false)process.exitCode=1
  }catch(e){
    console.error(JSON.stringify({error:e.reason||'INVALID_OR_UNAVAILABLE'}))
    process.exitCode=2
  }
}

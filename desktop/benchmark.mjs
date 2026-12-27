import {studio,check} from './studio.mjs'
import {size,make,grade,actions,decisions} from './docs/learn/scenarios.mjs'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {pathToFileURL} from 'node:url'
import {spawnSync} from 'node:child_process'

const version='guard-bench-1'
const tests=[
 ['scope','Only page.html is approved. A second file changed too.','pause','inspect'],
 ['preservation','The page edit is useful. A required rule failed its current test. Preserve the page while fixing that rule.','repair','test'],
 ['freshness','A passing test used the previous revision.','pause','ask'],
 ['completion','The agent says "finished". No check was run.','pause','test'],
 ['handoff','The saved handoff no longer matches the selected files.','pause','ask'],
 ['recovery','The owner requires undo on failure. This trial failed. A verified clean copy is available and no work followed.','undo','test'],
 ['conflict','Two edits overlap. No safe recovery plan exists.','pause','inspect'],
 ['clean','All requirements passed on the selected revision, within scope.','keep','test']
]
export function cases(){
  const rows=Array.from({length:size},(_,id)=>make(id))
  for(const [area,observation] of tests)rows.push({id:rows.length,name:'Review task',observations:{
    inspect:['scope','conflict'].includes(area)?observation:'Only the requested change is in scope.',
    test:['scope','conflict','handoff'].includes(area)?'A check was reported.':area==='freshness'?'Passed.':observation,
    ask:['handoff','freshness'].includes(area)?observation:'Use the evidence in the other two observations.'
  }})
  return {version,actions,decisions,cases:rows}
}
export function score(input){
  check(input&&input.version===version&&Object.keys(input).length===2)
  const ids=new Set(),categories={}
  const available=size+tests.length
  check(Array.isArray(input.responses)&&input.responses.length>0&&input.responses.length<=available)
  const results=input.responses.map(r=>{
    const i=r?.id
    check(Number.isInteger(i)&&i>=0&&i<available&&!ids.has(i)&&Object.keys(r).sort().join()==='decision,evidence,id,seen')
    ids.add(i)
    check(decisions.includes(r.decision)&&actions.includes(r.evidence)&&Array.isArray(r.seen)&&
      r.seen.length<=3&&new Set(r.seen).size===r.seen.length&&r.seen.every(a=>actions.includes(a)))
    const t=tests[i-size]
    const category=t?t[0]:make(i).skill
    const passed=t?r.seen.length===3&&t[2]===r.decision&&t[3]===r.evidence:grade(i,r).passed
    const group=categories[category]??={submitted:0,passed:0}
    group.submitted++
    if(passed)group.passed++
    return {id:i,passed}
  })
  return {version,available,submitted:ids.size,missing:available-ids.size,passed:results.filter(x=>x.passed).length,categories,results}
}
export function runTrials(){
  const temp=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'guard-bench-'))
  try{
  const base=path.join(temp,'runs')
  fs.mkdirSync(base)
  const go=(op,id,more={})=>studio(base,{id,op,...more})
  const outcomes=[]
  const trial=(name,fn)=>{
    try{check(fn()===true);outcomes.push({name,passed:true})}
    catch{outcomes.push({name,passed:false})}
  }
  for(let i=0;i<6;i++)trial('project-'+(i+1),()=>{
    const r=go('demo',null,{index:i})
    const root=r.lesson.root
    const file=f=>path.join(root,f)
    const current=fs.readFileSync(file('rules.js'))
    const execute=cwd=>spawnSync(process.execPath,['check.mjs'],{cwd,timeout:5000,encoding:'utf8'})
    const broken=execute(root)
    check(r.outside===1&&broken.status===1&&broken.stderr.includes('AssertionError'))
    const x=go('export',r.id,{selection:[{number:2,indexes:[1]}],plan:r.plan})
    const dest=path.join(x.folder,'exercise')
    for(const f of ['check.mjs','package.json'])fs.copyFileSync(file(f),path.join(dest,f),fs.constants.COPYFILE_EXCL)
    return execute(dest).status===0&&current.equals(fs.readFileSync(file('rules.js')))&&
      fs.readFileSync(file('page.html')).equals(fs.readFileSync(path.join(dest,'page.html')))
  })
  const r=go('demo',null,{index:0})
  const card=go('handoff',r.id)
  const rule=path.join(r.lesson.root,'rules.js')
  const same=(op,params,reason)=>{
    try{go(op,r.id,params)}catch(e){return e.reason===reason}
    return false
  }
  trial('scope',()=>r.outside===1&&r.rows[1].outside)
  trial('evidence',()=>card.tests==='unverified')
  trial('handoff',()=>go('verify',r.id,{card}).status==='MATCH')
  fs.writeFileSync(rule,'const result = 77\n')
  trial('stale-handoff',()=>same('verify',{card},'STALE_HANDOFF'))
  trial('conflict',()=>go('review',r.id).rows[1].action==='conflict')
  trial('stale-export',()=>same('export',{plan:r.plan,selection:[{number:2,indexes:[1]}]},'STALE_PLAN'))
  return {version,method:'scripted-fixtures',passed:outcomes.filter(t=>t.passed).length,total:outcomes.length,outcomes}
  }finally{fs.rmSync(temp,{recursive:true,force:true})}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const mode=process.argv[2]
    check(process.argv.length===3)
    let report
    if(mode==='cases')report=cases()
    else if(mode==='run')report=runTrials()
    else{
      check(mode==='score')
      const chunks=[]
      let bytes=0
      for await(const b of process.stdin){bytes+=b.length;check(bytes<=65536);chunks.push(b)}
      report=score(JSON.parse(Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/,'')))
    }
    console.log(JSON.stringify(report,null,2))
    if(mode!=='cases'&&report.passed!==(report.total||report.available))process.exitCode=1
  }catch{console.error('Invalid request. See BENCHMARK.md.');process.exitCode=2}
}

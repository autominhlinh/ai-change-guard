import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {studio} from './studio.mjs'
import {workflow} from './workflow.mjs'

function trial(t){
  const tmp=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'guard-flow-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const base=path.join(tmp,'sessions'),root=path.join(tmp,'local')
  fs.mkdirSync(base)
  fs.mkdirSync(root)
  const app=path.join(root,'app.js')
  const other=path.join(root,'dual.mjs')
  fs.writeFileSync(app,'throw Error("Must not run")')
  fs.writeFileSync(other,'export const value=1')
  const config=path.join(tmp,'scope.json')
  fs.writeFileSync(config,JSON.stringify({root,goal:'other',files:['app.js','dual.mjs'],scope:['app.js']}))
  const {id}=workflow(base,'begin',config)
  const task=(op,step)=>workflow(base,op,id,step)
  const go=op=>studio(base,{op,id})
  const seal=()=>task('seal',task('status').review)
  return {root,base,id,go,task,app,other,seal,config}
}
test('agent resumes current work, stops after drift, never executes code',t=>{
  const {app,task,seal}=trial(t)
  const saved=task('pause')
  assert.equal(task('resume',saved.step).canReuse,true)
  const old=task('status').review
  fs.appendFileSync(app,'\nexport const active = true')
  assert.equal(task('resume',saved.step).status,'STALE')
  assert.throws(()=>task('seal',old),/STALE_PLAN/)
  seal()
  const r=task('check')
  assert.equal(r.verdict,'SYNTAX_ONLY')
  assert.equal(r.counts['syntax-ok'],2)
  assert.equal(task('verify',r.step).status,'MATCH')
  assert.doesNotMatch(JSON.stringify(r),/app\.js|Must not run|dual\.mjs/)
  fs.appendFileSync(app,'\n// changed')
  assert.equal(task('verify',r.step).verdict,'HOLD')
})
test('syntax failure or a watched edit blocks completion',t=>{
  const {app,other,task,seal}=trial(t)
  fs.writeFileSync(app,'export const broken=')
  fs.writeFileSync(other,'// unrequested')
  assert.equal(task('resume',task('pause').step).canReuse,false)
  seal()
  const report=task('check')
  assert.equal(report.verdict,'HOLD')
  assert.equal(report.counts['syntax-failed'],1)
  assert.equal(report.card.outside,1)
  assert.throws(()=>task('verify','../outside'))
})
test('archive is reversible and refuses open work',t=>{
  const {task,go,seal}=trial(t)
  assert.throws(()=>go('archive'),/OPEN_TASK/)
  const session=go('storage')
  assert.ok(session.bytes>0)
  seal()
  const saved=task('check')
  go('archive')
  assert.equal(go('storage').slots,0)
  assert.equal(go('workspace').list.length,0)
  go('unarchive')
  assert.equal(task('verify',saved.step).status,'MATCH')
})
test('profile must remain outside the selected project',t=>{
  const {base,root,config}=trial(t)
  const copy=path.join(root,'selection.json')
  fs.copyFileSync(config,copy)
  assert.throws(()=>workflow(base,'begin',copy),/OVERLAP/)
})
test('unsealed or tampered selections cannot become completed tasks',t=>{
  const {task,base,id}=trial(t)
  assert.throws(()=>task('check'),/SEAL_FIRST/)
  fs.writeFileSync(path.join(base,id,'before.json'),'{}')
  assert.throws(()=>task('pause'),/CHECKPOINT_MISMATCH/)
})

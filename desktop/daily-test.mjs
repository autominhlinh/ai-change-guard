import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {daily} from './daily.mjs'

function setup(t,group='work'){
  const dir=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'daily-check-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const root=path.join(dir,'site'),base=path.join(dir,'records'),profile=path.join(dir,'scope.json')
  for(const folder of [root,base])fs.mkdirSync(folder)
  const edit=text=>fs.writeFileSync(path.join(root,'cart.mjs'),text)
  const watch=text=>fs.writeFileSync(path.join(root,'fee.css'),text)
  edit('export const total=20')
  watch('p{margin:0}\n')
  fs.writeFileSync(profile,JSON.stringify({root,files:['cart.mjs','fee.css'],scope:['cart.mjs'],goal:'layout'}))
  const {id}=daily(base,'begin',profile,group)
  const go=(op,arg)=>daily(base,op,id,arg)
  const finish=()=>go('finish',go('review').receipt)
  const summary=()=>daily(base,'summary')
  return {go,edit,watch,finish,summary,id,base,profile,root}
}

test('pause and review survive a process change, stale edits invalidate both',t=>{
  const {go,edit,finish,summary}=setup(t)
  assert.equal(go('resume').held,false)
  edit('export const total=21')
  assert.equal(go('resume').status,'STALE')
  go('pause')
  assert.equal(go('resume').status,'MATCH')
  const {receipt}=go('review')
  edit('export const total=22')
  assert.equal(go('finish',receipt).status,'STALE')
  assert.throws(()=>go('verify'),/CHECK_REQUIRED/)
  assert.equal(finish().verdict,'MANUAL_REVIEW')
  assert.equal(go('verify').status,'MATCH')
  edit('export const total=23')
  assert.equal(go('verify').held,true)
  assert.throws(()=>go('close','passed'),/STALE_CHECK/)
  assert.equal(summary().work.stale,1)
})

test('a reported pass cannot override a syntax hold',t=>{
  const {go,edit,finish,summary}=setup(t)
  edit('throw new Error("must not execute")')
  assert.equal(go('pause').held,false)
  edit('export const =')
  assert.deepEqual(finish().blockers,['invalid-syntax'])
  assert.equal(go('verify').verdict,'HOLD')
  assert.equal(go('close','passed').held,true)
  assert.throws(()=>go('review'),/CLOSED/)
  assert.equal(summary().work.held,1)
})

test('count alerts once per task, export a separate verified copy, keep the edited file',t=>{
  const {go,watch,finish,summary,root,id}=setup(t,'fault')
  watch('p{margin:2px}\n')
  assert.ok(go('pause').held)
  assert.ok(go('resume').held)
  assert.ok(finish().held)
  assert.equal(summary().fault.unreviewed,1)
  assert.throws(()=>go('recover','old'),/REVIEW_REQUIRED/)
  const copy=go('recover',go('review').receipt)
  assert.ok(copy.exact)
  assert.equal(fs.readFileSync(path.join(copy.folder,'selected','fee.css'),'utf8'),'p{margin:0}\n')
  assert.equal(fs.readFileSync(path.join(root,'fee.css'),'utf8'),'p{margin:2px}\n')
  assert.ok(go('close','untested').held)
  go('label','confirmed')
  assert.throws(()=>go('label','false-alarm'),/REVIEW_REQUIRED/)
  const data=summary()
  assert.equal(data.work.tasks,0)
  for(const key of ['tasks','scopeAlerts','confirmed','recoveryAttempts','exactCopies'])assert.equal(data.fault[key],1)
  for(const value of [root,id,'fee.css','margin','cart.mjs','receipt'])assert.ok(!JSON.stringify(data).includes(value))
})

test('a second change to a watched file blocks recovery even after another review',t=>{
  const {go,watch,finish,summary}=setup(t,'fault')
  watch('a{}')
  finish()
  const {receipt}=go('review')
  watch('b{}')
  assert.throws(()=>go('recover',receipt),/REVIEW_REQUIRED/)
  assert.ok(go('recover',go('review').receipt).held)
  assert.equal(summary().fault.blockedCopies,1)
  assert.equal(summary().fault.exactCopies,0)
  go('label','false-alarm')
  assert.equal(summary().fault.falseAlarms,1)
})

test('an operator failure stays visible on a matching proof',t=>{
  const {go,finish,summary}=setup(t,'control')
  assert.throws(()=>go('label','confirmed'),/REVIEW_REQUIRED/)
  assert.throws(()=>go('finish','unseen'),/REVIEW_REQUIRED/)
  assert.throws(()=>go('close','passed'),/CHECK_REQUIRED/)
  finish()
  assert.ok(go('close','failed').held)
  assert.equal(summary().control.operatorFailed,1)
  assert.equal(summary().control.closedTaskTime.samples,1)
  assert.equal(summary().work.operations.medianMs,null)
})

test('reject ambiguous inputs, concurrent updates and damaged history',t=>{
  const {go,summary,base,profile,id,root}=setup(t)
  assert.throws(()=>daily(base,'begin',profile,'other'),/BAD_GROUP/)
  assert.throws(()=>daily(root,'begin',profile),/OVERLAP/)
  assert.throws(()=>daily(base,'review','../other'),/BAD_TASK/)
  assert.throws(()=>go('pause','extra'),/USAGE/)
  go('pause')
  const lock=path.join(base,id,'.daily-lock')
  fs.writeFileSync(lock,'{}')
  assert.throws(()=>go('pause'),/BUSY/)
  assert.ok(fs.existsSync(lock))
  const first=path.join(base,id,'daily-000001.json')
  fs.writeFileSync(first,JSON.stringify({...JSON.parse(fs.readFileSync(first)),ms:999999}))
  assert.throws(summary,/BAD_LOG/)
})

test('CLI distinguishes a clean resume, a hold and an invalid request',t=>{
  const {base,id,watch}=setup(t)
  const cli=(...args)=>spawnSync(process.execPath,[fileURLToPath(new URL('./daily.mjs',import.meta.url)),base,...args],{encoding:'utf8'})
  assert.equal(cli('resume',id).status,0)
  watch('a{}')
  assert.equal(cli('resume',id).status,1)
  assert.equal(cli('review',id).status,1)
  const invalid=cli('resume','BAD')
  assert.equal(invalid.status,2)
  assert.equal(JSON.parse(invalid.stderr).error,'BAD_TASK')
  assert.equal(JSON.parse(cli('summary').stdout).work.scopeAlerts,1)
})
test('missing files cause a hold without an outside edit',t=>{
  const {root,go,finish,summary}=setup(t)
  fs.unlinkSync(path.join(root,'cart.mjs'))
  assert.deepEqual(finish().blockers,['missing-file'])
  assert.ok(go('status').held)
  assert.deepEqual(go('close','untested').blockers,['missing-file','tests-untested'])
  assert.equal(summary().work.scopeAlerts,0)
})

test('syntax checks never execute selected JavaScript',t=>{
  const {edit,finish,base,id}=setup(t)
  edit("import fs from 'node:fs'; fs.writeFileSync('ran.txt','bad'); throw new Error()")
  assert.equal(finish().counts['syntax-ok'],1)
  assert.ok(!fs.existsSync(path.join(base,id,'ran.txt')))
})

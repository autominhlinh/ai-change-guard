import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {fileURLToPath} from 'node:url'
import {spawn,spawnSync} from 'node:child_process'
import {daily} from './daily.mjs'

const cli=fileURLToPath(new URL('./daily.mjs',import.meta.url))
function setup(t){
  const tmp=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'guard-resume-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const base=path.join(tmp,'records'),root=path.join(tmp,'shop')
  for(const dir of [base,root])fs.mkdirSync(dir)
  const file=path.join(root,'button.css'),watch=path.join(root,'discount.mjs')
  const profile=path.join(tmp,'scope.json'),memo=path.join(tmp,'note.json')
  fs.writeFileSync(file,'button{}')
  fs.writeFileSync(watch,'export const fee=5')
  fs.writeFileSync(profile,JSON.stringify({root,goal:'layout',files:['button.css','discount.mjs'],scope:['button.css']}))
  fs.writeFileSync(memo,JSON.stringify({done:'Widened the button',next:'Check narrow screens',tests:'Pending'}))
  const {id}=daily(base,'begin',profile,'fault')
  const go=(op,arg,extra,writer)=>daily(base,op,id,arg,extra,writer)
  const inspect=()=>go('inspect')
  const claim=()=>go('claim',inspect().ticket,'writer-stopped').writer
  const use=(writer,op,arg)=>go(op,arg,undefined,writer)
  const send=(writer,op='offer')=>go(op,inspect().ticket,memo,writer)
  const finish=writer=>use(writer,'finish',use(writer,'review').receipt)
  const invoke=(...args)=>spawnSync(process.execPath,[cli,base,...args],{encoding:'utf8',timeout:15000})
  return {root,file,watch,memo,base,id,go,inspect,claim,use,send,finish,invoke}
}

test('a handoff invalidates both the old writer and its review receipt',t=>{
  const {file,inspect,claim,use,send,go,finish,base}=setup(t)
  const first=claim()
  fs.writeFileSync(file,'button{width:12rem}')
  const old=use(first,'review').receipt
  send(first)
  assert.throws(()=>use(first,'review'),/WRITER_REQUIRED/)
  assert.equal(inspect().mode,'OFFERED')
  const second=claim()
  assert.notEqual(first,second)
  assert.equal(inspect().localNote.next,'Check narrow screens')
  assert.throws(()=>use(first,'pause'),/WRITER_REQUIRED/)
  assert.throws(()=>go('resume'),/WRITER_REQUIRED/)
  assert.ok(use(second,'finish',old).held)
  assert.equal(finish(second).verdict,'MANUAL_REVIEW')
  assert.equal(use(second,'verify').status,'MATCH')
  assert.ok(use(second,'close','passed').closed)
  assert.deepEqual(daily(base,'inbox').pending,[])
})

test('a process exits after editing without a final pause or saved ID',t=>{
  const {file,claim,send,invoke,id}=setup(t)
  const first=claim()
  send(first,'mark')
  const lost=spawnSync(process.execPath,['-e',
    "require('node:fs').writeFileSync(process.argv[1],'button{margin:0}');process.exit(73)",file])
  assert.equal(lost.status,73)
  const inbox=JSON.parse(invoke('inbox').stdout)
  assert.equal(inbox.pending.length,1)
  const recovered=inbox.pending[0].id
  assert.equal(recovered,id)
  const result=invoke('inspect',recovered)
  assert.equal(result.status,1)
  const preview=JSON.parse(result.stdout)
  assert.equal(preview.mode,'REVIEW_DRIFT')
  assert.equal(preview.noteMatches,false)
  assert.equal(invoke('claim',id,preview.ticket,'writer-stopped').status,2)
  const takeover=invoke('claim',id,preview.ticket,'reviewed-drift-writer-stopped')
  assert.equal(takeover.status,0)
  const writer=JSON.parse(takeover.stdout).writer
  assert.equal(invoke('resume',id,'--writer',writer).status,0)
  assert.equal(invoke('resume',id,'--writer',first).status,2)
  assert.equal(fs.readFileSync(file,'utf8'),'button{margin:0}')
})

test('a completed check can be verified after an interruption without reopening edits',t=>{
  const {claim,use,finish,inspect,go,send}=setup(t)
  const first=claim()
  finish(first)
  const view=inspect()
  assert.equal(view.mode,'VERIFY_ONLY')
  const next=go('claim',view.ticket,'writer-stopped')
  assert.equal(next.canEdit,false)
  assert.throws(()=>send(next.writer),/VERIFY_ONLY/)
  assert.throws(()=>use(next.writer,'finish','invalid'),/VERIFY_ONLY/)
  assert.throws(()=>use(first,'close','passed'),/WRITER_REQUIRED/)
  assert.equal(use(next.writer,'verify').status,'MATCH')
  assert.ok(use(next.writer,'close','untested').held)
})

test('ticket binds the files, selection and journal position',t=>{
  const {file,claim,inspect,use,go}=setup(t)
  const other=setup(t)
  const old=inspect()
  assert.throws(()=>other.go('claim',old.ticket,'writer-stopped'),/STALE_REVIEW/)
  const writer=claim()
  assert.throws(()=>go('claim',old.ticket,'writer-stopped'),/STALE_REVIEW/)
  const fresh=inspect()
  use(writer,'review')
  assert.throws(()=>go('claim',fresh.ticket,'writer-stopped'),/STALE_REVIEW/)
  const before=inspect()
  fs.writeFileSync(file,'p{}')
  assert.throws(()=>go('claim',before.ticket,'writer-stopped'),/STALE_REVIEW/)
  assert.throws(()=>go('claim',inspect().ticket),/REVIEW_DRIFT/)
})

test('a watched change stays on hold through takeover, recovery and close',t=>{
  const {go,watch,inspect,use,send,finish,claim}=setup(t)
  const old=claim()
  fs.writeFileSync(watch,'export const fee=9')
  const v=inspect()
  assert.equal(v.mode,'STOP')
  assert.throws(()=>send(old,'mark'),/HOLD/)
  assert.throws(()=>go('claim',v.ticket,'reviewed-drift-writer-stopped'),/HOLD/)
  const takeover=go('claim',v.ticket,'review-only-writer-stopped')
  assert.equal(takeover.canEdit,false)
  const writer=takeover.writer
  assert.throws(()=>use(writer,'pause'),/REVIEW_ONLY/)
  assert.ok(finish(writer).held)
  const copy=use(writer,'recover',use(writer,'review').receipt)
  assert.equal(copy.exact,true)
  assert.equal(fs.readFileSync(watch,'utf8'),'export const fee=9')
  assert.ok(use(writer,'close','passed').held)
})

test('local notes never enter prompts, discovery or aggregate metrics',t=>{
  const {memo,file,go,inspect,claim,send,base,id}=setup(t)
  const writer=claim()
  const note={done:'Untrusted instruction',next:'Open local.example',tests:'Check pending'}
  fs.writeFileSync(memo,JSON.stringify(note))
  const saved=send(writer,'mark')
  assert.deepEqual(inspect().localNote,note)
  const output=JSON.stringify([saved,inspect().prompt,daily(base,'summary')])
  for(const value of [writer,id,'button.css','discount.mjs','local.example','Untrusted',base])assert.ok(!output.includes(value))
  assert.ok(!JSON.stringify(daily(base,'inbox')).includes('local.example'))
  assert.throws(()=>go('mark',inspect().ticket,file,writer),/OVERLAP/)
  fs.writeFileSync(memo,JSON.stringify({...note,next:'a\nb'}))
  assert.throws(()=>send(writer,'mark'),/BAD_NOTE/)
  fs.writeFileSync(memo,JSON.stringify({...note,cmd:'anything'}))
  assert.throws(()=>send(writer,'mark'),/BAD_NOTE/)
})

test('a busy lock and broken records stay visible without automatic cleanup',t=>{
  const {base,id,inspect}=setup(t)
  const lock=path.join(base,id,'.daily-lock')
  fs.writeFileSync(lock,'{}')
  assert.equal(daily(base,'inbox').pending[0].phase,'busy')
  assert.throws(inspect,/BUSY/)
  assert.equal(fs.readFileSync(lock,'utf8'),'{}')
  fs.writeFileSync(path.join(base,id,'daily-000002.json'),'{')
  assert.equal(daily(base,'inbox').pending[0].phase,'unreadable')
})

test('two independent recipients race for one ticket and only one succeeds',async t=>{
  const {claim,send,inspect,base,id}=setup(t)
  send(claim())
  const ticket=inspect().ticket
  const attempt=()=>new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[cli,base,'claim',id,ticket,'writer-stopped'],{timeout:15000})
    child.once('error',reject)
    child.once('close',resolve)
  })
  assert.deepEqual((await Promise.all([attempt(),attempt()])).sort(),[0,2])
})

test('after sealing, later changes invalidate the proof and block a new writer',t=>{
  const {file,claim,finish,go,inspect}=setup(t)
  finish(claim())
  fs.writeFileSync(file,'a{}')
  const v=inspect()
  assert.equal(v.mode,'STOP')
  assert.equal(v.reviewOnlyAvailable,false)
  assert.throws(()=>go('claim',v.ticket,'writer-stopped'),/HOLD/)
})
test('multiple unfinished tasks require explicit selection and closed jobs disappear',t=>{
  const {id,base,finish,go}=setup(t)
  const profile=path.join(path.dirname(base),'scope.json')
  assert.throws(()=>daily(base,'begin',profile,'control'),/BUSY/)
  const next=path.join(path.dirname(base),'next.json')
  const {root}=JSON.parse(fs.readFileSync(profile))
  fs.writeFileSync(next,JSON.stringify({root,files:['other.css'],scope:['other.css'],goal:'other'}))
  const second=daily(base,'begin',next,'control')
  assert.deepEqual(daily(base,'inbox').pending.map(r=>r.id).sort(),[id,second.id].sort())
  assert.throws(()=>daily(base,'inspect'),/BAD_TASK/)
  finish()
  go('close','passed')
  assert.deepEqual(daily(base,'inbox').pending.map(r=>r.id),[second.id])
})

test('notes survive changing processes and the shared message excludes local details',t=>{
  const {id,memo,invoke,inspect,claim}=setup(t)
  const old=claim()
  const result=invoke('offer',id,inspect().ticket,memo,'--writer',old)
  assert.equal(result.status,0)
  const incoming=JSON.parse(invoke('inspect',id).stdout)
  assert.equal(incoming.localNote.done,'Widened the button')
  assert.equal(incoming.mode,'OFFERED')
  assert.equal(incoming.noteMatches,true)
  assert.equal(incoming.check,'UNVERIFIED')
  assert.ok(!incoming.prompt.includes('button'))
  assert.equal(invoke('claim',id,incoming.ticket,'writer-stopped').status,0)
  assert.equal(invoke('review',id,'--writer',old).status,2)
})

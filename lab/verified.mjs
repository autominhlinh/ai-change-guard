// No account or installed client required. The three roles share one private store.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {kit,recordProgress} from '../desktop/kit.mjs'

const tmp=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'verified-'))
try{
  const root=path.join(tmp,'demo'),home=path.join(tmp,'kit')
  fs.mkdirSync(root)
  const file=path.join(root,'checkout.mjs'),rules=path.join(tmp,'rules.json')
  fs.writeFileSync(file,'export const route="/pay"')
  fs.writeFileSync(path.join(root,'fee.mjs'),'export const fee=5')
  fs.writeFileSync(rules,JSON.stringify([{file:1,contains:'"/checkout"'},{file:2,contains:'fee=5'}]))
  kit('install',root,home,'manual')
  const id=kit('begin',home,'--edit','checkout.mjs','--watch','fee.mjs').id
  const inspect=()=>kit('inspect',home,id)
  const claim=prefix=>kit('claim',home,id,inspect().ticket,prefix+'writer-stopped').writer
  const use=(writer,op,...args)=>kit(op,home,id,...args,'--writer',writer)
  const step=(writer,op,value)=>use(writer,op,inspect().ticket,value)
  const first=claim('')
  assert.equal(use(first,'resume').status,'MATCH')
  step(first,'plan-auto',rules)
  assert.equal(step(first,'run-check','syntax').exitCode,0)
  assert.equal(step(first,'run-check','expectations').exitCode,1)
  console.log('Valid JavaScript, wrong route. The literal check failed with exit code 1.')
  console.log(step(first,'send-to','claude').prompt)
  assert.throws(()=>claim('cursor-'),/WRONG_RECIPIENT/)
  const next=claim('claude-')
  assert.equal(use(next,'resume').status,'MATCH')
  assert.throws(()=>use(first,'review'),/WRITER_REQUIRED/)
  fs.writeFileSync(file,'export const route="/checkout"')
  const view=inspect()
  assert.equal(view.mode,'REVIEW_DRIFT')
  assert.equal(fs.readFileSync(file,'utf8'),'export const route="/checkout"')
  recordProgress('mark',home,id,view.ticket,next,{
    done:'Reviewed the route change',next:'Check the fee',tests:'Previous results are stale'
  })
  assert.ok(inspect().checks.items.every(i=>i.status==='stale'))
  assert.equal(step(next,'run-check','syntax').exitCode,0)
  step(next,'send-to','cursor')
  const last=claim('cursor-')
  assert.equal(use(last,'resume').status,'MATCH')
  assert.equal(step(last,'run-check','expectations').exitCode,0)
  assert.equal(use(last,'finish',use(last,'review').receipt).held,false)
  assert.equal(use(last,'verify').status,'MATCH')
  assert.equal(use(last,'close','passed').held,false)
  console.log('Corrected route, unchanged fee. Two measured passes. Old writer and wrong recipient refused.')
}finally{
  fs.rmSync(tmp,{recursive:true,force:true})
}

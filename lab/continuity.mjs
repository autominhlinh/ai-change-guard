// A disposable project, separate Node processes and a deliberately missing result.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const cli=new URL('../desktop/daily.mjs',import.meta.url)
const tmp=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'guard-checks-'))
const base=path.join(tmp,'records'),root=path.join(tmp,'shop')
const file=path.join(root,'button.css'),watch=path.join(root,'fee.mjs')
const scope=path.join(tmp,'scope.json'),note=path.join(tmp,'private.json')
const run=args=>spawnSync(process.execPath,args,{encoding:'utf8',timeout:15000})
function call(expected,...args){
  const child=run([fileURLToPath(cli),base,...args])
  assert.equal(child.status,expected,'Unexpected exit during '+args[0])
  return JSON.parse(expected===2?child.stderr:child.stdout)
}
const go=(...args)=>call(0,...args)
try{
  fs.mkdirSync(base)
  fs.mkdirSync(root)
  fs.writeFileSync(file,'button{}')
  fs.writeFileSync(watch,'export const fee=5')
  fs.writeFileSync(scope,JSON.stringify({root,scope:['button.css'],files:['button.css','fee.mjs'],goal:'layout'}))
  fs.writeFileSync(note,JSON.stringify({done:'Private sample edit',tests:'See local results',next:'Check the fee'}))
  const {id}=go('begin',scope,'fault')
  const inspect=()=>go('inspect',id)
  const claim=()=>go('claim',id,inspect().ticket,'writer-stopped').writer
  const use=(writer,op,...args)=>go(op,id,...args,'--writer',writer)
  const first=claim()
  assert.equal(use(first,'resume').status,'MATCH')
  fs.writeFileSync(file,'button{width:12rem}')
  const changed=call(1,'inspect',id)
  assert.equal(changed.mode,'REVIEW_DRIFT')
  assert.equal(fs.readFileSync(file,'utf8'),'button{width:12rem}')
  assert.equal(fs.readFileSync(watch,'utf8'),'export const fee=5')
  use(first,'mark',changed.ticket,note)
  use(first,'plan-checks',inspect().ticket,'width,fee')
  const width=use(first,'start-check',inspect().ticket,'width')
  assert.equal(fs.readFileSync(file,'utf8'),'button{width:12rem}')
  use(first,'record-check',width.attempt,'passed')

  // Exit after the journal lock is released. No offer or final note.
  const lost=run(['--input-type=module','-e',`
    const [url,base,id,ticket,writer]=process.argv.slice(1)
    const {daily}=await import((await import('node:url')).pathToFileURL(url).href)
    daily(base,'start-check',id,ticket,'fee',writer)
    process.exit(73)
  `,fileURLToPath(cli),base,id,inspect().ticket,first])
  assert.equal(lost.status,73)
  assert.deepEqual(go('inbox').pending.map(row=>row.id),[id])
  assert.equal(inspect().checks.items[1].status,'running')
  const second=claim()
  assert.equal(use(second,'resume').status,'MATCH')
  assert.deepEqual(inspect().checks.items.map(i=>i.status),['passed','interrupted'])
  assert.equal(call(2,'review',id,'--writer',first).error,'WRITER_REQUIRED')
  console.log('After the interruption: width passed, fee interrupted. Old writer refused.')

  use(second,'offer',inspect().ticket,note)
  const brief=go('brief',id)
  for(const value of [id,tmp,'Private sample','width','fee',first,second]){
    assert.ok(!JSON.stringify(brief).includes(value),'Local data in brief')
  }
  console.log(brief.prompt)
  const third=claim()
  assert.equal(use(third,'resume').status,'MATCH')
  const review=use(third,'review')
  assert.equal(use(third,'finish',review.receipt).held,false)
  assert.equal(call(2,'close',id,'passed','--writer',third).error,'CHECKS_INCOMPLETE')
  const fee=use(third,'start-check',inspect().ticket,'fee')
  assert.equal(fs.readFileSync(watch,'utf8'),'export const fee=5')
  use(third,'record-check',fee.attempt,'passed')
  assert.equal(use(third,'verify').status,'MATCH')
  assert.equal(use(third,'close','passed').held,false)
  assert.deepEqual(go('inbox').pending,[])
  console.log('Early close refused. Only fee was retried. Both results match the final selection.')
}finally{
  fs.rmSync(tmp,{recursive:true,force:true})
}

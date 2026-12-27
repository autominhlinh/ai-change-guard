import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import vm from 'node:vm'
import {kit,recordProgress} from './kit.mjs'

test('GUI notes stay private across failed, stale and successful transfers',t=>{
  const folder=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'transfer-'))
  t.after(()=>fs.rmSync(folder,{recursive:true,force:true}))
  const home=path.join(folder,'private'),root=path.join(folder,'shop')
  fs.mkdirSync(root)
  const button=path.join(root,'button.css')
  fs.writeFileSync(button,'button{}')
  fs.writeFileSync(path.join(root,'fee.js'),'export const fee=1')
  kit('install',root,home,'manual')
  assert.equal(kit('project',home).root,root)
  const {id}=kit('begin',home,'--edit','button.css','--watch','fee.js')
  const inspect=()=>kit('inspect',home,id)
  const {writer}=kit('claim',home,id,inspect().ticket,'writer-stopped')
  const memo={done:'Wider button',next:'Test on mobile',tests:'Pending'}
  const old=inspect().ticket
  const offer=(ticket,note)=>recordProgress('offer',home,id,ticket,writer,note)
  assert.throws(()=>offer(old,{...memo,next:' '}),/BAD_NOTE/)
  fs.writeFileSync(button,'button{width:100%}')
  assert.throws(()=>offer(old,memo),/STALE_REVIEW/)
  assert.equal(offer(inspect().ticket,memo).mode,'OFFERED')
  assert.deepEqual(inspect().localNote,memo)
  assert.throws(()=>offer(inspect().ticket,memo),/WRITER_REQUIRED/)
  assert.deepEqual(fs.readdirSync(root).sort(),['button.css','fee.js'])
  assert.ok(!fs.readdirSync(home).some(f=>f.startsWith('progress-')))
})

test('offline exercise requires a comparison and keeps the original on hold',()=>{
  const sample=name=>fs.readFileSync(new URL('../docs/continue/'+name,import.meta.url),'utf8')
  const nodes=new Map()
  function element(){
    return {children:[],style:{},append(...items){this.children.push(...items)},
      replaceChildren(){this.children=[]},setAttribute(){},focus(){}}
  }
  for(const [,id] of sample('index.html').matchAll(/id="([a-z]+)"/g))nodes.set(id,element())
  const get=id=>nodes.get(id)
  const choose=i=>get('actions').children[i].onclick()
  vm.runInNewContext(sample('app.js'),{document:{getElementById:get,createElement:element}})
  choose(1)
  assert.match(get('feedback').textContent,/first/)
  get('saved').onclick()
  choose(1)
  choose(1)
  assert.equal(get('total').textContent,'$13.00')
  get('current').onclick()
  assert.equal(get('total').textContent,'$18.00')
  get('copy').onclick()
  choose(0)
  assert.match(get('title').textContent,/hold stays/)
  choose(0)
  get('saved').onclick()
  choose(0)
  choose(0)
  assert.match(get('feedback').textContent,/writer/)
  choose(1)
  choose(0)
  assert.equal(get('title').textContent,'Ready to resume.')
  get('reset').onclick()
  assert.equal(get('copy').hidden,true)
})

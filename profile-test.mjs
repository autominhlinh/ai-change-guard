import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { setup } from './agent.mjs'

function fixture(t) {
  const tmp=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'profile-')))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const root=path.join(tmp,'demo'),store=path.join(tmp,'vault')
  fs.mkdirSync(root)
  fs.mkdirSync(store)
  const file=path.join(root,'cart.js'),config=path.join(store,'profile.json')
  fs.writeFileSync(file,'draft')
  return {root,file,config}
}
test('the demo and local tool use the same recovery code',()=>{
  assert.deepEqual(fs.readFileSync('docs/engine.js'),fs.readFileSync('recovery/merge.mjs'))
})
test('setup refuses unsafe selections, workspace profiles and overwrites',t=>{
  const {root,config}=fixture(t)
  assert.throws(()=>setup(config,root,['.env']))
  assert.throws(()=>setup(path.join(root,'local.json'),root,['cart.js']))
  setup(config,root,['cart.js'])
  assert.throws(()=>setup(config,root,['cart.js']))
})
test('foreground tasks preserve exit status and create a ready checkpoint',t=>{
  const {root,config}=fixture(t)
  const cli=(...args)=>spawnSync(process.execPath,['agent.mjs',...args],{encoding:'utf8'})
  assert.equal(cli('init',config,root,'cart.js').status,0)
  const r=cli('run',config,'--',process.execPath,'-e',"require('fs').writeFileSync('cart.js','edited');process.exit(7)")
  assert.equal(r.status,7)
  const list=cli('list',config)
  assert.equal(JSON.parse(list.stdout)[0].status,'READY')
  assert.doesNotMatch(list.stdout,/edited|cart\.js|draft/)
})
test('two stdio sessions reuse one profile with separate vaults and redacted results',async t=>{
  const {root,config,file}=fixture(t)
  setup(config,root,['cart.js'])
  for(const next of ['one','two']) {
    const c=new Client({name:'trial',version:'1.0.0'})
    await c.connect(new StdioClientTransport({command:process.execPath,args:[path.resolve('dist/server.cjs'),'--guard-profile',config]}))
    try {
      const call=async name=>{
        const r=await c.callTool({name,arguments:{}})
        assert.doesNotMatch(JSON.stringify(r),/cart\.js|draft|profile\.json/)
        return r.structuredContent.status
      }
      assert.equal(await call('checkpoint_begin'),'STARTED')
      fs.writeFileSync(file,next)
      assert.equal(await call('checkpoint_seal'),'SEALED')
      assert.equal(await call('recovery_plan'),'READY')
    } finally {await c.close()}
  }
  assert.equal(fs.readdirSync(path.join(path.dirname(config),'sessions')).length,2)
})

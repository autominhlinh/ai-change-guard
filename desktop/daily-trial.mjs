// Synthetic pairs only. No repository discovery or project commands.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {daily} from './daily.mjs'

const tmp=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'guard-trial-'))
try{
  const base=path.join(tmp,'records')
  fs.mkdirSync(base)
  const cases=['replace','delete','add','two-files','unicode','crlf','late']
  for(const scenario of cases)for(const group of ['control','fault']){
    const root=fs.mkdtempSync(path.join(tmp,'shop-'))
    const profile=root+'.json'
    const cart=path.join(root,'cart.css')
    const tax=path.join(root,'tax.css')
    const fee=path.join(root,'fee.css')
    const before=scenario==='add'?null:scenario==='unicode'?'/* café */\n':scenario==='crlf'?'p{}\r\na{}\r\n':'p{}\n'
    fs.writeFileSync(cart,'button{}')
    fs.writeFileSync(tax,'b{}')
    if(before!==null)fs.writeFileSync(fee,before)
    fs.writeFileSync(profile,JSON.stringify({root,goal:'layout',files:['cart.css','fee.css','tax.css'],scope:['cart.css']}))
    const {id}=daily(base,'begin',profile,group)
    const go=(op,arg)=>daily(base,op,id,arg)
    fs.writeFileSync(cart,'button{width:100%}')
    go('pause')
    const fault=group==='fault'
    if(fault){
      if(scenario==='delete')fs.unlinkSync(fee)
      else fs.writeFileSync(fee,'p{color:blue}')
      if(scenario==='two-files')fs.writeFileSync(tax,'b{margin:0}')
    }
    const resume=go('resume')
    assert.equal(resume.held,fault)
    assert.equal(resume.status,fault?'STALE':'MATCH')
    const review=go('review')
    assert.equal(review.alert,fault)
    // An absent, unchanged file needs a manual check even though it is not a scope alert.
    const hold=fault||scenario==='add'
    assert.equal(go('finish',review.receipt).held,hold)
    assert.equal(go('verify').status,'MATCH')
    if(fault){
      go('label','confirmed')
      if(scenario==='late')fs.writeFileSync(fee,'p{color:green}')
      const copy=go('recover',go('review').receipt)
      if(scenario==='late'){
        assert.ok(copy.held)
        assert.equal(go('verify').status,'STALE')
        assert.equal(fs.readFileSync(fee,'utf8'),'p{color:green}')
        continue
      }
      assert.ok(copy.exact)
      const selected=path.join(copy.folder,'selected')
      const restored=path.join(selected,'fee.css')
      if(before===null)assert.equal(fs.existsSync(restored),false)
      else assert.equal(fs.readFileSync(restored,'utf8'),before)
      if(scenario==='two-files')assert.equal(fs.readFileSync(path.join(selected,'tax.css'),'utf8'),'b{}')
      if(scenario==='delete')assert.equal(fs.existsSync(fee),false)
      else assert.equal(fs.readFileSync(fee,'utf8'),'p{color:blue}')
      assert.equal(fs.readFileSync(cart,'utf8'),'button{width:100%}')
    }
    assert.equal(go('close','passed').held,hold)
  }
  const results=daily(base,'summary')
  assert.equal(results.control.scopeAlerts,0)
  assert.equal(results.fault.confirmed,cases.length)
  assert.equal(results.fault.exactCopies,cases.length-1)
  assert.equal(results.fault.blockedCopies,1)
  console.log(JSON.stringify(results,null,2))
}finally{
  fs.rmSync(tmp,{recursive:true,force:true})
}

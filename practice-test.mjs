import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn,spawnSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import vm from 'node:vm'
import {createRequire} from 'node:module'
import {setTimeout as pause} from 'node:timers/promises'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {setup} from './agent.mjs'
import {cases,observe,judge,verified,report,renderCard} from './docs/learn/model.mjs'

test('each decision needs the right observation and explanation',()=>{
  const decisions=['repair','undo','keep']
  const modes=['fixed','before','after']
  const editedCounts=[2,0,1]
  for(const [i,c] of cases.entries()){
    assert.equal(observe(c,'after').events.length,editedCounts[i])
    assert.equal(observe(c,'before').events.length,1)
    for(const action of decisions){
      const choice=judge(c,action)
      assert.equal(choice.correct,action===decisions[i])
      if(choice.correct)assert.equal(choice.mode,modes[i])
      for(let n=0;n<3;n++){
        const s={choice:action,reason:n,attempts:{}}
        assert.equal(verified(c,s),false)
        s.attempts.after=editedCounts[i]
        if(i!==2)assert.equal(verified(c,s),false)
        s.attempts[modes[i]]=1
        assert.equal(verified(c,s),action===decisions[i] && n===[1,2,0][i])
      }
    }
  }
})
test('the repair preserves Friday, the fallback keeps weekly emails, and the valid shipping edit stays',()=>{
  assert.equal(observe(cases[0],'fixed').note,'Arrives Friday')
  assert.equal(observe(cases[0],'fixed').events.length,1)
  assert.equal(observe(cases[1],'before').note,'Weekly emails')
  assert.equal(observe(cases[1],'after').events.length,0)
  assert.equal(observe(cases[2],'after').note,'Arrives Saturday')
  assert.match(observe(cases[2],'after').label,/\$4/)
  assert.throws(()=>observe(cases[1],'fixed'))
})
test('no evidence means no pass and task text omits private observations',()=>{
  const f={goal:'t',preserve:'p',verify:'v',state:'passed',proof:''}
  assert.equal(report(f).status,'unknown')
  f.proof='one tap'
  assert.equal(report(f).status,'reported pass')
  assert.equal(report({...f,verify:''}).status,'unknown')
  assert.equal(report({...f,state:'failed'}).status,'failed')
  assert.ok(!renderCard(report(f),'task').includes(f.proof))
  assert.deepEqual(JSON.parse(renderCard(report(f),'json')),report(f))
})

function fixture(t) {
  const tmp=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'shared-')))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const root=path.join(tmp,'demo')
  fs.mkdirSync(root)
  for(const name of ['first.js','second.js'])fs.writeFileSync(path.join(root,name),'original')
  function make(folder,name,file) {
    const store=path.join(tmp,folder)
    fs.mkdirSync(store,{recursive:true})
    const config=path.join(store,name+'.json')
    setup(config,root,[file])
    return config
  }
  return {root,tmp,first:make('a','one','first.js'),other:make('a','two','second.js'),split:make('b','one','first.js')}
}

// Execute the built extension command with a local file picker double.
function editor({root,tmp},config,answer=()=>true) {
  const state=new Map(),commands={},warnings=[]
  const uri=fsPath=>({scheme:'file',fsPath})
  const vscode={
    env:{},EventEmitter:class{fire(){}},TreeItem:class{},ThemeIcon:class{},
    workspace:{isTrusted:true,textDocuments:[],workspaceFolders:[{uri:uri(root)}],
      onDidChangeTextDocument(){},registerTextDocumentContentProvider(){}},
    languages:{createDiagnosticCollection:()=>({clear(){}})},StatusBarAlignment:{Left:0},
    commands:{registerCommand:(id,fn)=>commands[id.split('.')[1]]=fn},
    window:{
      createOutputChannel:()=>({clear(){}}),createStatusBarItem:()=>({hide(){}}),
      registerTreeDataProvider(){},showInformationMessage(){},
      showOpenDialog:async()=>[uri(config)],
      showWarningMessage:async(message,opts,accept)=>{
        if(accept)return answer()?accept:undefined
        warnings.push(message)
      }
    }
  }
  const mod={exports:{}},require=createRequire(import.meta.url)
  const src=fs.readFileSync('editor/extension.cjs','utf8')
  vm.runInThisContext('(function(require,module,exports){'+src+'\n})')(
    id=>id==='vscode'?vscode:require(id),mod,mod.exports)
  mod.exports.activate({subscriptions:[],globalStorageUri:uri(path.join(tmp,'local')),
    workspaceState:{get:key=>state.get(key),update:async(key,value)=>state.set(key,value)}})
  return {commands,vscode,state,warnings}
}

async function writer(kind,f,config) {
  if(kind==='editor'){
    const {commands,warnings}=editor(f,config)
    const ok=await commands.sharedCheckpoint()
    if(!ok)assert.match(warnings.at(-1),/reserved/)
    return {started:ok==='STARTED',finish:async()=>{if(ok)await commands.seal()}}
  }
  if(kind==='mcp'){
    const c=new Client({name:'trial',version:'1.0.0'})
    await c.connect(new StdioClientTransport({command:process.execPath,args:[path.resolve('dist/server.cjs'),'--guard-profile',config]}))
    const call=async name=>(await c.callTool({name,arguments:{}})).structuredContent.status
    const result=await call('checkpoint_begin')
    assert.ok(['STARTED','BUSY'].includes(result))
    return {started:result==='STARTED',finish:async()=>{
      try {if(result==='STARTED')assert.equal(await call('checkpoint_seal'),'SEALED')}
      finally {await c.close()}
    }}
  }
  const child=spawn(process.execPath,['agent.mjs','run',config,'--',process.execPath,'-e',
    "console.log('started');process.stdin.once('data',()=>process.exit(0));setTimeout(()=>process.exit(4),15000)"],
    {stdio:['pipe','pipe','pipe']})
  child.stdin.on('error',()=>{})
  let started=false
  child.stdout.on('data',buf=>{if(buf.toString().includes('started'))started=true})
  const exit=new Promise(resolve=>child.once('exit',resolve))
  for(let i=0;i<500 && !started && child.exitCode===null;i++)await pause(20)
  if(!started)assert.equal(await exit,3)
  return {started,finish:async()=>{if(started){child.stdin.end('done');assert.equal(await exit,0)}}}
}

for(const a of ['cli','editor','mcp'])for(const b of ['cli','editor','mcp']){
  if(a===b)continue
  for(const scope of ['first','other','split'])test(a+' then '+b+' / '+scope,async t=>{
    const f=fixture(t)
    const first=await writer(a,f,f.first)
    assert.equal(first.started,true)
    try {
      const second=await writer(b,f,f[scope])
      try {assert.equal(second.started,scope!=='first')}
      finally {await second.finish()}
    } finally {await first.finish()}
    assert.equal(fs.readFileSync(path.join(f.root,'first.js'),'utf8'),'original')
    for(const folder of ['a','b'])assert.ok(!fs.readdirSync(path.join(f.tmp,folder,'sessions')).some(n=>n.startsWith('.guard-')))
  })
}

test('shared capture stops on stale input, dirty buffers, cancellation and wrong project',async t=>{
  const f=fixture(t)
  const file=path.join(f.root,'first.js')
  const sessions=path.join(f.tmp,'a','sessions')
  const e=editor(f,f.first,()=>{fs.writeFileSync(file,'modified');return true})
  await e.commands.sharedCheckpoint()
  assert.match(e.warnings.pop(),/changed/)
  e.vscode.workspace.textDocuments=[{isDirty:true}]
  await e.commands.sharedCheckpoint()
  assert.match(e.warnings.pop(),/Save/)
  await editor(f,f.first,()=>false).commands.sharedCheckpoint()
  const wrong=editor({...f,root:path.join(f.tmp,'b')},f.first)
  await wrong.commands.sharedCheckpoint()
  assert.match(wrong.warnings.pop(),/trusted/)
  assert.deepEqual(fs.readdirSync(sessions),[])
  const ready=()=>spawnSync(process.execPath,['agent.mjs','readiness',f.first],{encoding:'utf8'})
  const pre=ready()
  assert.equal(pre.status,0)
  assert.equal(JSON.parse(pre.stdout).claimed,false)
  assert.doesNotMatch(pre.stdout,/first\.js|original|modified/)
  assert.deepEqual(fs.readdirSync(sessions),[])
  const active=await writer('editor',f,f.first)
  assert.equal(ready().status,3)
  await active.finish()
  assert.equal(ready().status,0)
})

test('outcome is aggregate, refuses unknown IDs and rechecks later edits',async t=>{
  const f=fixture(t)
  const cli=(...args)=>spawnSync(process.execPath,['agent.mjs',...args],{encoding:'utf8'})
  const unknown=cli('outcome',f.first,'unknown')
  assert.equal(unknown.status,2)
  assert.equal(JSON.parse(unknown.stdout).state,'UNKNOWN')
  const active=await writer('editor',f,f.first)
  fs.writeFileSync(path.join(f.root,'first.js'),'changed')
  await active.finish()
  const [{id}]=JSON.parse(cli('list',f.first).stdout)
  assert.ok(id)
  const result=cli('outcome',f.first,id)
  assert.equal(result.status,0)
  assert.doesNotMatch(result.stdout,/first\.js|original|[a-f0-9]{32}/)
  const parsed=JSON.parse(result.stdout)
  assert.equal(parsed.changed,1)
  assert.equal(parsed.checks,'unknown')
  assert.equal(parsed.canApply,false)
  fs.writeFileSync(path.join(f.root,'first.js'),'overlap')
  assert.notEqual(cli('outcome',f.first,id).status,0)
})

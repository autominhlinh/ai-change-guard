const assert=require('node:assert/strict');
const test=require('node:test');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const vm=require('node:vm');

test('editor session, trust, dirty files, diagnostics, stale state and detachment',async t=>{
  const folder=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'guard-editor-'));
  t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
  const root=path.join(folder,'work'), policy=path.join(folder,'rules.json');
  fs.mkdirSync(root);
  fs.writeFileSync(policy,JSON.stringify({allow:['Card.tsx'],checks:[]}));
  const file=path.join(root,'Card.tsx');
  fs.writeFileSync(file,'export const Card = () => <span/>');
  const commands={}, warnings=[], state=new Map(), problems=new Map();
  const uri=file=>({scheme:'file',fsPath:file});
  const panel={clear(){},show(){},appendLine(){}},badge={hide(){},show(){}};
  let stale;
  let tree,provider,manifest,diff,interfere=false;
  const vscode={
    TreeItem:class{constructor(label){this.label=label}},ThemeIcon:class{},env:{},EventEmitter:class{fire(){}},

    workspace:{registerTextDocumentContentProvider:(_,p)=>provider=p,workspaceFolders:[{uri:uri(root)}],isTrusted:false,textDocuments:[],onDidChangeTextDocument:fn=>stale=fn},
    commands:{executeCommand:async(cmd,left,right)=>{
      assert.equal(cmd,'vscode.diff');
      diff=[left,right].map(x=>provider.provideTextDocumentContent(x));
    },registerCommand:(id,fn)=>commands[id.split('.')[1]]=fn},
    window:{registerTreeDataProvider:(_,p)=>tree=p,createStatusBarItem:()=>badge,createOutputChannel:()=>panel,showWarningMessage:x=>warnings.push(x),
      showInformationMessage(){},showQuickPick:async a=>a[0],showOpenDialog:async()=>[uri(policy)]},
    Uri:{file:uri,parse:x=>({toString:()=>x})},languages:{createDiagnosticCollection:()=>problems},StatusBarAlignment:{Left:0},
    Range:class{},Diagnostic:class{constructor(_,message,severity){Object.assign(this,{message,severity});}},
    DiagnosticSeverity:{Error:0,Warning:1}
  };
  const module={exports:{}};
  const content=fs.readFileSync(path.join(__dirname,'extension.cjs'),'utf8');
  vm.runInThisContext('(function(require,module,exports){'+content+'\n})')(
    id=>id==='vscode'?vscode:require(id),module,module.exports);
  module.exports.activate({globalStorageUri:uri(path.join(folder,'store')),subscriptions:[],
    workspaceState:{get:k=>state.get(k),update:async(k,v)=>state.set(k,v)}});
  await commands.start();assert.match(warnings.pop(),/trusted/);
  vscode.workspace.isTrusted=true;await commands.start();
  assert.equal(await commands.review(),'UNCHANGED');
  fs.writeFileSync(file,'const Card = () => <span/>');
  assert.equal(await commands.review(),'BLOCK');
  assert.equal(problems.size,1);
  assert.ok([...problems.values()][0].some(x=>x.message.includes('EXPORT_REMOVED')&&x.severity===0));
  stale();assert.equal(problems.size,0);assert.match(badge.text,/Recheck/);
  vscode.workspace.textDocuments=[{isDirty:true}];
  await commands.review();assert.match(warnings.pop(),/Save/);
  vscode.workspace.textDocuments=[];
  await commands.end();await commands.review();assert.match(warnings.pop(),/Start/);
  vscode.window.showQuickPick=async rows=>[rows[1]];
  assert.equal(await commands.practice(),'RETRY');
  vscode.window.showQuickPick=async rows=>[rows[0]];
  assert.equal(await commands.practice(),'RECOVERED');
  assert.ok(diff[1].includes('/checkout')&&diff[1].includes('Pay now')&&diff[1].includes('0.08'));
  const other=path.join(root,'Other.tsx');
  fs.writeFileSync(file,'my draft\nseparator\nfooter'); fs.writeFileSync(other,'second file');
  vscode.window.showOpenDialog=async()=>[uri(file),uri(other)];
  vscode.window.showQuickPick=async rows=>[rows[0]];
  vscode.window.showWarningMessage=async (text,options,confirm)=>{warnings.push(text);return confirm;};
  vscode.window.showInformationMessage=async (text,confirm)=>{
    if(interfere && confirm)fs.writeFileSync(other,'second file');
    return confirm;
  };
  vscode.window.showTextDocument=async u=>manifest=u.fsPath;
  const alias=path.join(folder,'alias');
  fs.symlinkSync(root,alias,'junction');
  vscode.workspace.workspaceFolders=[{uri:uri(alias)}];
  vscode.window.showOpenDialog=async()=>[uri(path.join(alias,'Card.tsx')),uri(path.join(alias,'Other.tsx'))];
  await commands.checkpoint();
  assert.ok(state.get('recoverySession04')?.before);
  fs.writeFileSync(file,'agent\nseparator\nnew footer');fs.writeFileSync(other,'changed');
  await commands.seal();assert.ok(state.get('recoverySession04')?.sealed);
  vscode.workspace.textDocuments=[{isDirty:true}];
  await commands.preview();assert.match(warnings.pop(),/Save/);
  vscode.workspace.textDocuments=[];
  interfere=true;await commands.preview();assert.equal(manifest,undefined);assert.match(warnings.pop(),/changed/);
  interfere=false;fs.writeFileSync(other,'changed');
  assert.equal(await commands.preview(),'EXPORTED');
  assert.deepEqual(diff,['agent\nseparator\nnew footer','my draft\nseparator\nnew footer']);
  assert.equal(JSON.parse(fs.readFileSync(manifest)).entries.length,1);
  assert.equal(fs.readFileSync(path.join(path.dirname(manifest),'selected/Card.tsx'),'utf8'),'my draft\nseparator\nnew footer');
  assert(!fs.existsSync(path.join(path.dirname(manifest),'selected/Other.tsx')));
  assert.equal(fs.readFileSync(file,'utf8'),'agent\nseparator\nnew footer');
  await commands.detach();await commands.preview();assert.match(warnings.pop(),/Capture/);
  vscode.window.showQuickPick=async (rows,opts)=>opts.canPickMany?[rows[0]]:rows.find(r=>r.id);
  assert.equal(await commands.browse(),'EXPORTED');
  assert.equal(fs.readFileSync(file,'utf8'),'agent\nseparator\nnew footer');
  const group=tree.getChildren().find(item=>item.expandable)
  assert.match(tree.getTreeItem(group).description,/changes/)
  const child=tree.getChildren(group)[0]
  assert.equal(tree.getTreeItem(child).command.command,'aiChangeGuard.timelineDiff')
  assert.equal(await commands.timelineDiff(child),'EXPORTED')
  await commands.timelineDiff({...child})
  assert.match(warnings.pop(),/Capture/)
  fs.writeFileSync(other,'second file')
  await commands.timelineDiff(child)
  assert.match(warnings.pop(),/changed/)
  fs.writeFileSync(other,'overlap')
  const partial=tree.getChildren().find(item=>item.expandable)
  assert.equal(tree.getTreeItem(partial).description,'PARTIAL')
  assert.equal(tree.getTreeItem(tree.getChildren(partial)[1]).command,undefined)
  const choose=vscode.window.showQuickPick
  vscode.window.showQuickPick=async (rows,opts)=>opts.title.includes('2/3')?[rows[1]]:choose(rows,opts)
  await commands.dashboard()
  assert.match(warnings.pop(),/only files/)
  vscode.window.showQuickPick=choose
  assert.equal(await commands.dashboard(),'EXPORTED')
  assert.deepEqual(JSON.parse(fs.readFileSync(manifest)).blocked,[2])
  assert.equal(fs.readFileSync(other,'utf8'),'overlap')
  fs.writeFileSync(other,'changed')
  vscode.window.showOpenDialog=async()=>[uri(path.dirname(path.dirname(manifest)))]
  assert.equal(await commands.externalTimeline(),'EXPORTED')
  const secondAlias=path.join(folder,'another-view')
  fs.symlinkSync(root,secondAlias,'junction')
  vscode.window.showOpenDialog=async()=>[uri(path.join(secondAlias,'Card.tsx'))]
  await commands.checkpoint()
  assert.ok(state.get('recoverySession04')?.before)
  await commands.seal()
  await commands.detach()
  const linked=path.join(root,'linked')
  fs.symlinkSync(path.dirname(policy),linked,'junction')
  vscode.window.showOpenDialog=async()=>[uri(path.join(alias,'linked','work','Card.tsx'))]
  await commands.checkpoint()
  assert.equal(state.get('recoverySession04'),undefined)
  fs.unlinkSync(linked)
  vscode.window.showOpenDialog=async()=>[uri(file)]
  await commands.checkpoint();
  assert.ok(state.get('recoverySession04')?.before)
  await commands.detach();assert.match(warnings.pop(),/Seal/);
  await commands.seal();await commands.detach();
  const {kit}=await import('../desktop/kit.mjs')
  const home=path.join(folder,'handoff')
  fs.writeFileSync(file,'export const Card = () => <span/>')
  const watch=path.join(root,'fee.mjs')
  fs.writeFileSync(watch,'export const fee=5')
  kit('install',root,home,'manual')
  const task=kit('begin',home,'--edit','Card.tsx','--watch','fee.mjs')
  vscode.window.showOpenDialog=async()=>[uri(home)]
  vscode.workspace.workspaceFolders=[{uri:uri(root)}]
  vscode.workspace.isTrusted=false
  await commands.continuity()
  assert.match(warnings.pop(),/trusted/)
  vscode.workspace.isTrusted=true
  vscode.workspace.textDocuments=[{isDirty:true}]
  await commands.continuity()
  assert.match(warnings.pop(),/Save/)
  vscode.workspace.textDocuments=[]
  vscode.window.showWarningMessage=async (text,opts,action)=>{warnings.push(text);return action}
  vscode.window.showInputBox=async ()=>'Review the button'
  assert.equal(await commands.continuity(),'MATCH')
  assert.equal(await commands.markTask(),'SAVED')
  vscode.window.showInputBox=async()=>{
    fs.writeFileSync(file,'export const Card = () => <div/>')
    return 'Updated'
  }
  await commands.offerTask()
  assert.match(warnings.pop(),/Stopped/)
  assert.notEqual(kit('inspect',home,task.id).mode,'OFFERED')
  vscode.window.showInputBox=async ()=>'Test narrow screens'
  assert.equal(await commands.offerTask(),'OFFERED')
  assert.equal(kit('inspect',home,task.id).localNote.tests,'Test narrow screens')
  await commands.offerTask()
  assert.match(warnings.pop(),/Claim/)
  fs.writeFileSync(watch,'export const fee=9')
  await commands.continuity()
  assert.match(warnings.pop(),/Stop edits/)
  assert.equal(kit('inspect',home,task.id).mode,'STOP')
});

import {drill} from '../lab/drill.mjs'
import { registerTimeline } from './tree.mjs'
import { directory, disjoint, inspectSelection } from '../recovery/recover.mjs'
import {profile} from '../recovery/protect.mjs'
import {selectionRevision} from '../recovery/recover.mjs'
import {reserve,finish,reservationStatus} from '../recovery/coordinate.mjs'
import {timeline,choose} from '../recovery/timeline.mjs'
import {history,dashboard} from '../recovery/history.mjs'
import {compose} from '../recovery/merge.mjs'
import * as vscode from 'vscode'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { recover, localPreview, exportParts } from '../recovery/recover.mjs'

export function recoveryCommands(ctx,target) {
  const key = 'recoverySession04'
  const state = () => ctx.workspaceState.get(key)
  const cache = new Map()
  const change = new vscode.EventEmitter()
  const scheme = 'ai-change-guard-preview'
  function clear() {
    const uris = [...cache.keys()]
    cache.clear()
    for (const uri of uris) change.fire(vscode.Uri.parse(uri))
  }
  const provider = {onDidChange:change.event, provideTextDocumentContent(uri) {
    return cache.get(uri.toString()) ?? 'Preview expired. Run Preview Recovery again.'
  }}
  ctx.subscriptions.push(change,vscode.workspace.registerTextDocumentContentProvider(scheme,provider))
  function clean(root) {
    if(target()!==root || ctx.globalStorageUri.scheme!=='file' || vscode.env.remoteName) throw Error('WORKSPACE')
    if(vscode.workspace.textDocuments.some(doc=>doc.isDirty))throw Error('UNSAVED')
  }
  function current(sealed) {
    const s=state()
    if(!s || Boolean(s.sealed)!==sealed)throw Error('ORDER')
    clean(s.root)
    return s
  }
  function storage(root) {
    const store=ctx.globalStorageUri.fsPath
    const rel=path.relative(root,store)
    if(!path.isAbsolute(rel) && rel!=='..' && !rel.startsWith('..'+path.sep))throw Error('WORKSPACE')
    fs.mkdirSync(store,{recursive:true,mode:0o700})
    return fs.realpathSync(store)
  }
  // Opt in for one task. No path or credential is saved as a preference.
  async function sharedCheckpoint() {
    if(state())throw Error('ACTIVE_RECOVERY')
    const root=target()
    clean(root)
    const selection=await vscode.window.showOpenDialog({
      title:'Choose a trusted Guard profile outside the project',
      canSelectFiles:true,canSelectFolders:false,canSelectMany:false,filters:{Profile:['json']}
    })
    if(!selection?.length)return
    if(selection.length!==1 || selection[0].scheme!=='file')throw Error('WORKSPACE')
    const filename=selection[0].fsPath
    function inspect() {
      clean(root)
      const p=profile(filename)
      if(directory(p.root)!==root)throw Error('WORKSPACE')
      const parent=directory(p.parent)
      disjoint(root,parent)
      disjoint(root,directory(path.dirname(filename)))
      if(parent!==path.join(directory(path.dirname(filename)),'sessions'))throw Error('PROFILE')
      const info=inspectSelection(root,p.files)
      if(info.whole || info.nearLimit || info.missing)throw Error('PROFILE')
      if(reservationStatus(root,parent,p.files).busy)throw Error('BUSY')
      return {parent,files:p.files,bytes:info.bytes,
        revision:selectionRevision(root,p.files),warnings:info.warnings}
    }
    const checked=inspect()
    const answer=await vscode.window.showWarningMessage(
      'Capture '+checked.files.length+' saved files ('+checked.bytes+' bytes) in plaintext for this task?',
      {modal:true,detail:[
        'Project: '+root, 'Sessions: '+checked.parent,
        'Only cooperating writers using this same folder share reservations.',
        'Exclude secrets. Keep an independent backup.',...checked.warnings,...checked.files
      ].join('\n')},'Capture shared checkpoint')
    if(answer!=='Capture shared checkpoint')return
    if(JSON.stringify(checked)!==JSON.stringify(inspect()))throw Error('STALE_PLAN')
    const vault=path.join(checked.parent,'run-'+randomUUID())
    const {before}=reserve(root,vault,checked.files,checked.revision)
    await ctx.workspaceState.update(key,{root,vault,before,names:checked.files})
    vscode.window.showInformationMessage('Shared checkpoint captured. Seal the edit before another writer starts.')
    return 'STARTED'
  }
  async function checkpoint() {
    if(state())throw Error('ACTIVE_RECOVERY')
    const root=target()
    clean(root)
    const selection=await vscode.window.showOpenDialog({
      title:'Select saved files for a private recovery checkpoint',
      defaultUri:vscode.Uri.file(root),canSelectFiles:true,canSelectFolders:false,canSelectMany:true
    })
    if(!selection?.length)return
    if(selection.some(u=>u.scheme!=='file'))throw Error('WORKSPACE')
    clean(root)
    // macOS can give the picker /var/... and the workspace /private/var/...
    // Normalize only the workspace boundary, never resolve selected links.
    const opened=vscode.workspace.workspaceFolders[0].uri.fsPath
    const names=selection.map(u=>{
      // A picker may return /var/... while the folder was opened through
      // another alias. Resolve only the possible root at each boundary.
      // Preserve every selected component for safeList and capture.
      for (const base of [opened,root]) {
        const relative=path.relative(base,u.fsPath)
        if(!path.isAbsolute(relative) && relative!=='..' && !relative.startsWith('..'+path.sep))
          return relative.split(path.sep).join('/')
      }
      let candidate=path.dirname(u.fsPath)
      for(let depth=0;depth<24;depth++) {
        if(fs.realpathSync(candidate)===root)
          return path.relative(candidate,u.fsPath).split(path.sep).join('/')
        const up=path.dirname(candidate)
        if(up===candidate)break
        candidate=up
      }
      throw Error('WORKSPACE')
    })
    const info=inspectSelection(root,names)
    const confirm=await vscode.window.showWarningMessage(
      'Save '+names.length+' files ('+info.bytes+' bytes) as plaintext in local extension storage? Exclude secrets and keep a separate backup. '+info.warnings.join(' '),
      {modal:true},'Capture files')
    if(confirm!=='Capture files')return
    clean(root)
    const vault=path.join(storage(root),'session-'+randomUUID())
    const {before}=reserve(root,vault,names)
    await ctx.workspaceState.update(key,{root,vault,before,names})
    vscode.window.showInformationMessage('Checkpoint captured. Seal Agent Edit immediately after the agent saves its changes.')
  }
  async function seal() {
    const s=current(false)
    if(await vscode.window.showWarningMessage('Treat all selected file changes since capture as the agent edit? Save first and pause other writers.',{modal:true},'Seal edit')!=='Seal edit')return
    clean(s.root)
    const {sealed}=s.names ? finish(s.root,s.vault,s.names,s.before) : recover('seal',s.root,s.vault,s.before)
    await ctx.workspaceState.update(key,{...s,sealed})
    vscode.window.showInformationMessage('Edit sealed. Preview Recovery compares later changes with this checkpoint.')
  }
  function previewUri(text) {
    const uri=vscode.Uri.parse(scheme+':/'+randomUUID())
    cache.set(uri.toString(),text??'')
    return uri
  }
  async function browse() {
    const root=target()
    clean(root)
    const rows=timeline(root,storage(root))
    const selected=await vscode.window.showQuickPick(rows.map((r,index)=>({
      label:r.started+' · '+r.status,
      description:r.id?r.parts+' parts available':'Manual review required',
      id:r.id,index
    })),{title:'Recovery timeline · select READY or PARTIAL'})
    if(!selected)return
    const row=choose(rows,selected.id)
    clean(root)
    return compare({root,vault:row.vault,sealed:row.sealed},true)
  }
  // Native quick picks preserve theme contrast, keyboard and screen-reader support.
  async function openDashboard() {
    const root=target()
    clean(root)
    const rows=timeline(root,storage(root))
    if(!rows.length)return vscode.window.showInformationMessage('Capture a checkpoint to start a recovery dashboard.')
    const item=await vscode.window.showQuickPick(rows.map(r=>({
      label:(r.id?'$(history) ':'$(lock) ')+r.status,
      description:new Date(r.started).toLocaleString(),
      detail:r.id ? r.parts+' changes available · '+(r.blocked||0)+' locked files' : 'Manual review required',
      id:r.id
    })),{title:'Recovery dashboard · 1/3 · Choose a checkpoint',matchOnDescription:true})
    if(!item)return
    if(!item.id)return vscode.window.showInformationMessage('This checkpoint cannot be exported. Inspect it manually.')
    clean(root)
    const {vault,sealed}=choose(rows,item.id)
    const report=localPreview(root,vault,sealed)
    if(!report.rows)throw Error('CONFLICT')
    const available=report.rows.filter(r=>r.parts.length)
    if(!available.length)return vscode.window.showInformationMessage('No recovery needed.')
    const entries=report.rows.map(r=>({
      label:(r.parts.length?'$(diff) ':r.action==='keep'?'$(check) ':'$(lock) ')+r.file,
      description:r.action,
      detail:r.parts.length?r.parts.length+' changes · select to review':r.action==='keep'?'Already preserved':'Conflict · manual review only',
      number:r.number,enabledForReview:!!r.parts.length
    }))
    const selected=await vscode.window.showQuickPick(entries,{
      canPickMany:true,title:'Recovery dashboard · 2/3 · Choose files',
      placeHolder:available.length+' available · '+(report.blocked?.length||0)+' locked · Space selects, Enter continues'
    })
    if(!selected?.length)return
    if(selected.some(r=>!r.enabledForReview))return vscode.window.showWarningMessage('Choose only files with available changes. No export created.')
    clean(root)
    return compare({root,vault,sealed},true,selected.map(r=>r.number),report.plan)
  }
  async function preview() {return compare(current(true),false)}
  async function compare(s,historical,only,plan) {
    clear()
    const report=localPreview(s.root,s.vault,s.sealed)
    if(report.status==='CONFLICT')throw Error('CONFLICT')
    if(plan && plan!==report.plan)throw Error("STALE_PLAN")
    if(report.blocked) {
      const answer=await vscode.window.showWarningMessage(
        report.blocked.length+' conflicting files are locked. Only independent files can be exported.',
        {modal:true},'Review independent files')
      if(answer!=='Review independent files')return
    }
    const choices=report.rows.filter(r=>!only||(Array.isArray(only)?only.includes(r.number):r.number===only)).flatMap(r=>r.parts.map((part,index)=>({
      label:r.file, number:r.number, index:index+1,
      description:part.whole ? r.action+' · whole file' :
        'Line '+part.line+' · replace '+part.removed+' with '+part.inserted+' lines',
      detail:part.whole ? 'Single safe unit' : 'Part '+(index+1)+' of '+r.parts.length
    })))
    if(!choices.length)return vscode.window.showInformationMessage('No recovery needed.')
    const selected=await vscode.window.showQuickPick(choices,{
      canPickMany:true,title:Array.isArray(only)?'Recovery dashboard · 3/3 · Choose changes for read-only diffs':'Select changes to compare and export as a separate review copy',
      placeHolder:'Omit leaves an agent-created file out of the copy'
    })
    if(!selected?.length)return
    clean(s.root)
    const choicesByFile=new Map()
    for(const item of selected){
      if(!choicesByFile.has(item.number))choicesByFile.set(item.number,[])
      choicesByFile.get(item.number).push(item.index)
    }
    const selection=Array.from(choicesByFile,([number,indexes])=>({number,indexes}))
    for(const {number,indexes} of selection) {
      const row=report.rows[number-1]
      await vscode.commands.executeCommand('vscode.diff',previewUri(row.current),previewUri(compose(row,indexes)),
        row.file+' · Current ↔ Proposed ('+row.action+')',{preview:false})
    }
    const answer=await vscode.window.showInformationMessage(
      'Review the read-only diffs. Export these '+selected.length+' proposals to a new private folder? Your source stays unchanged.',
      'Export selected','Keep previews')
    if(answer!=='Export selected')return
    clean(s.root)
    if(!historical && state()?.sealed!==s.sealed)throw Error('ORDER')
    const dest=path.join(storage(s.root),'preview-'+randomUUID())
    const result=exportParts(s.root,s.vault,s.sealed,report.plan,dest,selection)
    if(result.status!=='EXPORTED')throw Error('CONFLICT')
    const manifest=vscode.Uri.file(path.join(dest,'manifest.json'))
    await vscode.window.showTextDocument(manifest,{preview:false})
    return 'EXPORTED'
  }
  async function detach() {
    if(state()?.names && !state()?.sealed)throw Error('UNSEALED')
    clear()
    await ctx.workspaceState.update(key,undefined)
    vscode.window.showInformationMessage('Recovery detached. Private checkpoint and export files remain in their original local folders.')
  }
  async function checkpoints(){
    const root=target()
    clean(root)
    const value=await vscode.window.showInputBox({title:'Review sealed checkpoints after how many days?',value:'30',validateInput:s=>/^[1-9]\d{0,3}$/.test(s)&&Number(s)<=3650?undefined:'Enter 1–3650 days'})
    if(!value)return
    clean(root)
    const report=history(storage(root),Number(value))
    const panel=vscode.window.createWebviewPanel('aiChangeGuard.history','Checkpoint history',vscode.ViewColumn.One,{enableScripts:false,localResourceRoots:[]})
    panel.webview.html=dashboard(report)
  }
  const tree = registerTimeline(ctx,()=>{
    const root=target()
    clean(root)
    return {root,parent:storage(root)}
  },compare)
  async function externalTimeline(){
    const root=target()
    clean(root)
    const selection=await vscode.window.showOpenDialog({title:'Choose your trusted private sessions folder',canSelectFiles:false,canSelectFolders:true,canSelectMany:false})
    if(!selection?.length || selection[0].scheme!=='file')return
    clean(root)
    const parent=directory(selection[0].fsPath)
    disjoint(root,parent)
    const rows=timeline(root,parent)
    const item=await vscode.window.showQuickPick(rows.map(r=>({label:(r.writer??'unknown')+' #'+(r.task??'—')+' · '+r.status,description:r.started,detail:r.id?r.changed+' changed · '+r.conflicts+' locked · '+r.parts+' parts':'Manual review required',id:r.id})),{title:'Review an agent session · select READY or PARTIAL'})
    if(!item)return
    clean(root)
    const selected=choose(rows,item.id)
    return compare({root,vault:selected.vault,sealed:selected.sealed},true)
  }
  async function practice() {
    clean(target())
    const result=await drill(async row=>{
      const picks=await vscode.window.showQuickPick(row.parts.map((part,i)=>({
        label:i?'Undo the button label':'Undo the route',
        description:'Line '+part.line,number:i+1
      })),{canPickMany:true,title:'Practice · Restore /checkout and keep Pay now. config.js is locked.'})
      if(!picks?.length)return
      const indexes=picks.map(p=>p.number)
      await vscode.commands.executeCommand('vscode.diff',previewUri(row.current),previewUri(compose(row,indexes)),
        'Practice · Current and proposed cart.js',{preview:false})
      return indexes
    })
    if(result!=='CANCELLED')vscode.window.showInformationMessage(result==='RECOVERED'?
      'Correct. The draft, Pay now and 8% survived. The practice export was verified and removed.':
      'Try again. Undo only the route to keep the new button label.')
    return result
  }
  const refresh=fn=>async()=>{try{return await fn()}finally{tree.refreshTimeline()}}
  return {sharedCheckpoint:refresh(sharedCheckpoint),practice,dashboard:openDashboard,checkpoint:refresh(checkpoint),seal:refresh(seal),preview,detach,checkpoints,browse,externalTimeline,...tree}
}

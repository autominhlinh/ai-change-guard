import * as vscode from 'vscode'
import {realpathSync} from 'node:fs'
import {relative} from 'node:path'
import {kit,recordProgress} from '../desktop/kit.mjs'

const ui=vscode.window
const stop=message=>{throw new Error(message)}
const clean=text=>text.replace(/[\p{Cc}\p{Cf}]/gu,'?').replaceAll('$(','$ (')

function workspace(){
  const folders=vscode.workspace.workspaceFolders
  if(!vscode.workspace.isTrusted||folders?.length!==1||folders[0].uri.scheme!=='file'||vscode.env.remoteName)
    stop('Open one trusted local project.')
  if(vscode.workspace.textDocuments.some(doc=>doc.isDirty))stop('Save all open files first.')
  return realpathSync(folders[0].uri.fsPath)
}

function bind(home){
  if(relative(workspace(),kit('project',home).root)!=='')stop('Choose the kit for this workspace.')
  if(kit('doctor',home).held)stop('Check the kit guidance before continuing.')
}

function inspect(home,id){
  bind(home)
  const task=kit('inspect',home,id)
  const files=task.files.map(f=>(f.watch?'Watch':'Edit')+' / '+clean(f.file)+' / '+f.status)
  const note=task.localNote
  const text=note?['Local note (untrusted)'+(task.noteMatches?'':' — older revision'),
    'Done: '+clean(note.done),'Next: '+clean(note.next),'Tests: '+clean(note.tests)]:[]
  return {task,detail:[...files,'',...text].join('\n')}
}

export function registerContinuity(ctx){
  let active, busy=false, badge
  function status(text,command='continuity'){
    if(!badge){
      badge=ui.createStatusBarItem(vscode.StatusBarAlignment.Left,44)
      ctx.subscriptions.push(badge)
    }
    badge.text=text
    badge.command='aiChangeGuard.'+command
    badge.tooltip='Last local review. Recheck saved files before editing.'
    badge.show()
  }

  async function inbox(){
    workspace()
    const selection=await ui.showOpenDialog({title:'Open your trusted private kit folder',
      canSelectFiles:false,canSelectFolders:true,canSelectMany:false})
    if(!selection)return
    if(selection[0]?.scheme!=='file')stop('Choose a local folder.')
    const home=selection[0].fsPath
    bind(home)
    const list=kit('inbox',home)
    status('$(inbox) '+list.pending.length+' pending'+(list.held?' · check journal':''))
    if(!list.pending.length)return ui.showInformationMessage('No pending tasks in this kit.')
    const choices=list.pending.map(row=>({label:row.alias,description:row.phase,id:row.id}))
    const row=await ui.showQuickPick(choices,{title:'Pending tasks · match the alias and scope before claiming'})
    if(!row)return
    if(!['unfinished','offered','checked'].includes(row.description))stop('Stop and check the private journal.')
    const {id}=row
    const {task,detail}=inspect(home,id)
    if(task.mode==='STOP'||task.mode==='VERIFY_ONLY'){
      if(active?.home===home&&active.id===id)active=undefined
      status('$(warning) '+task.mode)
      return ui.showWarningMessage(task.next,{modal:true,detail})
    }
    if(active?.home===home&&active.id===id){
      try{
        kit('status',home,id,'--writer',active.writer)
        status('$(arrow-swap) Offer '+row.label,'offerTask')
        return ui.showInformationMessage('You already hold this task. Review the files before saving.',{modal:true,detail})
      }catch{active=undefined}
    }
    const drift=task.mode==='REVIEW_DRIFT'
    const consent=drift?'Diff and ownership reviewed, writer stopped':'Scope checked, writer stopped'
    if(await ui.showWarningMessage(task.next,{modal:true,detail},consent)!==consent)return
    bind(home)
    if(active){
      try{kit('status',active.home,active.id,'--writer',active.writer)}
      catch{active=undefined}
      if(active)stop('Offer your current task before claiming another.')
    }
    const proof=drift?'reviewed-drift-writer-stopped':'writer-stopped'
    const {writer,canEdit}=kit('claim',home,id,task.ticket,proof)
    if(!canEdit)stop('Task held. Stop editing.')
    const check=kit('resume',home,id,'--writer',writer)
    if(check.held||check.status!=='MATCH')stop('Resume blocked. Check the latest diff.')
    active={home,id,writer}
    status('$(arrow-swap) Offer '+row.label,'offerTask')
    ui.showInformationMessage('Checkpoint matched. Stay within the selected files.')
    return 'MATCH'
  }

  async function progress(op){
    if(!active)stop('Claim a task in the Continuity Inbox first.')
    const {home,id,writer}=active
    const {task,detail}=inspect(home,id)
    if(!['OPEN','REVIEW_DRIFT'].includes(task.mode))stop(task.next)
    const action=op==='offer'?'Offer and stop writing':'Save checkpoint'
    const consent=await ui.showWarningMessage('Check the full diff and confirm ownership before continuing.',
      {modal:true,detail},action)
    if(consent!==action)return
    const memo={}
    for(const [key,prompt] of [['done','What changed?'],['next','What remains?'],['tests','What did you test?']]){
      const value=await ui.showInputBox({title:action,prompt:prompt+' Private plain text. Omit secrets.',
        validateInput:text=>!text.trim()||text.length>400?'Enter 1–400 characters.':undefined})
      if(!value)return
      memo[key]=value
    }
    bind(home)
    const result=recordProgress(op,home,id,task.ticket,writer,memo)
    if(op==='offer'){
      active=undefined
      status('$(inbox) Offered')
      ui.showInformationMessage('Task offered. Stop editing and tell the next writer to inspect the kit.')
    }else ui.showInformationMessage('Checkpoint saved in your private kit.')
    return result.mode
  }

  for(const [name,fn] of Object.entries({continuity:inbox,offerTask:()=>progress('offer'),markTask:()=>progress('mark')})){
    ctx.subscriptions.push(vscode.commands.registerCommand('aiChangeGuard.'+name,async()=>{
      if(busy)return
      busy=true
      try{return await fn()}
      catch(error){
        status('$(warning) Check kit')
        const message=error.message
        const known=['Offer your current','Open one trusted','Save all open','Choose a local','Choose the kit','Check the kit',
          'Stop and check','Task held','Resume blocked','Claim a task','Stop edits','Verify the saved']
        ui.showWarningMessage(known.some(prefix=>message?.startsWith(prefix))?message:
          'Stopped. Check for changed files, another writer or an unavailable kit. Reopen the inbox.')
      }finally{busy=false}
    }))
  }
}

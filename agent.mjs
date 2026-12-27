// Explicit, operator-owned configuration. Never execute a command supplied by a model.
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { directory, disjoint, safeList, inspectSelection, recover } from './recovery/recover.mjs'
import {reservationStatus} from './recovery/coordinate.mjs'
import {board,saveBoard} from './recovery/board.mjs'
import {choose} from './recovery/timeline.mjs'
import {runParts} from './recovery/parts.mjs'
import { automatic } from './recovery/auto.mjs'
import { protect, profile } from './recovery/protect.mjs'
import { timeline } from './recovery/timeline.mjs'
import { pathToFileURL } from 'node:url'

export function setup(config, root, files) {
  const work = directory(root)
  const dir = directory(path.dirname(path.resolve(config)))
  disjoint(work, dir)
  safeList(files)
  const file = path.join(dir, path.basename(config))
  if (!/^[a-z0-9_-]{1,64}\.json$/i.test(path.basename(file))) throw Error()
  const parent = path.join(dir, 'sessions')
  if (!fs.existsSync(parent)) fs.mkdirSync(parent, {mode:0o700})
  directory(parent)
  fs.writeFileSync(file, JSON.stringify({root:work,parent,files}, null, 2), {flag:'wx',mode:0o600})
}

export function session(config) {
  const {root,parent,files} = profile(path.resolve(config))
  safeList(files)
  disjoint(directory(root),directory(parent))
  return {root,files,vault:path.join(parent,'run-'+randomUUID())}
}

if (typeof WGG_SERVER==='undefined' && process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [mode,config,...args] = process.argv.slice(2)
  try {
    if (mode === 'init' && args.length >= 2) {
      setup(config,args[0],args.slice(1))
      console.log('Profile saved. Keep the private directory outside version control. Checkpoints contain plaintext.')
    } else if(mode==='protect' && args[2]==='--' && args.length>=4){
      const [writer,number]=args
      if(!/^[1-9]\d{0,3}$/.test(number))throw Error()
      const {root,files,vault}=session(config)
      const check=inspectSelection(root,files)
      console.error(JSON.stringify({status:'PREFLIGHT',...check}))
      const r=automatic(root,vault,files,args.slice(3),{writer,number:Number(number)})
      if(r.status!=='SEALED'){
        console.error(JSON.stringify({status:'INCOMPLETE'}))
        process.exitCode=2
      } else {
        const plan=recover('plan',root,vault,r.sealed)
        console.error(JSON.stringify({status:r.status,exit:r.exit,review:plan.status}))
        process.exitCode=r.exit||(plan.status==='READY'?0:1)
      }
    } else if(mode==='board' && (!args.length||args.length===1&&args[0]==='--html')){
      const {root,parent}=profile(path.resolve(config))
      console.log(JSON.stringify(args.length?saveBoard(root,parent):board(root,parent),null,2))
    } else if((mode==='review'&&args.length===1)||(mode==='export'&&args.length>=4)){
      const {root,parent}=profile(path.resolve(config))
      const row=choose(timeline(root,parent),args[0])
      const report=runParts([mode==='review'?'list':'export',root,row.vault,row.sealed,...args.slice(1)])
      console.log(JSON.stringify(report))
      if(report.status==='CONFLICT')process.exitCode=1
    } else if(mode==='outcome' && args.length===1) {
      const {root,parent}=profile(path.resolve(config))
      const rows=timeline(root,parent).filter(r=>r.id===args[0])
      const row=rows.length===1?rows[0]:undefined
      const usable=row && ['READY','PARTIAL'].includes(row.status)
      const report=usable?{
        state:row.status,selected:row.files,changed:row.changed,conflicts:row.conflicts,
        next:row.conflicts?'REVIEW_CONFLICTS':'PREVIEW'
      }:{state:'UNKNOWN',next:'STOP_AND_INSPECT'}
      console.log(JSON.stringify({...report,scope:'checkpoint-only',freshness:'at-read',
        checks:'unknown',recheckBeforeWrite:true,canApply:false}))
      process.exitCode=!usable?2:row.conflicts?1:0
    } else if(mode==='readiness' && !args.length) {
      const {root,parent,files}=profile(path.resolve(config))
      const info=inspectSelection(root,files)
      const status=reservationStatus(root,parent,files)
      const state=status.busy?'BUSY':info.missing||info.whole||info.nearLimit?'REVIEW':'AVAILABLE'
      console.log(JSON.stringify({...status,state,missing:info.missing,checks:'selection-only',recheckBeforeWrite:true}))
      process.exitCode=state==='BUSY'?3:state==='REVIEW'?2:0
    } else if (mode === 'check' && !args.length) {
      const {root,files}=session(config)
      console.log(JSON.stringify(inspectSelection(root,files)))
    } else if (mode === 'auto' && args[0]==='--' && args.length>1) {
      // One explicit foreground process per checkpoint. No environment hooks.
      const {root,files,vault}=session(config)
      const check=inspectSelection(root,files)
      console.error(JSON.stringify({status:'PREFLIGHT',...check}))
      if (check.whole || check.nearLimit) {
        console.error(JSON.stringify({status:'STOPPED',reason:'REVIEW_SELECTION'}))
        process.exitCode=2
      } else {
        const task=automatic(root,vault,files,args.slice(1))
        if(task.status!=='SEALED') {
          console.error(JSON.stringify({status:'INCOMPLETE'}))
          process.exitCode=2
        } else {
          const report=recover('plan',root,vault,task.sealed)
          const changed=report.actions.filter(r=>r.action!=='keep').length
          console.error(JSON.stringify({status:'SEALED',exit:task.exit,review:report.status,changed}))
          process.exitCode=task.exit || (report.status==='READY'?0:1)
        }
      }
    } else if (mode === 'run' && args[0] === '--' && args.length > 1) {
      const {root,parent,files} = profile(path.resolve(config))
      const r = protect(root,parent,files,args.slice(1))
      console.error(JSON.stringify({status:r.status,exit:r.exit}))
      process.exitCode = r.status==='SEALED' ? r.exit : 2
    } else if (mode === 'list' && !args.length) {
      const {root,parent} = profile(path.resolve(config))
      console.log(JSON.stringify(timeline(root,parent).map(({vault,sealed,...rest})=>rest)))
    } else {
      throw Error()
    }
  } catch (e) {
    console.error(e.reason==='BUSY' ? 'Busy. Leave these files untouched until the other session closes.' :
      'Check the profile, selected files and private folder. See AGENTS-GUIDE.md.')
    process.exitCode = e.reason==='BUSY' ? 3 : 2
  }
}

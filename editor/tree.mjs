import * as vscode from 'vscode'
import { timeline, choose } from '../recovery/timeline.mjs'
import { localPreview } from '../recovery/recover.mjs'

const advice = {
  PARTIAL: 'Expand to review independent files. Conflicts are locked.',
  CONFLICT: 'Edits touch or overlap. Compare with your backup manually. No export.',
  UNVERIFIED: 'Check the folder and the original receipt before reviewing.',
  OPEN: 'Wait for the writer. If interrupted, inspect the checkpoint manually.'
}

// Only the local tree displays filenames. Never place paths or tokens in command arguments.
export function registerTimeline(ctx, context, compare) {
  const updates = new vscode.EventEmitter()
  const known = new WeakSet()
  const row = data => { known.add(data); return data }
  function resolve(item) {
    if (!known.has(item) || !item.id) throw Error('ORDER')
    const {root,parent} = context()
    const selected = choose(timeline(root,parent),item.id)
    if (item.root !== root || selected.sealed !== item.sealed) throw Error('STALE_PLAN')
    const result = localPreview(root,selected.vault,selected.sealed)
    if (!result.rows || (item.plan && result.plan!==item.plan)) throw Error('STALE_PLAN')
    return {root, ...selected, result}
  }
  const provider = {
    onDidChangeTreeData:updates.event,
    getChildren(item) {
      try {
        if (!item) {
          const {root,parent} = context()
          const rows = timeline(root,parent)
          if (!rows.length) return [row({label:'Capture a checkpoint before editing',icon:'history'})]
          return rows.map(r=>row({
            root, id:r.id, sealed:r.sealed,
            label:new Date(r.started).toLocaleString(),
            description:r.status==='READY' ? r.parts+' changes' : r.status,
            expandable:!!r.parts, icon:r.status==='READY'?'history':'warning',
            tooltip:advice[r.status] || 'Expand to select a file for review.'
          }))
        }
        const {result}=resolve(item)
        return result.rows.filter(f=>f.parts.length || f.action==='conflict').map(f=>row({
          root:item.root, id:item.id, sealed:item.sealed, plan:result.plan,
          file:f.parts.length ? f.number : undefined, label:f.file, icon:f.parts.length?'diff':'lock',
          description:!f.parts.length?'Conflict · manual review':f.action+' · '+f.parts.length+' parts',
          tooltip:!f.parts.length?advice.CONFLICT:'Select parts and compare in a read-only diff.'
        }))
      } catch {
        return [row({label:'Open a trusted folder, save all files and refresh',icon:'warning'})]
      }
    },
    getTreeItem(item) {
      const tree=new vscode.TreeItem(item.label,item.expandable?1:0)
      tree.iconPath=new vscode.ThemeIcon(item.icon)
      tree.description=item.description
      tree.tooltip=item.tooltip
      if (item.file) tree.command={command:'aiChangeGuard.timelineDiff',title:'Review changes',arguments:[item]}
      return tree
    }
  }
  ctx.subscriptions.push(updates,vscode.window.registerTreeDataProvider('aiChangeGuard.timeline',provider))
  return {
    refreshTimeline:()=>updates.fire(undefined),
    timelineDiff:item=>{
      const {root,vault,sealed,result}=resolve(item)
      if (!item.file) throw Error('ORDER')
      return compare({root,vault,sealed},true,item.file,result.plan)
    }
  }
}

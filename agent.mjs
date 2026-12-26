// Explicit, operator-owned configuration. Never execute a command supplied by a model.
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { directory, disjoint, safeList } from './recovery/recover.mjs'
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

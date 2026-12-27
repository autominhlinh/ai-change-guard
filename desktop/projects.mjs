import path from 'node:path'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'

// Each lab writes only fresh examples. The runner never imports files from a user's project.
const labs=[
  ['Mini Shop','layout','Make the order button wider. Keep the five dollar discount.',
    'Cart total', 'subtotal - discount','subtotal + discount',
    'const subtotal = 25, discount = 5','20','The cart charges $30 for a $25 order. The discount has become a surcharge.'],
  ['Room booking','content','Rename the room. Keep existing bookings.',
    'Booked seats','bookings.length','bookings.slice(1).length',
    'const bookings = ["A1", "A2"]','2','The first reservation disappears from the list.'],
  ['WordPress theme fixture','layout','Give the page a wider header. Keep the footer hook.',
    'Footer callbacks','hooks.filter(h => h === "footer").length','hooks.filter(h => h === "header").length',
    'const hooks = ["footer", "title"]','1','A theme footer callback no longer runs. This example models the hook in JavaScript.'],
  ['Team dashboard','layout','Increase the size of the profile badge. Keep guest access read-only.',
    'Guest can edit','role === "editor"','role !== "editor"',
    'const role = "guest"','false','The new condition grants editing to a guest.'],
  ['Data migration','content','Update the report heading. Keep every saved record.',
    'Rows after migration','rows.map(row => row.id).length','rows.filter(row => row.active).length',
    'const rows = [{id:1,active:true},{id:2,active:false}]','2','Filtering out inactive records loses one saved row. This is an in-memory rehearsal.'],
  ['Two writers','layout','Increase the sale banner size. Leave the other writer’s price alone.',
    'Displayed price','price','price - 8',
    'const price = 40','40','The displayed price overwrites a value another writer already saved.']
]
export const projects=labs.map(([name,goal,task])=>({name,goal,task}))
export function exercise(parent,index){
  if(!Number.isInteger(index)||!labs[index])throw Error()
  const [name,goal,task,label,good,bad,setup,expected,why]=labs[index]
  const root=path.join(parent,'lesson-'+randomUUID())
  fs.mkdirSync(root,{mode:0o700})
  const save=(file,text)=>fs.writeFileSync(path.join(root,file),text,{flag:'wx',mode:0o600})
  const code=expr=>setup+'\nconst result = '+expr+'\nif(typeof module!=="undefined")module.exports=result\n'
  const before=goal==='layout'?'button,header,.badge { padding: 8px; }':'button::after { content: " Details"; }'
  const after=goal==='layout'?'button,header,.badge { padding: 18px; }':'button::after { content: " Updated"; }'
  const texts=['Room A','Garden room','Saved records','Migration summary']
  const view=changed=>{
    const caption=index===1?texts[+changed]:index===4?texts[2+Number(changed)]:name
    return '<!doctype html><html lang="en"><meta charset="utf-8"><title>'+name+'</title><style>body{font:20px system-ui;max-width:640px;margin:10% auto;padding:24px;background:#eff4f0;color:#153a35}button{background:#106854;color:white;border:none;border-radius:8px;font-size:17px;cursor:pointer}output{display:block;font:bold 28px system-ui;margin-top:20px}\n'+(changed?after:before)+'\n</style>\n<header><h1 class="badge">'+caption+'</h1></header>\n<p>'+task+'</p><button onclick="document.querySelector(\'output\').textContent=result">Check '+label.toLowerCase()+'</button> <output></output><script src="rules.js"></script></html>'
  }
  // Only the fixed fixture and its own test harness are executable.
  save('package.json','{"type":"commonjs","private":true}')
  save('page.html',view(false))
  save('rules.js',code(good))
  save('check.mjs','import result from "./rules.js"\nimport assert from "node:assert/strict"\nassert.equal(result, '+expected+')\n')
  return {root,goal,files:['page.html','rules.js'],scope:['page.html'],
    change(){
      // Create the edited files without overwriting anything, even inside the new exercise.
      for(const [f,s] of [['page.html',view(true)],['rules.js',code(bad)]]){
        fs.renameSync(path.join(root,f),path.join(root,'original-'+f))
        save(f,s)
      }
    },
    lesson(){return {name,task,label,expected,why,root,example:view(true),restored:code(good)}}
  }
}

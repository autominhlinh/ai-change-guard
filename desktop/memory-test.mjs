import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from './studio.mjs'
import assert from 'node:assert/strict'
import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'
const temp=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'guard-stdio-'))
const base=path.join(temp,'sessions')
fs.mkdirSync(base)
const {id,lesson}=studio(base,{op:'demo',index:0})
const client=new Client({name:'memory-check',version:'1.0.0'})
try{
 await client.connect(new StdioClientTransport({command:process.execPath,args:[path.resolve('memory.mjs'),base,id]}))
 const {tools}=await client.listTools()
 assert.equal(tools.length,2)
 assert.ok(tools.every(t=>t.annotations.readOnlyHint))
 const get=async(name,args={})=>client.callTool({name,arguments:args})
 const card=JSON.parse((await get('read_handoff')).content[0].text)
 assert.equal(card.outside,1)
 assert.doesNotMatch(JSON.stringify(card),/rules\.js|page\.html|lesson-/)
 assert.equal(JSON.parse((await get('verify_handoff',{card})).content[0].text).status,'MATCH')
 fs.writeFileSync(path.join(lesson.root,'rules.js'),'changed')
 assert.equal((await get('verify_handoff',{card})).isError,true)
 console.log(JSON.stringify({transport:'stdio',readOnlyTools:2,matching:true,staleRefused:true}))
}finally{
 await client.close()
 fs.rmSync(temp,{recursive:true,force:true})
}

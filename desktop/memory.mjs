import {Server} from '@modelcontextprotocol/sdk/server/index.js'
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js'
import {ListToolsRequestSchema,CallToolRequestSchema} from '@modelcontextprotocol/sdk/types.js'
import {studio} from './studio.mjs'
const [parent,id]=process.argv.slice(2)
const server=new Server({name:'guard-memory-local',version:'0.1.0'},{capabilities:{tools:{}}})
const tools=['read_handoff','verify_handoff'].map((name,i)=>({
  name,description:i?'Compare a saved card to the selected files now.':'Read a selection summary. Tests remain unverified.',
  annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false},
  inputSchema:{type:'object',additionalProperties:false,properties:i?{card:{type:'object'}}:{},required:i?['card']:[]}
}))
server.setRequestHandler(ListToolsRequestSchema,async()=>({tools}))
server.setRequestHandler(CallToolRequestSchema,async({params})=>{
  try{
    const args=params.arguments||{},i=tools.findIndex(t=>t.name===params.name)
    if(i<0||Object.keys(args).length!==i)throw Error()
    const data=studio(parent,{id,op:i?'verify':'handoff',card:args.card})
    return {content:[{type:'text',text:JSON.stringify(data)}]}
  }catch{return {isError:true,content:[{type:'text',text:'Stop and refresh the local review.'}]}}
})
await server.connect(new StdioServerTransport())

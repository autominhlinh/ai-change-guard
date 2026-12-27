// The oracle below constructs expected snapshots directly, without calling Guard.
const layouts=[
  ['first',0,6,12],['middle',4,8,14],['last',14,5,0],['near',2,4,7],
  ['reverse',10,6,2],['edges',0,14,7]
]
export function suite(){
  const cases=[]
  for(const [layout,a,b,c] of layouts)for(const ending of ['lf','crlf']){
    const eol=ending==='lf'?'\n':'\r\n'
    const lines=Array.from({length:15},(_,i)=>'const value'+i+' = '+i)
    lines[9]+=' // draft π'
    const render=(changes={},at=-1,insert=[])=>{
      const copy=lines.map((x,i)=>changes[i]??x)
      if(at>=0)copy.splice(at,0,...insert)
      return copy.join(eol)+(layout==='last'?'':eol)
    }
    const route='const route = 1',label='const label = 2',later='const tax = 3'
    const draft=render(),sealed=render({[a]:route,[b]:label})
    const changed=render({[a]:route,[b]:label,[c]:later})
    function add(group,before,after,current,action,expected,selectLine=null){
      const id=[group,layout,ending].join('-')
      cases.push({input:{id,before,after,current,selectLine},answer:{id,action,...(action==='conflict'?{}:{text:expected})}})
    }
    add('undo',draft,sealed,sealed,'restore',draft)
    add('later',draft,sealed,changed,'merge',render({[c]:later}))
    add('partial',draft,sealed,changed,'merge',render({[b]:label,[c]:later}),a+1)
    add('already',draft,sealed,draft,'keep',draft)
    add('same-line',draft,sealed,render({[a]:later,[b]:label}),'conflict')
    add('touching',draft,sealed,render({[a]:route,[b]:label},a,['// adjacent']),'conflict')
    // At EOF without a newline the final token differs from the inserted line.
    const duplicate=a===14?13:a
    add('duplicate',draft,render({},duplicate,[lines[duplicate]]),render({[c]:later},duplicate,[lines[duplicate]]),'conflict')
    add('created',null,sealed,sealed,'omit',null)
    add('removed',draft,null,null,'recover',draft)
    add('recreated',draft,null,changed,'conflict')
  }
  return cases
}

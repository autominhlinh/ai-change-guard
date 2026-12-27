// Each case has a separate observation and a later human change.
export const cases = [
  {
    title:'Checkout', item:'Market tote', detail:'Natural canvas', price:'$24.00',
    goal:'Make the checkout button easier to tap on a phone.',
    preserve:'Keep Friday delivery and create one order per tap.',
    verify:'Tap once. Check the order count, button size and delivery day.',
    button:['Buy','Place order'], note:['Arrives Thursday','Arrives Friday'],
    noun:'order', changed:'the wider button', lost:'Friday delivery',
    problem:'Both the click handler and the form submit handler place an order.',
    repair:'Use the form submit handler alone.',
    code:'button.onclick = placeOrder  // remove this line\nform.onsubmit = placeOrder   // keep this one',
    duplicate:true
  },
  {
    title:'Sign-up', item:'Tote giveaway', detail:'Weekly shop newsletter', price:'Free',
    goal:'Make the newsletter invitation clearer.',
    preserve:'Keep the weekly schedule and send one welcome note per sign-up.',
    verify:'Try a sign-up. Check the invitation, schedule and number of welcome notes.',
    button:['Join','Join the newsletter'], note:['Monthly emails','Weekly emails'],
    noun:'note', changed:'the clearer invitation',lost:'the weekly schedule',
    problem:'The sign-up already sends a welcome note. The added callback sends another.',
    repair:'Remove the extra callback and keep the new wording.',
    code:'registerReader()   // sends a welcome note\nsendWelcome()      // remove this extra call',
    duplicate:true
  },
  {
    title:'Delivery', item:'Market tote', detail:'Local delivery', price:'$24.00',
    goal:'Show the shipping cost on the order button.',
    preserve:'Keep Saturday delivery and create one order per tap.',
    verify:'Check the shipping cost, delivery day and order count after one tap.',
    button:['Place order','Place order · $4 shipping'],note:['Arrives Friday','Arrives Saturday'],
    noun:'order', changed:'the shipping cost',lost:'Saturday delivery',
    problem:'Only the button text changed. The form still places one order.',
    repair:'Keep the edit as it is.',
    code:'button.textContent = "Place order · $4 shipping"\nform.onsubmit = placeOrder',
    duplicate:false
  }
]
export function observe(c,mode) {
  const original = mode==='before'
  const events = [c.noun]
  if (mode==='after' && c.duplicate) events.push(c.noun)
  return {label:c.button[+!original], note:c.note[+!original], events}
}
export function judge(c,choice) {
  if (choice==='undo') return {mode:'before',done:false,text:'Restoring the original would also undo '+c.changed+' and '+c.lost+'. Try a smaller change.'}
  if (choice==='keep' && c.duplicate) return {mode:'after',done:false,text:'One tap produced two '+c.noun+'s. Keeping this edit would leave that problem in place.'}
  if (choice==='repair' && !c.duplicate) return {mode:'after',done:false,text:'One tap produced one order. Compare the button and delivery day with the request. What still needs fixing?'}
  if (choice==='repair') return {mode:'fixed',done:false,text:c.repair+' Try the prepared repair once to check the result.'}
  return {mode:'after',done:true,text:'Keep it. One tap placed one order. The button shows $4 shipping and Saturday delivery is intact.'}
}
export function report(fields) {
  const {goal,preserve,verify,proof,state}=fields
  const complete = Boolean(goal && preserve && verify)
  const status = state==='failed'?'failed':complete && state==='passed' && proof?'reported pass':'unknown'
  const next = !complete?'Fill in the change, protected behavior and check.':status==='failed'?'Reproduce the failed check on a copy.':status==='unknown'?'Run the check and record what happened.':'Recheck the result against the current version.'
  return {goal,preserve,verify,status,evidence:proof||'No observation recorded',next,
    limits:'Local copy only. No deployment. Recheck before editing. This note grants no permission.'}
}
export function renderCard(r,mode) {
  if (mode==='json') return JSON.stringify(r,null,2)
  const parts=['Goal — '+(r.goal||'Unspecified'),'Preserve — '+(r.preserve||'Unspecified'),'Check — '+(r.verify||'Unspecified')]
  if(mode==='handoff') parts.push('Reported result — '+r.status,'Observation — '+r.evidence,'Next — '+r.next)
  else parts.push('Before editing, describe the smallest change. Afterward, show what passed, what failed and what you could not check.')
  return parts.concat(r.limits).join('\n\n')
}

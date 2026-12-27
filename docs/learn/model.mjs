// The outcomes are scripted. A learner must test the chosen version.
export const cases = [
  {
    title:'Checkout', item:'Market tote', detail:'Natural canvas', price:'$24.00',
    goal:'Make the order button easier to tap.',
    preserve:'Keep the Friday delivery update and place one order per tap.',
    verify:'Tap once. Check the order count, button size and delivery day.',
    button:['Buy','Place order'], note:['Arrives Thursday','Arrives Friday'],
    noun:'order', counts:[1,2,1], decision:'repair', target:'fixed',
    question:'Why would a full undo be risky?',
    reasons:['The original button places two orders.', 'We would lose the Friday delivery update.', 'The price would change.'],
    answer:1,
    problem:'A tap can also submit the form. Here both actions placed an order. The repair keeps the larger button and the later delivery change, then lets the form place the order once.',
    code:'// Remove the extra click action\nform.onsubmit = placeOrder',
    keep:'A customer would get two orders from one tap. Check the count.',
    undo:'The original button is smaller and delivery goes back to Thursday. Which part actually needs a fix?',
    repair:'Try the repaired button once. Check the count and the delivery day.',
    success:'Repair verified. One tap placed one order. The larger button and Friday delivery both stayed.',
    takeaway:'When a later change matters, check it again after a repair.'
  },
  {
    title:'Sign-up', item:'Tote giveaway', detail:'Shop newsletter', price:'Free',
    goal:'Try a shorter invitation for the newsletter.',
    preserve:'One sign-up must send one welcome note. If the trial fails, go back to the original form.',
    verify:'Try the short invitation and the original. Count welcome notes for each sign-up.',
    button:['Join the newsletter','Join'], note:['Weekly emails','Weekly emails'],
    noun:'note', counts:[1,0], decision:'undo', target:'before',
    question:'Which observation supports your decision?',
    reasons:['The weekly schedule changed.', 'The original sent two notes.', 'Only the original sent a welcome note.'],
    answer:2,
    problem:'The new form registers the reader but skips the welcome note. The owner asked to revert a failed trial. No later change depends on the shorter label.',
    code:'// Original form\nregisterReader()\nsendWelcome()',
    keep:'The new sign-up sent no welcome note. Check the requirement again.',
    repair:'The owner asked to end the trial if it failed. Which version can you return to without another edit?',
    undo:'Try the original invitation once. Does the welcome note arrive?',
    success:'Original verified. It sent one welcome note. The short invitation sent none.',
    takeaway:'When a trial fails, check the fallback before returning to it.'
  },
  {
    title:'Delivery', item:'Market tote', detail:'Shipping costs $4', price:'$24.00',
    goal:'Show the shipping cost on the order button.',
    preserve:'Keep Saturday delivery and create one order per tap.',
    verify:'Compare the button with the shipping cost. Check the delivery day and order count.',
    button:['Place order','Place order · $4 shipping'], note:['Arrives Friday','Arrives Saturday'],
    noun:'order', counts:[1,1], decision:'keep', target:'after',
    question:'What did the edited checkout prove?',
    reasons:['The button shows $4, delivery is Saturday and one tap placed one order.', 'Both versions show $4 on the button.', 'A real payment went through.'],
    answer:0,
    problem:'The label changed and the form still places one order. The displayed fee matches the sample. A simulation cannot verify a real payment.',
    code:'button.textContent = "Place order · $4 shipping"\nform.onsubmit = placeOrder',
    keep:'Review the price, day and order count.',
    undo:'The original loses the shipping cost on the button and shows Friday delivery.',
    repair:'What failed? Compare the price on the button, the delivery day and the number of orders.',
    success:'Edit verified. The button shows $4 shipping, delivery is Saturday and one tap placed one order.',
    takeaway:'Keep a working change when the evidence matches the request.'
  }
]
export function observe(c,mode) {
  const i=['before','after','fixed'].indexOf(mode)
  if(c.counts[i]===undefined)throw Error('Unavailable sample')
  return {label:c.button[+!!i],note:c.note[+!!i],events:Array(c.counts[i]).fill(c.noun)}
}
export function judge(c,choice) {
  const correct=choice===c.decision
  return {correct,mode:correct?c.target:choice==='undo'?'before':'after',text:c[choice]}
}
export function verified(c,s) {
  return s.choice===c.decision && s.reason===c.answer &&
    s.attempts.after===c.counts[1] && s.attempts[c.target]===1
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

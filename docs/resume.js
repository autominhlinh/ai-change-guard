const el = id => document.getElementById(id);
const scene = el('scene');
const outcomes = {
  stale:['STALE_PLAN', 'The preview used 8%. The saved file now has 9%. Compare the new file before exporting.'],
  conflict:['CONFLICT', 'The route changed twice. Ask its owner which one belongs in this checkout.'],
  missing:['STOP', 'Find the original checkpoint, backup or Git history. Starting a new checkpoint cannot recreate the old edit.'],
  whole:['Too much would change', 'Restoring the whole file would lose the improved label and the newer tax rate.'],
  export:['Copy ready', 'Check the copy against the goal. Retest the button, the route and the tax calculation before applying anything. The saved file still uses /pay.'],
  pause:['Good call', 'Keep the saved file intact. Resolve the missing evidence or conflicting edit with the owner first.'],
  review:['Fresh preview', 'Only the route would change. Check the label and current tax rate, then decide whether to export a copy.']
};
function message(kind) {
  const [title, text] = outcomes[kind] ?? ['',''];
  el('outcome').textContent = title;
  el('detail').textContent = text;
}
function show(state = 'start') {
  const mode = scene.value;
  const stale = mode === 'stale';
  const stop = ['conflict','missing'].includes(mode);
  const done = ['export','pause'].includes(state);
  const ready = state === 'review';
  const panel = el('diff');
  panel.replaceChildren();
  const row = (text, type = '') => {
    const line = document.createElement('code');
    line.textContent = text;
    line.className = type;
    panel.append(line);
  };
  const proposed = ready || state === 'export';
  el('legend').textContent = state === 'export' ? 'Proposed copy' : ready ? 'Route diff' : 'Saved file';
  row('  const draft = "mine"');
  const route = mode === 'conflict' ? '/cart' : '/pay';
  if (proposed) {
    if (ready) row('− const route = "/pay"', 'remove');
    row('+ const route = "/checkout"', 'add');
  } else row('  const route = "' + route + '"', mode === 'conflict' ? 'later' : '');
  row('  const currency = "USD"');
  row('  const label = "Pay now"');
  row('  const shipping = 5');
  row('  const tax = ' + (stale ? '0.09' : '0.08'), 'later');
  el('key').textContent = proposed ? 'The original stays on disk.' : {
    stale:'Old preview · /checkout · Pay now · tax 0.08',
    fresh:'Before the agent · /checkout · Pay · tax 0.06',
    conflict:'Agent saved /pay. Another writer changed it to /cart.',
    missing:'The chat ended. The original record is missing.'
  }[mode];
  el('ask').textContent = done ? 'What comes next?' : ready ? 'Keep this change?' : 'What would you do?';
  el('actions').replaceChildren();
  function option(label, fn) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = fn;
    el('actions').append(b);
  }
  function step(next) {
    show(next);
    (el('actions').firstElementChild || el('retry')).focus();
  }
  if (!done) {
    if (ready) option('Export a separate copy', () => step('export'));
    else {
      if (stale) option('Use the old preview', () => message('stale'));
      option(stop ? 'Try to undo the route' : 'Review the current diff', () => stop ? message(mode) : step('review'));
      if (stop) option('Stop and check the history', () => step('pause'));
    }
    if (!stop) option('Restore the whole file', () => message('whole'));
  }
  message(state);
}
scene.onchange = () => show();
el('retry').onclick = () => { show(); scene.focus(); };
show();

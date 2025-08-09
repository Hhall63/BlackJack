import { parseCSV, GridStrategy } from './strategy.js';

const worker = new Worker('./js/worker.js', { type:'module' });
let lastResult = null;

function $(sel){ return document.querySelector(sel); }

function readRules() {
  return {
    decks: parseInt($('#decks').value,10),
    penetration: parseFloat($('#penetration').value),
    dealerHitsSoft17: $('#dealerHitsSoft17').value === 'true',
    blackjackPayout: parseFloat($('#bjPayout').value),
    dealerPeek: $('#dealerPeek').value === 'true',
    noPeekLoseOnlyOriginal: $('#noPeekLoseOnlyOriginal').value === 'true',
    doubleRules: $('#doubleRules').value,
    doubleAfterSplit: $('#doubleAfterSplit').value === 'true',
    maxSplits: parseInt($('#maxSplits').value,10),
    resplitAces: $('#resplitAces').value === 'true',
    hitSplitAces: $('#hitSplitAces').value === 'true',
    surrender: $('#surrender').value,
    surrenderAfterSplit: $('#surrenderAfterSplit').value === 'true'
  };
}

function readSidebets() {
  const arr = [];
  if ($('#ppEnabled').value === 'true') {
    const payouts = $('#ppPayouts').value.split(',').map(x=>parseFloat(x.trim()));
    arr.push({name:'Perfect Pairs', kind:'perfect_pairs', wager:1, payouts});
  }
  if ($('#tjcEnabled').value === 'true') {
    const payouts = $('#tjcPayouts').value.split(',').map(x=>parseFloat(x.trim()));
    arr.push({name:'21+3', kind:'21+3', wager:1, payouts});
  }
  return arr;
}

function renderResults(r) {
  lastResult = r;
  const wl = r.wins + r.losses + r.pushes;
  const w = r.wins / wl;
  const l = r.losses / wl;
  const p = r.pushes / wl;
  const ev = r.evPerHand;
  const ci = r.ci;
  const sd = r.sd;

  const top = `
    <div class="card">
      <h3>Summary</h3>
      <table class="table">
        <tr><th>Hands</th><td>${r.n.toLocaleString()}</td></tr>
        <tr><th>Win / Loss / Push</th><td>${(100*w).toFixed(2)}% / ${(100*l).toFixed(2)}% / ${(100*p).toFixed(2)}%</td></tr>
        <tr><th>EV per hand</th><td>${ev.toFixed(4)}</td></tr>
        <tr><th>95% CI</th><td>[${ci[0].toFixed(4)}, ${ci[1].toFixed(4)}]</td></tr>
        <tr><th>Std Dev</th><td>${sd.toFixed(4)}</td></tr>
      </table>
    </div>
    <div class="card">
      <h3>Actions</h3>
      <table class="table">
        <tr><th>Action</th><th>Count</th></tr>
        ${Object.entries(r.actions).map(([k,v])=>`<tr><td>${k}</td><td>${(v.n||0).toLocaleString()}</td></tr>`).join('')}
      </table>
    </div>
  `;

  const side = `
    <div class="card">
      <h3>Side Bets</h3>
      <table class="table">
        <tr><th>Name</th><th>Trials</th><th>Profit</th><th>ROI</th></tr>
        ${r.sides.map(s=>`<tr><td>${s.name}</td><td>${s.n.toLocaleString()}</td><td>${s.profit.toFixed(3)}</td><td>${(100*s.roi).toFixed(2)}%</td></tr>`).join('')}
      </table>
    </div>
  `;

  const states = `
    <div class="card">
      <h3>Top states by frequency</h3>
      <table class="table">
        <tr><th>State</th><th>Count</th><th>Actions used</th></tr>
        ${r.states.slice(0,20).map(s=>`<tr>
          <td>${s.state}</td>
          <td>${s.n.toLocaleString()}</td>
          <td>${Object.entries(s.actions).map(([a,c])=>a+': '+c).join(', ')}</td>
        </tr>`).join('')}
      </table>
    </div>
  `;

  $('#results').innerHTML = top + side + states;
}

function progress(done, total) {
  const pct = Math.floor(100 * done / total);
  $('#progressBar').style.width = pct + '%';
}

function run() {
  $('#progressBar').style.width = '0%';
  $('#results').innerHTML = '';
  const hands = parseInt($('#hands').value,10);
  const seed = parseInt($('#seed').value || (Math.random()*1e9),10);
  const rules = readRules();
  const sidebets = readSidebets();
  const stratSpec = window._strategySpec || {type:'neverBust'};
  worker.postMessage({cmd:'run', payload:{
    rules, strategySpec: stratSpec, sidebets, hands, seed
  }});
}

$('#runBtn').addEventListener('click', run);
$('#cancelBtn').addEventListener('click', ()=>location.reload());

$('#downloadJson').addEventListener('click', ()=>{
  if (!lastResult) return;
  const blob = new Blob([JSON.stringify(lastResult, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'simulation_results.json';
  a.click();
  URL.revokeObjectURL(url);
});

$('#useNeverBust').addEventListener('click', ()=>{
  window._strategySpec = {type:'neverBust'};
  alert('Using built-in "Never risk bust on hit" strategy.');
});

$('#useSampleBasic').addEventListener('click', async ()=>{
  const resp = await fetch('./strategies/basic_strategy.csv');
  const text = await resp.text();
  const grid = parseCSV(text);
  window._strategySpec = {type:'grid', grid};
  alert('Loaded sample basic strategy (demo chart). You can replace with your own CSV/JSON.');
});

$('#strategyFile').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  const text = await f.text();
  try {
    if (f.name.endsWith('.csv')) {
      const grid = parseCSV(text);
      window._strategySpec = {type:'grid', grid};
      alert('Strategy CSV loaded.');
    } else {
      const grid = JSON.parse(text);
      window._strategySpec = {type:'grid', grid};
      alert('Strategy JSON loaded.');
    }
  } catch(err) {
    alert('Failed to load strategy: ' + err.message);
  }
});

$('#sidebetFile').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const def = JSON.parse(await f.text());
    const arr = readSidebets();
    arr.push({name:def.name||'Custom', kind:'custom', wager:def.wager||1, definition:def});
    // monkey patch for this run only
    window._customSidebets = def;
    alert('Custom side bet loaded. It will be included when you run.');
  } catch(err) {
    alert('Failed to load sidebet JSON: ' + err.message);
  }
});

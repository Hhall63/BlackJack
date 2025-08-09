// Strategy loader and decision helpers
import { handTotals, isPair } from './hand.js';

export class GridStrategy {
  constructor(spec) {
    // spec: {hard:{total:{'2':'H',...,'A':'H'}}, soft:{}, pair:{}}
    this.spec = spec || {hard:{}, soft:{}, pair:{}};
  }
  decide(state, rules, helpers) {
    const { playerCards, dealerUp } = state;
    const totals = handTotals(playerCards);
    const up = dealerUp.rank === 'A' ? 'A' : dealerUp.rank;
    if (isPair(playerCards)) {
      const r = playerCards[0].rank;
      const row = this.spec.pair?.[r] || {};
      return row[up] || 'H';
    }
    if (totals.soft) {
      const t = totals.total; // 13..21 for soft A+2..A+10/11
      const row = this.spec.soft?.[String(t)] || {};
      return row[up] || 'H';
    } else {
      const t = Math.min(Math.max(totals.total, 5), 21);
      const row = this.spec.hard?.[String(t)] || {};
      return row[up] || 'H';
    }
  }
}

export function neverBustStrategy() {
  return function decide(state, rules, helpers) {
    const { playerCards } = state;
    const t = handTotals(playerCards).total;
    if (!state.canSplit) {
      if (t >= 12) return 'S';
      return 'H';
    }
    // if pair, just follow no-bust logic too
    if (t >= 12) return 'S';
    return 'H';
  }
}

export function makeStrategyFromCode(code) {
  // Wrap in Function, executed in the Worker thread
  const src = `(function(){ ${code}; return decide; })()`;
  // eslint-disable-next-line no-new-func
  return Function('"use strict"; return ' + src)();
}

export function parseCSV(text) {
  // Expect rows like: type,player,2,3,4,5,6,7,8,9,10,A
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0].split(',').map(s=>s.trim());
  const idxMap = {};
  headers.forEach((h,i)=>idxMap[h]=i);
  const want = ['2','3','4','5','6','7','8','9','10','A'];
  const out = {hard:{}, soft:{}, pair:{}};
  for (let i=1;i<lines.length;i++) {
    const cols = lines[i].split(',').map(s=>s.trim());
    const typ = cols[idxMap['type']]?.toLowerCase();
    const player = cols[idxMap['player']];
    if (!typ || !player) continue;
    const row = {};
    for (let k of want) {
      const c = cols[idxMap[k]] || 'H';
      row[k==='10'?'T':k] = c;
    }
    if (typ === 'hard') out.hard[player] = row;
    else if (typ === 'soft') out.soft[player] = row;
    else if (typ === 'pair') out.pair[player] = row;
  }
  return out;
}

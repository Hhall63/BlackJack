import { handTotals } from './hand.js';

function pairType(c1, c2) {
  if (c1.rank !== c2.rank) return null;
  if (c1.suit === c2.suit) return 'suited';
  const red = (s) => (s==='♥'||s==='♦');
  const bothRed = red(c1.suit) && red(c2.suit);
  const bothBlack = !red(c1.suit) && !red(c2.suit);
  if (bothRed || bothBlack) return 'colored';
  return 'mixed';
}
function isFlush3(a,b,c) {
  return a.suit === b.suit && b.suit === c.suit;
}
function rankOrder(r) {
  const order = {'2':2,'3':3,'4':4,'5':5,'6':6,'7':7,'8':8,'9':9,'T':10,'J':11,'Q':12,'K':13,'A':14};
  return order[r];
}
function isStraight3(a,b,c) {
  const r = [a.rank,b.rank,c.rank].map(rankOrder).sort((x,y)=>x-y);
  // A can be low: A,2,3 -> treat A as 1
  const alt = r.map(x=>x===14?1:x).sort((x,y)=>x-y);
  const three = (arr) => (arr[1] === arr[0]+1 && arr[2] === arr[1]+1);
  return three(r) || three(alt);
}
function isTrips(a,b,c) {
  return a.rank === b.rank && b.rank === c.rank;
}

export function evaluatePerfectPairs(p1, p2, payouts=[5,10,25]) {
  const t = pairType(p1,p2);
  if (!t) return 0;
  if (t==='mixed') return payouts[0];
  if (t==='colored') return payouts[1];
  if (t==='suited') return payouts[2];
  return 0;
}

export function evaluate21plus3(p1, p2, dealerUp, payouts=[5,10,30,40]) {
  const a = p1, b = p2, c = dealerUp;
  const flush = isFlush3(a,b,c);
  const straight = isStraight3(a,b,c);
  const trips = isTrips(a,b,c);
  const sflush = flush && straight;
  if (sflush) return payouts[3];
  if (trips) return payouts[2];
  if (straight) return payouts[1];
  if (flush) return payouts[0];
  return 0;
}

// Generic side bet via JSON
// {
//   "name":"MySide",
//   "wager":1,
//   "conditions":[
//     {"when":"pairs:suited","payout":25},
//     {"when":"pairs:colored","payout":10},
//     {"when":"pairs:mixed","payout":5},
//     {"when":"21+3:straight_flush","payout":40},
//     {"when":"21+3:trips","payout":30},
//     {"when":"21+3:straight","payout":10},
//     {"when":"21+3:flush","payout":5}
//   ]
// }
export function evaluateCustomSidebet(def, p1, p2, dealerUp) {
  let profit = 0;
  for (let rule of def.conditions || []) {
    const w = rule.when || '';
    if (w.startsWith('pairs:')) {
      const kind = w.split(':')[1];
      const t = pairType(p1,p2);
      if (t && t === kind) profit += rule.payout || 0;
    } else if (w.startsWith('21+3:')) {
      const kind = w.split(':')[1];
      const a = p1, b = p2, c = dealerUp;
      const flush = (a.suit===b.suit && b.suit===c.suit);
      const straight = isStraight3(a,b,c);
      const trips = (a.rank===b.rank && b.rank===c.rank);
      const sflush = flush && straight;
      if (kind==='straight_flush' && sflush) profit += rule.payout||0;
      if (kind==='trips' && trips) profit += rule.payout||0;
      if (kind==='straight' && straight) profit += rule.payout||0;
      if (kind==='flush' && flush) profit += rule.payout||0;
    }
  }
  return profit;
}

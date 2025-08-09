export function cardValue(rank) {
  if (rank === 'A') return 11;
  if (rank === 'K' || rank === 'Q' || rank === 'J' || rank === 'T') return 10;
  return parseInt(rank, 10);
}
export function handTotals(cards) {
  // return best total and whether it's soft
  let total = 0;
  let aces = 0;
  for (let c of cards) {
    if (c.rank === 'A') { aces++; total += 11; }
    else total += cardValue(c.rank);
  }
  let soft = false;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  if (aces > 0) soft = true && (total <= 21); // any ace counted as 11
  return { total, soft };
}
export function isBlackjack(cards) {
  return cards.length === 2 && handTotals(cards).total === 21;
}
export function isPair(cards) {
  return cards.length === 2 && cards[0].rank === cards[1].rank;
}
export function isBust(cards) {
  return handTotals(cards).total > 21;
}
export function canSplit(cards) {
  return isPair(cards);
}
export function clone(arr) { return arr.map(c => ({rank:c.rank, suit:c.suit})); }

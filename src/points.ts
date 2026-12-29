const COST = [1, 1, 1, 3, 2, 2, 2, 6]
// round like the game, with the 4th and 8th bigger
const ROUND = 'M24 4a20 20 0 1 0 0 40a20 20 0 1 0 0-40z'
type Branch = 'Power' | 'Resources' | 'Attack' | 'Spells' | 'Survival' | 'Shop' | 'Discounts' | 'Fortune'
type Node = [amount: number, unit: string]
// each node: amount, unit label. Same labels add up in the summary
const TREE: Record<Branch, Node[]> = {
  Power: [[3, 'main stat'], [3, 'main stat'], [2, 'all stats'], [0, 'Starting augment'], [3, 'main stat'], [0, 'Better starting augment'], [3, 'all stats'], [0, 'Best starting augment']],
  Resources: [[3, 'health per level'], [3, 'mana per level'], [5, '% stronger potions'], [1, 'starting life'], [10, '% stronger potions'], [6, 'mana per level'], [6, 'health per level'], [1, 'max life']],
  Attack: [[4, 'attack damage'], [5, 'attack speed'], [3, 'attack damage'], [80, 'attack range'], [10, 'attack speed'], [8, 'attack damage'], [5, '% attack speed'], [8, '% lifesteal']],
  Spells: [[40, 'cast range'], [2, '% spell damage'], [40, 'cast range'], [5, '% cooldown reduction'], [2, '% spell damage'], [50, 'area of effect'], [2, '% spell damage'], [8, '% spell lifesteal']],
  Survival: [[2, '% magic resistance'], [4, 'move speed'], [2, 'armor'], [4, '% evasion'], [4, 'move speed'], [4, '% magic resistance'], [4, 'move speed'], [5, '% move speed']],
  Shop: [[25, 'starting gold'], [5, '% off rerolls'], [25, 'starting gold'], [0, 'Second Limited Offer'], [1, 'free reroll'], [50, 'starting gold'], [1, 'free reroll'], [0, 'Extra shop slot']],
  Discounts: [[1, '% bigger sales'], [1, '% cheaper augments'], [1, '% bigger sales'], [15, '% cheaper lives'], [2, '% cheaper augments'], [3, '% bigger sales'], [2, '% cheaper augments'], [0, 'More items on sale']],
  Fortune: [[4, 'luck'], [4, 'luck'], [4, 'luck'], [0, 'Better legendary odds'], [8, 'luck'], [8, 'luck'], [8, 'luck'], [0, 'Extra augments in shop']]
}
const BRANCHES = Object.keys(TREE) as Branch[]
/** [branch, first node, last node], in the order to buy them */
const PLAN: [Branch, number, number][] = [['Power', 1, 3], ['Shop', 1, 4], ['Power', 4, 7], ['Resources', 1, 2], ['Fortune', 1, 4], ['Spells', 1, 4], ['Attack', 1, 8], ['Power', 8, 8], ['Resources', 3, 7], ['Spells', 5, 8]]
const costAt = (t: Branch, n: number) => t === 'Spells' && n === 6 ? 4 : COST[n - 1]
const ORDER: [Branch, number][] = []; PLAN.forEach(([t, a, b]) => { for (let n = a; n <= b; n++) ORDER.push([t, n]); })
const eff = ([a, u]: Node) => !a ? u : u[0] === '%' ? a + u : '+' + a + ' ' + u
/** Where to spend p points, what that gives, and what to buy next. */
export function points(p: number) {
  // 1 is bought in order, 2 is a spare point parked
  const have = Object.fromEntries(BRANCHES.map(t => [t, {}])) as Record<Branch, Record<number, 1 | 2>>
  let left = p, i = 0
  while (i < ORDER.length && costAt(...ORDER[i]) <= left) { left -= costAt(...ORDER[i]); have[ORDER[i][0]][ORDER[i][1]] = 1; i++; }
  const next = ORDER[i], spare = left
  // park spare points on the next cheap nodes. Upgrades can be moved for free
  for (let k = i + 1; k < ORDER.length && left > 0; k++) { const [t, n] = ORDER[k]; if (costAt(t, n) <= left && (n === 1 || have[t][n - 1])) { have[t][n] = 2; left -= costAt(t, n); } }
  for (let found = true; found && left > 0;) { found = false; for (const t of ['Resources', 'Attack', 'Spells', 'Survival', 'Discounts', 'Shop', 'Fortune'] as Branch[]) for (let n = 1; n <= 8; n++) if (!have[t][n]) { if (costAt(t, n) <= left) { have[t][n] = 2; left -= costAt(t, n); found = true; } break; } }
  const sum: Record<string, number> = {}, solo: string[] = []
  BRANCHES.forEach(t => TREE[t].forEach(([a, u], k) => { if (have[t][k + 1]) { if (a) sum[u] = (sum[u] || 0) + a; else solo.push(u); } }))
  const aug = solo.filter(u => /starting augment/i.test(u)), rest = solo.filter(u => !/starting augment/i.test(u))
  let at = 0
  return {
    gives: p ? [...aug.slice(-1), ...rest, ...Object.keys(sum).map(u => eff([sum[u], u]))] : ['Nothing yet'],
    nextK: next ? (costAt(...next) - spare === 1 ? 'With 1 more point' : 'With ' + (costAt(...next) - spare) + ' more points') : 'All 80 spent', nextT: next ? next[0] + ' ' + next[1] : 'Nothing left to earn', nextS: next ? eff(TREE[next[0]][next[1] - 1]) : 'That is every point the achievement asks for.',
    tree: BRANCHES.map(t => { const n = TREE[t].reduce((x, _, k) => x + (have[t][k + 1] ? costAt(t, k + 1) : 0), 0); return { name: t, sum: n || '', fg: n ? '#FFFFFF' : '#87929B', nodes: TREE[t].map((e, k) => { const h = have[t][k + 1], nx = next && next[0] === t && next[1] === k + 1; return { c: costAt(t, k + 1), aria: t + ' ' + (k + 1) + ', ' + eff(e) + ', costs ' + costAt(t, k + 1) + (h === 1 ? ', taken' : h ? ', parked' : nx ? ', next' : ''), d: ROUND, y: 31, w: k === 3 || k === 7 ? '54' : '39', bg: h === 1 ? '#EAF3FF' : '#15191D', fg: h === 1 ? '#0A0C0E' : nx && !h ? '#FF6046' : h ? '#EAF3FF' : '#A6B0B8', st: h ? '#EAF3FF' : nx ? '#FF6046' : '#56616A', gl: h === 1 ? 'drop-shadow(0 0 5px rgba(120,175,255,.75))' : 'none', sw: h || nx ? '3' : '2', da: nx && !h ? '5 4' : 'none' }; }) }; }),
    plan: PLAN.map(([t, a, b]) => { for (let n = a; n <= b; n++) at += costAt(t, n); const on = p >= at; return { label: t + ' ' + (a === b ? a : a + ' to ' + b), at, fc: on ? '#FFFFFF' : '#A6B0B8', tc: on ? '#7ED957' : '#75808A', td: on ? 'M3 8.500l3 3 7-7' : 'M5 8h6', bg: on ? '#E9EEF2' : '#262D33', fg: on ? '#0A0C0E' : '#FFFFFF' }; })
  }
}

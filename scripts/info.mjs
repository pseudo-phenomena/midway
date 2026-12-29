// Writes src/data/info.json: what every item, souvenir, augment and event pick does, for the hover cards on the Guide.
// Run by hand after a balance patch: npm run info
// The words and numbers come from Valve's own game files, as published by SteamDatabase/GameTracking-Dota2.
import { readFileSync, writeFileSync } from 'node:fs'
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net'

const ROOT = 'https://raw.githubusercontent.com/SteamDatabase/GameTracking-Dota2/master/game/'
const GAME = 'dota/pak01_dir/', EVENT = 'dota_addons/dark_carnival/'
const details = JSON.parse(readFileSync(new URL('./daily/details.json', import.meta.url), 'utf8'))

// many files at once from one server: give each connection time
setDefaultAutoSelectFamilyAttemptTimeout(5000)
const get = async (path, optional) => {
  let r
  for (let tries = 3; !r; tries--) r = await fetch(ROOT + path).catch(e => { if (tries <= 1) throw e })
  if (!r.ok) { if (optional) return ''; throw new Error(path + ' answered ' + r.status) }
  return (await r.text()).replace(/^\ufeff/, '')
}

/** Valve's KeyValues text to nested objects with lower case keys. Later duplicates add to earlier ones. */
function parse(text) {
  const root = {}, stack = [root], re = /\/\/[^\n]*|"((?:\\.|[^"\\])*)"|([{}])|[^\s"{}]+/g
  let key = null
  for (const m of text.matchAll(re)) {
    if (m[0].startsWith('//') || m[0].startsWith('[')) continue
    const top = stack.at(-1)
    if (m[2] === '{') { const k = key ?? ''; if (typeof top[k] !== 'object') top[k] = {}; stack.push(top[k]); key = null }
    else if (m[2] === '}') { stack.pop(); key = null }
    else {
      const s = m[1] ?? m[0]
      if (key === null) key = s.toLowerCase()
      else { top[key] = s; key = null }
    }
  }
  return root
}
/** Text files break the odd rule about quotes, so these are read line by line. */
const words = text => Object.fromEntries([...text.matchAll(/^\s*"([^"\n]+)"\s+"((?:\\.|[^"\\\n])*)"/gm)].map(m => [m[1].toLowerCase(), m[2]]))
const over = (a = {}, b = {}) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = v && typeof v === 'object' && typeof o[k] === 'object' ? over(o[k], v) : v; return o }

const heroes = Object.keys(details.heroes)
const [base, eventWords, modeWords, items, customItems, relics, affixes, relicAffixes, eventAffixes, abilities, customAbilities, ...heroFiles] = await Promise.all([
  get(GAME + 'resource/localization/abilities_english.txt'), get(EVENT + 'resource/addon_english.txt'), get(GAME + 'resource/localization/dark_carnival_game_mode_english.txt'),
  get(GAME + 'scripts/npc/items.txt'), ...['npc_items_custom', 'npc_items_relics', 'npc_items_affixes', 'npc_items_souvenir_affixes', 'npc_items_affixes_event_npcs'].map(f => get(EVENT + 'scripts/npc/' + f + '.txt')),
  get(GAME + 'scripts/npc/npc_abilities.txt'), get(EVENT + 'scripts/npc/npc_abilities_custom.txt'),
  ...heroes.map(h => get(GAME + 'scripts/npc/heroes/npc_dota_hero_' + h + '.txt', true))
])
const say = { ...words(base), ...words(modeWords), ...words(eventWords) }
/** Every item and ability in a file, however deep it sits. */
function inner(text) {
  const out = {}
  const walk = o => { for (const [k, v] of Object.entries(o)) if (typeof v === 'object') { if (['abilityvalues', 'abilityspecial', 'abilitybehavior', 'itemcost'].some(x => x in v)) out[k] = over(out[k], v); else walk(v) } }
  walk(parse(text))
  return out
}
const things = [items, abilities, ...heroFiles, customAbilities, customItems, relics, affixes, relicAffixes, eventAffixes].map(inner).reduce((a, b) => over(a, b), {})

const gaps = []
const tip = (id, part = '') => say[('dota_tooltip_ability_' + id + part).toLowerCase()]
const COMMON = { abilitycastrange: 0, abilitycooldown: 0, abilityduration: 0, abilitychanneltime: 0, abilitymanacost: 0, abilitydamage: 0, abilitycharges: 0, abilitychargerestoretime: 0 }
const tidyNumber = s => String(+(+s).toFixed(2))
/** "10 10 10" is 10, "1 2 3" is 1 / 2 / 3. */
function spread(v, level) {
  const l = v.trim().split(/\s+/).map(x => /^[+-]?[\d.]+$/.test(x) ? tidyNumber(x) : x)
  if (level && l[level - 1]) return l[level - 1]
  return new Set(l).size === 1 ? l[0] : l.join(' / ')
}
function value(id, name) {
  const t = things[id] ?? {}, k = name.toLowerCase(), v = t.abilityvalues?.[k] ?? Object.values(t.abilityspecial ?? {}).find(x => x[k] !== undefined)?.[k] ?? (k in COMMON ? t[k] : undefined)
  const s = typeof v === 'object' ? v.value ?? v[k] : v
  return s === undefined || s === '' ? undefined : spread(s, +t.itembaselevel)
}
const plain = s => s.replace(/<br\s*\/?>/gi, '\n').replace(/\\n/g, '\n').replace(/<[^>]*>/g, '').replace(/\\"/g, '"').replace(/&nbsp;/g, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim()

const sentence = s => s[0].toUpperCase() + s.slice(1).toLowerCase().replace(/\b(aoe|dps)\b/g, m => m === 'aoe' ? 'AoE' : 'DPS')

/** Game text to [[heading, text], ...] with the numbers filled in. */
function describe(id, text) {
  const filled = text.replace(/%([a-z_]\w*)%/gi, (all, n) => {
    const v = value(id, n)
    if (v === undefined) { gaps.push(id + ' ' + n); return all }
    return v.replace(/^[-+](?=\d)/, '')
  }).replace(/%%/g, '%')
  const known = filled.split(/(?<=[.!?])(?=\s|<)|(?=<br|<h1|\\n)/i).filter(part => !/%[a-z_]\w*%/i.test(part)).join('')
  return known.split(/<h1>/i).map((part, i) => {
    if (!i) return ['', plain(part)]
    const [head, ...rest] = part.split(/<\/h1>/i)
    return [plain(head), plain(rest.join(' '))]
  }).filter(p => p[0] || p[1])
}

/** "+45 Health" lines, from entries like "+$health". */
function stats(id) {
  const out = [], start = 'dota_tooltip_ability_' + id + '_'
  for (const [k, t] of Object.entries(say)) {
    const m = k.startsWith(start) && t.match(/^(%?)([+-])\s*(%?)\$(\w+)/)
    if (!m) continue
    const v = value(id, k.slice(start.length)), label = say['dota_ability_variable_' + m[4].toLowerCase()]
    if (v === undefined || v === '0') continue
    if (!label) { gaps.push(id + ' $' + m[4]); continue }
    out.push(m[2] + v.replace(/^[-+]/, '') + (m[1] || m[3] ? '%' : '') + ' ' + plain(label))
  }
  return [...new Set(out)]
}

// these three are given to every ability in the same steps, so they are percentages
const AUGMENT_WORDS = { additional_levels: 'LEVELS', abilitycooldown: '%COOLDOWN REDUCTION', abilitymanacost: '%MANA COST REDUCTION', abilitychargerestoretime: '%CHARGE TIME REDUCTION', abilitycastrange: 'CAST RANGE' }

const info = { items: {}, souvenirs: {}, augments: {}, abilities: {}, events: {} }
for (const id of Object.keys(details.items)) {
  const real = 'item_' + id, t = tip(real, '_description')
  info.items[id] = [stats(real), t ? describe(real, t) : []]
  if (!info.items[id][0].length && !info.items[id][1].length) gaps.push(real + ' has nothing')
  const cost = things[real]?.itemcost
  if (cost && +cost !== details.items[id][1]) console.log('price differs', id, cost, details.items[id][1])
}
for (const id of Object.keys(details.souvenirs)) {
  const real = 'item_dark_carnival_relic_' + id, t = tip(real, '_description')
  if (t) info.souvenirs[id] = describe(real, t); else gaps.push(real + ' has nothing')
}
for (const [id, [name, of, , kind]] of Object.entries(details.augments)) {
  const real = ('item_dark_carnival_affix_' + id).toLowerCase(), lines = []
  if (kind === 1) {
    // these go in an item and say what they do themselves
    const t = tip(real, '_description')
    if (t) { info.abilities[id] = describe(real, t).map(([, text]) => ['', text]); info.augments[[name, of, kind].join('|')] = [[], id] } else gaps.push(real + ' has nothing')
    continue
  }
  let target = ''
  for (const [ability, vals] of Object.entries(things[real]?.abilityvalues ?? {})) {
    if (ability === 'affix_bonus_pct') { target = id.replace('support_ability_', ''); lines.push(['Stronger augments', spread(vals), '%']) }
    if (typeof vals !== 'object') continue
    target ||= ability
    for (const [k, v] of Object.entries(vals)) {
      const raw = typeof v === 'object' ? v.value : v
      if (raw === undefined || /^[0. ]*$/.test(raw)) continue
      const label = AUGMENT_WORDS[k] ?? tip(ability, '_' + k)
      if (!label) gaps.push(ability + ' label ' + k)
      lines.push([sentence(label ? plain(label).replace(/^%?[+-]?/, '').replace(/\s*:$/, '') : k.replace(/^ability/, '').replaceAll('_', ' ')), spread(raw).replace(/^(0 \/ )+/, ''), label?.replace(/<[^>]*>/g, '').startsWith('%') ? '%' : ''])
    }
  }
  const t = target && tip(target, '_description')
  if (!lines.length) gaps.push(real + ' has no numbers')
  if (!t) gaps.push(real + ' has no description, target ' + target)
  info.augments[[name, of, kind].join('|')] = [lines, target]
  if (t) info.abilities[target] ??= describe(target, t)
}
for (const [name, id] of Object.entries({ Grow: 'tubby_grow', Shrink: 'tubby_shrink', 'Cooldown Reduction': 'tonko_cooldown_reduction', 'Area of Effect': 'tonko_aoe_bonus', 'Spell Amplification': 'zappy_spell_amp', 'Magic Resistance': 'zappy_magic_resistance' })) {
  const t = say['npc_dota_dark_carnival_funhouse_event_npc_' + id + '_description']
  if (t) info.events[name] = plain(t); else gaps.push('event ' + name)
}
writeFileSync(new URL('../src/data/info.json', import.meta.url), '{\n' + Object.entries(info).map(([k, v]) => JSON.stringify(k) + ': {\n' + Object.entries(v).map(([a, b]) => JSON.stringify(a) + ': ' + JSON.stringify(b)).join(',\n') + '\n}').join(',\n') + '\n}\n')
console.log(Object.entries(info).map(([k, v]) => k + ' ' + Object.keys(v).length).join(', '))
console.log(gaps.length + ' gaps'); for (const g of gaps) console.log('  ' + g)

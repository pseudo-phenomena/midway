import { useState } from 'react'
import { HERO_OPTIONS, type ROLE, type RoleKey } from './data.ts'

type Role = (typeof ROLE)[RoleKey]

/** The big hero name. It is also the picker. */
export function HeroPicker({ label, value, name, onPick }: { label: string; value: string; name: string; onPick: (id: string) => void }) {
  return (
    <span className="pick">
      {name}
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#C2CAD1" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none', opacity: '.85' }}><path d="M5 9l7 7 7-7" /></svg>
      <select aria-label={label} value={value} onChange={e => onPick(e.target.value)}>
        {HERO_OPTIONS.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </span>
  )
}

/** Someone's square Steam picture, or a blank one. */
export function Face({ src, size }: { src: string; size?: string }) {
  const [broken, setBroken] = useState('')
  return (
    <span className="av" style={{ width: size, height: size }} aria-hidden="true">
      {src && broken !== src
        ? <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setBroken(src)} />
        : <svg viewBox="0 0 64 64"><use href="#av0" /></svg>}
    </span>
  )
}

/** A role as a white outline in a dark circle. `quiet` is for a role someone already covers, `glow` for one still missing. */
export function RoleIcon({ role, size, quiet, glow, label }: { role: Role; size: number; quiet?: boolean; glow?: boolean; label?: string }) {
  return (
    <span className="rico" role={label ? 'img' : undefined} aria-label={label} aria-hidden={!label} style={{ width: size, height: size, color: quiet ? '#8A959E' : '#FFFFFF', filter: glow ? `drop-shadow(0 0 5px ${role.c})` : 'none' }}>
      {/* circle and symbol are one picture, so rounding to whole pixels cannot push them apart */}
      <svg viewBox="-18 -18 36 36" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {glow && <circle r="21" fill={role.c} />}
        <circle r="18" fill="#36424D" />
        <path d={role.d} transform="scale(.96) translate(-12 -12)" stroke="currentColor" strokeWidth="2.5" />
      </svg>
    </span>
  )
}

export function RoleTags({ roles }: { roles: Role[] }) {
  return (
    <div className="br" style={{ position: 'relative', display: 'flex', flexWrap: 'wrap', gap: '6px 22px' }}>
      {roles.map(r => (
        <span key={r.label} style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '17px', fontWeight: '700' }}><RoleIcon role={r} size={28} />{r.label}</span>
      ))}
    </div>
  )
}

/** Slanted buttons where one is on, such as sorting or which heroes to suggest. */
export function Slants({ list, padding = '0 22px' }: { list: { label: string; on: boolean; bg: string; fg: string; tap: () => void }[]; padding?: string }) {
  return list.map(p => (
    <button key={p.label} className="slant" onClick={p.tap} aria-pressed={p.on} style={{ minHeight: '40px', padding, borderRadius: '2px', background: p.bg, color: p.fg }}>{p.label}</button>
  ))
}

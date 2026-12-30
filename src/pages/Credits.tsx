import { DATA, DATA_DATE, META, num, shortDate } from '../data.ts'

const CREDITS = [
  { title: 'Numbers', rows: [
    { what: META.runs ? 'Pair win rates' : 'Hero and pair win rates', who: 'Midway Oracle by ImBIOS', url: 'https://github.com/ImBIOS/midway-of-madness', how: num(DATA.runs) + ' public runs at every difficulty, ' + DATA.runDates + ', counted from OpenDota.', tag: 'MIT license' },
    { what: 'Souvenir and augment win rates', who: 'DC Build Brain and Midway of Madness Plus', url: 'https://github.com/umidsodikov/midway-of-madness-plus/releases/tag/replay-archive', how: 'Our own count of ' + num(DATA.found.runs) + ' public runs at Puppet King or harder, won and lost, up to ' + shortDate(DATA.found.date) + '. Each is compared at similar gold and difficulty.', tag: 'Credited' },
    { what: 'Event picks', who: 'Midway of Madness Plus by Umid Sodikov', url: 'https://github.com/umidsodikov/midway-of-madness-plus', how: 'What players had at the end of ' + num(DATA.winningBuilds) + ' winning replays at Puppet King or harder, up to ' + DATA_DATE + '.', tag: 'MIT license' },
    DATA.itemRuns
      ? { what: 'Item win rates', who: 'Steam Web API', url: 'https://steamcommunity.com/dev', how: 'Our own count of ' + num(DATA.itemRuns) + ' public runs of 30 minutes or more, ' + DATA.itemDates + '. Each item is compared at equal gold, since richer teams win more.', tag: 'Steam' }
      : { what: 'Item win rates', who: 'Midway of Madness wiki', url: 'https://midway-of-madness-wiki.pages.dev/', how: 'About 2 million runs at every difficulty, ' + DATA.itemDates + ', counted with the Steam Web API.', tag: 'Credited' },
    ...(META.runs ? [{ what: 'Hero win rates', who: 'Steam Web API and OpenDota', url: 'https://www.opendota.com/', how: 'A sample of ' + num(META.runs) + ' public runs at every difficulty, spread over each day since Dec 10.', tag: 'Public API' }] : []),
    { what: 'Match history', who: 'OpenDota', url: 'https://www.opendota.com/', how: 'Loaded only for the friend IDs you save.', tag: 'Public API' }
  ] },
  { title: 'Art, ideas and game details', rows: [
    { what: 'Hero, item and ability art', who: 'Dota 2 by Valve', url: 'https://www.dota2.com/', how: 'Taken from Valve’s own image server. All of it belongs to Valve.', tag: 'Valve' },
    { what: 'Item, souvenir and hero details', who: 'Circo da Loucura', url: 'https://circodaloucura.github.io/', how: 'Built from MidwayWiki and the game files. Also 25 event pictures Valve’s server does not have. That art is Valve’s too.', tag: 'Credited' },
    { what: 'Upgrade point order', who: 'TheWonderCow', url: 'https://www.youtube.com/watch?v=VjzXnWd2TuE', how: 'His analysis covers the first 50 points. The rest is a suggestion.', tag: 'Credited' },
    { what: 'The idea, plus upgrade and achievement lists', who: 'Midway run sheet by toogis', url: 'https://github.com/toogis/mom', how: 'The page that started this one.', tag: 'Credited' },
    { what: 'Font', who: 'Alegreya Sans', url: 'https://fonts.google.com/specimen/Alegreya+Sans', how: 'Served by Google Fonts.', tag: 'Open Font License' }
  ] }
]

export function Credits() {
  return (
    <section style={{ flex: '1', display: 'flex', flexDirection: 'column', gap: '22px' }}>
      <section className="beam band" aria-label="Credits and sources">
        <span className="sh bp" aria-hidden="true" style={{ backgroundSize: '0 0' }}><svg viewBox="-112 -132 224 146" aria-hidden="true" style={{ display: 'block', width: '62%', height: '74%', margin: '8% auto 0', opacity: '.38' }}><use href="#lotus" /></svg></span>
        <div className="bt">
          <h1>Credits and sources</h1>
          <span className="bn">Free, made by a fan, and built on work other people shared.</span>
        </div>
      </section>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 520px), 1fr))', gap: '22px 28px' }}>
        {CREDITS.map((g, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '12px', minWidth: '0' }}>
            <h2 style={{ margin: '0', fontSize: '22px', fontWeight: '700' }}>{g.title}</h2>
            {g.rows.map((c, i) => (
              <div key={i} className="up" style={{ minHeight: '96px', boxSizing: 'border-box', borderRadius: '2px', padding: '13px 18px', display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '0' }}>
                  <span style={{ fontSize: '15px', fontWeight: '700', color: '#A6B0B8' }}>{c.what}</span>
                  <a href={c.url} target="_blank" rel="noopener" style={{ fontSize: '19px', fontWeight: '700', color: '#FFFFFF', textUnderlineOffset: '3px' }}>{c.who}</a>
                  <span style={{ fontSize: '16px', lineHeight: '1.4', color: '#C2CAD1' }}>{c.how}</span>
                </span>
                <span style={{ flex: 'none', fontSize: '15px', fontWeight: '700', color: '#C2CAD1' }}>{c.tag}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 520px), 1fr))', gap: '22px 28px' }}>
        <div className="in" style={{ borderRadius: '2px', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
          <h2 style={{ margin: '0', fontSize: '19px', fontWeight: '700' }} className="sub">Valve</h2>
          <span style={{ fontSize: '16px', lineHeight: '1.5', color: '#C2CAD1' }}>Dota 2, its names, icons and artwork belong to Valve Corporation. This site is not affiliated with Valve or endorsed by it.</span>
        </div>
        <div className="in" style={{ borderRadius: '2px', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
          <h2 style={{ margin: '0', fontSize: '19px', fontWeight: '700' }} className="sub">Your data</h2>
          <span style={{ fontSize: '16px', lineHeight: '1.5', color: '#C2CAD1' }}>What you mark stays in this browser. So do the friend IDs and nicknames you save. An ID is sent to OpenDota to load its runs, and nowhere else.</span>
        </div>
      </div>
      <details className="in" style={{ borderRadius: '2px', padding: '4px 20px' }}>
        <summary style={{ minHeight: '44px', display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: '17px', fontWeight: '700' }}>
          Read the MIT license
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#C2CAD1" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>
        </summary>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '4px 0 16px', fontSize: '15px', lineHeight: '1.5', color: '#C2CAD1' }}>
          <p style={{ margin: '0' }}>Midway Oracle: Copyright (c) 2026 ImBIOS<br />Midway of Madness Plus: Copyright (c) 2026 Umid Sodikov</p>
          <p style={{ margin: '0' }}>Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the &quot;Software&quot;), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:</p>
          <p style={{ margin: '0' }}>The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.</p>
          <p style={{ margin: '0' }}>THE SOFTWARE IS PROVIDED &quot;AS IS&quot;, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.</p>
        </div>
      </details>
    </section>
  )
}

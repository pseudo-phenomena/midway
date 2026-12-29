# Midway

A second-monitor helper for Dota 2 Midway of Madness runs: who to pick, what to build, and what you have finished.

**Use it: https://pseudo-phenomena.github.io/midway/**

There are no accounts. What you mark stays in your browser.

## Working on it

Needs Node 24.

```sh
npm install
npm run dev     # local site
npm test        # checks the data, saved marks, and that the numbers match the approved mockup
npm run build
```

Every push to `main` is tested and then published to GitHub Pages.

| Where | What |
|---|---|
| `src/data/midway.json` | All the numbers. `src/data.ts` says what each field is and holds the team estimate |
| `src/pages/` | One file per page |
| `src/store.ts` | What the browser saves, with a version number |
| `scripts/art.json` | Which Valve picture goes in which cell of the picture sheets. Run `npm run art` after changing it |
| `src/data/info.json` | What everything does, for the hover cards. Run `npm run info` after a balance patch |

## Credits

Dota 2, its names, icons and artwork belong to Valve Corporation. This site is not affiliated with Valve or endorsed by it.

Data comes from [Midway Oracle](https://github.com/ImBIOS/midway-of-madness) (MIT, © 2026 ImBIOS), [Midway of Madness Plus](https://github.com/umidsodikov/midway-of-madness-plus) (MIT, © 2026 Umid Sodikov) and others. Every source and license is on the site's [Credits page](https://pseudo-phenomena.github.io/midway/#/credits). The MIT license in this repository covers the code, not the art.

/** Players and wins for each step, such as an amount of gold: [players, wins, players, wins, ...] */
export type Bands = number[]

export const players = (b: Bands) => b.reduce((n, x, i) => i % 2 ? n : n + x, 0)
export const round = (n: number) => Math.round(n * 10) / 10
/** Unsure numbers lean on no change at all. */
const LEAN = 100

/**
 * Win rate of the players with something minus that of the players without it, in points, each step on its own.
 * Not against everyone: when most players have it, everyone is nearly the same crowd and it would always look average.
 * `sure` is how many players that is worth. It is low when few have it, and also when few go without.
 */
export function compare(with_: Bands, all: Bands): { change: number; sure: number } {
  let sum = 0, sure = 0
  for (let i = 0; i < with_.length; i += 2) {
    const a = with_[i], b = all[i] - a
    // an upgrade can outlive its souvenir, so there can be more with it than there are in all
    if (!a || b <= 0) continue
    const weight = a * b / (a + b)
    sum += weight * (with_[i + 1] / a - Math.min(1, Math.max(0, (all[i + 1] - with_[i + 1]) / b)))
    sure += weight
  }
  return { change: round(100 * sum / (sure + LEAN)), sure }
}

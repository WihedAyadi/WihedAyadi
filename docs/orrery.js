(() => {
  if (customElements.get('orbit-puzzle')) return

  const names = ['outer', 'middle', 'inner']
  const radii = [126, 86, 46]
  const solved = [0, 0, 0]
  const hour = n => ((n % 12) + 12) % 12
  const key = p => p.map(hour).join()
  const next = i => (i + 1) % 3
  const turn = (p, i, direction = 1) => p.map((n, j) =>
    n + (j === i ? direction : j === next(i) ? -direction : 0)
  )

  // Reverse breadth-first search. Each turn conserves the sum modulo 12,
  // leaving just 12² reachable states. Store one shortest move in each.
  const paths = new Map([[key(solved), { p: solved, distance: 0 }]])
  for (const { p, distance } of paths.values()) {
    names.forEach((_, i) => {
      const prev = turn(p, i, -1).map(hour)
      if (!paths.has(key(prev))) paths.set(key(prev), { p: prev, distance: distance + 1, hint: i })
    })
  }
  const starts = [...paths.values()].filter(({ p, distance }) =>
    distance >= 5 && distance <= 8 && !p.includes(0) && new Set(p).size === 3
  )

  const repeat = (count, fn) => Array.from({ length: count }, (_, i) => fn(i)).join('')
  const around = (n, fn) => repeat(n, i => `<g transform="rotate(${360 * i / n})">${fn(i)}</g>`)
  const point = (r, degrees) => {
    const a = degrees * Math.PI / 180
    return [(r * Math.sin(a)).toFixed(2), (-r * Math.cos(a)).toFixed(2)]
  }
  const arc = (r, a, b) => `M${point(r, a)} A${r} ${r} 0 0 1 ${point(r, b)}`

  function ring(r, i) {
    const divisions = 12 * (6 - 2 * i)
    const arrow = `<path d="${arc(r, 6 + i * 4, 30)}" stroke="#fff1c6" stroke-width="1.5" fill="none"/>
      <path d="M-5 -3.5 1 0 -5 3.5" transform="rotate(30) translate(0 ${-r})" fill="none"
        stroke="#fff1c6" stroke-linejoin="round" stroke-width="1.5"/>`
    return `
      <g class="ring r${i}">
        <circle r="${r}" stroke="#f4cc85" stroke-width="29" stroke-opacity=".085" fill="none" class="focus"/>
        <circle r="${r}" fill="none" stroke="#c19754" stroke-opacity=".42" stroke-width=".8"/>
        <circle class="outline" r="${r + 12}" fill="none" stroke="#fff1bd" stroke-width="2" opacity="0"/>
        <g class="rotor">
          <path d="${arc(r, -145, -8)} ${arc(r, 8, 78)}" fill="none" stroke="#ecc77f" stroke-width="1.3"/>
          <path d="${arc(r + 6, -103, -38)} ${arc(r + 6, 44, 104)}" fill="none" stroke="#bb8e41" stroke-opacity=".42" stroke-width=".65"/>
          <g stroke="#ebc986">
            ${around(divisions, j => j % (divisions / 12)
                ? `<path d="M0 ${-r + 3}v${j % 3 ? 2 : 4}" stroke-width=".66" opacity=".48"/>`
                : `<path d="M0 ${-r - 3}v6" stroke-width=".9" opacity=".9"/>`)}
          </g>
          <g class="ahead">${arrow}</g>
          <g class="back" transform="scale(-1 1)">${arrow}</g>
          <g transform="translate(0 ${-r})">
            <circle r="26" fill="url(#glint)"/>
            <path d="M0 -11 8 0 0 11 -8 0Z" fill="#23190c" stroke="#fada9a" stroke-width="1.15"/>
            <path d="M0 -8 5.7 0 0 8 -5.7 0Z" fill="#ffe4a1"/>
            <path d="M0 -8V0H-5.7Z" fill="#fffbea"/>
            <path d="M0 8V0H5.7Z" fill="#b88038"/>
            <path d="M0 8V0H-5.7Z" fill="#d8a456"/>
          </g>
        </g>
      </g>`
  }

  function dial() {
    return `<svg class="dial" viewBox="0 0 320 320" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="glint" r=".5">
          <stop stop-color="#ffda87" stop-opacity=".36"/>
          <stop offset="1" stop-color="#f8b652" stop-opacity="0"/>
        </radialGradient>
        <path id="spark" d="M0-4Q.4-.55 3 0Q.4.55 0 4Q-.4.55-3 0Q-.4-.55 0-4" fill="#fbe3af"/>
      </defs>
      <g transform="translate(160 160)">
        <circle r="152" fill="none" stroke="#ebc17c" stroke-opacity=".34" stroke-width=".7"/>
        ${around(144, i => i % 12 === 0
          ? i ? `<path d="M0 -153v11" stroke="#c9a666"/><circle cy="-146" r="2" fill="#d5b06e"/>` : ''
          : `<path d="M0 -149v${i % 6 ? 2.3 : 5}" stroke="#d7b276" stroke-width=".68" opacity=".55"/>`)}
        ${around(12, i => i && i % 3 === 0 ? '<use href="#spark" y="-146"/>' : '')}
        ${around(12, i => i ? '<path d="M0 -139v111" stroke="#b89356" stroke-dasharray=".8 5" opacity=".29"/>' : '')}
        ${repeat(34, i => {
          const angle = (i * 137.5 + 7) % 360
          if (angle < 8 || angle > 352) return ''
          const pos = point((i % 2 ? 106 : 66) + i % 5 - 2, angle)
          return i % 5
            ? `<circle cx="${pos[0]}" cy="${pos[1]}" r="${i % 3 ? .62 : .95}" fill="#ebcf8c" opacity=".65"/>`
            : `<use href="#spark" transform="translate(${pos}) scale(.82)" opacity=".85"/>`
        })}
        <g stroke="#f7d18e">
          <path d="M0 -145V-31" stroke-dasharray="2 3" stroke-width="1"/>
          <path d="M-6 -154 0 -144 6 -154" fill="#f6d394" stroke-width="1"/>
        </g>
        ${radii.map(r => `<circle cy="${-r}" r="13.5" stroke="#e7be72" stroke-opacity=".6" stroke-width=".85" fill="none"/>`).join('')}
        ${radii.map(ring).join('')}
        <circle r="39" fill="url(#glint)"/>
        <g class="sun">
          <circle r="10.5" fill="none" stroke="#efcd89" stroke-width="1"/>
          <circle r="7.5" fill="#efcb87"/>
          ${around(24, i => i % 2
            ? '<path d="M0-13v-4" stroke="#e7bf80" stroke-width=".9"/>'
            : `<path d="M-1.2 -13.5 0 ${i % 6 ? -21 : -26} 1.2 -13.5" fill="#f2cf92"/>`)}
        </g>
        <g class="bloom">
          <circle r="152" fill="url(#glint)"/>
          ${around(12, () => '<use href="#spark" y="-32"/>')}
        </g>
      </g>
    </svg>`
  }

  const style = `
    :host {
      display: block; color: #f6eddd; --gold: #dfbc78;
      text-align: center; line-height: 1.45;
    }
    * {box-sizing: border-box}
    h2 {margin: 0; font: 400 clamp(27px,4.5svh,38px)/1.1 var(--display, Georgia), serif; letter-spacing: -.025em}
    p {max-width: 45ch; margin: 12px auto 0; color: #ded5c5; font-size: 1rem; text-wrap: balance}
    .board {
      position: relative; margin: clamp(8px,2svh,20px) auto;
      width: min(100%, 364px, max(224px, 48svh)); aspect-ratio: 1;
    }
    .dial {display: block; width: 100%; height: 100%; pointer-events: none}
    button {
      display: inline-flex; justify-content: center; align-items: center; gap: 6px;
      min-height: 44px; border: 0; border-radius: 3px; background: transparent;
      padding: 0 8px; font: inherit; color: inherit; cursor: pointer;
      -webkit-tap-highlight-color: transparent; touch-action: manipulation;
    }
    button:focus-visible {outline: 2px solid var(--gold); outline-offset: 2px}
    button:disabled {opacity: .42; cursor: default}
    button svg {width: 16px; height: 16px; color: var(--gold)}
    .turn {position: absolute; inset: 0; margin: auto; padding: 0; aspect-ratio: 1; height: auto; border-radius: 50%}
    .turn:focus-visible {outline: none}
    .win .turn {cursor: default}
    .rotor {transition: transform .36s cubic-bezier(.2,.7,.2,1)}
    .focus, .back, .ahead, .bloom {opacity: 0; transition: opacity .18s}
    .focus, .ahead {opacity: var(--forward, 0)}
    .back {opacity: var(--backward, 0)}
    :focus-visible ~ svg .focus {stroke-opacity: .24}
    .t0:focus-visible ~ svg .r0 .outline,
    .t1:focus-visible ~ svg .r1 .outline,
    .t2:focus-visible ~ svg .r2 .outline {opacity: 1}
    .positions {position: absolute; width:1px; height:1px; overflow:hidden; clip-path: inset(50%)}
    .tip {color: #f5dab0}
    ${names.map((_, i) => `
      .r${i} {--forward: var(--active-${i}); --backward: var(--active-${(i + 2) % 3})}
      .dial.h${i}, .turn.t${i}:focus-visible ~ .dial {
        --active-${i}: 1; --active-${next(i)}: 0; --active-${(i + 2) % 3}: 0;
      }
      @media (hover: hover) {
        .t${i}:hover ~ .dial {
          --active-${i}: 1; --active-${next(i)}: 0; --active-${(i + 2) % 3}: 0;
        }
      }`).join('')}
    .win .ahead, .win .back {opacity: 0}
    .win .turn:not(:focus-visible) {pointer-events: none}
    .win .bloom {opacity: 1; transition: opacity .8s .25s}
    .win .sun {animation: rise .9s .25s both}
    @keyframes rise {50% {transform: scale(1.23) rotate(90deg)} to {transform: rotate(180deg)}}
    .status {color: var(--gold); font-size: 14px; min-height: 1.5em; font-variant-numeric: tabular-nums}
    .actions {
      max-width: 370px; display: flex; justify-content: space-between; align-items: center;
      margin: 13px auto 0; padding-top: 7px; border-top: 1px solid #dfbc7838;
      font-size: clamp(12px, 3.7vw, 14px);
    }
    @media (hover: hover) { .actions button:enabled:hover {color: var(--gold)} }
    @media (max-height: 600px) {
      h2 {font-size: 25px}
      p {margin-top: 6px; font-size: 13px}
      .actions {margin-top: 5px; padding-top: 2px}
      .board {margin-block: 5px}
    }
    @media (max-height: 460px) and (orientation: landscape) {
      :host {
        display:grid; grid-template-columns: minmax(0, 1.06fr) minmax(0, 1fr);
        grid-template-rows: auto auto auto auto; gap: 0 .6rem;
        align-items:center; justify-content:center;
      }
      h2 {font-size:1.5rem; margin-top: .4rem}
      p {font-size: .88rem; margin: .35rem 0}
      .board {grid-row:1/5; grid-column:1; width:min(100%, 80svh)}
      .actions {font-size: .78rem; width:100%; margin-top: .25rem}
      .actions button {padding: 0 .25rem; gap: .25rem}
      .actions svg {display:none}
      .status {font-size:.84rem}
    }
    @media (prefers-reduced-motion: reduce) {
      * {transition: none !important; animation: none !important}
    }
    @media (forced-colors: active) {
      .board {background: #0d0c0a; forced-color-adjust: none}
      .turn:focus-visible {outline: 2px solid #dfbc78}
    }`

  function action(id, label, path) {
    return `<button type="button" id="${id}">
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
        ${path}
      </svg>${label}</button>`
  }

  class OrbitPuzzle extends HTMLElement {
    constructor() {
      super()
      const root = this.attachShadow({ mode: 'open' })
      root.innerHTML = `
        <style>${style}</style>
        <h2>Celestial Lock</h2>
        <p id="rules"></p>
        <div class="board" role="group" aria-label="Rings" aria-describedby="rules">
          ${radii.map((r, i) => `<button type="button" class="turn t${i}" style="width:${(r + 20) / 160 * 100}%;height:${(r + 20) / 160 * 100}%"></button>`).join('')}
          ${dial()}
        </div>
        <div role="status" aria-atomic="true"><div class="status"></div><span class="positions"></span></div>
        <div class="actions">
          ${action('undo', 'Undo', '<path d="M4 4v7h7M4 11a8 8 0 1 1 1.8 7"/>')}
          ${action('hint', 'Hint', '<path d="M9.5 17h5c0-3.5 4-4.4 4-8.5a6.5 6.5 0 0 0-13 0c0 4.1 4 5 4 8.5ZM10 21h4"/>')}
          ${action('new', 'New puzzle', '<path d="M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2c2 0 3.2-1.4 4.5-3.3M14 9c1-1.6 3-3 5-3h2m-3-3 3 3-3 3"/>')}
        </div>`
      const get = s => root.querySelector(s)
      const turns = [...root.querySelectorAll('.turn')]
      const rings = [...root.querySelectorAll('.rotor')]
      const undo = get('#undo')
      const hint = get('#hint')
      let puzzle = paths.get('7,4,1')
      let position = puzzle.p
      const history = []
      const render = (clue = false) => {
        const { distance, hint: move } = paths.get(key(position))
        const won = !distance
        const count = history.length
        const score = count + (count === 1 ? ' turn' : ' turns')
        get('.board').classList.toggle('win', won)
        get('.dial').setAttribute('class', clue ? 'dial h' + move : 'dial')
        turns.forEach((button, i) => {
          const at = hour(position[i]) || 12
          button.setAttribute('aria-label', `${names[i]} ring at ${at} o’clock. Advance one hour and move the ${names[next(i)]} ring back one hour.`)
          button.setAttribute('aria-disabled', String(won))
          rings[i].setAttribute('transform', 'rotate(' + position[i] * 30 + ')')
        })
        if (!count && root.activeElement === undo) turns[0].focus({preventScroll:true})
        undo.disabled = count === 0
        hint.disabled = won
        get('h2').textContent = won ? 'Perfect alignment' : 'Celestial Lock'
        get('#rules').textContent = won
          ? 'One hour gained, one lost. The sum of the three positions always stays a multiple of twelve.'
          : 'Align all three gems at 12 o’clock. Choose a ring to move its gem one hour forward and the next one back.'
        get('.positions').textContent = position.map((n,i) => names[i] + ' at ' + (hour(n) || 12) + ' o’clock').join(', ')
        get('.status').textContent = won
          ? `Unlocked in ${score}${count === puzzle.distance ? ' · Shortest solution' : ''}`
          : clue ? `Try the ${names[move]} ring · ${distance} ${distance === 1 ? 'turn' : 'turns'} left`
            : `${score} · Best possible ${puzzle.distance}`
      }

      turns.forEach((button, i) => button.addEventListener('click', () => {
        if (key(position) === key(solved)) return
        history.push(position)
        position = turn(position, i)
        render()
        this.dispatchEvent(new CustomEvent("ringchange", {detail:key(position) === key(solved) ? "win" : "ring"}))
      }))
      undo.addEventListener('click', () => {
        if (history.length) position = history.pop()
        this.dispatchEvent(new CustomEvent("ringchange", {detail:"ring"}))
        render()
      })
      hint.addEventListener('click', () => {
        this.dispatchEvent(new CustomEvent('ringchange', {detail:'spark'}))
        render(true)
      })
      get('#new').addEventListener('click', () => {
        this.dispatchEvent(new CustomEvent('ringchange', {detail:'select'}))
        const available = starts.filter(s => s !== puzzle && key(s.p) !== key(position))
        puzzle = available[Math.floor(Math.random() * available.length)]
        // Keep the new gems close to their current angles, even after many turns.
        position = puzzle.p.map((n, i) => n + Math.round((position[i] - n) / 12) * 12)
        history.length = 0
        render()
      })
      render()
    }
  }
  customElements.define('orbit-puzzle', OrbitPuzzle)
})()

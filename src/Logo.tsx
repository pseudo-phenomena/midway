/** A flat white lotus left of slanted cut letters, one slice through both. Other pages reuse #lotus. */
export function Logo() {
  return (
    <svg className="logo" viewBox="30 -14 711 116" role="img" aria-label="Midway">
          <defs>
            <mask id="lgcut" maskUnits="userSpaceOnUse" x="-10" y="-30" width="773" height="150">
              <path d="M-10 -30H763V120H-10Z" fill="#fff" />
              <path d="M-10 81L763 47V53L-10 87Z" fill="#000" />
            </mask>
          </defs>
          <g mask="url(#lgcut)">
            <g transform="translate(104 101) scale(.91)">
              <g id="lotus">
                <path d="M-36.4 -112.3L-17.8 -101.1L-25.9 -86.8L-40.2 -90.3ZM36.4 -112.3L17.8 -101.1L25.9 -86.8L40.2 -90.3ZM-73.8 -49L-53.9 -59.8L-49.3 -46.9L-4.5 -28.3L-39.5 -17.1ZM73.8 -49L53.9 -59.8L49.3 -46.9L4.5 -28.3L39.5 -17.1ZM0 -26.2L19.2 -19.9L0 0L-19.2 -19.9ZM-61.9 -91.7L-25.5 -82.9L-18.5 -73.1L-22.8 -66.1L-4.5 -32.2L-46.2 -49.3ZM61.9 -91.7L25.5 -82.9L18.5 -73.1L22.8 -66.1L4.5 -32.2L46.2 -49.3ZM0 -124.9L22.8 -85L16.4 -75.9L0 -100.4L-16.4 -75.9L-22.8 -85ZM0 -93.8L18.5 -66.1L0 -31.8L-18.5 -66.1Z" fill="#FFFFFF" />
              </g>
            </g>
            <g transform="translate(212 0) skewX(-10)">
              <path fillRule="evenodd" fill="#FFFFFF" transform="translate(0 0) rotate(0 50.0 50)" d="M0 0H26L50 32 74 0H100V100H76V36L50 69 24 36V100H0Z" />
              <path fillRule="evenodd" fill="#FFFFFF" transform="translate(112 0) rotate(0 12.0 50)" d="M0 0H24V100H0Z" />
              <path fillRule="evenodd" fill="#FFFFFF" transform="translate(148 0) rotate(0 42.0 50)" d="M0 0H56L84 28V72L56 100H0ZM24 22V78H46L60 64V36L46 22Z" />
              <path fillRule="evenodd" fill="#FFFFFF" transform="translate(244 0) rotate(0 50.0 50)" d="M0 0H24V58L50 20 76 58V0H100V100H74L50 62 26 100H0Z" />
              <path fillRule="evenodd" fill="#FFFFFF" transform="translate(341 0) rotate(0 48.0 50)" d="M34 0H62L96 100H70L64 80H32L26 100H0ZM39 59H57L48 29Z" />
              <path fillRule="evenodd" fill="#FFFFFF" transform="translate(427 0) rotate(0 47.0 50)" d="M0 0H28L47 36 66 0H94L59 60V100H35V60Z" />
            </g>
          </g>
        </svg>
  )
}

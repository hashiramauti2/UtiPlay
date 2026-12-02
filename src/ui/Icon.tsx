import type { ReactNode, SVGProps } from 'react'

const shapes = {
  download: <><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" /></>,
  mic: <><rect x="9" y="2" width="6" height="13" rx="3" /><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-4 0h8" /></>,
  arrowRight: <path d="M4 12h16m-6-6 6 6-6 6" />,
  arrowLeft: <path d="M20 12H4m6-6-6 6 6 6" />,
  arrowUpRight: <path d="M7 17 17 7M7 7h10v10" />,
  chevronRight: <path d="m9 5 7 7-7 7" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  trophy: <><path d="M8 3h8v5a4 4 0 0 1-8 0V3Zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 1v6m-4 3h8m-6-3h4v3h-4Z" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 1 1 4.3 1.7c-1.1.7-1.8 1.1-1.8 2.8m0 3h.01" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2 21v-2a7 7 0 0 1 14 0v2M16 4.5a3.5 3.5 0 0 1 0 7M19 14a5 5 0 0 1 3 5v2" /></>,
  run: <><circle cx="15" cy="4" r="2" /><path d="m12 8-4 4-4-1m8-3 4 5 4-2m-8-3-2 7 5 3-2 4m-3-7-4 6H2" /></>,
  bolt: <path d="m14 2-10 12h7l-1 8L20 10h-7l1-8Z" />,
  settings: <><path d="m9 3-.7 2.3-2 .9L4 6l-2 4 1.8 1.5v2L2 15l2 4 2.3-.2 2 .9L9 22h5l.7-2.3 2-.9 2.3.2 2-4-1.8-1.5v-2L21 10l-2-4-2.3.2-2-.9L14 3H9Z" /><circle cx="11.5" cy="12.5" r="3" /></>,
  play: <path d="m8 4 12 8-12 8V4Z" />,
  pause: <path d="M9 5v14M15 5v14" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  shield: <><path d="m12 3 7 3v5c0 5-7 10-7 10S5 16 5 11V6l7-3Z" /><path d="m9 12 2 2 4-4" /></>,
  monitor: <><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8m-4-4v4" /></>,
  layers: <path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5" />,
  spark: <><path d="m12 3 2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Z" /><path d="m20 17 .8 2.2L23 20l-2.2.8L20 23l-.8-2.2L17 20l2.2-.8L20 17Z" /></>,
  star: <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2L5.8 21 7 14.2 2 9.3l6.9-1L12 2Z" />,
  crown: <><path d="m3 6 4 5 5-8 5 8 4-5-3 14H6L3 6Z" /><path d="M7 16h10" /></>,
  rocket: <><path d="M14 4c3-2 6-2 6-2s0 3-2 6l-7 7-5-5 8-6Z" /><circle cx="15" cy="7" r="2" /><path d="m6 10-3 1-1 5 5-1m4 0-1 6 5-1 1-5M5 17l-3 5 5-3" /></>,
  game: <><path d="M7 7h10c3 0 4 3 4 6l1 4c.5 3-2 4-4 2l-3-3H9l-3 3c-2 2-4.5 1-4-2l1-4c0-3 1-6 4-6Z" /><path d="M6 10v5m-2.5-2.5h5M16 11h.01M19 14h.01" /></>,
  studio: <><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M3 9h18M9 9v12m4-8h4m-4 4h4" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-2a8 8 0 0 1 16 0v2" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m3 7 9 6 9-6" /></>,
  school: <><path d="m2 8 10-5 10 5-10 5L2 8Zm4 2v7c3 3 9 3 12 0v-7m4-2v8" /></>,
  logOut: <><path d="M9 4H4v16h5m6-12 4 4-4 4m-7-4h11" /></>,
  alert: <><path d="m12 3 10 18H2L12 3Z" /><path d="M12 9v5m0 3h.01" /></>,
  refresh: <><path d="M20 7V3m0 4h-4M4 17v4m0-4h4" /><path d="M20 7a9 9 0 0 0-15-2M4 17a9 9 0 0 0 15 2" /></>,
  search: <><circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  volume: <><path d="m11 4-6 5H2v6h3l6 5V4Z" /><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" /></>,
  volumeOff: <><path d="m11 4-6 5H2v6h3l6 5V4Z" /><path d="m16 9 6 6m-6 0 6-6" /></>,
  fullscreen: <path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" />,
  minimize: <path d="M3 8h5V3m8 0v5h5M8 21v-5H3m18 0h-5v5" />,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 1 1 8 0v4" /></>,
  unlock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 7.4-2" /></>,
  smartphone: <><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M12 18h.01" /></>,
  mirror: <><path d="M12 3v18M9 7 3 12l6 5V7Zm6 0 6 5-6 5V7Z" /></>,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof shapes

export function Icon({ name, className = '', ...props }: SVGProps<SVGSVGElement> & { name: IconName }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`ui-icon ${className}`} {...props}>{shapes[name]}</svg>
}

import type { ReactNode } from 'react'

export const C = { ink: '#22343a', wall: '#dfe6e2', wall2: '#cfdcd9', floor: '#b9a58a', wood: '#9a6b43', dark: '#5c3d28', steel: '#8d9da1', white: '#f8faf8', sky: '#b9d9e6', grass: '#86ab74', leaf: '#4c7f58', leaf2: '#3c6a4a', red: '#c4503f', blue: '#3d6a94', yolk: '#eeb23c', teal: '#2f7a72', plum: '#7a4b6b', sand: '#e8d3a2', sea: '#5b9db5', road: '#7b8587', orange: '#e07a2f' }
export const SKIN = ['#f0c7a2', '#d79f72', '#9a6440', '#f4d3b5'] as const
type P = readonly [number, number]
const poly = (pts: readonly P[]) => pts.map((p) => p.join(',')).join(' ')
export const R = ({ x, y, w, h, f, r = 0 }: { x: number; y: number; w: number; h: number; f: string; r?: number }) => <rect x={x} y={y} width={w} height={h} rx={r} fill={f} />
export const L = ({ p, c, w }: { p: readonly P[]; c: string; w: number }) => <polyline points={poly(p)} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />

export interface Body { x: number; y: number; s?: number; top: string; leg?: string; hair?: string; skin?: number; long?: boolean; back?: boolean; apron?: string; hat?: string; vest?: boolean; look?: -1 | 0 | 1; l?: readonly P[]; r?: readonly P[]; pose?: 'stand' | 'sit' | 'kneel' | 'walk' | 'bust'; children?: ReactNode }
/** 발(앉은 자세는 엉덩이)이 (x, y)에 오는 사람. 팔은 어깨 기준 좌표다. */
export function Person({ x, y, s = 1, top, leg = C.ink, hair = C.dark, skin = 0, long, back, apron, hat, vest, look = 0, l = [[-20, 30], [-18, 62]], r = [[20, 30], [18, 62]], pose = 'stand', children }: Body) {
  const hip = pose === 'sit' || pose === 'bust' ? 0 : pose === 'kneel' ? -44 : -92
  const sh = hip - 72
  const tone = SKIN[skin % SKIN.length]!
  const legs: readonly (readonly P[])[] = pose === 'stand' ? [[[-10, hip], [-11, -4]], [[10, hip], [11, -4]]] : pose === 'walk' ? [[[-6, hip], [-12, -46], [-28, -6]], [[6, hip], [18, -48], [22, -4]]] : pose === 'sit' ? [[[-8, hip], [32, hip + 4], [32, hip + 56]], [[8, hip], [42, hip + 6], [44, hip + 56]]] : pose === 'kneel' ? [[[-6, hip], [18, -6], [-22, -4]], [[8, hip], [30, -30], [30, -4]]] : []
  const arm = (a: readonly P[], side: number) => { const pts: P[] = [[side * 20, sh + 10], ...a.map(([dx, dy]) => [dx + side * 4, sh + dy] as const)]; const hand = pts.at(-1)!; return <><L p={pts} c={top} w={13} /><circle cx={hand[0]} cy={hand[1]} r="7.5" fill={tone} /></> }
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {legs.map((p, i) => <g key={i}><L p={p} c={leg} w={17} /><ellipse cx={p.at(-1)![0] + 5} cy={p.at(-1)![1] + 2} rx="13" ry="6" fill={C.ink} /></g>)}
      {long && <path d={`M-20 ${sh - 34}Q-26 ${sh + 14} -16 ${sh + 20}H16Q26 ${sh + 14} 20 ${sh - 34}Z`} fill={hair} />}
      {arm(l, -1)}
      <path d={`M-25 ${sh + 12}Q-24 ${sh} -10 ${sh}H10Q24 ${sh} 25 ${sh + 12}L20 ${hip + 6}H-20Z`} fill={top} />
      {vest && <path d={`M-24 ${sh + 8}L-20 ${hip + 4}H20L24 ${sh + 8}L12 ${sh}L0 ${sh + 30}L-12 ${sh}Z`} fill={C.orange} />}
      {apron && <path d={`M-12 ${sh + 12}H12L20 ${sh + 44}V${hip + 30}H-20V${sh + 44}Z`} fill={apron} />}
      <R x={-6} y={sh - 14} w={12} h={18} f={tone} />
      <circle cx="0" cy={sh - 30} r="21" fill={back ? hair : tone} />
      {!back && <><path d={`M-22 ${sh - 30}Q-22 ${sh - 54} 0 ${sh - 54}Q22 ${sh - 54} 22 ${sh - 30}Q12 ${sh - 44} -2 ${sh - 43}Q-16 ${sh - 42} -22 ${sh - 30}Z`} fill={hair} /><circle cx={-7 + look * 6} cy={sh - 29} r="2.2" fill={C.ink} /><circle cx={7 + look * 6} cy={sh - 29} r="2.2" fill={C.ink} /><path d={`M${-5 + look * 6} ${sh - 20}q5 5 10 0`} fill="none" stroke={C.ink} strokeWidth="2" strokeLinecap="round" /></>}
      {hat && <path d={`M-25 ${sh - 38}Q-22 ${sh - 60} 0 ${sh - 60}Q22 ${sh - 60} 25 ${sh - 38}Z`} fill={hat} />}
      {arm(r, 1)}
      {children}
    </g>
  )
}
export const Tree = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => <g transform={`translate(${x} ${y}) scale(${s})`}><R x={-9} y={-90} w={18} h={90} f={C.dark} /><circle cx="0" cy="-140" r="58" fill={C.leaf} /><circle cx="-38" cy="-108" r="38" fill={C.leaf2} /><circle cx="36" cy="-104" r="40" fill={C.leaf} /></g>
export const Laptop = ({ x, y }: { x: number; y: number }) => <g><path d={`M${x - 26} ${y}L${x - 20} ${y - 34}H${x + 20}L${x + 26} ${y}Z`} fill={C.steel} /><R x={x - 32} y={y} w={64} h={6} f={C.ink} r={2} /></g>
export const Case = ({ x, y, f }: { x: number; y: number; f: string }) => <g><L p={[[x + 10, y - 66], [x + 10, y - 98], [x + 34, y - 98], [x + 34, y - 66]]} c={C.ink} w={4} /><R x={x} y={y - 68} w={44} h={62} f={f} r={6} /><circle cx={x + 9} cy={y - 3} r="4" fill={C.ink} /><circle cx={x + 35} cy={y - 3} r="4" fill={C.ink} /></g>
export const Flower = ({ x, y, f }: { x: number; y: number; f: string }) => <g><L p={[[x, y], [x, y - 26]]} c={C.leaf2} w={4} /><circle cx={x} cy={y - 30} r="9" fill={f} /><circle cx={x} cy={y - 30} r="3.5" fill={C.white} /></g>
export const Shirt = ({ x, y, f }: { x: number; y: number; f: string }) => <path d={`M${x - 14} ${y}l14 6 14-6 16 16-10 10-6-5v46h-28v-46l-6 5-10-10z`} fill={f} />
export const Books = ({ y }: { y: number }) => <>{Array.from({ length: 26 }, (_, i) => <R key={i} x={48 + i * 13} y={y - 52 + (i * 7) % 14} w={11} h={52 - (i * 7) % 14} f={[C.red, C.blue, C.yolk, C.teal, C.plum, C.white][(i * 5) % 6]!} />)}</>
export interface Art { alt: string; art: () => ReactNode }

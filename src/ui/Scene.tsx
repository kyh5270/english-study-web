import type { ReactNode } from 'react'
import type { SceneId } from '../domain/content'

const C = { ink: '#22343a', wall: '#dfe6e2', wall2: '#cfdcd9', floor: '#b9a58a', wood: '#9a6b43', dark: '#5c3d28', steel: '#8d9da1', white: '#f8faf8', sky: '#b9d9e6', grass: '#86ab74', leaf: '#4c7f58', leaf2: '#3c6a4a', red: '#c4503f', blue: '#3d6a94', yolk: '#eeb23c', teal: '#2f7a72', plum: '#7a4b6b', sand: '#e8d3a2', sea: '#5b9db5', road: '#7b8587', orange: '#e07a2f' }
const SKIN = ['#f0c7a2', '#d79f72', '#9a6440', '#f4d3b5'] as const
type P = readonly [number, number]
const poly = (pts: readonly P[]) => pts.map((p) => p.join(',')).join(' ')
const R = ({ x, y, w, h, f, r = 0 }: { x: number; y: number; w: number; h: number; f: string; r?: number }) => <rect x={x} y={y} width={w} height={h} rx={r} fill={f} />
const L = ({ p, c, w }: { p: readonly P[]; c: string; w: number }) => <polyline points={poly(p)} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />

interface Body { x: number; y: number; s?: number; top: string; leg?: string; hair?: string; skin?: number; long?: boolean; back?: boolean; apron?: string; hat?: string; vest?: boolean; look?: -1 | 0 | 1; l?: readonly P[]; r?: readonly P[]; pose?: 'stand' | 'sit' | 'kneel' | 'walk' | 'bust'; children?: ReactNode }
/** 발(앉은 자세는 엉덩이)이 (x, y)에 오는 사람. 팔은 어깨 기준 좌표다. */
function Person({ x, y, s = 1, top, leg = C.ink, hair = C.dark, skin = 0, long, back, apron, hat, vest, look = 0, l = [[-20, 30], [-18, 62]], r = [[20, 30], [18, 62]], pose = 'stand', children }: Body) {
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
const Tree = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => <g transform={`translate(${x} ${y}) scale(${s})`}><R x={-9} y={-90} w={18} h={90} f={C.dark} /><circle cx="0" cy="-140" r="58" fill={C.leaf} /><circle cx="-38" cy="-108" r="38" fill={C.leaf2} /><circle cx="36" cy="-104" r="40" fill={C.leaf} /></g>
const Laptop = ({ x, y }: { x: number; y: number }) => <g><path d={`M${x - 26} ${y}L${x - 20} ${y - 34}H${x + 20}L${x + 26} ${y}Z`} fill={C.steel} /><R x={x - 32} y={y} w={64} h={6} f={C.ink} r={2} /></g>
const Case = ({ x, y, f }: { x: number; y: number; f: string }) => <g><L p={[[x + 10, y - 66], [x + 10, y - 98], [x + 34, y - 98], [x + 34, y - 66]]} c={C.ink} w={4} /><R x={x} y={y - 68} w={44} h={62} f={f} r={6} /><circle cx={x + 9} cy={y - 3} r="4" fill={C.ink} /><circle cx={x + 35} cy={y - 3} r="4" fill={C.ink} /></g>
const Flower = ({ x, y, f }: { x: number; y: number; f: string }) => <g><L p={[[x, y], [x, y - 26]]} c={C.leaf2} w={4} /><circle cx={x} cy={y - 30} r="9" fill={f} /><circle cx={x} cy={y - 30} r="3.5" fill={C.white} /></g>
const Shirt = ({ x, y, f }: { x: number; y: number; f: string }) => <path d={`M${x - 14} ${y}l14 6 14-6 16 16-10 10-6-5v46h-28v-46l-6 5-10-10z`} fill={f} />
const Books = ({ y }: { y: number }) => <>{Array.from({ length: 26 }, (_, i) => <R key={i} x={48 + i * 13} y={y - 52 + (i * 7) % 14} w={11} h={52 - (i * 7) % 14} f={[C.red, C.blue, C.yolk, C.teal, C.plum, C.white][(i * 5) % 6]!} />)}</>

const DRAW: Record<SceneId, { alt: string; art: () => ReactNode }> = {
  cafe: { alt: '카페 카운터에서 컵을 건네는 바리스타와 손님', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.wall} /><R x={0} y={410} w={800} h={90} f={C.floor} />
    <R x={210} y={40} w={300} h={110} f={C.ink} r={4} />{[62, 84, 106, 128].map((y, i) => <g key={y}><R x={232} y={y} w={90 + (i * 13) % 30} h={6} f={C.wall} /><R x={384} y={y} w={70} h={6} f={C.wall} /><R x={472} y={y} w={18} h={6} f={C.yolk} /></g>)}
    <Person x={330} y={410} top={C.white} apron={C.teal} look={1} r={[[42, 34], [100, 26]]}><R x={108} y={-160} w={20} h={26} f={C.white} r={3} /><R x={106} y={-162} w={24} h={5} f={C.dark} /></Person>
    <R x={40} y={300} w={430} h={150} f={C.wood} /><R x={30} y={286} w={450} h={18} f={C.dark} />
    <g><R x={60} y={196} w={100} h={90} f={C.steel} r={8} /><R x={74} y={212} w={72} h={16} f={C.ink} /><R x={98} y={228} w={8} h={18} f={C.ink} /><R x={92} y={256} w={22} h={22} f={C.white} r={3} /></g>
    <g><R x={184} y={216} w={104} h={70} f={C.sky} r={4} />{[200, 230, 260].map((x) => <g key={x}><ellipse cx={x + 6} cy={246} rx="12" ry="7" fill={C.orange} /><ellipse cx={x + 6} cy={274} rx="12" ry="7" fill={C.yolk} /></g>)}<R x={184} y={252} w={104} h={4} f={C.steel} /></g>
    <Person x={580} y={462} s={1.1} top={C.red} leg={C.blue} long skin={1} look={-1} l={[[-44, 30], [-92, 18]]} /></> },
  park: { alt: '공원 벤치에서 책을 읽는 여자와 개를 산책시키는 남자', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.sky} /><R x={0} y={270} w={800} h={230} f={C.grass} /><path d="M0 430Q400 380 800 440V500H0Z" fill={C.sand} />
    <Tree x={90} y={320} s={1.2} /><Tree x={420} y={296} s={0.9} /><Tree x={720} y={310} s={1.1} />
    <g><R x={150} y={300} w={210} h={12} f={C.wood} /><R x={150} y={322} w={210} h={12} f={C.wood} /></g>
    <Person x={235} y={352} top={C.plum} leg={C.blue} long l={[[-8, 40], [16, 30]]} r={[[30, 40], [22, 30]]}  pose="sit"><path d="M2 -44L22 -36L42 -44V-22L22 -14L2 -22Z" fill={C.white} stroke={C.ink} strokeWidth="2" /></Person>
    <R x={146} y={354} w={218} h={12} f={C.wood} /><R x={162} y={364} w={10} h={46} f={C.ink} /><R x={338} y={364} w={10} h={46} f={C.ink} />
    <g fill="none" stroke={C.ink} strokeWidth="5"><circle cx="404" cy="386" r="28" /><circle cx="490" cy="386" r="28" /><path d="M404 386L430 342H474L490 386M430 342L448 386H404M448 386L474 342M424 334H438M474 342L470 326H484" stroke={C.red} /></g>
    <Person x={600} y={466} top={C.yolk} pose="walk" skin={1} look={1} r={[[26, 34], [44, 50]]} />
    <L p={[[650, 350], [716, 412]]} c={C.ink} w={3} /><g fill={C.dark}><ellipse cx="730" cy="430" rx="32" ry="15" /><circle cx="764" cy="412" r="14" /><path d="M758 400l-4 18-8-10z" /></g><L p={[[710, 438], [706, 468]]} c={C.dark} w={7} /><L p={[[750, 438], [754, 468]]} c={C.dark} w={7} /><L p={[[700, 426], [686, 408]]} c={C.dark} w={6} /></> },
  meeting: { alt: '회의실에서 막대그래프를 가리키는 여자와 앉아 있는 세 사람', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.wall2} /><R x={0} y={420} w={800} h={80} f={C.floor} />
    <R x={300} y={40} w={350} h={200} f={C.ink} r={6} /><R x={310} y={50} w={330} h={180} f={C.white} />{[60, 96, 78, 130, 148].map((h, i) => <R key={i} x={340 + i * 56} y={214 - h} w={36} h={h} f={i === 4 ? C.yolk : C.teal} />)}<R x={326} y={214} w={300} h={3} f={C.ink} />
    <Person x={210} y={430} s={1.15} top={C.blue} long look={1} r={[[48, 4], [104, -24]]} />
    <Person x={350} y={372} pose="bust" top={C.red} hair={C.ink} skin={1} /><Person x={490} y={372} pose="bust" top={C.white} skin={2} hair={C.ink} /><Person x={630} y={372} pose="bust" top={C.plum} long skin={3} look={-1} />
    <R x={285} y={366} w={440} h={22} f={C.wood} r={4} /><R x={320} y={388} w={16} h={92} f={C.dark} /><R x={676} y={388} w={16} h={92} f={C.dark} /><Laptop x={350} y={362} /><Laptop x={490} y={362} /><Laptop x={630} y={362} /></> },
  market: { alt: '차양 아래 과일을 파는 상인과 바구니를 든 손님', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.sky} /><R x={0} y={150} w={800} h={270} f={C.sand} /><R x={0} y={410} w={800} h={90} f={C.road} />
    <Person x={730} y={424} s={0.8} top={C.yolk} leg={C.blue} skin={2} look={-1} />
    <Person x={250} y={410} s={1.1} top={C.white} apron={C.leaf2} skin={1} look={1} />
    <R x={70} y={90} w={12} h={350} f={C.dark} /><R x={480} y={90} w={12} h={350} f={C.dark} />{Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${46 + i * 52} 70h52v60a26 20 0 0 1-52 0z`} fill={i % 2 ? C.white : C.red} />)}
    <R x={60} y={330} w={440} h={110} f={C.wood} />{[C.red, C.orange, C.yolk, C.leaf].map((f, i) => <g key={f}><R x={72 + i * 106} y={318} w={98} h={38} f={C.dark} r={3} />{Array.from({ length: 9 }, (_, j) => <circle key={j} cx={88 + i * 106 + (j % 5) * 16 + (j > 4 ? 8 : 0)} cy={j > 4 ? 306 : 318} r="10" fill={f} stroke={C.dark} strokeWidth="1" />)}</g>)}
    <Person x={600} y={468} s={1.15} top={C.teal} long look={-1} r={[[28, 34], [24, 56]]}><path d="M8 -106Q26 -140 44 -106" fill="none" stroke={C.dark} strokeWidth="5" /><path d="M2 -106H52L44 -70H10Z" fill={C.wood} /></Person></> },
  'bus-stop': { alt: '정류장에서 버스를 기다리는 세 사람', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.wall2} /><R x={0} y={350} w={800} h={60} f={C.wall} /><R x={0} y={400} w={800} h={100} f={C.road} />{[60, 260, 460, 660].map((x) => <R key={x} x={x} y={478} w={90} h={7} f={C.white} />)}
    <g><R x={500} y={170} w={330} h={230} f={C.blue} r={16} />{[600, 670, 740].map((x) => <R key={x} x={x} y={200} w={58} h={70} f={C.sky} r={4} />)}<R x={512} y={200} w={68} h={96} f={C.sky} r={4} /><R x={512} y={178} w={120} h={16} f={C.yolk} /><circle cx="570" cy="402" r="28" fill={C.ink} /><circle cx="740" cy="402" r="28" fill={C.ink} /><circle cx="516" cy="350" r="9" fill={C.yolk} /></g>
    <R x={40} y={96} w={410} h={14} f={C.ink} /><R x={54} y={110} w={10} h={290} f={C.ink} /><R x={426} y={110} w={10} h={290} f={C.ink} /><R x={64} y={130} w={362} h={210} f={C.sky} />
    <circle cx="474" cy="140" r="24" fill={C.yolk} /><R x={470} y={164} w={8} h={236} f={C.ink} />
    <Person x={130} y={404} top={C.red} long l={[[-16, 40], [6, 34]]}><R x={-4} y={-142} w={13} h={22} f={C.ink} r={2} /></Person>
    <Person x={240} y={404} top={C.teal} skin={1} look={1} r={[[24, 34], [32, 62]]}><L p={[[36, -108], [36, -20]]} c={C.plum} w={9} /><path d="M36 -20q0 12 -9 10" fill="none" stroke={C.ink} strokeWidth="4" /></Person>
    <Person x={350} y={404} top={C.yolk} leg={C.blue} skin={2} hair={C.ink} look={1} /></> },
  library: { alt: '도서관에서 높은 책을 꺼내려는 남자와 책을 읽는 두 사람', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.wall} /><R x={0} y={420} w={800} h={80} f={C.floor} /><R x={34} y={30} w={370} h={392} f={C.dark} />{[110, 200, 290, 380].map((y) => <g key={y}><R x={46} y={y - 66} w={346} h={66} f="#442c1c" /><Books y={y} /></g>)}
    <Person x={210} y={462} s={1.15} top={C.blue} back r={[[34, -20], [40, -76]]} />
    <Person x={530} y={372} pose="bust" top={C.red} long l={[[-14, 44], [-2, 48]]} r={[[14, 44], [4, 48]]} /><Person x={690} y={372} pose="bust" top={C.leaf} skin={2} hair={C.ink} l={[[-14, 44], [-2, 48]]} r={[[14, 44], [4, 48]]} />
    <R x={460} y={362} w={310} h={18} f={C.wood} r={3} /><R x={480} y={380} w={14} h={96} f={C.dark} /><R x={736} y={380} w={14} h={96} f={C.dark} />
    {[530, 690].map((x) => <path key={x} d={`M${x - 30} 342L${x} 350L${x + 30} 342V360L${x} 366L${x - 30} 360Z`} fill={C.white} stroke={C.ink} strokeWidth="2" />)}
    <R x={606} y={290} w={6} h={72} f={C.ink} /><path d="M582 292h54l-14-36h-26z" fill={C.yolk} /><R x={594} y={356} w={30} h={7} f={C.ink} /></> },
  kitchen: { alt: '부엌에서 채소를 써는 여자와 냄비를 젓는 남자', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.wall} /><R x={300} y={50} w={180} h={150} f={C.white} /><R x={312} y={62} w={156} h={126} f={C.sky} /><R x={386} y={62} w={8} h={126} f={C.white} />
    <R x={40} y={130} w={220} h={10} f={C.dark} />{[60, 100, 140].map((x) => <ellipse key={x} cx={x + 14} cy={108} rx="19" ry="21" fill={C.white} stroke={C.blue} strokeWidth="3" />)}{[190, 222].map((x, i) => <g key={x}><R x={x} y={92} w={20} h={38} f={i ? C.leaf : C.red} r={4} /><R x={x + 6} y={80} w={8} h={14} f={C.ink} /></g>)}
    <Person x={220} y={440} s={1.15} top={C.yolk} long look={1} l={[[-14, 48], [14, 64]]} r={[[36, 44], [40, 58]]} /><Person x={590} y={440} s={1.15} top={C.teal} skin={1} look={1} r={[[42, 34], [62, 26]]} />
    <R x={0} y={330} w={800} h={18} f={C.wood} /><R x={0} y={348} w={800} h={152} f={C.white} />{[100, 260, 420].map((x) => <R key={x} x={x} y={366} w={140} h={112} f={C.wall2} r={4} />)}
    <R x={580} y={356} w={190} h={130} f={C.steel} r={4} /><R x={600} y={394} w={150} h={76} f={C.ink} r={4} />
    <R x={630} y={280} w={96} h={48} f={C.red} r={6} /><R x={616} y={288} w={124} h={9} f={C.red} /><L p={[[668, 234], [686, 286]]} c={C.wood} w={6} />
    <R x={196} y={320} w={120} h={11} f={C.wood} r={3} /><path d="M262 316l44-16v10l-40 10z" fill={C.steel} />{[212, 226, 240].map((x) => <circle key={x} cx={x} cy={315} r="6" fill={C.orange} />)}<path d="M330 330q2-26 22-24 20-4 20 24z" fill={C.leaf} /><circle cx="394" cy="318" r="13" fill={C.red} /></> },
  airport: { alt: '공항에서 여행 가방과 함께 있는 세 여행객', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.wall2} /><R x={0} y={400} w={800} h={100} f={C.wall} />
    <R x={340} y={50} w={440} h={270} f={C.ink} /><R x={350} y={60} w={420} h={250} f={C.sky} /><R x={350} y={270} w={420} h={40} f={C.road} />
    <g fill={C.white}><path d="M400 214Q412 190 460 190H680L724 140H748L734 214Q732 238 700 240H440Q404 240 400 214Z" /></g><path d="M530 220h90l54 46h-32z" fill={C.steel} />{Array.from({ length: 9 }, (_, i) => <circle key={i} cx={470 + i * 24} cy={208} r="5" fill={C.blue} />)}<path d="M414 206h26v-10z" fill={C.blue} />{[558].map((x) => <R key={x} x={x} y={60} w={8} h={250} f={C.ink} />)}
    <R x={40} y={40} w={250} h={130} f={C.ink} r={6} />{[62, 84, 106, 128, 150].map((y, i) => <g key={y}><R x={56} y={y - 5} w={46} h={7} f={C.yolk} /><R x={116} y={y - 5} w={74 + (i * 9) % 24} h={7} f={C.white} /><R x={236} y={y - 5} w={34} h={7} f={i === 2 ? C.red : C.leaf} /></g>)}
    <Person x={150} y={466} s={1.1} top={C.red} back r={[[24, 34], [30, 58]]} /><Case x={176} y={466} f={C.blue} />
    <Person x={430} y={466} s={1.1} top={C.teal} long look={1} r={[[24, 34], [30, 58]]} /><Case x={456} y={466} f={C.yolk} />
    <Person x={610} y={466} s={1.1} top={C.plum} skin={2} hair={C.ink} look={-1} r={[[24, 34], [30, 58]]} /><Case x={636} y={466} f={C.red} /></> },
  construction: { alt: '공사 현장에서 일하는 안전모를 쓴 작업자 세 명', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.sky} /><R x={0} y={400} w={800} h={100} f={C.sand} />
    {[250, 370, 490, 610, 730].map((x) => <R key={x} x={x} y={70} w={16} h={332} f={C.steel} />)}{[70, 180, 290].map((y) => <R key={y} x={236} y={y} w={524} h={16} f={C.steel} />)}{[250, 490].map((x) => <L key={x} p={[[x + 10, 190], [x + 124, 290]]} c={C.steel} w={7} />)}
    <L p={[[120, 440], [200, 110]]} c={C.wood} w={9} /><L p={[[170, 440], [250, 110]]} c={C.wood} w={9} />{[0, 1, 2, 3, 4, 5, 6].map((i) => <L key={i} p={[[130 + i * 11, 400 - i * 45], [180 + i * 11, 400 - i * 45]]} c={C.wood} w={7} />)}
    <Person x={178} y={312} s={0.95} top={C.blue} vest hat={C.yolk} look={1} l={[[-8, -8], [14, -34]]} r={[[36, 6], [52, -20]]} />
    <Person x={410} y={462} s={1.1} top={C.white} vest hat={C.white} skin={1} l={[[-24, 38], [-16, 48]]} r={[[24, 38], [16, 48]]}><path d="M-34 -126H34V-90H-34Z" fill={C.sky} stroke={C.white} strokeWidth="3" /><path d="M-24 -116H10V-100H-24ZM16 -118V-96" fill="none" stroke={C.blue} strokeWidth="2" /></Person>
    <Person x={580} y={462} s={1.1} top={C.red} vest hat={C.yolk} skin={2} look={-1} />
    {[80, 300, 700].map((x) => <g key={x}><path d={`M${x} 478l16-60h12l16 60z`} fill={C.orange} /><path d={`M${x + 7} 452h30l4 12H${x + 3}z`} fill={C.white} /><R x={x - 8} y={476} w={60} h={8} f={C.orange} /></g>)}</> },
  classroom: { alt: '칠판 앞의 교사와 책상에 앉은 학생 네 명', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.wall} /><R x={0} y={400} w={800} h={100} f={C.floor} /><R x={120} y={46} w={480} h={190} f={C.dark} /><R x={130} y={56} w={460} h={170} f={C.leaf2} /><L p={[[400, 96], [450, 90], [540, 98]]} c={C.white} w={4} /><L p={[[400, 130], [500, 126], [560, 132]]} c={C.white} w={4} /><L p={[[400, 164], [480, 160]]} c={C.white} w={4} />
    <circle cx="700" cy="100" r="38" fill={C.white} stroke={C.ink} strokeWidth="6" /><L p={[[700, 76], [700, 100], [718, 108]]} c={C.ink} w={4} />
    <Person x={270} y={392} s={1.1} top={C.blue} long l={[[-30, 30], [-22, 54]]} r={[[36, 24], [66, 6]]} />
    {[110, 300, 490, 680].map((x, i) => <g key={x}><Person x={x} y={426} pose="bust" back top={[C.red, C.yolk, C.teal, C.plum][i]!} hair={i % 2 ? C.ink : C.dark} long={i === 2} skin={i} {...(i === 1 || i === 3 ? { r: [[30, -20], [32, -66]] as const } : {})} /><R x={x - 72} y={424} w={144} h={14} f={C.wood} r={3} /><R x={x - 60} y={438} w={9} h={62} f={C.ink} /><R x={x + 51} y={438} w={9} h={62} f={C.ink} /></g>)}</> },
  beach: { alt: '파라솔 아래 앉은 여자와 모래성을 만드는 아이', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.sky} /><R x={0} y={190} w={800} h={120} f={C.sea} /><path d="M0 306Q200 286 400 306T800 300V500H0Z" fill={C.sand} />
    {[[480, 206, 1], [670, 214, 0.75]].map(([x, y, s]) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`}><path d="M-36 0H40L26 18H-24Z" fill={C.dark} /><path d="M0 -6V-90L-34 -6Z" fill={C.white} /><path d="M6 -6V-76L38 -6Z" fill={C.red} /></g>)}
    <L p={[[180, 440], [210, 120]]} c={C.wood} w={9} /><g transform="rotate(6 210 120)">{[C.red, C.white, C.red, C.white, C.red].map((f, i) => <path key={i} d={`M210 100L${60 + i * 60} 190H${120 + i * 60}Z`} fill={f} />)}</g>
    <L p={[[214, 330], [234, 412], [330, 412]]} c={C.blue} w={11} /><L p={[[240, 412], [228, 452]]} c={C.wood} w={8} /><L p={[[322, 412], [334, 452]]} c={C.wood} w={8} />
    <Person x={262} y={398} top={C.plum} leg={C.plum} long pose="sit" look={1} l={[[-12, 40], [10, 60]]} r={[[24, 40], [44, 62]]} />
    <Person x={520} y={462} s={0.8} top={C.yolk} leg={C.blue} pose="kneel" look={1} l={[[10, 34], [50, 60]]} r={[[36, 34], [66, 64]]} />
    <g fill="#cfae6e"><path d="M590 462V412h14v-10h14v10h20v-24h12v-12h14v12h12v24h20v-10h14v10h14v50z" /></g><path d="M652 462v-24a14 14 0 0 1 28 0v24z" fill={C.dark} /><L p={[[657, 376], [657, 344]]} c={C.dark} w={3} /><path d="M657 344l24 9-24 9z" fill={C.red} /></> },
  crossing: { alt: '횡단보도를 건너는 네 사람과 멈춰 선 자동차', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.sky} />{[[0, 180, C.red], [180, 210, C.sand], [390, 190, C.teal], [580, 220, C.plum]].map(([x, w, f], i) => <g key={i}><R x={x as number} y={60 + (i % 2) * 30} w={w as number} h={260} f={f as string} /><R x={(x as number) + 18} y={210} w={(w as number) - 36} h={90} f={C.sky} /><R x={(x as number) + 8} y={180} w={(w as number) - 16} h={22} f={i % 2 ? C.blue : C.yolk} />{[0, 1].map((j) => <R key={j} x={(x as number) + 28 + j * 70} y={110} w={40} h={44} f={C.wall} />)}</g>)}
    <R x={0} y={310} w={800} h={36} f={C.wall} /><R x={0} y={344} w={800} h={156} f={C.road} />{Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${40 + i * 58} 372h34l-14 116h-38z`} fill={C.white} />)}
    <Person x={90} y={440} top={C.yolk} pose="walk" look={1} skin={1} /><Person x={210} y={452} top={C.blue} long pose="walk" look={1} /><Person x={330} y={436} top={C.red} leg={C.dark} pose="walk" look={1} skin={2} hair={C.ink} /><Person x={450} y={456} top={C.leaf2} leg={C.blue} pose="walk" look={1} skin={3} />
    <path d="M590 398q4-30 40-34l24-42h110l36 40v68H590z" fill={C.orange} /><path d="M664 332h42v32h-62zM716 332h42l28 32h-70z" fill={C.sky} /><circle cx="642" cy="430" r="25" fill={C.ink} /><circle cx="642" cy="430" r="10" fill={C.steel} /><circle cx="764" cy="430" r="25" fill={C.ink} /><circle cx="764" cy="430" r="10" fill={C.steel} /><circle cx="600" cy="392" r="8" fill={C.white} />
    <R x={548} y={130} w={9} h={220} f={C.ink} /><R x={530} y={70} w={44} h={104} f={C.ink} r={8} /><circle cx="552" cy="90" r="12" fill={C.red} /><circle cx="552" cy="122" r="12" fill="#5d5a3a" /><circle cx="552" cy="154" r="12" fill="#2f4a3a" /></> },
  garden: { alt: '정원에서 꽃에 물을 주는 여자와 꽃을 심는 남자', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.sky} /><R x={0} y={270} w={800} h={230} f={C.grass} />
    <R x={460} y={120} w={260} h={170} f={C.wall} /><path d="M436 124L590 30L744 124Z" fill={C.red} /><R x={566} y={200} w={50} h={90} f={C.dark} /><R x={488} y={160} w={52} h={48} f={C.sky} /><R x={644} y={160} w={52} h={48} f={C.sky} />
    {Array.from({ length: 27 }, (_, i) => <path key={i} d={`M${i * 30 + 4} 300v-56l9-12 9 12v56z`} fill={C.white} />)}<R x={0} y={262} w={800} h={8} f={C.white} />
    <R x={200} y={404} w={420} h={46} f={C.dark} r={20} />{Array.from({ length: 6 }, (_, i) => <Flower key={i} x={230 + i * 34} y={424} f={[C.red, C.yolk, C.plum][i % 3]!} />)}
    <Person x={130} y={450} s={1.1} top={C.yolk} leg={C.blue} long look={1} r={[[36, 34], [56, 30]]}><path d="M52 -146h34v34H52z" fill={C.teal} /><path d="M86 -124l26-18 4 6-28 24z" fill={C.teal} /><path d="M56 -146q12-20 26 0" fill="none" stroke={C.teal} strokeWidth="5" /><path d="M116 -134l8 30M122 -136l14 30M112 -130l0 30" stroke={C.sea} strokeWidth="3" strokeLinecap="round" /></Person>
    <Person x={500} y={456} s={1.1} top={C.blue} pose="kneel" skin={1} look={1} l={[[6, 40], [46, 72]]} r={[[36, 36], [64, 70]]} /><Flower x={576} y={432} f={C.red} />
    <path d="M660 376h96l-22 46h-58z" fill={C.leaf2} /><path d="M668 376q40-30 80 0z" fill={C.dark} /><circle cx="680" cy="440" r="18" fill={C.ink} /><circle cx="680" cy="440" r="7" fill={C.steel} /><L p={[[690, 422], [780, 392]]} c={C.wood} w={7} /><L p={[[734, 420], [742, 456]]} c={C.wood} w={7} /></> },
  'clothing-store': { alt: '옷 가게 거울 앞의 손님과 옷을 개는 점원', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.wall} /><R x={0} y={410} w={800} h={90} f={C.floor} />{[160, 400, 640].map((x) => <g key={x}><R x={x - 2} y={0} w={4} h={40} f={C.ink} /><path d={`M${x - 26} 64l14-26h24l14 26z`} fill={C.yolk} /></g>)}
    <R x={300} y={170} w={210} h={7} f={C.steel} /><R x={304} y={170} w={7} h={250} f={C.steel} /><R x={500} y={170} w={7} h={250} f={C.steel} />{[C.red, C.blue, C.leaf, C.plum, C.yolk].map((f, i) => <g key={f}><L p={[[336 + i * 36, 172], [336 + i * 36, 186]]} c={C.ink} w={3} /><Shirt x={336 + i * 36} y={186} f={f} /></g>)}
    <R x={50} y={110} w={120} h={310} f={C.dark} r={6} /><R x={60} y={120} w={100} h={290} f={C.sky} /><path d="M72 220L130 140M80 250L150 154" stroke={C.white} strokeWidth="5" />
    <Person x={230} y={456} s={1.15} top={C.teal} long look={-1} l={[[-24, 22], [-16, 24]]} r={[[24, 22], [16, 24]]}><Shirt x={0} y={-160} f={C.red} /></Person>
    <Person x={630} y={430} s={1.1} top={C.white} skin={1} hair={C.ink} l={[[-26, 46], [-14, 70]]} r={[[26, 46], [14, 70]]} />
    <R x={530} y={352} w={220} h={16} f={C.wood} r={3} /><R x={546} y={368} w={14} h={110} f={C.dark} /><R x={720} y={368} w={14} h={110} f={C.dark} /><R x={600} y={336} w={62} h={16} f={C.blue} r={4} />{[C.red, C.yolk, C.leaf].map((f, i) => <R key={f} x={688} y={338 - i * 14} w={52} h={13} f={f} r={4} />)}</> },
}

export default function Scene({ id }: { id: SceneId }) {
  const { alt, art } = DRAW[id]
  return <svg className="scene" viewBox="0 0 800 500" role="img" aria-label={alt}>{art()}</svg>
}

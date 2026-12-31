import type { ReactNode } from 'react'
import { C, R, L, Person, Tree, type Art } from './SceneKit'

const Dot = ({ x, y, r, f }: { x: number; y: number; r: number; f: string }) => <circle cx={x} cy={y} r={r} fill={f} />
/** 앉거나 무릎 꿇은 사람처럼 오른쪽만 보는 자세를 x축 기준으로 뒤집는다. */
const Flip = ({ x, children }: { x: number; children: ReactNode }) => <g transform={`translate(${2 * x} 0) scale(-1 1)`}>{children}</g>
const Bell = ({ x, y }: { x: number; y: number }) => <g><R x={x - 16} y={y - 4} w={32} h={8} f={C.steel} /><R x={x - 24} y={y - 15} w={12} h={30} f={C.ink} r={3} /><R x={x + 12} y={y - 15} w={12} h={30} f={C.ink} r={3} /></g>
const Box = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => <g><rect x={x} y={y} width={w} height={h} rx="3" fill={C.sand} stroke={C.wood} strokeWidth="3" /><R x={x + w / 2 - 7} y={y} w={14} h={h * 0.4} f={C.wood} /></g>
const Cloud = ({ x, y }: { x: number; y: number }) => <g fill={C.white}><ellipse cx={x} cy={y} rx="46" ry="17" /><circle cx={x - 8} cy={y - 12} r="20" /><circle cx={x + 18} cy={y - 7} r="15" /></g>

export const LIFE = {
  gym: { alt: '체육관에서 러닝머신 위를 걷는 여자와 아령을 들어 올리는 남자', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.wall2} /><R x={0} y={400} w={800} h={100} f={C.road} />{[40, 205, 370].map((x) => <g key={x}><R x={x} y={50} w={150} h={180} f={C.white} /><R x={x + 8} y={58} w={134} h={164} f={C.sky} /></g>)}
    <circle cx="590" cy="80" r="34" fill={C.white} stroke={C.ink} strokeWidth="6" /><L p={[[590, 60], [590, 80], [606, 88]]} c={C.ink} w={4} />
    <R x={130} y={432} w={260} h={24} f={C.ink} r={10} /><R x={146} y={456} w={16} h={16} f={C.steel} /><R x={358} y={456} w={16} h={16} f={C.steel} /><L p={[[370, 434], [340, 290]]} c={C.steel} w={11} />
    <Person x={220} y={432} s={1.1} top={C.red} leg={C.ink} long look={1} pose="walk" l={[[24, 46], [70, 46]]} r={[[30, 42], [64, 44]]} />
    <L p={[[284, 301], [340, 298]]} c={C.ink} w={8} /><g transform="rotate(-12 344 276)"><R x={316} y={262} w={56} h={30} f={C.ink} r={5} /><R x={322} y={267} w={44} h={18} f={C.sea} /></g>
    <Person x={520} y={464} s={1.15} top={C.blue} skin={1} hair={C.ink} l={[[-46, 10], [-50, -34]]} r={[[46, 10], [50, -34]]}><Bell x={-54} y={-198} /><Bell x={54} y={-198} /></Person>
    <R x={626} y={320} w={160} h={10} f={C.ink} /><R x={626} y={390} w={160} h={10} f={C.ink} /><R x={632} y={320} w={8} h={140} f={C.ink} /><R x={772} y={320} w={8} h={140} f={C.ink} />{[666, 736].flatMap((x) => [305, 375].map((y) => <Bell key={`${x}-${y}`} x={x} y={y} />))}
    <Dot x={76} y={424} r={42} f={C.teal} /><path d="M50 404q14-14 34-14" fill="none" stroke={C.white} strokeWidth="4" strokeLinecap="round" /><R x={420} y={426} w={20} h={44} f={C.sea} r={6} /><R x={424} y={416} w={12} h={12} f={C.ink} /></> },
  farm: { alt: '농장에서 채소 바구니를 든 남자와 당근을 뽑는 여자', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.sky} /><R x={0} y={240} w={800} h={260} f={C.grass} /><Cloud x={180} y={70} />
    <path d="M540 280V130L640 60L740 130V280Z" fill={C.red} /><L p={[[532, 134], [640, 58], [748, 134]]} c={C.dark} w={12} /><R x={600} y={180} w={80} h={100} f={C.dark} /><L p={[[604, 184], [676, 276]]} c={C.white} w={5} /><L p={[[676, 184], [604, 276]]} c={C.white} w={5} />
    <g><R x={70} y={214} w={120} h={60} f={C.white} r={22} /><Dot x={110} y={236} r={18} f={C.ink} /><Dot x={160} y={250} r={12} f={C.ink} />{[84, 108, 148, 172].map((x) => <R key={x} x={x} y={266} w={10} h={30} f={C.ink} />)}<R x={178} y={196} w={42} h={42} f={C.white} r={14} /><R x={188} y={222} w={34} h={18} f={C.sand} r={8} /><Dot x={200} y={210} r={3} f={C.ink} /><L p={[[184, 198], [176, 184]]} c={C.dark} w={5} /><L p={[[214, 198], [222, 184]]} c={C.dark} w={5} /></g>
    {[10, 90, 170, 250, 330, 410, 490].map((x) => <R key={x} x={x} y={270} w={10} h={56} f={C.wood} />)}<R x={0} y={282} w={520} h={8} f={C.wood} /><R x={0} y={304} w={520} h={8} f={C.wood} />
    <R x={0} y={420} w={800} h={80} f={C.wood} />{Array.from({ length: 5 }, (_, i) => <g key={i} transform={`translate(${610 + i * 40} 436)`}><L p={[[-10, -20], [0, 0], [10, -20]]} c={C.leaf2} w={6} /><L p={[[0, -24], [0, 0]]} c={C.leaf} w={6} /><Dot x={0} y={3} r={6} f={C.orange} /></g>)}
    <Person x={250} y={456} s={1.15} top={C.blue} leg={C.dark} hat={C.yolk} look={1} l={[[-24, 34], [-28, 60]]} r={[[24, 34], [28, 60]]}>{[[-22, C.red], [-4, C.leaf], [15, C.orange], [28, C.red]].map(([x, f]) => <Dot key={x} x={x as number} y={-108} r={11} f={f as string} />)}<path d="M-40 -106H40L30 -70H-30Z" fill={C.dark} /><L p={[[-32, -94], [32, -94]]} c={C.wood} w={4} /><L p={[[-28, -82], [28, -82]]} c={C.wood} w={4} /><Dot x={-34} y={-104} r={7.5} f="#f0c7a2" /><Dot x={34} y={-104} r={7.5} f="#f0c7a2" /></Person>
    <Person x={500} y={464} s={1.15} top={C.plum} leg={C.blue} long hat={C.red} pose="kneel" skin={1} look={1} l={[[14, 40], [50, 70]]} r={[[30, 40], [56, 62]]}><path d="M54 -48h16l-8 36z" fill={C.orange} /><L p={[[62, -48], [52, -72]]} c={C.leaf2} w={5} /><L p={[[62, -48], [66, -78]]} c={C.leaf} w={5} /><L p={[[62, -48], [80, -68]]} c={C.leaf2} w={5} /><Dot x={60} y={-54} r={7.5} f="#d79f72" /></Person>
    <g><ellipse cx="90" cy="440" rx="26" ry="19" fill={C.white} /><Dot x={112} y={418} r={12} f={C.white} /><path d="M122 416l14 5-14 5z" fill={C.orange} /><Dot x={112} y={405} r={6} f={C.red} /><Dot x={115} y={416} r={2.5} f={C.ink} /><path d="M70 434l-18-20 4 28z" fill={C.white} /><L p={[[84, 458], [84, 474]]} c={C.orange} w={4} /><L p={[[100, 458], [100, 474]]} c={C.orange} w={4} /></g></> },
  'copy-room': { alt: '사무실 복사기의 버튼을 누르는 여자와 상자를 나르는 남자', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.wall} /><R x={0} y={410} w={800} h={90} f={C.floor} />
    {[90, 170].map((y) => <g key={y}>{Array.from({ length: 7 }, (_, i) => <g key={i}><R x={54 + i * 27} y={y - 56} w={23} h={56} f={[C.blue, C.red, C.teal, C.yolk][(i + y) % 4]!} r={2} /><R x={59 + i * 27} y={y - 44} w={13} h={18} f={C.white} /></g>)}<R x={40} y={y} w={220} h={9} f={C.dark} /></g>)}
    <circle cx="520" cy="84" r="34" fill={C.white} stroke={C.ink} strokeWidth="6" /><L p={[[520, 64], [520, 84], [502, 84]]} c={C.ink} w={4} />
    <R x={360} y={310} w={190} h={150} f={C.steel} r={8} /><R x={372} y={372} w={166} h={34} f={C.wall2} r={3} /><R x={372} y={414} w={166} h={34} f={C.wall2} r={3} /><R x={430} y={386} w={50} h={6} f={C.ink} /><R x={430} y={428} w={50} h={6} f={C.ink} />
    <R x={428} y={280} w={122} h={32} f={C.wall2} r={6} /><R x={436} y={266} w={106} h={16} f={C.ink} r={4} /><R x={370} y={292} w={54} h={20} f={C.ink} r={4} /><R x={376} y={296} w={24} h={9} f={C.sea} /><Dot x={412} y={301} r={5} f={C.leaf} /><path d="M548 340l52 8v7l-52-4z" fill={C.white} stroke={C.steel} strokeWidth="2" />
    <Person x={290} y={462} s={1.15} top={C.teal} leg={C.ink} long look={1} l={[[-4, 44], [30, 46]]} r={[[46, 24], [82, 16]]}><g transform="rotate(-10 34 -124)"><R x={20} y={-146} w={32} h={40} f={C.white} />{[-136, -127, -118].map((y) => <R key={y} x={25} y={y} w={22} h={3} f={C.steel} />)}</g><Dot x={26} y={-118} r={7.5} f="#f0c7a2" /></Person>
    <Person x={670} y={462} s={1.1} top={C.blue} skin={2} hair={C.ink} look={-1} l={[[-22, 36], [-30, 58]]} r={[[22, 36], [30, 58]]}><Box x={-38} y={-150} w={76} h={46} /><Dot x={-38} y={-108} r={8} f="#9a6440" /><Dot x={38} y={-108} r={8} f="#9a6440" /></Person>
    <Box x={60} y={404} w={110} h={66} /><Box x={74} y={348} w={84} h={56} /></> },
  playground: { alt: '놀이터에서 그네를 밀어 주는 여자와 그네를 타는 아이, 미끄럼틀을 타는 아이', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.sky} /><R x={0} y={330} w={800} h={170} f={C.sand} /><R x={0} y={300} w={800} h={40} f={C.grass} /><Tree x={430} y={320} s={1.1} /><Cloud x={600} y={80} />
    <L p={[[40, 450], [90, 110], [320, 110], [370, 450]]} c={C.blue} w={11} />
    <L p={[[214, 112], [214, 372]]} c={C.ink} w={3} /><L p={[[262, 112], [262, 372]]} c={C.ink} w={3} /><R x={206} y={368} w={66} h={10} f={C.dark} r={3} />
    <Person x={238} y={368} s={0.75} top={C.yolk} leg={C.blue} pose="sit" look={1} skin={1} l={[[-14, 30], [-28, 20]]} r={[[14, 30], [28, 20]]} />
    <Person x={126} y={466} s={1.1} top={C.red} leg={C.ink} long look={1} l={[[30, 44], [82, 30]]} r={[[36, 42], [76, 28]]} />
    <L p={[[540, 456], [558, 250]]} c={C.steel} w={8} /><L p={[[582, 456], [600, 250]]} c={C.steel} w={8} />{[290, 330, 370, 410].map((y) => <L key={y} p={[[555, y], [592, y]]} c={C.steel} w={6} />)}
    <L p={[[552, 250], [614, 250], [748, 420], [792, 424]]} c={C.red} w={20} /><L p={[[552, 250], [552, 210], [600, 210]]} c={C.red} w={7} /><L p={[[700, 366], [700, 456]]} c={C.steel} w={8} />
    <Person x={652} y={296} s={0.75} top={C.leaf2} leg={C.plum} long pose="sit" look={1} skin={3} l={[[-26, 4], [-34, -34]]} r={[[26, 4], [34, -34]]} />
    <path d="M370 462h36l-6 30h-24z" fill={C.teal} /><path d="M372 462q16-22 32 0" fill="none" stroke={C.ink} strokeWidth="3" /><path d="M424 492q20-40 70 0z" fill={C.wood} /><L p={[[466, 476], [498, 450]]} c={C.red} w={6} /></> },
  picnic: { alt: '공원 돗자리에서 음료를 따라 주는 남자와 컵을 든 여자', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.sky} /><R x={0} y={260} w={800} h={240} f={C.grass} /><Tree x={86} y={340} s={1.35} /><Tree x={720} y={300} s={0.9} />
    <Cloud x={300} y={80} /><Cloud x={560} y={140} />
    <path d="M150 370H650L720 488H80Z" fill={C.red} />{[0, 1, 2, 3].map((i) => <path key={i} d={`M${200 + i * 120} 370h40l${8 + i * 8} 118h-58z`} fill={C.white} />)}
    <g><L p={[[240, 420], [306, 396], [346, 436]]} c={C.blue} w={19} /><ellipse cx="356" cy="442" rx="15" ry="7" fill={C.ink} /></g>
    <Person x={240} y={426} s={1.15} top={C.yolk} long pose="bust" look={1} l={[[-22, 36], [-26, 66]]} r={[[30, 34], [62, 16]]}><path d="M58 -66h20l-4 24h-12z" fill={C.white} stroke={C.ink} strokeWidth="2" /><Dot x={60} y={-52} r={7.5} f="#f0c7a2" /></Person>
    <Flip x={430}><Person x={430} y={452} s={1.15} top={C.teal} leg={C.blue} skin={1} hair={C.ink} pose="kneel" look={1} l={[[-6, 36], [6, 62]]} r={[[36, 30], [68, -2]]} /></Flip>
    <g transform="rotate(-55 338 308)"><R x={322} y={294} w={46} h={24} f={C.leaf2} r={6} /><R x={308} y={300} w={16} h={12} f={C.leaf2} /></g><L p={[[324, 325], [324, 356]]} c={C.orange} w={4} />
    <path d="M550 400q42-70 84 0" fill="none" stroke={C.dark} strokeWidth="8" /><path d="M540 396h104l-14 56h-76z" fill={C.wood} />{[414, 432].map((y) => <L key={y} p={[[550, y], [634, y]]} c={C.dark} w={3} />)}
    <ellipse cx="508" cy="460" rx="50" ry="13" fill={C.white} stroke={C.steel} strokeWidth="2" />{[482, 516].map((x) => <g key={x}><path d={`M${x - 18} 458l22-26 16 26z`} fill={C.sand} stroke={C.wood} strokeWidth="3" /></g>)}<Dot x={176} y={466} r={14} f={C.orange} /><Dot x={202} y={470} r={14} f={C.yolk} /></> },
  'moving-day': { alt: '이삿날 상자를 들고 트럭으로 가는 남자와 상자에 테이프를 붙이는 여자', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.sky} /><R x={0} y={390} w={800} h={110} f={C.road} />
    <R x={20} y={120} w={230} h={270} f={C.sand} /><path d="M4 124L135 40L266 124Z" fill={C.red} /><R x={170} y={230} w={66} h={160} f={C.dark} /><R x={48} y={180} w={64} h={70} f={C.sky} />
    <R x={520} y={140} w={190} h={260} f={C.steel} r={6} /><R x={532} y={152} w={166} h={236} f={C.ink} /><Box x={618} y={308} w={78} h={78} /><Box x={626} y={240} w={66} h={66} /><Box x={556} y={336} w={60} h={50} />
    <path d="M710 230h50l34 74v96h-84z" fill={C.blue} /><path d="M720 244h32l24 56h-56z" fill={C.sky} /><Dot x={574} y={420} r={30} f={C.ink} /><Dot x={574} y={420} r={11} f={C.steel} /><Dot x={746} y={420} r={30} f={C.ink} /><Dot x={746} y={420} r={11} f={C.steel} /><L p={[[528, 398], [446, 466]]} c={C.steel} w={14} />
    <R x={252} y={300} w={150} h={66} f={C.teal} r={16} /><R x={244} y={346} w={166} h={48} f={C.teal} r={10} /><R x={252} y={394} w={10} h={14} f={C.dark} /><R x={392} y={394} w={10} h={14} f={C.dark} />
    <Person x={420} y={466} s={1.15} top={C.orange} leg={C.blue} pose="walk" skin={1} hair={C.ink} look={1} l={[[8, 40], [34, 52]]} r={[[20, 44], [52, 52]]}><Box x={22} y={-158} w={66} h={52} /><Dot x={30} y={-112} r={8} f="#d79f72" /><Dot x={58} y={-112} r={8} f="#d79f72" /></Person>
    <Person x={116} y={466} s={1.15} top={C.plum} leg={C.ink} long pose="kneel" look={1} l={[[14, 36], [46, 48]]} r={[[34, 34], [66, 46]]} />
    <Box x={158} y={404} w={84} h={66} /><L p={[[166, 405], [228, 405]]} c={C.yolk} w={6} /><circle cx="194" cy="402" r="11" fill="none" stroke={C.yolk} strokeWidth="6" />
    <L p={[[296, 470], [296, 420]]} c={C.ink} w={5} /><path d="M270 426l12-36h28l12 36z" fill={C.yolk} /><R x={278} y={468} w={36} h={7} f={C.ink} /></> },
  painting: { alt: '롤러로 벽을 칠하는 여자와 사다리에서 붓질하는 남자', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.wall} /><R x={0} y={420} w={800} h={80} f={C.floor} /><path d="M300 56H380V40H450V62H720V250H640V300H470V330H320V240H300Z" fill={C.yolk} />
    <R x={40} y={60} w={150} h={150} f={C.white} /><R x={50} y={70} w={130} h={130} f={C.sky} /><R x={112} y={70} w={7} h={130} f={C.white} />
    <path d="M20 450q4-100 30-110q60-20 116 0q26 10 34 110z" fill={C.white} stroke={C.steel} strokeWidth="3" /><L p={[[60, 372], [48, 446]]} c={C.steel} w={3} /><L p={[[150, 366], [166, 446]]} c={C.steel} w={3} />
    <L p={[[566, 470], [600, 252]]} c={C.wood} w={11} /><L p={[[666, 470], [632, 252]]} c={C.wood} w={11} />{[300, 360, 420].map((y) => <L key={y} p={[[588 - (y - 300) * 0.16, y], [644 + (y - 300) * 0.16, y]]} c={C.wood} w={8} />)}<R x={582} y={244} w={68} h={12} f={C.dark} />
    <Person x={610} y={362} s={1.05} top={C.blue} leg={C.dark} skin={2} hair={C.ink} look={1} l={[[-24, 40], [-8, 60]]} r={[[36, 2], [62, -34]]}><L p={[[66, -198], [76, -214]]} c={C.wood} w={8} /><g transform="rotate(34 82 -222)"><R x={71} y={-232} w={22} h={10} f={C.steel} /><rect x="71" y="-245" width="22" height="14" rx="2" fill={C.yolk} stroke={C.ink} strokeWidth="2.5" /></g><Dot x={66} y={-198} r={7.5} f="#9a6440" /></Person>
    <L p={[[266, 320], [380, 146]]} c={C.steel} w={8} /><R x={344} y={126} w={78} h={28} f={C.orange} r={12} /><L p={[[344, 140], [334, 140], [334, 166], [372, 166]]} c={C.ink} w={5} />
    <Person x={220} y={462} s={1.15} top={C.teal} leg={C.blue} long look={1} l={[[6, 44], [51, 28]]} r={[[32, 16], [66, 0]]} />
    <R x={300} y={442} w={56} h={42} f={C.steel} r={4} /><R x={300} y={452} w={56} h={14} f={C.yolk} /><path d="M300 444q28-28 56 0" fill="none" stroke={C.ink} strokeWidth="3" /><path d="M404 460h106l-10 24h-86z" fill={C.ink} /><R x={414} y={462} w={86} h={9} f={C.yolk} /><R x={712} y={440} w={50} h={40} f={C.steel} r={4} /><R x={712} y={450} w={50} h={12} f={C.red} /></> },
  restaurant: { alt: '식당에서 마주 앉은 두 손님에게 음식을 내오는 종업원', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.sand} /><R x={0} y={400} w={800} h={100} f={C.dark} />
    <R x={50} y={60} w={160} h={190} f={C.white} /><R x={60} y={70} w={140} h={170} f={C.sky} /><R x={126} y={70} w={8} h={170} f={C.white} /><R x={590} y={90} w={130} h={96} f={C.wood} /><R x={600} y={100} w={110} h={76} f={C.sea} /><path d="M600 176l40-48 30 30 18-20 22 38z" fill={C.leaf} />
    {[290, 510].map((x) => <g key={x}><L p={[[x, 0], [x, 80]]} c={C.ink} w={3} /><path d={`M${x - 30} 108l16-30h28l16 30z`} fill={C.red} /></g>)}
    <Person x={400} y={438} s={1.15} top={C.white} apron={C.ink} hair={C.ink} skin={1} look={1} l={[[-18, 36], [-14, 60]]} r={[[30, 42], [56, 36]]}><ellipse cx="68" cy="-136" rx="32" ry="8" fill={C.white} stroke={C.steel} strokeWidth="2" /><path d="M48 -138q20-30 40 0z" fill={C.orange} /><Dot x={76} y={-146} r={6} f={C.leaf} /><Dot x={60} y={-128} r={7.5} f="#d79f72" /></Person>
    {[225, 575].map((x) => <g key={x}><R x={x - 6} y={290} w={12} h={180} f={C.wood} r={4} /></g>)}<R x={222} y={392} w={74} h={12} f={C.wood} /><R x={504} y={392} w={74} h={12} f={C.wood} /><R x={282} y={404} w={10} h={66} f={C.wood} /><R x={508} y={404} w={10} h={66} f={C.wood} />
    <Person x={256} y={388} s={1.2} top={C.teal} long pose="sit" look={1} l={[[-6, 40], [30, 34]]} r={[[20, 40], [46, 30]]} />
    <Flip x={544}><Person x={544} y={388} s={1.2} top={C.blue} skin={3} pose="sit" look={1} l={[[-6, 40], [30, 34]]} r={[[20, 40], [46, 30]]} /></Flip>
    <R x={312} y={338} w={176} h={14} f={C.white} r={3} /><path d="M318 352h164l10 64H308z" fill={C.red} /><R x={394} y={416} w={12} h={54} f={C.ink} /><R x={364} y={466} w={72} h={8} f={C.ink} />
    {[342, 458].map((x) => <ellipse key={x} cx={x} cy={337} rx="24" ry="5" fill={C.white} stroke={C.steel} strokeWidth="2" />)}
    {[371, 429].map((x) => <g key={x}><path d={`M${x - 8} 312h16q0 16-8 16t-8-16z`} fill={C.sea} /><L p={[[x, 328], [x, 337]]} c={C.sea} w={2} /></g>)}
    <path d="M706 420h48l-8 54h-32z" fill={C.wood} /><ellipse cx="716" cy="390" rx="14" ry="36" fill={C.leaf} /><ellipse cx="744" cy="396" rx="14" ry="34" fill={C.leaf2} /></> },
  camping: { alt: '텐트 앞 모닥불에 마시멜로를 굽는 남자와 장작을 안고 오는 여자', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.sky} /><path d="M0 300L170 110L300 260L460 90L640 290L720 210L800 290V340H0Z" fill={C.steel} /><R x={0} y={310} w={800} h={190} f={C.grass} /><Dot x={710} y={70} r={32} f={C.yolk} /><Tree x={760} y={350} s={1.1} /><Tree x={320} y={320} s={0.7} />
    <path d="M20 430L150 200L280 430Z" fill={C.orange} /><path d="M100 430L150 270L200 430Z" fill={C.dark} /><L p={[[150, 200], [150, 270]]} c={C.ink} w={4} />
    <R x={214} y={426} w={120} h={32} f={C.dark} r={16} /><ellipse cx="326" cy="442" rx="9" ry="14" fill={C.sand} />
    <Person x={274} y={422} s={1.1} top={C.blue} leg={C.ink} pose="sit" skin={1} look={1} l={[[0, 36], [34, 36]]} r={[[26, 36], [52, 32]]} />
    <L p={[[322, 378], [444, 394]]} c={C.wood} w={4} /><R x={440} y={384} w={20} h={18} f={C.white} r={5} />
    {[0, 1, 2, 3, 4, 5].map((i) => <ellipse key={i} cx={412 + i * 22} cy={472 - (i % 2) * 4} rx="14" ry="9" fill={C.road} />)}<L p={[[420, 458], [494, 472]]} c={C.dark} w={10} /><L p={[[494, 458], [420, 472]]} c={C.dark} w={10} />
    <path d="M424 458q-6-32 16-48q0 18 10 22q4-22 20-34q-4 24 12 38q14 16 0 26q-24 14-58-4z" fill={C.orange} /><path d="M442 462q-4-20 14-32q4 16 16 22q4 12-10 14z" fill={C.yolk} />
    <Person x={600} y={468} s={1.15} top={C.red} leg={C.blue} long pose="walk" look={-1} l={[[-30, 40], [-46, 44]]} r={[[-4, 52], [-34, 56]]}>{[[-124, -8], [-112, 4], [-136, 2]].map(([y, d]) => <g key={y}><L p={[[-66 + d!, y!], [4 + d!, y! - 8]]} c={C.wood} w={11} /><Dot x={-66 + d!} y={y!} r={5.5} f={C.sand} /></g>)}<Dot x={-48} y={-104} r={8} f="#f0c7a2" /><Dot x={-34} y={-106} r={8} f="#f0c7a2" /></Person>
    <R x={692} y={412} w={50} h={60} f={C.teal} r={16} /><R x={702} y={440} w={30} h={22} f={C.leaf2} r={5} /><R x={354} y={450} w={30} h={8} f={C.ink} /><R x={357} y={424} w={24} h={26} f={C.yolk} r={4} /><path d="M353 424l16-14 16 14z" fill={C.ink} /></> },
  'snow-day': { alt: '눈 오는 날 삽으로 눈을 치우는 여자와 눈사람을 만드는 아이', art: () => <>
    <R x={0} y={0} w={800} h={500} f={C.steel} /><R x={0} y={350} w={800} h={150} f={C.white} />
    <R x={40} y={170} w={220} h={190} f={C.wood} /><path d="M18 178L150 80L282 178Z" fill={C.dark} /><L p={[[18, 176], [150, 78], [282, 176]]} c={C.white} w={20} /><R x={70} y={220} w={60} h={56} f={C.yolk} /><R x={170} y={250} w={56} h={106} f={C.red} />
    <path d="M330 350q0-40 36-42l24-40h90l30 40q36 2 36 42z" fill={C.blue} /><path d="M396 278h34v30h-52zM440 278h34l22 30h-56z" fill={C.sky} /><Dot x={376} y={352} r={21} f={C.ink} /><Dot x={500} y={352} r={21} f={C.ink} /><path d="M378 270q14-22 56-16q42-10 50 16q-20 8-52 2q-30 8-54-2z" fill={C.white} />
    <Person x={220} y={462} s={1.15} top={C.red} leg={C.ink} long hat={C.teal} look={1} l={[[2, 40], [30, 46]]} r={[[20, 52], [44, 72]]} />
    <L p={[[242, 318], [364, 446]]} c={C.wood} w={9} /><Dot x={250} y={327} r={8} f="#f0c7a2" /><Dot x={275} y={353} r={8} f="#f0c7a2" /><path d="M346 448l34-24 38 40h-52z" fill={C.ink} /><path d="M372 466q16-34 40-18q28-6 42 26h-86z" fill={C.white} stroke={C.steel} strokeWidth="3" />
    <g fill={C.white} stroke={C.steel} strokeWidth="3"><circle cx="670" cy="426" r="52" /><circle cx="670" cy="348" r="36" /><circle cx="670" cy="290" r="28" /></g><Dot x={661} y={283} r={3.5} f={C.ink} /><Dot x={680} y={283} r={3.5} f={C.ink} /><path d="M668 292l-30 6 30 6z" fill={C.orange} />{[336, 356].map((y) => <Dot key={y} x={670} y={y} r={4.5} f={C.ink} />)}<R x={646} y={260} w={48} h={8} f={C.ink} /><R x={654} y={236} w={32} h={26} f={C.ink} /><L p={[[702, 344], [748, 316]]} c={C.dark} w={5} />
    <Person x={570} y={466} s={0.85} top={C.yolk} leg={C.blue} hat={C.red} skin={1} look={1} l={[[14, 24], [44, 4]]} r={[[36, 8], [66, -16]]} />
    <R x={638} y={310} w={62} h={13} f={C.teal} r={6} />
    {Array.from({ length: 44 }, (_, i) => [(i * 137) % 800, (i * 89) % 330] as const).filter(([x, y]) => !(y > 180 && ((x > 180 && x < 270) || (x > 540 && x < 710)))).map(([x, y], i) => <Dot key={`${x}-${y}`} x={x} y={y} r={3 + (i % 2)} f={C.white} />)}</> },
} satisfies Record<string, Art>

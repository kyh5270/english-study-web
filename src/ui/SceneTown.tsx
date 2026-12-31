import type { ReactNode } from 'react'
import { C, SKIN, R, L, Person, Tree, Case, Flower, type Art } from './SceneKit'

const Bg = ({ wall, floor, at = 400 }: { wall: string; floor: string; at?: number }) => <><R x={0} y={0} w={800} h={500} f={wall} /><R x={0} y={at} w={800} h={500 - at} f={floor} /></>
/** 세로축 x를 기준으로 좌우를 뒤집는다. */
const Flip = ({ x, children }: { x: number; children: ReactNode }) => <g transform={`translate(${x * 2} 0) scale(-1 1)`}>{children}</g>
const Dot = ({ x, y, r, f }: { x: number; y: number; r: number; f: string }) => <circle cx={x} cy={y} r={r} fill={f} />
const Spines = ({ x, y, n }: { x: number; y: number; n: number }) => <>{Array.from({ length: n }, (_, i) => <R key={i} x={x + i * 14} y={y - 50 + (i * 7) % 13} w={12} h={50 - (i * 7) % 13} f={[C.red, C.blue, C.yolk, C.teal, C.plum, C.white][(i * 5) % 6]!} />)}</>
const Book = ({ x, y }: { x: number; y: number }) => <path d={`M${x - 26} ${y - 10}L${x} ${y - 2}L${x + 26} ${y - 10}V${y + 14}L${x} ${y + 22}L${x - 26} ${y + 14}ZM${x} ${y - 2}V${y + 22}`} fill={C.white} stroke={C.ink} strokeWidth="2.5" />
const Wheel = ({ x, y }: { x: number; y: number }) => <g fill="none" stroke={C.ink}><circle cx={x} cy={y} r="46" strokeWidth="8" /><path d={`M${x - 42} ${y}H${x + 42}M${x} ${y - 42}V${y + 42}M${x - 30} ${y - 30}L${x + 30} ${y + 30}M${x - 30} ${y + 30}L${x + 30} ${y - 30}`} stroke={C.steel} strokeWidth="2" /></g>

export const TOWN = {
  'hair-salon': { alt: '미용실에서 의자에 앉은 손님의 머리를 자르는 미용사와 소파에서 기다리는 사람', art: () => <>
    <Bg wall={C.wall} floor={C.floor} /><R x={70} y={70} w={170} h={240} f={C.wood} r={80} /><R x={82} y={82} w={146} h={216} f={C.sky} r={70} /><L p={[[108, 190], [160, 120]]} c={C.white} w={6} />
    <R x={50} y={318} w={200} h={14} f={C.dark} /><R x={64} y={332} w={12} h={100} f={C.dark} /><R x={224} y={332} w={12} h={100} f={C.dark} />{[C.teal, C.plum, C.yolk].map((f, i) => <g key={f}><R x={72 + i * 28} y={280} w={18} h={38} f={f} r={5} /><R x={77 + i * 28} y={270} w={8} h={12} f={C.ink} /></g>)}<R x={196} y={294} w={14} h={24} f={C.ink} r={4} /><path d="M156 278L190 274V298L156 294Z" fill={C.red} /><Dot x={202} y={286} r={17} f={C.red} /><R x={152} y={276} w={8} h={20} f={C.ink} r={2} /><Dot x={202} y={286} r={6} f={C.ink} />
    <R x={348} y={250} w={20} h={112} f={C.ink} r={8} /><R x={292} y={356} w={80} h={18} f={C.ink} r={6} /><R x={325} y={374} w={14} h={58} f={C.steel} /><R x={296} y={430} w={72} h={10} f={C.steel} r={4} /><L p={[[268, 420], [306, 420], [330, 400]]} c={C.steel} w={6} />
    <Flip x={325}><Person x={325} y={356} top={C.plum} leg={C.blue} hair={C.dark} long pose="sit" look={1}><path d="M-12 -74H12L44 8Q0 22 -44 8Z" fill={C.white} stroke={C.steel} strokeWidth="2" /></Person></Flip>
    <Person x={430} y={450} s={1.1} top={C.teal} apron={C.ink} hair={C.ink} skin={1} look={-1} l={[[-44, 12], [-76, -30]]} r={[[-30, 30], [-76, -12]]} />
    <g fill="none" stroke={C.ink} strokeWidth="4" strokeLinecap="round"><path d="M342 234L318 218M344 226L316 232" /><circle cx="352" cy="240" r="6" /><circle cx="355" cy="224" r="6" /></g><path d="M336 250h30v6h-30zM338 256v9M344 256v9M350 256v9M356 256v9M362 256v9" stroke={C.ink} strokeWidth="3" fill={C.ink} />
    {[280, 300, 372, 392, 318].map((x, i) => <path key={x} d={`M${x} ${462 + (i % 3) * 8}q8 -8 16 0`} fill="none" stroke={C.dark} strokeWidth="3" />)}
    <R x={570} y={300} w={200} h={80} f={C.blue} r={16} /><R x={560} y={372} w={220} h={36} f={C.blue} r={10} /><R x={576} y={408} w={12} h={30} f={C.ink} /><R x={750} y={408} w={12} h={30} f={C.ink} />
    <Flip x={680}><Person x={680} y={376} top={C.yolk} leg={C.ink} skin={2} hair={C.ink} pose="sit" l={[[6, 44], [32, 46]]} r={[[30, 40], [36, 30]]}><Book x={40} y={-36} /></Person></Flip></> },
  laundromat: { alt: '빨래방에서 세탁기에 옷을 넣는 남자와 빨래 바구니를 든 여자', art: () => <>
    <Bg wall={C.wall2} floor={C.wall} at={420} /><circle cx="520" cy="110" r="38" fill={C.white} stroke={C.ink} strokeWidth="6" /><L p={[[520, 86], [520, 110], [540, 118]]} c={C.ink} w={4} />
    {[60, 190, 320, 450].map((x, i) => <g key={x}><R x={x} y={250} w={122} h={180} f={C.white} r={8} /><R x={x} y={250} w={122} h={34} f={C.steel} r={8} /><Dot x={x + 22} y={267} r={8} f={C.ink} /><R x={x + 60} y={260} w={46} h={14} f={C.sky} /><circle cx={x + 61} cy={356} r="46" fill={i === 2 ? C.ink : C.sky} stroke={C.steel} strokeWidth="10" />{i !== 2 && <path d={`M${x + 26} 368q18-30 36-6t36-8q-6 36-36 38t-36-24z`} fill={[C.red, C.blue, C.teal, C.plum][i]} />}</g>)}
    <ellipse cx="448" cy="356" rx="16" ry="50" fill={C.sky} stroke={C.steel} strokeWidth="9" />
    <R x={86} y={196} w={34} h={54} f={C.orange} r={8} /><R x={94} y={184} w={18} h={14} f={C.blue} /><R x={94} y={214} w={18} h={20} f={C.white} /><R x={134} y={218} w={42} h={32} f={C.teal} r={4} />
    <Person x={285} y={470} s={1.1} top={C.teal} leg={C.blue} skin={1} pose="kneel" look={1} l={[[30, 36], [72, 30]]} r={[[36, 34], [74, 16]]} />
    <path d="M352 354q22-24 40-6 12 20-6 34l-14 24-14-20q-20-10-6-32z" fill={C.red} />
    <path d="M160 462h70l-8 32h-54z" fill={C.yolk} /><path d="M164 462q14-22 32-6 18-14 30 6z" fill={C.plum} />
    <Person x={660} y={472} s={1.1} top={C.yolk} leg={C.ink} long look={-1} l={[[-30, 34], [-34, 58]]} r={[[30, 34], [34, 58]]} />
    <path d="M604 368q10-30 40-16 16-26 40-4 26-14 34 20z" fill={C.blue} /><path d="M606 366h108l-14 52h-80z" fill={C.wood} />{[628, 652, 676].map((x) => <R key={x} x={x} y={378} w={8} h={28} f={C.dark} r={3} />)}<Dot x={616} y={364} r={8} f={SKIN[0]} /><Dot x={704} y={364} r={8} f={SKIN[0]} /></> },
  platform: { alt: '기차 승강장의 열린 문 앞에서 여행 가방을 끌며 걷는 여자와 벤치에서 신문을 읽는 남자', art: () => <>
    <Bg wall={C.sky} floor={C.wall} at={370} /><R x={0} y={90} w={520} h={262} f={C.white} r={26} /><R x={0} y={270} w={520} h={34} f={C.red} /><R x={0} y={340} w={520} h={30} f={C.ink} />{[30, 130, 420].map((x) => <R key={x} x={x} y={140} w={76} h={100} f={C.blue} r={8} />)}<R x={246} y={130} w={146} h={222} f={C.ink} /><R x={226} y={130} w={24} h={222} f={C.steel} /><R x={388} y={130} w={24} h={222} f={C.steel} />
    <R x={0} y={384} w={800} h={12} f={C.yolk} />
    <R x={530} y={0} w={270} h={28} f={C.ink} /><L p={[[570, 28], [570, 66]]} c={C.ink} w={5} /><circle cx="570" cy="100" r="34" fill={C.white} stroke={C.ink} strokeWidth="6" /><L p={[[570, 78], [570, 100], [586, 108]]} c={C.ink} w={4} />
    <R x={646} y={60} w={130} h={56} f={C.blue} r={6} /><L p={[[664, 88], [754, 88]]} c={C.white} w={8} /><L p={[[736, 74], [754, 88], [736, 102]]} c={C.white} w={8} />
    <Case x={226} y={468} f={C.teal} /><Person x={320} y={464} s={1.1} top={C.plum} leg={C.ink} long pose="walk" look={1} l={[[-28, 48], [-56, 80]]} r={[[24, 34], [30, 60]]} />
    <R x={560} y={318} w={210} h={14} f={C.wood} /><R x={560} y={342} w={210} h={14} f={C.wood} /><R x={556} y={402} w={220} h={14} f={C.wood} /><R x={576} y={416} w={10} h={42} f={C.ink} /><R x={746} y={416} w={10} h={42} f={C.ink} />
    <Flip x={660}><Person x={660} y={400} top={C.leaf2} leg={C.blue} skin={1} hair={C.ink} pose="sit" look={1} l={[[2, 44], [34, 30]]} r={[[30, 40], [46, 30]]}><R x={28} y={-70} w={44} h={52} f={C.white} />{[-60, -50, -40, -30].map((y) => <R key={y} x={34} y={y} w={32} h={4} f={C.steel} />)}<Dot x={30} y={-42} r={7.5} f={SKIN[1]} /><Dot x={70} y={-42} r={7.5} f={SKIN[1]} /></Person></Flip></> },
  museum: { alt: '미술관에서 큰 그림을 가리키며 설명하는 안내원과 뒤돌아 듣는 관람객 두 명', art: () => <>
    <Bg wall={C.wall} floor={C.wood} />
    <R x={210} y={50} w={350} h={236} f={C.dark} /><R x={224} y={64} w={322} h={208} f={C.sky} /><Dot x={486} y={112} r={24} f={C.yolk} /><path d="M224 232L300 130L372 232Z" fill={C.plum} /><path d="M310 232L410 116L516 232Z" fill={C.blue} /><R x={224} y={222} w={322} h={50} f={C.grass} />
    <R x={36} y={90} w={96} h={120} f={C.yolk} /><R x={46} y={100} w={76} h={100} f={C.white} /><Dot x={84} y={140} r={22} f={C.red} /><R x={66} y={164} w={36} h={36} f={C.teal} />
    <R x={668} y={300} w={90} h={130} f={C.white} /><path d="M696 300q-30-40 2-66v-16h30v16q32 26 2 66z" fill={C.orange} /><R x={692} y={212} w={42} h={8} f={C.orange} /><R x={664} y={180} w={98} h={120} f="none" r={4} /><L p={[[666, 300], [666, 184], [760, 184], [760, 300]]} c={C.steel} w={4} />
    <Person x={160} y={432} s={1.1} top={C.blue} leg={C.ink} long look={1} r={[[34, 0], [78, -22]]}><R x={-4} y={-140} w={12} h={16} f={C.white} /></Person>
    {[180, 340, 500, 640].map((x) => <g key={x}><R x={x - 3} y={404} w={7} h={54} f={C.yolk} /><Dot x={x} y={402} r={8} f={C.yolk} /><R x={x - 16} y={456} w={32} h={7} f={C.ink} /></g>)}<path d="M180 408Q260 440 340 408Q420 440 500 408Q570 440 640 408" fill="none" stroke={C.red} strokeWidth="7" />
    <Person x={360} y={494} s={1.1} top={C.red} leg={C.ink} skin={1} hair={C.ink} back /><Person x={480} y={494} s={0.95} top={C.yolk} leg={C.blue} long back /></> },
  'bike-shop': { alt: '자전거 수리점에서 공구로 바퀴를 고치는 정비사와 헬멧을 든 손님', art: () => <>
    <Bg wall={C.wall2} floor={C.steel} at={420} /><R x={40} y={50} w={290} h={150} f={C.sand} r={6} /><L p={[[70, 80], [70, 160]]} c={C.ink} w={9} /><circle cx="70" cy="76" r="13" fill="none" stroke={C.ink} strokeWidth="7" /><L p={[[120, 80], [120, 166]]} c={C.red} w={11} /><R x={102} y={76} w={38} h={18} f={C.ink} /><L p={[[168, 76], [168, 120]]} c={C.steel} w={5} /><R x={160} y={120} w={16} h={46} f={C.yolk} r={5} /><path d="M208 80L236 160M236 80L208 160" stroke={C.blue} strokeWidth="8" strokeLinecap="round" /><circle cx="290" cy="120" r="24" fill="none" stroke={C.teal} strokeWidth="8" />
    <L p={[[420, 0], [420, 62]]} c={C.ink} w={4} /><circle cx="420" cy="112" r="50" fill="none" stroke={C.ink} strokeWidth="11" /><L p={[[540, 0], [540, 62]]} c={C.ink} w={4} /><circle cx="540" cy="112" r="50" fill="none" stroke={C.ink} strokeWidth="11" />
    <Wheel x={350} y={412} /><Wheel x={516} y={412} />
    <L p={[[350, 412], [396, 342], [486, 342], [430, 412], [350, 412]]} c={C.red} w={9} /><L p={[[386, 324], [430, 412]]} c={C.red} w={9} /><L p={[[516, 412], [478, 318], [456, 312]]} c={C.red} w={9} /><L p={[[368, 322], [402, 322]]} c={C.ink} w={10} /><Dot x={430} y={412} r={14} f={C.ink} />
    <Person x={256} y={466} s={1.1} top={C.blue} leg={C.ink} apron={C.dark} hat={C.teal} skin={1} pose="kneel" look={1} l={[[36, 30], [72, 62]]} r={[[34, 30], [56, 50]]} />
    <L p={[[320, 394], [350, 412]]} c={C.ink} w={7} /><circle cx="350" cy="412" r="9" fill="none" stroke={C.ink} strokeWidth="6" />
    <R x={112} y={434} w={76} h={36} f={C.red} r={4} /><L p={[[134, 434], [134, 422], [166, 422], [166, 434]]} c={C.ink} w={5} />
    <Person x={670} y={468} s={1.1} top={C.yolk} leg={C.blue} long look={-1} l={[[-30, 36], [-28, 46]]} r={[[30, 36], [28, 46]]} />
    <path d="M636 342q4-40 36-40 34 2 36 40z" fill={C.teal} /><path d="M650 316l-6 24M672 308v32M694 316l6 24" stroke={C.white} strokeWidth="5" /><Dot x={638} y={340} r={8} f={SKIN[0]} /><Dot x={706} y={340} r={8} f={SKIN[0]} /></> },
  harbor: { alt: '항구에서 밧줄을 당기는 남자와 생선 상자를 나르는 남자', art: () => <>
    <Bg wall={C.sky} floor={C.sea} at={200} />
    <R x={672} y={76} w={44} h={126} f={C.white} /><R x={672} y={120} w={44} h={30} f={C.red} /><R x={678} y={52} w={32} h={26} f={C.yolk} /><path d="M668 52L694 30L720 52Z" fill={C.red} /><path d="M620 200q70-34 150 0z" fill={C.leaf2} />
    {[[330, 100], [420, 66], [520, 120]].map(([x, y]) => <path key={x} d={`M${x! - 24} ${y}q12-14 24 0q12-14 24 0`} fill="none" stroke={C.ink} strokeWidth="4" strokeLinecap="round" />)}
    <path d="M30 260H330L300 330H66Z" fill={C.red} /><R x={40} y={248} w={300} h={14} f={C.white} /><R x={90} y={180} w={110} h={68} f={C.white} /><R x={104} y={194} w={34} h={28} f={C.blue} /><R x={152} y={194} w={34} h={28} f={C.blue} /><L p={[[246, 248], [246, 80]]} c={C.dark} w={8} /><path d="M250 84l60 20-60 22z" fill={C.yolk} />
    <path d="M430 236H560L544 272H450Z" fill={C.blue} /><L p={[[494, 236], [494, 140]]} c={C.dark} w={6} /><path d="M490 146v80h-50z" fill={C.white} />
    <R x={0} y={384} w={800} h={116} f={C.wood} />{[80, 200, 320, 440, 560, 680].map((x) => <R key={x} x={x} y={384} w={4} h={116} f={C.dark} />)}<R x={0} y={384} w={800} h={10} f={C.dark} />
    <R x={318} y={356} w={26} h={46} f={C.ink} r={6} /><R x={312} y={350} w={38} h={12} f={C.ink} r={5} />
    <Person x={420} y={468} s={1.1} top={C.yolk} leg={C.ink} vest hat={C.blue} skin={1} look={-1} l={[[-34, 34], [-58, 50]]} r={[[-20, 46], [-34, 54]]} />
    <L p={[[392, 348], [352, 343], [296, 292]]} c={C.sand} w={7} />
    <Person x={630} y={478} s={1.1} top={C.teal} leg={C.blue} apron={C.white} skin={2} hair={C.ink} pose="walk" look={1} l={[[-10, 46], [2, 56]]} r={[[36, 36], [46, 56]]} />
    {[640, 662, 684].map((x) => <g key={x}><ellipse cx={x} cy={354} rx="16" ry="8" fill={C.steel} /><path d={`M${x + 12} 354l12-9v18z`} fill={C.steel} /><Dot x={x - 8} y={352} r={2} f={C.ink} /></g>)}<R x={620} y={356} w={96} h={38} f={C.white} r={4} /><R x={620} y={370} w={96} h={6} f={C.blue} /><Dot x={626} y={390} r={8.5} f={SKIN[2]} /><Dot x={690} y={390} r={8.5} f={SKIN[2]} /></> },
  'flower-shop': { alt: '꽃집에서 꽃다발에 리본을 묶는 점원과 꽃을 고르는 손님', art: () => <>
    <Bg wall={C.sand} floor={C.floor} /><R x={470} y={50} w={290} h={200} f={C.white} /><R x={482} y={62} w={266} h={176} f={C.sky} /><R x={611} y={62} w={8} h={176} f={C.white} />
    {[110, 250, 390].map((x) => <g key={x}><L p={[[x, 0], [x, 70]]} c={C.ink} w={3} /><path d={`M${x - 30} 70h60l-12 34h-36z`} fill={C.orange} /><path d={`M${x - 24} 74q-22 16-12 56M${x + 20} 74q26 12 14 46M${x} 72q8 26-6 48`} fill="none" stroke={C.leaf} strokeWidth="7" strokeLinecap="round" /></g>)}
    {[[500, 340], [580, 340], [660, 340], [740, 340], [540, 440], [640, 440], [740, 440]].map(([x, y], i) => <g key={i}>{[-20, 0, 20].map((d, j) => <Flower key={d} x={x! + d} y={y! - 40 - (j % 2) * 14} f={[C.red, C.yolk, C.plum, C.white][i % 4]!} />)}<path d={`M${x! - 34} ${y! - 48}h68l-10 52h-48z`} fill={i % 2 ? C.steel : C.teal} /></g>)}<R x={466} y={344} w={320} h={10} f={C.dark} />
    <Person x={200} y={430} s={1.15} top={C.white} apron={C.leaf2} long skin={1} look={1} l={[[-4, 44], [36, 52]]} r={[[30, 36], [52, 40]]} />
    <path d="M230 330L322 250L350 314Z" fill={C.wall2} stroke={C.steel} strokeWidth="3" />{[[318, 254, C.red], [338, 268, C.yolk], [346, 290, C.red], [356, 310, C.plum], [334, 248, C.plum]].map(([x, y, f], i) => <g key={i}><Dot x={x as number} y={y as number} r={13} f={f as string} /><Dot x={x as number} y={y as number} r={4} f={C.white} /></g>)}<path d="M266 312l-18-14v28zM266 312l20-12-4 28zM266 312l-6 30M266 312l12 26" stroke={C.red} strokeWidth="5" fill={C.red} />
    <R x={60} y={340} w={330} h={16} f={C.wood} /><R x={76} y={356} w={14} h={120} f={C.dark} /><R x={360} y={356} w={14} h={120} f={C.dark} /><path d="M96 340l16-26M112 340L96 314" stroke={C.ink} strokeWidth="4" /><circle cx="94" cy="310" r="6" fill="none" stroke={C.ink} strokeWidth="3" /><circle cx="114" cy="310" r="6" fill="none" stroke={C.ink} strokeWidth="3" />
    <Person x={430} y={478} top={C.blue} leg={C.ink} hair={C.ink} skin={2} look={1} r={[[36, 20], [62, 0]]} /></> },
  'street-music': { alt: '거리에서 기타를 치는 남자와 구경하는 세 사람', art: () => <>
    <Bg wall={C.sky} floor={C.wall} at={380} />{[[0, 190, C.sand], [190, 170, C.wall2], [360, 200, C.red]].map(([x, w, f]) => <g key={x}><R x={x as number} y={90} w={w as number} h={290} f={f as string} />{[0, 1].map((i) => [130, 220].map((y) => <R key={`${i}${y}`} x={(x as number) + 30 + i * 78} y={y} w={44} h={52} f={C.blue} />))}</g>)}<Tree x={690} y={388} s={1.3} />
    <R x={586} y={130} w={9} h={270} f={C.ink} /><path d="M568 130h45l-9-30h-27z" fill={C.yolk} />
    <R x={118} y={412} w={84} h={52} f={C.dark} r={6} />
    <Person x={160} y={430} s={1.15} top={C.teal} leg={C.blue} hat={C.ink} pose="sit" look={1} l={[[2, 46], [34, 46]]} r={[[36, 16], [74, 6]]}><g><ellipse cx="14" cy="-24" rx="30" ry="27" fill={C.orange} /><ellipse cx="38" cy="-36" rx="22" ry="19" fill={C.orange} /><Dot x={22} y={-28} r={9} f={C.ink} /><L p={[[30, -34], [92, -68]]} c={C.dark} w={10} /><R x={86} y={-78} w={22} h={14} f={C.ink} r={3} /><Dot x={34} y={-26} r={7.5} f={SKIN[0]} /><Dot x={74} y={-58} r={7.5} f={SKIN[0]} /></g></Person>
    <path d="M250 466q0-22 32-20q16 8 32 4l50-6q22 2 20 20q-2 18-24 18l-46-6q-12 0-22 8q-40 6-42-18z" fill={C.ink} /><path d="M260 466q2-13 22-12q14 8 34 4l48-6q12 2 10 12q-2 10-14 10l-44-6q-16 0-26 9q-28 5-30-11z" fill={C.plum} />{[288, 306, 326, 344].map((x, i) => <Dot key={x} x={x} y={462 + (i % 2) * 5} r={6} f={C.yolk} />)}
    {[[90, 190], [236, 170], [280, 220]].map(([x, y]) => <g key={x}><ellipse cx={x} cy={y} rx="9" ry="7" fill={C.ink} /><L p={[[x! + 8, y!], [x! + 8, y! - 30], [x! + 22, y! - 22]]} c={C.ink} w={4} /></g>)}
    <Person x={470} y={450} s={1.05} top={C.plum} leg={C.ink} long look={-1} l={[[-30, 30], [-10, 34]]} r={[[14, 46], [-18, 36]]} /><Person x={560} y={458} s={1.05} top={C.blue} leg={C.dark} skin={2} hair={C.ink} look={-1} /><Person x={656} y={466} s={0.7} top={C.yolk} leg={C.red} skin={1} look={-1} l={[[-34, 20], [-26, -6]]} r={[[-6, 36], [-40, -4]]} /></> },
  pharmacy: { alt: '약국에서 약병을 들어 설명하는 약사와 지팡이를 짚은 할아버지', art: () => <>
    <Bg wall={C.white} floor={C.wall2} at={420} /><R x={40} y={60} w={460} h={270} f={C.wall} />{[140, 230, 320].map((y, k) => <g key={y}><R x={40} y={y} w={460} h={9} f={C.wood} />{Array.from({ length: 10 }, (_, i) => (i + k) % 3 ? <R key={i} x={54 + i * 45} y={y - 46} w={32} h={46} f={[C.sky, C.sand, C.teal, C.steel][(i + k) % 4]!} r={3} /> : <g key={i}><R x={58 + i * 45} y={y - 40} w={26} h={40} f={C.orange} r={6} /><R x={62 + i * 45} y={y - 50} w={18} h={11} f={C.white} /></g>)}</g>)}
    <R x={620} y={50} w={110} h={110} f={C.white} r={12} /><path d="M660 64h30v26h26v30h-26v26h-30v-26h-26V90h26z" fill={C.leaf} />
    <Person x={260} y={430} s={1.15} top={C.white} leg={C.ink} long skin={3} look={1} l={[[-6, 44], [50, 34]]} r={[[36, 30], [56, 12]]}><L p={[[-9, -162], [0, -128], [9, -162]]} c={C.teal} w={4} /></Person>
    <R x={312} y={232} w={38} h={54} f={C.orange} r={8} /><R x={318} y={220} w={26} h={13} f={C.white} /><R x={317} y={248} w={28} h={22} f={C.white} />
    <R x={60} y={330} w={440} h={120} f={C.teal} /><R x={48} y={318} w={464} h={16} f={C.dark} /><R x={90} y={276} w={66} h={42} f={C.steel} r={4} /><R x={100} y={284} w={46} h={18} f={C.ink} /><path d="M420 318l6-46h44l6 46z" fill={C.sand} /><path d="M444 284h9v9h9v9h-9v9h-9v-9h-9v-9h9z" fill={C.leaf} />
    <Person x={600} y={466} s={1.1} top={C.dark} leg={C.ink} hair={C.steel} skin={0} look={-1} l={[[-34, 30], [-60, 24]]} r={[[30, 42], [34, 68]]} /><L p={[[642, 364], [654, 468]]} c={C.wood} w={8} /><path d="M642 366q-2-16-18-12" fill="none" stroke={C.wood} strokeWidth="8" strokeLinecap="round" />
    <R x={700} y={360} w={80} h={14} f={C.blue} r={4} /><R x={708} y={374} w={9} h={80} f={C.ink} /><R x={762} y={374} w={9} h={80} f={C.ink} /><R x={770} y={290} w={12} h={80} f={C.blue} r={4} /></> },
  bookstore: { alt: '서점에서 책 더미를 나르는 점원과 책을 펼쳐 읽는 손님', art: () => <>
    <Bg wall={C.wall2} floor={C.wood} /><R x={30} y={50} w={300} h={350} f={C.dark} />{[130, 215, 300, 385].map((y) => <g key={y}><R x={42} y={y - 64} w={276} h={64} f={C.ink} /><Spines x={50} y={y} n={19} /></g>)}
    <R x={580} y={90} w={190} h={150} f={C.white} /><R x={592} y={102} w={166} h={126} f={C.sky} /><R x={671} y={102} w={8} h={126} f={C.white} />
    <Person x={150} y={466} s={1.1} top={C.red} leg={C.ink} long look={1} l={[[-22, 44], [6, 42]]} r={[[26, 42], [46, 36]]}><Book x={30} y={-135} /></Person>
    {[[330, 3], [400, 5], [470, 2]].map(([x, n]) => Array.from({ length: n! }, (_, i) => <R key={`${x}${i}`} x={x! - 28 + (i % 2) * 4} y={358 - i * 13} w={56} h={12} f={[C.blue, C.yolk, C.plum, C.teal, C.red][(i + n!) % 5]!} r={2} />))}
    <R x={280} y={370} w={250} h={16} f={C.sand} r={3} /><R x={296} y={386} w={14} h={90} f={C.dark} /><R x={500} y={386} w={14} h={90} f={C.dark} />
    <Person x={640} y={468} s={1.15} top={C.teal} leg={C.blue} apron={C.plum} skin={2} hair={C.ink} pose="walk" look={-1} l={[[-38, 46], [-46, 60]]} r={[[-16, 54], [-2, 62]]} />
    {[C.red, C.yolk, C.blue, C.white, C.leaf].map((f, i) => <R key={f} x={580 + (i % 2) * 6} y={338 - i * 15} w={74} h={14} f={f} r={2} />)}<Dot x={586} y={352} r={8.5} f={SKIN[2]} /><Dot x={652} y={354} r={8.5} f={SKIN[2]} /></> },
} satisfies Record<string, Art>

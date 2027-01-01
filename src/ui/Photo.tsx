import { useState } from 'react'
import type { SceneId } from '../domain/content'
import type { GuidePhoto } from '../domain/guide'
import { urlOf } from './hooks/photos'

export function Photo({ id, alt }: { id: SceneId | GuidePhoto; alt: string }) {
  const [round, setRound] = useState(0)
  const [lost, setLost] = useState(false)
  if (lost) return <div className="note stack tight" role="alert"><p>사진을 받지 못했다. 인터넷 연결을 확인한다.</p><p>{alt}</p><div className="row"><button type="button" className="btn" onClick={() => { setRound(round + 1); setLost(false) }}>사진 다시 받기</button></div></div>
  return <img key={round} className="photo" src={urlOf(id)} alt={alt} width={1200} height={900} onError={() => setLost(true)} />
}
export const Scene = ({ id }: { id: SceneId }) => <Photo id={id} alt={ALT[id]} />

const ALT: Record<SceneId, string> = {
  cafe: '카페 카운터에서 컵을 건네는 바리스타와 손님',
  park: '공원 벤치에서 책을 읽는 여자와 개를 산책시키는 남자',
  meeting: '회의실에서 막대그래프를 가리키는 여자와 앉아 있는 세 사람',
  market: '차양 아래 과일을 파는 상인과 바구니를 든 손님',
  'bus-stop': '정류장에서 버스를 기다리는 세 사람',
  library: '도서관에서 높은 책을 꺼내려는 남자와 책을 읽는 두 사람',
  kitchen: '부엌에서 채소를 써는 여자와 냄비를 젓는 남자',
  airport: '공항에서 여행 가방과 함께 있는 세 여행객',
  construction: '공사 현장에서 일하는 안전모를 쓴 작업자 세 명',
  classroom: '칠판 앞의 교사와 책상에 앉은 학생 네 명',
  beach: '파라솔 아래 앉은 여자와 모래성을 만드는 아이',
  crossing: '횡단보도를 건너는 네 사람과 멈춰 선 자동차',
  garden: '정원에서 꽃에 물을 주는 여자와 꽃을 심는 남자',
  'clothing-store': '옷 가게 거울 앞의 손님과 옷을 개는 점원',
  gym: '체육관에서 러닝머신 위를 걷는 여자와 아령을 들어 올리는 남자',
  farm: '농장에서 채소 바구니를 든 남자와 당근을 뽑는 여자',
  'copy-room': '사무실 복사기의 버튼을 누르는 여자와 상자를 나르는 남자',
  playground: '놀이터에서 그네를 밀어 주는 여자와 그네를 타는 아이, 미끄럼틀을 타는 아이',
  picnic: '공원 돗자리에서 음료를 따라 주는 남자와 컵을 든 여자',
  'moving-day': '이삿날 상자를 들고 트럭으로 가는 남자와 상자에 테이프를 붙이는 여자',
  painting: '롤러로 벽을 칠하는 여자와 사다리에서 붓질하는 남자',
  restaurant: '식당에서 마주 앉은 두 손님에게 음식을 내오는 종업원',
  camping: '텐트 앞 모닥불에 마시멜로를 굽는 남자와 장작을 안고 오는 여자',
  'snow-day': '눈 오는 날 삽으로 눈을 치우는 여자와 눈사람을 만드는 아이',
  'hair-salon': '미용실에서 의자에 앉은 손님의 머리를 자르는 미용사와 소파에서 기다리는 사람',
  laundromat: '빨래방에서 세탁기에 옷을 넣는 남자와 빨래 바구니를 든 여자',
  platform: '기차 승강장의 열린 문 앞에서 여행 가방을 끌며 걷는 여자와 벤치에서 신문을 읽는 남자',
  museum: '미술관에서 큰 그림을 가리키며 설명하는 안내원과 뒤돌아 듣는 관람객 두 명',
  'bike-shop': '자전거 수리점에서 공구로 바퀴를 고치는 정비사와 헬멧을 든 손님',
  harbor: '항구에서 밧줄을 당기는 남자와 생선 상자를 나르는 남자',
  'flower-shop': '꽃집에서 꽃다발에 리본을 묶는 점원과 꽃을 고르는 손님',
  'street-music': '거리에서 기타를 치는 남자와 구경하는 세 사람',
  pharmacy: '약국에서 약병을 들어 설명하는 약사와 지팡이를 짚은 할아버지',
  bookstore: '서점에서 책 더미를 나르는 점원과 책을 펼쳐 읽는 손님',
}

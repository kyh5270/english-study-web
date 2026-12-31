import { AirplaneTiltIcon, BarbellIcon, BedIcon, BookOpenIcon, CalendarCheckIcon, CarIcon, ChartBarIcon, ChatsCircleIcon, CoffeeIcon, CreditCardIcon, DogIcon, FirstAidKitIcon, ForkKnifeIcon, GiftIcon, HandshakeIcon, MapTrifoldIcon, PackageIcon, PhoneCallIcon, ScissorsIcon, TrainIcon, UsersThreeIcon, WarningIcon, WrenchIcon } from '@phosphor-icons/react'

/** 제목에 나온 상황으로 그림을 고른다. 위에 있는 규칙이 먼저다. */
const TOPICS: readonly (readonly [RegExp, typeof CoffeeIcon])[] = [
  [/커피|카페/, CoffeeIcon], [/강아지|개를|반려동물/, DogIcon], [/병원|약국|알레르기|건강|화상을|쓰러진/, FirstAidKitIcon], [/생일|선물|집들이|기념품/, GiftIcon],
  [/식당|맛집|요리|음식|저녁|점심|회식|컵/, ForkKnifeIcon], [/택배|배송|배달|납품|이삿짐|재고|공급/, PackageIcon], [/비행기|항공|공항|수하물|입국|여권|보안 검색/, AirplaneTiltIcon],
  [/호텔|객실|숙소|숙박|체크|게스트하우스|임대|집주인/, BedIcon], [/택시|렌터카|차량|고속도로/, CarIcon], [/기차|버스|교통|좌석 겹침/, TrainIcon],
  [/수리|보일러|설치|펑크|온수|장비|공사|시스템|IT|연결 문제|장애/, WrenchIcon], [/카드|결제|환불|돈|계산서|단가|예산|매출|견적|연봉|가격|요금|할인|현금|청구|흥정/, CreditCardIcon],
  [/신고|화재|소음|불만|항의|불량|위험|안전|태풍/, WarningIcon], [/전화|상담/, PhoneCallIcon], [/독서|책|도서관|강의|교육|시험/, BookOpenIcon], [/헬스|운동/, BarbellIcon],
  [/미용실|옷|세탁|신발|복장/, ScissorsIcon], [/길 |코스|투어|등산|관광|박물관|여행|스노클링|도시/, MapTrifoldIcon], [/일정|예약|약속|마감|휴가|시간|요일|기한|납기|부재|근무/, CalendarCheckIcon],
  [/협상|거래처|인수인계|동료|신입|면접|채용|지원자|후배|상사/, HandshakeIcon], [/회의|모임|이웃|룸메이트|친구|주민/, UsersThreeIcon], [/보고|결과|현황|분석|요약|설문|발표/, ChartBarIcon],
]
export const topicIcon = (title: string) => TOPICS.find(([rule]) => rule.test(title))?.[1] ?? ChatsCircleIcon

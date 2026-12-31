import { TEPS_PARTS, type SpeakingPart, type TepsPart } from './content'

/** study: 자료를 읽는 시간(초), prep: 문항마다 주어지는 준비 시간(초) */
export const SPEAKING: Record<SpeakingPart, { label: string; numbers: string; study: number; prep: number; answers: readonly number[]; max: number }> = {
  read: { label: '문장 읽기', numbers: '1~2', study: 0, prep: 45, answers: [45], max: 3 },
  picture: { label: '사진 묘사', numbers: '3~4', study: 0, prep: 45, answers: [30], max: 3 },
  respond: { label: '질문 응답', numbers: '5~7', study: 0, prep: 3, answers: [15, 15, 30], max: 3 },
  info: { label: '정보 활용', numbers: '8~10', study: 45, prep: 3, answers: [15, 15, 30], max: 3 },
  opinion: { label: '의견 제시', numbers: '11', study: 0, prep: 45, answers: [60], max: 5 },
}
export const SPEAKING_ORDER: readonly SpeakingPart[] = ['read', 'read', 'picture', 'picture', 'respond', 'info', 'opinion']

export type TepsSectionId = 'listening' | 'language' | 'reading'
export const TEPS_SECTIONS: Record<TepsSectionId, { label: string; parts: readonly TepsPart[]; questions: number }> = {
  listening: { label: '청해', parts: ['L1', 'L2', 'L3', 'L4', 'L5'], questions: 40 },
  language: { label: '어휘·문법', parts: ['V1', 'V2', 'G1', 'G2', 'G3'], questions: 60 },
  reading: { label: '독해', parts: ['R1', 'R2', 'R3', 'R4'], questions: 35 },
}
/** 2026년부터 어휘, 문법, 독해는 65분을 함께 쓰고 푸는 순서도 자유다. */
export const TEPS_STAGES = [
  { label: '청해', minutes: 40, questions: 40, sections: ['listening'] },
  { label: '어휘·문법·독해', minutes: 65, questions: 95, sections: ['language', 'reading'] },
] as const satisfies readonly { label: string; minutes: number; questions: number; sections: readonly TepsSectionId[] }[]
/** pace는 65분 안에 다 풀고 4분을 남기기 위해 이 앱이 권하는 문항당 초다. 청해는 음성이 속도를 정한다. */
export const TEPS_PART: Record<TepsPart, { label: string; questions: number; pace: number | null }> = {
  L1: { label: '한 문장 듣고 응답', questions: 10, pace: null },
  L2: { label: '대화 이어 말하기', questions: 10, pace: null },
  L3: { label: '대화 이해', questions: 10, pace: null },
  L4: { label: '담화 이해', questions: 6, pace: null },
  L5: { label: '긴 담화', questions: 4, pace: null },
  V1: { label: '대화 어휘', questions: 10, pace: 16 },
  V2: { label: '문장 어휘', questions: 20, pace: 16 },
  G1: { label: '대화 문법', questions: 10, pace: 24 },
  G2: { label: '문장 문법', questions: 15, pace: 24 },
  G3: { label: '오류 찾기', questions: 5, pace: 48 },
  R1: { label: '빈칸', questions: 10, pace: 65 },
  R2: { label: '흐름', questions: 2, pace: 60 },
  R3: { label: '짧은 지문', questions: 13, pace: 65 },
  R4: { label: '긴 지문', questions: 10, pace: 72 },
}
export const sectionOf = (part: TepsPart): TepsSectionId =>
  part.startsWith('L') ? 'listening' : part.startsWith('R') ? 'reading' : 'language'

export const paceSeconds = (part: TepsPart): number | null => TEPS_PART[part].pace
export const TEPS_PARTS_LIST: readonly TepsPart[] = TEPS_PARTS

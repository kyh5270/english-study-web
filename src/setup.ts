import { config } from 'zod'

/** CSP가 막는 코드 생성을 쓰지 않는다. 스키마보다 먼저 실행돼야 한다. */
config({ jitless: true })

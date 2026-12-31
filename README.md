# English Study

토익 스피킹 160점과 TEPS 327점을 목표로 하는 1년 영어 학습 앱. 회화와 작문도 함께 연습한다.
서버 없이 GitHub Pages에서 돌고, 학습 기록과 녹음은 쓰는 브라우저 안에만 저장된다.

## 실행

```bash
npm ci
```

```bash
npm run dev
```

터미널에 나온 주소를 연다. `localhost`가 아닌 주소에서는 HTTPS여야 마이크가 켜진다.

## 배포

1. GitHub 저장소의 Settings, Pages에서 Source를 GitHub Actions로 바꾼다.
2. Actions 탭에서 "Pages 배포"를 직접 실행한다.
3. `https://<계정>.github.io/english-study-web/`을 연다.

## 기기별 사용

| 기기 | 권장 |
|---|---|
| PC | 크롬이나 엣지. 1~4로 보기를 고르고 Enter로 넘긴다. |
| 아이폰, 아이패드 | 사파리에서 공유 단추, "홈 화면에 추가"로 설치한 앱. |

사파리, 크롬, 브레이브와 홈 화면 앱은 기록을 서로 따로 보관한다. 하나를 정해 쓰고, 옮길 때는 기록 화면의 백업을 쓴다.
처음 쓰는 브라우저에서는 기록 화면의 "이 기기 점검"을 먼저 누른다.

## 확인

```bash
npm run check
```

타입, 린트, 단위 테스트, 문항 검사, 빌드, 용량, 브라우저 테스트를 차례로 돌린다.
화면 녹화까지 남기려면 `EVIDENCE=1 npm run e2e`를 쓴다.

문항은 모두 새로 만든 연습용이다. 실제 시험의 난도와 다를 수 있고, 앱의 결과는 공식 점수가 아니다.
TOEIC은 ETS의, TEPS는 서울대학교의 상표이며 이 프로젝트는 두 기관과 관계가 없다.
글꼴은 Pretendard와 Anybody(SIL OFL 1.1), 외부 스킬 출처는 `.agents/skills/SOURCES.md`에 있다.

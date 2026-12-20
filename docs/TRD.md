# 어디 갈래 FE — TRD (Technical Requirements Document)

| 항목 | 내용 |
|---|---|
| 대상 | EDGL-FE (웹 프론트엔드) |
| 문서 상태 | 초안 (v0.2, 2026-12-02) |
| 제품 요구사항 | [PRD](PRD.md) |
| 원천 문서 | [Notion · 기능 명세서](https://app.notion.com/p/3e43b7994291804ca293df5cda4d658d) · [Notion · API 명세서](https://app.notion.com/p/4063b79942918093b5effa5b7a153295) |
| 협업 규칙 | [CONTRIBUTING.md](../CONTRIBUTING.md) |

---

## 0. 결정 요약

| # | 결정 | 근거 |
|---|---|---|
| 1 | Vite + React + TypeScript SPA | 데스크톱 전용, SEO 요구 없음, 지도·표 중심의 인터랙티브 화면 |
| 2 | **API 명세서와 일치하는 기능만 실제 API에 연결**한다. 일치하지 않는 기능은 화면을 만들되 MSW 목업으로만 동작시킨다 | 2026-10-28 결정. 2026-12-02부터 대조 기준은 백엔드 develop 코드(`868b41b`)다. 백엔드 DTO·ErrorCode가 노션 API 명세서 문구를 따른다 ([7장](#7-api-연결-현황)) |
| 3 | 액세스 토큰은 메모리, 리프레시 토큰은 서버가 내려주는 **httpOnly 쿠키** `refreshToken` (Path=/api/auth) | 2026-10-28 결정(A). 2026-12-02 백엔드 반영 확인 ([4.1](#41-토큰-보관)) |
| 4 | 에러 응답의 **`code` 필드**로 분기한다. 없으면(프록시·네트워크 오류) HTTP 상태로 대체 | 2026-10-28 결정(B). 2026-12-02 백엔드 반영 확인. 코드와 상태는 백엔드 `ErrorCode` 기준 ([5.3](#53-에러-처리)) |
| 5 | AI 코스 생성 진행·캘린더 작업 상태는 **polling**으로 받는다. SSE는 쓰지 않는다 | 2026-12-02 결정(C 변경). 백엔드에 SSE가 없고, polling 응답이 `pollAfterMs`와 추천 단계(`step`·`stepIndex`·`stepTotal`)를 준다 ([6장](#6-실시간-진행-상태-polling)) |
| 6 | 구글 로그인·캘린더 연동은 **FE가 구글 인가 화면으로 보내고 콜백에서 받은 code를 서버에 전달**한다 | 2026-10-28 결정(E), API 명세 `AUTH_GOOGLE_LOGIN`·`CALENDAR_CONNECT` ([4.4](#44-구글-oauth)) |
| 7 | 카카오 로컬(출발지 검색)은 서버를 거친다 (`PLACE_SEARCH`). FE는 카카오맵 JavaScript 키만 쓴다 | REST 키 노출 방지. API 명세와 일치 |
| 8 | 지원 브라우저는 최신 Chrome·Edge. 화면 폭 1280px 미만은 안내 화면 | PRD 7장, 2026-10-28 결정 |
| 9 | 배포는 **Cloudflare Workers(정적 파일 + `/api` 프록시)**, 주소는 `https://edgl.heijionline.com`. CI는 아직 두지 않고 `pnpm run deploy`로 직접 올린다 | 2026-12-20 결정 (전: 2026-10-28 배포 보류) ([12장](#12-개발-환경)) |

---

## 1. 기술 스택

버전은 초기 설정 시 최신 안정 버전으로 고정하며 `package.json`이 기준이다.

| 영역 | 선택 | 쓰임 |
|---|---|---|
| 언어 | TypeScript (`strict`) | |
| 빌드 | Vite | 개발 서버, 번들링. `pnpm dev`는 `.superset/run.sh`가 실행 |
| UI | React | |
| 라우팅 | React Router | PRD 6.2 경로표 |
| 서버 상태 | TanStack Query | 캐시, 무한 스크롤, 낙관적 업데이트, polling |
| 클라이언트 상태 | Zustand | 세션, 비교 목록, 로그인 후 이어서 실행, 추천 요청 입력값 |
| 폼·검증 | React Hook Form + Zod | PRD 8.1 입력 제한 |
| HTTP | axios | 인증 헤더, 401 재발급, 에러 정규화 |
| 스타일 | Tailwind CSS + CSS 변수 디자인 토큰 | |
| 기본 컴포넌트 | Radix UI Primitives | 모달, 드롭다운, 토글, 탭의 접근성 |
| 지도 | 카카오맵 JavaScript SDK + `react-kakao-maps-sdk` | 탐색·찜·상세·코스 지도 |
| 드래그 정렬 | dnd-kit | 일정 편집 |
| 날짜 | date-fns + `@date-fns/tz` | KST 계산 |
| 달력 | react-day-picker | 추천 요청 기간 선택 |
| 아이콘 | lucide-react | |
| 글꼴 | Pretendard, JetBrains Mono (npm 패키지로 자체 호스팅) | 디자인 00 |
| API 목업 | MSW | 개발·테스트, 미연결 기능 |
| 테스트 | Vitest + Testing Library, Playwright | [11장](#11-테스트) |
| 코드 품질 | ESLint + Prettier | |
| 패키지 매니저 | pnpm | |

---

## 2. 폴더 구조

```
src/
├─ app/                  # 진입점: 라우터, Provider(Query·Router), 전역 스타일, 데스크톱 전용 안내
├─ pages/                # 화면 단위. PRD 6.2 경로와 1:1
│  ├─ search-start/  explore/  place-detail/
│  ├─ recommend/  trips/  plan-edit/  calendar-upload/
│  ├─ my/  auth/  oauth/  # my: 찜한 곳 포함, oauth: 구글 콜백 화면
├─ features/             # 기능별 로직과 전용 UI
│  ├─ auth/  onboarding/  consent/
│  ├─ explore/  place/  compare/
│  ├─ recommend/  trip/  calendar/
│  └─ (각 기능) api/ · components/ · model/ · lib/
├─ shared/
│  ├─ api/               # http 클라이언트, 토큰 재발급, 에러 정규화, polling, 연결 현황(api-readiness)
│  ├─ ui/                # 디자인 시스템 컴포넌트
│  ├─ map/               # 카카오맵 래퍼, 마커, 경로 선, 반경
│  ├─ lib/               # KST 날짜, 숫자 표시, 검증 스키마
│  └─ config/            # 환경 변수 읽기
├─ mocks/                # MSW: handlers/(경로별 응답) · db/(메모리 DB, 테스트마다 초기화) · data/(화면 전용 예시)
└─ test/                 # 테스트 공용 설정·유틸
e2e/                     # Playwright 시나리오
```

**의존 규칙**

- `pages → features → shared` 방향으로만 가져다 쓴다.
- `features`끼리는 각 기능의 `index.ts`가 공개한 것만 쓴다. 예: 상세의 "코스 추천받기"는 `compare`·`recommend`의 공개 함수만 호출한다.
- `shared`는 `features`·`pages`를 모른다.
- 경로 별칭은 `@/` → `src/`.

**이름 규칙**

| 대상 | 규칙 | 예 |
|---|---|---|
| 폴더·파일 | kebab-case | `explore-table.tsx` |
| 컴포넌트 | PascalCase | `ExploreTable` |
| 훅 | `use` + camelCase | `useContentList` |
| Zustand 스토어 | `use` + 이름 + `Store` | `useCompareStore` |
| Query 키 | 기능별 팩토리 | `contentKeys.list(filters)` |
| 테스트 | 대상 옆 `*.test.ts(x)`, E2E는 `e2e/*.spec.ts` | |

---

## 3. 라우팅과 접근 권한

PRD 6.2의 경로를 그대로 쓴다. 로그인 필요 경로는 `RequireAuth` 레이아웃으로 감싼다.

| 경로 | 화면 | 접근 |
|---|---|---|
| `/` | 검색 시작 | 공개 |
| `/explore` | 탐색 (`?tab=festival\|place&q=&region=&category=&status=&sort=&chip=`) | 공개 |
| `/places/:id` | 상세 | 공개 |
| `/my/likes` | 찜한 곳 (마이페이지 첫 화면). 옛 `/likes`는 쿼리를 유지한 채 넘긴다 | 로그인 |
| `/recommend` | 추천 요청 5단계 | 로그인 |
| `/recommend/:requestId` | 생성 중 · 결과 | 로그인 |
| `/trips`, `/trips/:tripId` | 내 여행 목록 · 여행 상세 | 로그인 |
| `/trips/:tripId/plans/:planId/edit` | 일정 편집 | 로그인 |
| `/trips/:tripId/calendar` | 캘린더 업로드 | 로그인 |
| `/my`, `/my/account`, `/my/preferences`, `/my/calendar`, `/my/password` | 마이페이지 | 로그인 |
| `/login`, `/signup`, `/password/reset`, `/link-account` | 인증 | 공개 |
| `/onboarding` | 온보딩 | 로그인 |
| `/oauth/google/callback`, `/oauth/google/calendar/callback` | 구글 콜백 | 공개 |

- **복귀 주소:** `/login?returnTo=` 로 넘긴다. `returnTo`는 `/`로 시작하고 `//`로 시작하지 않는 내부 경로만 허용하며, 아니면 `/`로 보낸다.
- **로그인 후 이어서 실행 (PRD 5.0):** 누른 동작을 `pendingAction`(`{ type: 'WISH' | 'RECOMMEND' | 'COMPARE_RECOMMEND' | 'ADD_TO_TRIP', payload }`)으로 sessionStorage에 저장한다. 구글 로그인처럼 페이지를 벗어나도 남아야 하기 때문이다. 로그인(또는 온보딩) 완료 후 복귀 주소로 이동하고 한 번 실행한 뒤 지운다.
- **데스크톱 전용:** 앱 최상단에서 `window.innerWidth < 1280`이면 안내 화면만 그린다(리사이즈 반영).

---

## 4. 인증

### 4.1 토큰 보관

| 토큰 | 보관 |
|---|---|
| 액세스 | 응답 본문 `accessToken`을 **메모리**(비영속 세션 스토어)에만 둔다 |
| 리프레시 | 서버가 `Set-Cookie: refreshToken; HttpOnly; Path=/api/auth; SameSite=Lax; Secure`로 내려준다. FE는 읽지 않는다. localStorage·sessionStorage에 아무 토큰도 저장하지 않는다 |

- 모든 요청은 `withCredentials: true` (쿠키 전송).
- 토큰이 필요한 요청은 `Authorization: Bearer {accessToken}`.
- `accessToken`을 주는 응답: 가입, 로그인, 재발급, 구글 로그인(`LOGGED_IN`·`SIGNED_UP`), 구글 계정 연결, 비밀번호 변경(다른 기기 로그아웃 뒤 새 토큰).
- **앱 시작 시 세션 복구:** `POST /api/auth/reissue`를 한 번 조용히 호출한다. 성공하면 로그인 상태, 401이면 비로그인 상태로 시작한다.
- **로컬 개발:** Vite 프록시로 `/api`를 같은 출처로 보내므로 SameSite 문제는 없다. `http://localhost`로 띄우면 Secure 쿠키가 저장되지 않으니 백엔드를 `AUTH_COOKIE_SECURE=false`로 실행한다.

### 4.2 401 처리와 재발급

1. 응답이 401이면 재발급을 **한 번만** 실행하고(동시에 여러 요청이 401이어도 재발급 요청은 하나), 대기하던 요청을 새 토큰으로 다시 보낸다.
2. 재발급이 실패하면 세션을 비운다.
   - 로그인 필요 화면이면 현재 주소를 `returnTo`로 넘겨 `/login`으로 보낸다.
   - 공개 화면이면 비로그인 상태로 전환만 하고 화면을 유지한다.
3. 재발급 요청 자체와 로그인 요청의 401은 재시도하지 않는다.

### 4.3 로그인 필요 모달

- 공개 화면의 로그인 필요 버튼(찜, 일정에 추가, 코스 추천받기 등)은 `useRequireLogin(action)` 훅으로 감싼다.
- 로그인 상태면 바로 실행하고, 아니면 `pendingAction`을 저장한 뒤 모달을 띄운다(문구 4종, 디자인 14-1·14-2).

### 4.4 구글 OAuth

| 용도 | scope | 콜백 경로 | 서버 API |
|---|---|---|---|
| 로그인·가입 | `openid email profile` | `/oauth/google/callback` | `POST /api/auth/google` |
| 마이페이지 계정 연결 | `openid email profile` | `/oauth/google/callback` (`state`에 목적 표시) | `POST /api/members/me/google` |
| 캘린더 연동 | `https://www.googleapis.com/auth/calendar.events` (+ 캘린더 목록 읽기, API 명세 갱신 후) · `access_type=offline` · `prompt=consent` | `/oauth/google/calendar/callback` | `POST /api/calendar` |

1. FE가 무작위 `state`를 만들어 sessionStorage에 저장하고 구글 인가 화면으로 이동한다(`VITE_GOOGLE_CLIENT_ID`, 리다이렉트 주소).
2. 콜백 화면에서 `state`가 일치하는지 확인한다. 다르면 요청을 버리고 로그인 페이지로 보낸다(PRD 001-02).
3. `code`를 서버 API에 보낸다. 서버는 같은 리다이렉트 주소로 토큰을 교환한다.
4. 응답에 따라 이동한다: 로그인 완료 → 복귀 주소·`pendingAction`, 연결 필요(`LINK_REQUIRED`) → `/link-account`, 신규 → 약관 동의 → 온보딩.
5. 사용자가 동의를 취소해 `error=access_denied`로 돌아오면 이전 화면으로 보내고 안내한다.

- 리다이렉트 주소는 `VITE_GOOGLE_REDIRECT_URI`, `VITE_GOOGLE_CALENDAR_REDIRECT_URI`로 둔다. 구글 클라우드 콘솔에 등록하는 일은 사용자 담당이다.

---

## 5. API 연동

### 5.1 클라이언트 구성

- 앱 시작(`app/bootstrap.ts`): 목업 모드면 MSW 워커를 띄우고, `POST /api/auth/reissue`로 세션을 복구한 뒤 화면을 그린다.
- 요청 함수는 `features/*/api/requests.ts`에, 응답 타입은 `features/*/api/types.ts`에 둔다. 화면은 이 함수를 TanStack Query로 부른다.
- 기본 주소는 `VITE_API_BASE_URL`. 개발 중에는 Vite 프록시로 같은 출처처럼 보내 쿠키·CORS 문제를 피한다(`/api` → 백엔드).
- 요청·응답 타입은 `features/*/api/types.ts`에 API 명세를 그대로 옮겨 정의한다. 명세가 바뀌면 이 파일과 MSW 핸들러를 함께 고친다.
- 날짜는 `YYYY-MM-DD`, 시각은 `HH:mm` 문자열 그대로 받고, 계산은 `shared/lib/date`의 KST 함수만 쓴다.

### 5.2 Query 규칙

| 항목 | 규칙 |
|---|---|
| 키 | 기능별 키 팩토리 (`contentKeys`, `wishKeys`, `recommendKeys` …) |
| 커서 목록 | `useInfiniteQuery`, `nextCursor`·`hasNext` 사용. 400(잘못된 커서)·409(인기순 배치 버전 변경)이면 첫 페이지부터 다시 조회 |
| 찜 | 낙관적 업데이트, 실패 시 롤백 + 토스트, 연속 클릭 300ms 디바운스 |
| 기본 옵션 | `staleTime` 30초, 401·4xx는 재시도 안 함, 5xx·네트워크 오류는 1회 재시도 |

### 5.3 에러 처리

- 응답 형식: `{ code, message, status, timestamp, description }`. `code`는 백엔드 `ErrorCode` 이름 그대로다.
- `shared/api/errors.ts`가 모든 실패를 `AppError { code, status, message, description }`으로 정규화한다. 응답 본문이 없으면(네트워크 오류·프록시 오류) `code`를 `NETWORK_ERROR` 또는 상태별 기본값으로 채운다.
- 화면 처리는 `code` 기준으로 PRD 8.2 표를 따른다.
- 서버 `message`는 사용자 안내 문구로 그대로 써도 되는 문장이다(노션 API 명세서 문구). FE 전용 문구는 `code`별 사전에 둔다.

**PRD와 달랐던 상태 코드** (2026-12-02, 백엔드 기준으로 PRD 8.2를 고쳤다. FE는 `code`로 분기하므로 동작은 같다)

| 코드 | 예전 PRD | 백엔드 |
|---|---|---|
| `LOGIN_LOCKED` | 429 | 423 |
| `EMAIL_NOT_VERIFIED` | 400 | 401 |
| `VERIFICATION_CODE_EXPIRED` | 400 | 410 |
| `GOOGLE_ONLY_ACCOUNT` | 없음 (`INVALID_CREDENTIALS`로 구분 안 함) | 409, "구글로 가입한 계정입니다" — API 명세서를 따른다 |
| 꼭 포함할 장소 지역·기간 불일치 | 경고 | 경고 (`RecommendationAcceptedResponse.warnings`) — 일치 |

---

## 6. 실시간 진행 상태 (polling)

### 6.1 구조

- `shared/api/polling.ts`의 `pollUntil(fetcher, { isDone, intervalOf })`가 응답의 `pollAfterMs`만큼 기다렸다가 다시 조회한다(없으면 2초).
- 기능 코드는 TanStack Query의 `refetchInterval`에 같은 규칙을 쓴다. 화면을 떠나면 조회를 멈춘다.

### 6.2 대상

| 대상 | 방식 |
|---|---|
| AI 코스 생성 | `POST /api/recommendations` → 202 `{ requestId, pollAfterMs, left, warnings }`. `GET /api/recommendations/{requestId}`를 `pollAfterMs` 간격으로 조회. `PENDING` → `step`(QUEUED·CANDIDATES·COMPOSE·HOURS·ROUTES·MEALS)·`stepIndex`·`stepTotal`로 단계 표시, `DONE`·`FALLBACK` → 결과(코스 3개, `isFallback`), `FAILED` → 실패 화면(`refunded`, `reason`). `FALLBACK`이면 "기본 추천 코스예요" 안내. "추천 횟수는 차감되지 않았어요"도 함께 보여 준다. 남은 횟수는 서버 응답 값 그대로 쓴다 |
| 캘린더 작업 | 업로드 `POST /api/trips/{tripId}/calendar-uploads` → `{ jobId, pollAfterMs }`, 일괄 `POST /api/calendar/jobs`, 연동 해제(모두 지우기) `DELETE /api/calendar` → `{ jobId }`. `GET /api/calendar/jobs/{jobId}`를 조회해 `PENDING`·`RUNNING`이면 계속, `DONE`·`PARTIAL_FAILED`·`FAILED`면 끝. 실패 항목은 `failedItems`로 표시하고 `retryable`이면 `POST .../retry-failed` |

---

## 7. API 연결 현황

결정 2: **이 표에서 "연결"인 것만 실제 API를 호출한다.** "부분"은 표의 연결 범위만 호출하고 나머지는 목업으로 둔다. 판단은 `shared/api/api-readiness.ts` 한 곳에서 한다.

- 2026-12-02 백엔드 develop(`868b41b`)과 대조했다. 기능 명세 변경(여행 > 일정안, 새 온보딩, 탐색 지도·필터, 캘린더 선택 등)은 모두 백엔드에 있다.
- 목업 모드(`VITE_API_MOCKING=true`)에서는 MSW가 같은 경로·같은 응답 형식으로 답한다. 실제 서버 모드에서는 "부분"의 미연결 범위만 목업 동작(FE 계산)으로 남는다.
- 백엔드가 바뀌면 이 표, `api-readiness.ts`, `features/*/api/types.ts`, MSW 핸들러를 함께 고친다.

| 기능 (PRD) | API | 상태 | 비고 |
|---|---|---|---|
| 이메일 인증 (001-06) | `POST /api/auth/email/send`, `/verify` (`purpose`: SIGNUP·RESET_PASSWORD) | 연결 | |
| 이메일 가입 (001-05, 07) | `POST /api/auth/signup` | 연결 | 동의에 위치 정보(`consents.location`) 포함 |
| 로그인·재발급·로그아웃 (001-01, 11) | `POST /api/auth/login`, `/reissue`, `/logout` | 연결 | 4.1 |
| 구글 로그인·가입 (001-02, 08) | `POST /api/auth/google`, `/api/auth/google/link` | 부분 | `result`: LOGGED_IN·SIGNED_UP·LINK_REQUIRED. **SIGNED_UP은 약관 동의 전에 계정이 이미 만들어진다**(PRD 001-08과 다름). FE는 SIGNED_UP이면 약관 화면을 보여주고 동의를 `PUT /consents`로 저장한다. 약관 단계에서 이탈하면 계정이 남는 문제는 백엔드 수정 대기 |
| 구글 계정 연결·해제 (001-04) | `POST`·`DELETE /api/members/me/google` | 연결 | 해제는 비밀번호가 없으면 409 `PASSWORD_REQUIRED_FOR_UNLINK` |
| 비밀번호 찾기·변경·설정 (001-09, 10) | `POST /api/auth/password/reset`, `PATCH`·`POST /api/members/me/password` | 연결 | |
| 내 정보·이름·탈퇴 (001-12) | `GET`·`PATCH /api/members/me`, `GET /withdraw-summary`, `DELETE /api/members/me` | 연결 | 탈퇴 본문은 `password` 또는 `googleCode`+`redirectUri` |
| 온보딩·취향 (001-13, 14) | `GET /api/travel-styles`, `GET`·`PUT /api/members/me/preferences`, `POST /onboarding/skip` | 연결 | 스타일 1~3개, pace·timeOfDay·accessible·pet — 새 온보딩과 일치 |
| 동의 설정 (001-15) | `GET`·`PUT /api/members/me/consents` | 연결 | `LOCATION` 포함 |
| 지역·카테고리 (002-02) | `GET /api/regions`(시·도 + 시·군·구, 개수), `GET /api/categories?tab=` | 연결 | |
| 탐색 목록 (002-01~03) | `GET /api/contents?tab&q&regionId&categoryId&status&sort&chip&bbox&cursor&size` | 연결 | 좌표, 실내·실외(`io`), 오늘 운영 상태(`openStatus`), 빠른 필터(`chip`), 이름순(`sort=name`), 지도 범위(`bbox`) 모두 있음 |
| 검색·자동완성 (002-07) | `GET /api/contents?q=`, `GET /api/contents/autocomplete` | 연결 | 추천 검색 칩도 `chip`(night·with_kids 등) |
| 상세·함께 가기 좋은 곳 (002-04, 09) | `GET /api/contents/{id}`, `/{id}/nearby-picks` | 연결 | |
| 주변 식사·숙소 (003-04, 10) | `GET /api/contents/nearby?type&lat&lng` | 연결 | |
| 찜 (002-05, 06) | `POST`·`DELETE /api/wishes/{contentId}`, `GET /api/wishes?tab&hideEnded&hideClosedToday` | 연결 | |
| 비교 담기 (002-08) | `GET /api/contents/lookup?ids=` | 연결 | 브라우저에 저장한 id로 최신 정보 조회(최대 50개), `missingIds`는 목록에서 뺀다 |
| 출발지 검색·현재 위치 (003-01) | `GET /api/places/search`, `/api/places/reverse-geocode` | 연결 | |
| 남은 추천 횟수 (003-01) | `GET /api/recommendations/quota` | 연결 | `defaults`(동행·시작 시간)도 준다 |
| 추천 요청 (003-01) | `POST /api/recommendations` | 연결 | 연결: 지역, 시·군·구 복수(`districtIds`), 기간, 시작 시간, 출발지 좌표, 동행·아이 나이, 실내 위주, 꼭 포함할 장소(`requiredContentIds`), `targetTripId`. 꼭 포함할 장소 최대 10개, `allowOverPace`. 용량을 넘으면 422 `PACE_CAPACITY_EXCEEDED` → 5단계 확인 모달 (FE도 미리 계산하지만 아이 동반 보정은 서버만 한다) |
| 추천 결과·다시 추천·저장 (003-02, 05, 004-07) | `GET /api/recommendations/{id}`, `POST /{id}/retry`, `POST /{id}/save` | 연결 | 결과는 코스 3개. FALLBACK은 횟수를 차감하지 않는다 |
| 경로 다시 계산 (003-03) | `POST /api/routes` | 연결 | 서버의 수단 선택 기준(대중교통이 택시의 1.5배 이하면 대중교통)이 합의(대중교통 경로가 없을 때만 택시)와 다름 — FE 영향 없음 |
| 내 여행 (004-01, 03~05, 08) | `GET`·`POST /api/trips`, `GET /targets`, `GET`·`PATCH`·`DELETE /{tripId}`, `POST /{tripId}/copy`, `PUT /{tripId}/confirmed-plan` | 연결 | 목록 `filter`: all·upcoming·past·unconfirmed |
| 일정안 (004-02, 06) | `POST /api/trips/{tripId}/plans`, `GET`·`PUT`·`PATCH`·`DELETE /{planId}`, `POST /{planId}/copy`, `POST /{planId}/items` | 연결 | 저장은 `version` 낙관적 잠금(409 `SCHEDULE_VERSION_CONFLICT`) |
| 방문 확인 (003-09) | `GET /api/trips/visit-check/pending`, `GET`·`PUT /{tripId}/visit-check`, `POST /dismiss` | 연결 | |
| 캘린더 연동 (005-01) | `POST`·`GET`·`DELETE /api/calendar`, `GET /calendars`, `PUT /default` | 연결 | |
| 캘린더 업로드 (005-02~04) | `GET /api/trips/{tripId}/calendar-preview`, `POST /calendar-uploads`, `POST /api/calendar/jobs`, `GET /{jobId}`, `POST /{jobId}/retry-failed` | 연결 | 6.2 |

---

## 8. 상태 관리

| 상태 | 위치 | 저장 | 비고 |
|---|---|---|---|
| 서버 데이터 | TanStack Query (`features/*/api/queries.ts`) | 메모리 | 화면은 이 훅으로만 서버 값을 읽는다 |
| 세션(액세스 토큰) | `useSessionStore` (`shared/api/session.ts`) | 메모리 | 4.1. 사용자 정보는 `useMe`(서버 데이터) |
| 비교 목록 | `useCompareStore` | localStorage (`edgl:compare`) | 콘텐츠 id만. 내용은 `lookup`으로 받고 삭제된 id는 뺀다 |
| 최근 검색어 | `useRecentSearchStore` | localStorage (`edgl:recent-search`) | 최대 10개 |
| 추천 요청 입력값 | `useRecommendDraftStore` | sessionStorage (`edgl:recommend-draft`) | 현재 위치로 고른 출발지는 저장하지 않는다 |
| 회원가입 단계 값 | `useSignupStore` | 메모리 | 비밀번호가 있어 저장소에 두지 않는다. 온보딩이 열리면 지운다 |
| 비밀번호 찾기 인증 결과 | 화면 이동 state | 메모리 | |
| OAuth `state`·목적·복귀 주소 | — | sessionStorage (`edgl:oauth`) | 4.4. 콜백에서 한 번 쓰고 지운다 |
| 탐색 필터·탭·정렬·지도 범위 | URL 쿼리 (`tab`, `chip`, `sort`, `q`, `region`, `bbox`) | 주소 | 공유·뒤로 가기 대응 |

---

## 9. 지도

- 모든 지도는 위경도로 그린다. `shared/map/geo-map.tsx`의 `GeoMap`·`GeoPin`·`GeoLine`·`GeoCircle`을 쓴다.
  - `VITE_KAKAO_MAP_APP_KEY`가 있으면 카카오맵 SDK(`react-kakao-maps-sdk`)를 불러와 그 위에 그린다. 점들이 모두 보이게 범위를 맞추고, 움직이면 범위를 알려 준다("이 지역에서 다시 찾기"의 `bbox`).
  - 키가 없거나 SDK를 못 불러오면 정적 바탕(`MapCanvas`)에 좌표를 비율로 옮겨 그린다. 표·타임라인은 그대로 동작한다 (PRD 003-06). 테스트도 이 모드로 돈다.
- 이동 구간 선은 서버가 주는 encoded polyline(정밀도 5)을 `decodePolyline`으로 풀어 그린다. 순서를 바꾼 일차는 "경로 다시 계산" 전까지 임시 직선이다.
- 마커 모양(`ExploreMarker`, `NumberMarker`)은 `position`(위경도)을 받으면 두 모드에서 같게 나온다.

| 컴포넌트 | 쓰임 |
|---|---|
| `GeoMap` | 지도 틀, 범위 맞춤, 로딩 실패 시 안내 |
| `ExploreMarker` | 탐색 마커 기본·강조·선택 (디자인 00) |
| `NumberMarker` | 코스·함께 가기 좋은 곳 번호 마커 (1~4일차 색) |
| `GeoLine` | 도보 점선, 대중교통 실선, 택시 굵은 실선, 임시 직선 회색 점선 |
| `GeoCircle` | 도보 15분 반경 |

---

## 10. 디자인 시스템

- 기준 디자인: `어디 갈래 전체 화면 (명세 반영).html` (PRD 6장).
- 토큰은 `src/app/styles/tokens.css`에 CSS 변수로 두고 Tailwind 테마에 연결한다.

| 토큰 | 값 |
|---|---|
| 배경 / 잉크 / 보조 텍스트 / 선 | `#FFFFFF` / `#1E2420` / `#5B635D` / `#E3E6E8` |
| 하늘(채움) / 하늘(텍스트) / 선택 배경 / 필드 | `#1E9DEB` / `#0B7BC4` / `#EAF6FE` / `#F3F5F7` |
| 경고 / 오류 / 찜 / 완료 | `#A86B00` / `#B23A2E` / `#E2552D` / `#1B7A4B` |
| 일차 색 1~4 | `#E2552D` / `#2C6BD8` / `#2E9A5A` / `#8A4FD1` |
| 글꼴 | 본문 Pretendard, 숫자·날짜·시간 JetBrains Mono |
| 타입 스케일 | 페이지 제목 34, 패널 제목 22, 행 제목 15~16(600), 본문·메타 13~14, 표 머리 12(600) |

- 레이아웃: 디자인 폭 1440, 최소 1280. 헤더 높이 76, 왼쪽 패널 680px + 오른쪽 지도.
- 공통 컴포넌트(`shared/ui`): Button(주요·보조·연한 강조·비활성), Chip, StatusChip(진행중·예정·종료·D-day), SyncBadge, IoLabel(실내·실외), Tray(하단 플로팅), Modal, Toggle, Tabs, TableRow, SearchInput, StepHeader(단계형 화면).

---

## 11. 테스트

코드를 작성할 때 테스트를 함께 작성한다. 기능 PR은 테스트 없이 머지하지 않는다.

| 층 | 도구 | 대상 |
|---|---|---|
| 단위 | Vitest | `shared/lib`(KST 날짜·D-day·이번 주말·진행상태, 숫자 표시), 검증 스키마(PRD 8.1), 에러 정규화, `returnTo` 검증, 토큰 재발급 단일 실행, 비교 목록 스토어 |
| 컴포넌트 | Vitest + Testing Library + MSW | 화면 단위 동작: 필터·무한 스크롤, 찜 낙관적 업데이트·롤백, 로그인 필요 모달·이어서 실행, 추천 요청 단계 검증, 에러 코드별 안내 |
| E2E | Playwright (MSW 목업 모드) | 핵심 흐름: ① 비로그인 탐색 → 상세 → 찜 → 로그인 → 찜 저장 ② 추천 요청 5단계 → 생성 중 → 결과 ③ 회원가입 4단계 ④ 비교 담기 → 코스 추천 |

- MSW 핸들러는 API 명세의 요청·응답 예시를 그대로 따른다. 개발 서버(`VITE_API_MOCKING=true`)와 테스트가 같은 핸들러를 쓴다.
- 시간에 의존하는 테스트는 KST 기준 고정 시각을 주입한다.

---

## 12. 개발 환경

**명령어** (초기 설정 후 `package.json`에 정의)

| 명령 | 내용 |
|---|---|
| `pnpm dev` | 개발 서버 (Superset Run 버튼이 포트를 정해 실행) |
| `pnpm build` | 타입 검사 + 빌드 |
| `pnpm test` | 단위·컴포넌트 테스트 |
| `pnpm test:e2e` | Playwright |
| `pnpm lint` / `pnpm format` | ESLint / Prettier |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm run deploy` | 빌드 후 Cloudflare Workers에 배포 (아래 "배포") |

**환경 변수** (`.env.example` 참고, 실제 값은 `.env.local`에 넣고 git에 올리지 않음)

| 변수 | 용도 | 넣는 사람 |
|---|---|---|
| `VITE_API_BASE_URL` | 백엔드 주소 | 사용자 |
| `VITE_API_MOCKING` | `true`면 MSW 목업 사용 | 기본 `true` |
| `VITE_KAKAO_MAP_APP_KEY` | 카카오맵 JavaScript 키 (도메인 등록 필요) | 사용자 |
| `VITE_GOOGLE_CLIENT_ID` | 구글 OAuth 클라이언트 ID | 사용자 |
| `VITE_GOOGLE_REDIRECT_URI` | 로그인 콜백 (`http://localhost:{port}/oauth/google/callback`) | 사용자 |
| `VITE_GOOGLE_CALENDAR_REDIRECT_URI` | 캘린더 연동 콜백 | 사용자 |

- Superset 작업공간은 포트가 작업공간마다 다르다(3100, 3110…). 구글 콘솔과 카카오 앱에는 실제로 쓸 포트의 주소를 등록해야 한다.

**실제 백엔드에 붙이기**

1. 백엔드를 `AUTH_COOKIE_SECURE=false`로 띄운다(로컬 http).
2. `.env.local`에 `VITE_API_MOCKING=false`, `VITE_API_BASE_URL=http://localhost:8080`. Vite 프록시가 `/api`를 백엔드로 보낸다.
3. 지도는 `VITE_KAKAO_MAP_APP_KEY`, 구글 로그인·캘린더는 `VITE_GOOGLE_*`를 채운다(콘솔에 지금 포트 주소 등록).
4. 서버가 합의 정책을 반영하면 `shared/api/api-readiness.ts`의 값을 `true`로 바꾼다.

**배포** (Cloudflare Workers, 2026-12-20)

- 주소: `https://edgl.heijionline.com` (`heijionline.com` Cloudflare 영역의 사용자 지정 도메인). 설정은 `wrangler.jsonc`
- 정적 파일(`dist`)은 Workers 정적 자산으로 주고, 모르는 주소는 `index.html`(SPA)로 보낸다
- `/api/*`는 Worker(`worker/index.ts`)가 받아 백엔드(`API_ORIGIN`, 지금 `https://edgl.dsmhs.kr`)로 넘긴다. 개발 중 Vite 프록시와 같이 **같은 출처**라 리프레시 쿠키가 그대로 오가고, `Origin`은 지워 백엔드 CORS에 막히지 않는다
- 접속 IP: 백엔드는 IP로 로그인·인증 메일 횟수를 센다(`getRemoteAddr`). Worker는 Cloudflare가 확인한 접속 IP(`CF-Connecting-IP`)를 `X-Forwarded-For`로 넘긴다. 다만 백엔드 앞 Cloudflare가 Worker IP를 뒤에 덧붙이므로, 백엔드가 Cloudflare IP 대역을 믿을 프록시로 두어야 실제 사용자 IP로 센다 (백엔드 설정, [13장](#13-미결-사항))
- 빌드 값: 키는 `.env.local`, 구글 리다이렉트 주소는 `.env.production`(배포 주소, 비밀 아님)이 우선한다
- 올리기: `npx wrangler login` 후 `pnpm run deploy` (빌드 → `wrangler deploy`)
- 외부 콘솔에 배포 주소 등록이 필요하다
  - 카카오 개발자 콘솔: 플랫폼 Web 사이트 도메인에 `https://edgl.heijionline.com`
  - 구글 클라우드 콘솔: 승인된 자바스크립트 원본 `https://edgl.heijionline.com`, 리디렉션 URI `/oauth/google/callback`·`/oauth/google/calendar/callback`

**코드 규칙**

- TypeScript `strict`, `any` 금지(불가피하면 이유를 주석으로).
- 컴포넌트는 함수 컴포넌트, `export default`는 화면(`pages`)에만 쓴다.
- 서버 데이터를 Zustand에 복사하지 않는다.
- 사용자에게 보이는 문구는 한국어, 숫자·날짜·시간은 `shared/lib`의 표시 함수를 거친다.

---

## 13. 미결 사항

| # | 내용 | 담당 |
|---|---|---|
| 1 | AI 파트 합의 정책(2026-11-24) 반영: 이동 수단 기준(대중교통 경로가 없을 때만 택시), 추천 결과 DB 24시간 보관(지금은 Redis 24시간) | 백엔드 |
| 2 | 구글 신규 가입이 약관 동의 전에 계정을 만드는 문제 (PRD 001-08: 약관 단계 이탈 시 계정 미생성) | 백엔드 |
| 3 | 카카오맵 JavaScript 키, 구글 OAuth 클라이언트 등록 | 사용자 |
| 4 | 배포 사이트(`edgl.heijionline.com`) 요청의 실제 사용자 IP: 백엔드가 Cloudflare IP 대역을 믿을 프록시로 두어 `X-Forwarded-For`의 사용자 IP로 횟수를 세게 한다. 지금은 Worker IP로 묶여 IP 기준 제한(PRD 001-03 1분 20회)이 사용자 전체에 걸릴 수 있다 | 백엔드 |

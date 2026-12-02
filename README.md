# PIXELY

상품 사진 하나로 상세페이지에 쓸 광고 컷 세트(연출컷 · 텍스처 · 썸네일 · 사용법)를 한 번에 만들고,
상세페이지 문구가 화장품 광고 규정에 걸리는지 검사해 주는 웹 서비스. 포트폴리오용.

합성 한 장은 ChatGPT로도 된다. 판매자한테 귀찮은 건 상품마다 여러 장을 같은 규격으로 뽑고,
문구에 쓰면 안 되는 표현이 없는지 확인하는 반복 작업이라 거기에 집중했다.

**https://kgjdev.com/pixely** — 로그인 없이 스튜디오 · 문구 검수를 둘러볼 수 있고, 만들기는 가입 후 IP당 하루 4장(4컷 세트 1번).

React + Vite / Spring Boot 3.5 (Java 17) / H2, MySQL / Gemini 이미지 모델 / Docker · Caddy

<!-- 스크린샷: docs/screenshots/ (스튜디오 · 세트 완성 · 문구 검수) -->

## 기능

- **세트 만들기** — 상품(+ 모델)을 고르고 만들 컷을 체크하면 한 번에 만든다. 배포 사이트는 Gemini로 실제 합성한다.
  컷마다 규격이 정해져 있고(1000×1000, 900×1200) 어떤 AI 엔진을 쓰든 그 크기로 저장된다.
  실패한 컷만 다시 만들 수 있고(컷당 3번까지), 완성된 컷은 zip 하나로 받는다.
- **문구 검수** — 의약품 오인, 기능성 오인, 의사 · 병원 추천, 부작용 없음 같은 표현을 찾아서
  이유 · 근거 · 바꿔 쓸 말을 보여 준다. 걸린 표현을 누르면 원문에서 위치가 잡히고,
  바꿔 쓸 말을 누르면 원문이 바로 고쳐진다. 규칙 18개, 로그인 없이 쓸 수 있다. 법률 판단이 아닌 참고용.
  빈 화면에서는 입력칸에 예시 문구가 연하게 보이고(누르면 사라짐), 결과 칸에 찾는 표현 7가지가 예시와 함께 나온다.
- 상품 · 모델 라이브러리(내 사진 업로드), 내 기록, 공유 링크, 카카오 · 네이버 · 구글 로그인(배포 사이트에서 세 곳 모두 동작)
- 기본 샘플(상품 21 · 모델 9)은 AI로 만든 가상 브랜드 `PIXELY LAB`과 가상 인물이다. 실제 브랜드 사진 · 실존 인물은 쓰지 않는다.

## 구조

```mermaid
flowchart LR
  FE[React] -->|POST /api/sets<br/>Idempotency-Key| API[GenerationSetService]
  API -->|한 트랜잭션| DB[(generation_sets<br/>generations)]
  API -. 커밋 후 이벤트 .-> D[SetShotDispatcher]
  D -->|컷마다 @Async| W[GenerationWorker]
  W --> AI{AI 엔진}
  AI --> M[mock]
  AI --> O[OpenAI]
  AI --> G[Gemini]
  AI --> F[FastAPI / ComfyUI]
  W -->|규격 크기 PNG| S[(파일 저장소)]
  FE -->|1.5초마다 GET /api/sets/id| API
  FE -->|POST /api/copy-check| C[CopyChecker<br/>copy-rules.yml]
```

세트의 컷 하나하나는 기존 생성 기록(`generations`)과 같은 테이블이라
워커 · AI 엔진 · 공유 · 서버 재시작 정리를 그대로 다시 썼다.

## 만들면서 고민한 것

**세트 상태는 저장하지 않는다**
컷 네 장이 거의 동시에 끝나면서 세트 한 행을 각자 고치면 서로 덮어쓸 수 있다(lost update).
그래서 세트 상태(만드는 중 / 완료 / 일부 실패 / 실패)는 컷 상태를 세서 그때그때 계산한다.
서버가 재시작돼서 컷이 실패 처리돼도 세트 쪽은 따로 고칠 게 없다.

**커밋이 끝난 뒤에 워커를 시작한다**
저장과 같은 트랜잭션에서 바로 워커를 돌리면 다른 스레드가 아직 커밋 안 된 컷을 못 읽을 수 있고,
저장이 롤백돼도 워커는 이미 돌고 있다. `@TransactionalEventListener(AFTER_COMMIT)`로 시작한다.

**횟수 제한은 장 단위, 모자라면 전부 거절**
1분에 5장. 4컷 세트는 4장으로 세고, 남은 장수가 모자라면 일부만 만들지 않고 통째로 거절한다.
저장이 실패하면 차감한 횟수는 돌려준다.

**하루에 IP당 4장**
실제 AI 엔진은 유료라 공개 데모에서 한 사람이 크레딧을 다 쓰지 못하게 했다. 이미지를 IP당 하루 4장(한국 자정 기준), 4컷 세트면 1번.
1분 제한과 같은 자리에서 장 단위로 차감하고, 모자라면 일부만 만들지 않고 통째로 거절하면서 남은 장수를 알려 준다.
만들지 못한 장수(저장 실패 · 같은 키 재요청 · 이미 다시 만든 컷)는 되돌린다. 관리자는 세지 않는다.
계정을 여러 개 만들어도 IP가 같으면 같이 센다. 프록시 뒤에 배포하면 `FORWARD_HEADERS_STRATEGY=framework`로 실제 IP를 보게 해야 한다.

**같은 요청이 두 번 와도 세트는 하나**
`Idempotency-Key`가 같으면 기존 세트를 돌려준다. 같은 키로 동시에 들어오면 다들 '아직 없음'을 보고
각자 횟수를 깎다가 뒤 요청이 429를 받는 문제가 테스트에서 나와서, 같은 사용자 · 키 요청은 줄을 세웠다.
서버가 여러 대일 때는 DB 유니크 제약이 마지막으로 막는다.

**재시도는 조건부 UPDATE 한 문장**
'아직 실패 상태이고 횟수가 남았으면' 확인과 되돌리기를 한 문장으로 해서,
재시도 버튼을 동시에 여러 번 눌러도 컷은 한 번만 다시 만든다.

**샘플 이미지는 직접 만든다**
처음엔 쇼핑몰 상품 사진을 썼는데 사진 저작권 · 상표 문제가 있고, 광고 문구가 박혀 있어서 합성 입력으로도 맞지 않았다.
상품은 가상 브랜드로, 모델은 가상 인물로 Gemini에서 만들고, 배경을 순백으로 보정해 타일과 경계가 생기지 않게 했다.
시더는 제목 기준으로 없는 샘플만 넣고 예전 샘플은 지워서, DB를 지우지 않아도 샘플이 바뀐다.

**문구 규칙은 코드가 아니라 데이터, 예시가 곧 테스트**
규칙은 `copy-rules.yml`에 있고 규칙마다 '걸려야 하는 예시 · 걸리면 안 되는 예시'를 적는다.
서버가 켜질 때 정규식 · id 중복 · 예시를 검사해서 하나라도 틀리면 뜨지 않고,
테스트도 이 예시들로 자동으로 늘어난다. '재생 플라스틱'처럼 다른 뜻은 예외로 뺀다.

## 실행

JDK 17~24, Node 18 이상 필요.

먼저 `.env.example`을 `.env`로 복사하고 `JWT_SECRET`, `ADMIN_PASSWORD`를 채운다.

터미널 두 개에서 각각 실행 (Windows는 `gradlew` 대신 `.\gradlew.bat`)

```
cd backend
./gradlew bootRun        # http://localhost:8081
```

```
cd frontend
npm install
npm run dev              # http://localhost:5174
```

처음 띄우면 관리자 계정이랑 샘플 이미지가 들어간다. 기본 AI 엔진은 키 없이 도는 mock이라 바로 써 볼 수 있다.
초기화하려면 백엔드 끄고 `backend/data`, `backend/uploads` 지우면 됨.

## 설정

- `AI_PROVIDER` — `mock`(기본, 키 없이 동작) / `gemini` / `openai` / `fastapi`(`ai-server/` 따로 실행)
  mock은 상품 사진을 코드로 오려 붙이기만 한다. 실제 합성은 `gemini`(`GEMINI_API_KEY`)나 `openai`.
  둘 다 유료다. 배포 사이트는 `gemini`에 IP당 하루 4장(`DAILY_IMAGE_LIMIT_PER_IP`)을 걸고, 선불 크레딧만 쓰게 자동 충전을 꺼 뒀다.
- 소셜 로그인 — `.env`에 키를 넣은 곳만 버튼이 뜬다. 처음 로그인하면 그대로 가입된다.
  각 콘솔에 Redirect URI `{PUBLIC_BASE_URL}/api/auth/oauth/{google|kakao|naver}/callback`을 등록한다.

  | | 키 받는 곳 | 메모 |
  |---|---|---|
  | 카카오 | developers.kakao.com | REST API 키가 `KAKAO_CLIENT_ID`. 이메일은 비즈 앱이어야 받을 수 있어서 닉네임만 받음 |
  | 네이버 | developers.naver.com | 검수 전에는 멤버관리에 넣은 아이디만 로그인됨 |
  | 구글 | console.cloud.google.com | 테스트 상태에서는 테스트 사용자만 로그인됨 |

  같은 이메일로 이미 가입한 계정이 있으면 자동으로 합치지 않고 막는다 (남의 계정을 가져가는 것 방지).
  회원가입 때 이메일 인증을 하지 않아서, 합치면 남의 이메일로 먼저 가입해 둔 사람이 그 계정에 계속 들어올 수 있다.
  대신 기존 계정의 가입 방법을 알려 준다 ("이미 네이버로 가입된 이메일이에요. 네이버로 로그인해 주세요.").
- MySQL — `docker compose --env-file .env up -d` 후 `.env`의 `DB_URL` 바꾸기

## 배포

`kgjdev.com/pixely` — pupoo와 같은 Lightsail 서버(2GB)에 Docker로 올린다. HTTPS는 pupoo의 Caddy가 맡고 `/pixely`만 이쪽으로 넘겨준다.
하위 경로라 프론트는 `VITE_BASE_PATH`, 백엔드는 `PUBLIC_PATH`로 주소 앞에 `/pixely`를 붙인다. 메모리가 빠듯해서 DB는 H2 파일.
코드를 고친 뒤에는 서버에서 `git pull`부터 해야 반영된다. 순서는 [deploy/README.md](deploy/README.md).

환경 쪽 메모는 [DECISIONS.md](DECISIONS.md)에 적어 둠.

## 테스트

```
cd backend
./gradlew test           # 158개 (문구 규칙 예시 64개 포함)
```

```
cd frontend
npm run lint
npm run build
```

세트 쪽은 동시 요청(같은 키 4개 · 재시도 3개 동시)과 일부 실패 → 재시도 → zip까지 통합 테스트로 확인한다.

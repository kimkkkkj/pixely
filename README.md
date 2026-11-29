# PIXELY

상품 사진 한 장과 모델 이미지 한 장을 고르고 원하는 연출을 적으면, AI가 둘을 합성해 광고 컷을 만들어 줍니다.
오픈마켓 판매자가 모델 촬영 없이 상세페이지 이미지를 만들 수 있게 하려고 만들었습니다.

- Frontend: React 18, Vite, Zustand
- Backend: Spring Boot 3.5 (Java 17), JPA, Spring Security + JWT
- DB: H2 (개발), MySQL 8 (운영)
- AI: mock 합성기 / OpenAI 이미지 편집 / FastAPI + ComfyUI 중 선택

## 실행

JDK 17~24, Node.js 18 이상이 필요합니다.

```powershell
Copy-Item .env.example .env   # JWT_SECRET, ADMIN_PASSWORD 는 꼭 채우기

cd backend
.\gradlew.bat bootRun         # http://localhost:8081

cd frontend
npm install
npm run dev                   # http://localhost:5174
```

처음 실행하면 관리자 계정(`ADMIN_EMAIL`)과 공용 샘플(상품 14장, 가상 모델 8장)이 만들어집니다.
데이터를 처음 상태로 돌리려면 백엔드를 끄고 `backend/data`, `backend/uploads` 를 지우면 됩니다.

IntelliJ에서는 `backend/build.gradle` 을 Gradle 프로젝트로 연결한 뒤 `PixelyApplication` 을 실행하세요.
PC에 JDK 25 이상만 있으면 Gradle이 실행되지 않으니 17~24 중 하나를 지정해야 합니다.

## AI 엔진

`.env` 의 `AI_PROVIDER` 로 바꿉니다.

- `mock` (기본): 키 없이 동작합니다. 모델 위에 상품을 얹고 요청사항에 맞춰 톤만 보정하며, 결과에 "MOCK PREVIEW" 표시가 들어갑니다.
- `openai`: `OPENAI_API_KEY` 가 필요합니다. 두 이미지와 요청사항을 이미지 편집 API로 보냅니다.
- `fastapi`: `ai-server/` 를 따로 띄워서 씁니다. ComfyUI 워크플로우를 연결할 수 있습니다.

## 소셜 로그인

카카오·네이버·구글을 지원합니다. `.env` 에 키를 넣은 곳만 로그인 화면에 버튼이 나타납니다.
각 개발자 콘솔에 Redirect URI 를 `{PUBLIC_BASE_URL}/api/auth/oauth/{kakao|naver|google}/callback` 으로 등록하세요.
필요한 키 이름은 `.env.example` 맨 아래에 있습니다.

## 테스트

```powershell
cd backend;  .\gradlew.bat test
cd frontend; npm run lint; npm run build
```

## 구조

```
backend/     Spring Boot API (사용자 · 라이브러리 · 생성 · 공유 · 관리자)
frontend/    React 앱 (studio, history, admin, share, login)
ai-server/   선택: FastAPI 합성 서버
db/          MySQL 초기화 SQL
```

MySQL로 바꿀 때는 `db/init.sql` 로 DB와 계정을 만든 뒤 `.env` 의 `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` 를 바꾸면 됩니다.
테이블은 JPA가 자동으로 만듭니다.

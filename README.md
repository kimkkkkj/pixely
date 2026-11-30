# PIXELY

상품 사진이랑 모델 사진을 고르면 둘을 합성해서 광고 컷을 만들어 주는 웹 서비스.
모델 촬영 없이 상세페이지 이미지를 뽑아 보려고 만들었다.

React + Vite / Spring Boot 3.5 (Java 17) / H2, MySQL

## 실행

JDK 17~24, Node 18 이상 필요.

```
cp .env.example .env    # JWT_SECRET, ADMIN_PASSWORD 채우기

cd backend && ./gradlew bootRun     # :8081
cd frontend && npm i && npm run dev # :5174
```

처음 띄우면 관리자 계정이랑 샘플 이미지가 들어간다.
초기화하려면 `backend/data`, `backend/uploads` 지우면 됨.

## 설정

- `AI_PROVIDER` — `mock`(기본, 키 없이 동작) / `openai` / `fastapi`(`ai-server/` 따로 실행)
- 소셜 로그인 — `.env`에 카카오·네이버·구글 키를 넣은 것만 버튼이 뜬다.
  Redirect URI는 `{PUBLIC_BASE_URL}/api/auth/oauth/{provider}/callback`
- MySQL — `docker compose --env-file .env up -d` 후 `.env`의 `DB_URL` 바꾸기

## 테스트

```
cd backend && ./gradlew test
cd frontend && npm run lint && npm run build
```

# PIXELY

상품 사진이랑 모델 사진을 고르면 둘을 합성해서 광고 컷을 만들어 주는 웹 서비스.
모델 촬영 없이 상세페이지 이미지를 뽑아 보려고 만들었다.

React + Vite / Spring Boot 3.5 (Java 17) / H2, MySQL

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

처음 띄우면 관리자 계정이랑 샘플 이미지가 들어간다.
초기화하려면 백엔드 끄고 `backend/data`, `backend/uploads` 지우면 됨.

## 설정

- `AI_PROVIDER` — `mock`(기본, 키 없이 동작) / `openai` / `fastapi`(`ai-server/` 따로 실행)
- 소셜 로그인 — `.env`에 카카오·네이버·구글 키를 넣은 것만 버튼이 뜬다.
  Redirect URI는 `{PUBLIC_BASE_URL}/api/auth/oauth/{provider}/callback`
- MySQL — `docker compose --env-file .env up -d` 후 `.env`의 `DB_URL` 바꾸기

왜 이렇게 했는지 싶은 것들은 [DECISIONS.md](DECISIONS.md)에 적어 둠.

## 테스트

```
cd backend
./gradlew test
```

```
cd frontend
npm run lint
npm run build
```

# PIXELY

상품 사진 하나로 상세페이지에 쓸 광고 컷 세트(연출컷 · 텍스처 · 썸네일 · 사용법)를 한 번에 만들고,
상세페이지 문구가 화장품 광고 규정에 걸리는지 검사해 주는 웹 서비스. 포트폴리오용.

합성 한 장은 ChatGPT로도 된다. 판매자한테 귀찮은 건 상품마다 여러 장을 같은 규격으로 뽑고,
문구에 쓰면 안 되는 표현이 없는지 확인하는 반복 작업이라 거기에 집중했다.

**https://kgjdev.com/pixely** — 로그인 없이 스튜디오 · 문구 검수를 둘러볼 수 있고, 만들기는 가입 후 IP당 하루 4장(4컷 세트 1번).

React + Vite / Spring Boot 3.5 (Java 17) / H2, MySQL / Gemini 이미지 모델 / Docker · Caddy

| 스튜디오 | 문구 검수 |
| --- | --- |
| ![스튜디오](docs/screenshots/studio.jpg) | ![문구 검수](docs/screenshots/copy-check.jpg) |

![로그인](docs/screenshots/login.jpg)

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

`.env`에서 바꾼다.

- `AI_PROVIDER` — 기본은 `mock`(키 없이 동작). 실제 합성은 `gemini`(`GEMINI_API_KEY` 필요, 유료)
- 소셜 로그인 — 카카오 · 네이버 · 구글 키를 넣은 곳만 로그인 버튼이 뜬다.
- MySQL을 쓰려면 `docker compose --env-file .env up -d` 후 `DB_URL`을 바꾼다. 기본은 H2 파일 DB.

## 배포

https://kgjdev.com/pixely — AWS Lightsail 서버 한 대에 Docker로 올렸다. pupoo와 같은 서버를 쓴다.
자세한 순서는 [deploy/README.md](deploy/README.md).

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

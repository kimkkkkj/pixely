# 메모

나중에 "이거 왜 이렇게 했지?" 싶을 만한 것들.

**DB는 기본 H2**
로컬에서 바로 돌리려고 H2 파일 DB(MySQL 모드)를 기본으로 뒀다. `DB_URL`만 바꾸면 MySQL로 넘어간다.
docker compose MySQL은 로컬 MySQL이랑 안 겹치게 3307 포트.

**설정은 루트 `.env` 하나**
백엔드(`spring.config.import`), 프론트(Vite `envDir`), ai-server 모두 루트 `.env`를 읽는다.

**모델 샘플은 코드로 그린 가상 인물**
실제 인물 사진은 초상권 문제가 있어서 안 넣었다. 상품 샘플 14장만 실제 사진.

**H2 콘솔은 로컬에서만**
`H2_CONSOLE_ENABLED=true`일 때만 켜지고, 127.0.0.1 / ::1 접속만 허용.

**JDK**
Gradle 8.14가 Java 24까지만 돌아가서 `gradlew.bat`에 JDK 자동 탐색을 넣어 뒀다 (`~/.jdks`, Adoptium 등).
wrapper 업그레이드하면 다시 넣어야 함. 빌드 자체는 Java 17 toolchain.

**데스크톱 전용**
1024px 미만은 PC로 접속하라는 화면만 보여 준다. 공유 링크(`/share/...`)는 카톡 등에서 열리니까 폰에서도 열림.

**AI 엔진**
`openai`는 실제 키로는 아직 안 돌려 봤다 (요청 형식만 테스트). ComfyUI 연결도 실제 서버로는 미확인.

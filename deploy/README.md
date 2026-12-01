# 배포 (kgjdev.com/pixely)

pupoo 가 올라가 있는 Lightsail 서버에 같이 올린다. HTTPS 와 도메인은 pupoo 의 Caddy 가 맡고,
pixely 는 자기 컨테이너 두 개만 띄운다.

```
브라우저 ──HTTPS──> pupoo web (Caddy :443)
                     ├─ kgjdev.com/pupoo/...   → 푸푸
                     └─ kgjdev.com/pixely/...  → /pixely 를 떼고 pixely-web:80 으로
                                                  pixely-web (Caddy) ─┬─ /api, /files → backend:8081
                                                                      └─ 나머지        → 프론트 파일 (React, basename=/pixely)
                                                  backend ── H2 파일 DB · 업로드 사진 (도커 볼륨)
```

| 위치 | 하위 경로 설정 |
|---|---|
| 프론트 빌드 (`web.Dockerfile`) | `VITE_BASE_PATH=/pixely` → Vite `base`, 라우터 `basename`, API 호출 `/pixely/api/...` |
| 백엔드 (`docker-compose.yml`) | `PUBLIC_PATH=/pixely` → 이미지 주소 `/pixely/files/...`, 소셜 로그인 쿠키 경로 `/pixely/api/auth/oauth` |
| pupoo `deploy/Caddyfile` | `/pixely/*` 를 `/pixely` 를 떼고 `pixely-web:80` 으로 |

로컬 개발(`npm run dev`, `bootRun`)은 이 값들이 없어서 지금처럼 루트(`/`)에서 동작한다.

DB 는 H2 파일(MySQL 모드)이다. 2GB 서버에 pupoo 의 MySQL 이 이미 떠 있어서 하나 더 띄우지 않았다.

## 1. 코드 받기 (서버에서, 처음 1번)
pupoo 가 이미 떠 있어야 한다 (`docker network ls` 에 `pupoo_default` 가 있으면 된다).
```bash
cd ~
git clone https://github.com/kimkkkkj/pixely.git
cd pixely/deploy
```
저장소가 private 이면 GitHub 아이디와 Personal Access Token(이 저장소 Contents Read-only)이 필요하다.

## 2. 환경 변수
```bash
cp .env.example .env
openssl rand -base64 48   # → JWT_SECRET
openssl rand -base64 18   # → ADMIN_PASSWORD (관리자 로그인 비밀번호, 따로 적어 둘 것)
nano .env                 # 위 두 값 + GEMINI_API_KEY
```
- `AI_PROVIDER=gemini` 면 실제 합성(유료)이다. 크레딧이 다 떨어지면 만들기가 실패로 표시된다. 비용 없이 두려면 `mock`.
- 만들기 · 다시 만들기는 IP당 하루 4번(`DAILY_GENERATION_LIMIT_PER_IP`). 관리자는 세지 않는다.
- 소셜 로그인을 켜려면 각 콘솔에 Redirect URI 를 등록하고 키를 넣는다.
  - `https://kgjdev.com/pixely/api/auth/oauth/kakao/callback`
  - `https://kgjdev.com/pixely/api/auth/oauth/naver/callback`
  - `https://kgjdev.com/pixely/api/auth/oauth/google/callback`
  - 카카오는 플랫폼(Web) 사이트 도메인에 `https://kgjdev.com`, 네이버는 서비스 URL 에 `https://kgjdev.com/pixely` 도 넣는다.

## 3. 실행
2GB 서버라 하나씩 빌드한다 (같이 빌드하면 메모리가 모자라 멈출 수 있다).
```bash
cd ~/pixely/deploy
docker compose build backend    # 처음엔 5~15분
docker compose build web
docker compose up -d
docker compose logs -f backend  # "Started PixelyApplication" 이 나오면 준비 완료 (Ctrl+C)
```
처음 켜질 때 관리자 계정과 샘플(상품 21 · 모델 9)이 들어간다.

## 4. pupoo Caddy 에 /pixely 길 열기 (처음 1번)
pupoo 저장소의 `deploy/Caddyfile` 에 `/pixely` 블록이 있다. 받아서 web 만 다시 빌드한다.
```bash
cd ~/pupoo-pet-event-platform
git pull
cd deploy && docker compose up -d --build web
```

## 5. 확인
1. `https://kgjdev.com/pixely` → 스튜디오 화면, 상품 · 모델 사진이 보이는지
2. 새로고침(F5)해도 화면이 유지되는지 (예: `/pixely/copy-check`)
3. 회원가입 → 세트 만들기 → 결과 이미지와 zip 다운로드
4. 관리자: `ADMIN_EMAIL` / `ADMIN_PASSWORD` 로 로그인 → 상단 관리자 메뉴
5. 푸푸(`https://kgjdev.com/pupoo`)가 그대로 동작하는지

## 운영
```bash
cd ~/pixely/deploy

# 코드 업데이트 후 다시 배포 (끝나면 빌드 캐시 정리)
git pull && docker compose build backend && docker compose build web && docker compose up -d && docker builder prune -f

# 로그
docker compose logs -f --tail=200 backend
docker compose logs -f --tail=200 web

# 메모리 (pupoo 와 같이 쓴다)
docker stats --no-stream
free -h

# 백업: DB + 업로드 사진 (백엔드를 잠깐 멈추고 묶는다)
docker compose stop backend
docker run --rm -v pixely_data:/d -v pixely_uploads:/u -v ~:/b alpine tar czf /b/pixely_$(date +%F).tgz -C / d u
docker compose start backend

# 처음 상태로 초기화 (계정 · 기록 · 업로드 모두 삭제 → 다음 실행 때 관리자 · 샘플 다시 생성)
docker compose down
docker volume rm pixely_data pixely_uploads
docker compose up -d
```

## 키 · 비밀번호 바꾸기
`.env` 를 고치고 백엔드만 다시 띄우면 된다 (`up -d` 가 바뀐 값을 보고 컨테이너를 새로 만든다).
```bash
cd ~/pixely/deploy
nano .env                      # GEMINI_API_KEY 또는 ADMIN_PASSWORD 수정
docker compose up -d backend
docker compose logs --tail=30 backend   # 관리자 비밀번호를 바꿨으면 "Admin password updated" 가 보인다
```
- Gemini 키: AI Studio → API keys 에서 새 키를 만들어 넣고, 확인되면 예전 키를 삭제한다.
- 관리자 비밀번호: 화면에서 바꾸는 기능은 없고 `ADMIN_PASSWORD` 가 기준이다. 켜질 때 저장된 값과 다르면 그 값으로 바뀐다.
- `JWT_SECRET` 을 바꾸면 로그인해 있던 사람은 모두 다시 로그인해야 한다.

## 서버 보안 업데이트
```bash
sudo apt-get update && sudo apt-get -y upgrade
[ -f /var/run/reboot-required ] && sudo reboot   # 커널 업데이트가 있으면 재부팅 (컨테이너는 자동으로 다시 켜진다)
```
배포판 버전을 올리는 `do-release-upgrade` 는 하지 않는다.

## 빌드 후 정리
서버에서 빌드하면 빌드 캐시가 쌓여 디스크 · dockerd 메모리를 차지한다. 배포가 끝나면 한 번 비운다.
```bash
docker builder prune -f
```

## 문제 해결
- **`network pupoo_default declared as external, but could not be found`**: pupoo 를 먼저 띄운다 (`cd ~/pupoo-pet-event-platform/deploy && docker compose up -d`).
- **`kgjdev.com/pixely` 가 502**: pixely 가 꺼져 있거나 아직 뜨는 중. `docker compose ps` 로 web · backend 가 Up 인지, pupoo web 을 다시 빌드했는지 확인.
- **화면은 나오는데 사진 · 목록이 안 나옴**: 개발자도구 Network 에서 요청이 `/pixely/api/...`, 이미지가 `/pixely/files/...` 인지 확인. `/api/...` 로 나가면 web 을 다시 빌드한다.
- **소셜 로그인 후 "로그인 요청이 만료"**: 응답 헤더 `Set-Cookie` 의 `Path=/pixely/api/auth/oauth` 확인 (`PUBLIC_PATH` 누락).
- **모든 사람이 하루 제한에 같이 걸림**: 백엔드가 실제 IP 를 못 보는 것. `FORWARD_HEADERS_STRATEGY=framework` 와 `deploy/Caddyfile` 의 `trusted_proxies` 확인.
- **빌드 중 서버가 멈춤 / 느려짐**: 메모리 부족. `free -h` 로 스왑을 확인하고 한 번에 하나씩 빌드한다. 계속 모자라면 Lightsail 을 4GB 요금제로 올린다.

# 따라쟁이 릴스 🎬

말하면 캐릭터가 **헬륨 목소리 + 8비트 BGM**으로 춤추며 따라하는 9:16 숏폼 릴스 메이커.
React + Tailwind CSS, 백엔드 없이 브라우저 내장 기능(Web Audio · Canvas · WebGL · MediaRecorder · Web Share)만 사용합니다.

## 실행

```bash
npm install
npm run dev      # http://localhost:5173 (휴대폰 테스트는 같은 와이파이에서 --host 주소로)
npm run build    # dist/ 를 아무 정적 호스팅(GitHub Pages, Netlify 등)에 올리면 끝
```

> 마이크는 **HTTPS 또는 localhost** 에서만 동작합니다. 휴대폰 실기기 테스트는 배포 후 HTTPS 주소로 접속하세요.

## 화면 구성

- **랜딩** (`src/Landing.jsx`) — 서비스 소개, 생성 예시 카드, 3단계 사용법, SNS 링크, 개인정보처리방침·요금제 모달
- **스튜디오** — 상단 탭으로 두 모드 전환
  - 🎈 **목소리 변조** (`src/Studio.jsx`) — 10초 녹음 → 헬륨/다람쥐/외계인 변조 + 8비트 BGM + 춤추는 캐릭터 → 9:16 영상 저장
  - 🎭 **듀엣 챌린지** (`src/Challenge.jsx`) — 제시음 듣기 → 5초 성대모사 → 싱크로율 채점 → 2분할 듀엣 → 15초 릴스 저장 · 도전장 링크

## 엔진 (`src/engine/`)

| 파일 | 역할 |
| --- | --- |
| `characters.js` | 캐릭터 SVG 레이어(몸/팔/머리 × 입모양 5단계 × 눈깜빡임) |
| `cat3d.js` | 3D 직장냥이 (three.js, 코드로 만든 모델). 고를 때만 불러오고, 안 되는 기기는 2D 로 표시 |
| `scenes.js` | 3D 캐릭터의 연출 목록(기본·칼퇴 결투), 배경 영상 자리(`BACKDROPS`) |
| `duel3d.js` · `duelFx.js` | '칼퇴 결투' 컷신: 박자에 맞춘 카메라 컷·타격 정지 / 하늘·눈보라·불길·참격 셰이더와 화면 후처리. 연출을 고를 때만 로드 |
| `renderer.js` | 목소리 변조 모드 9:16 캔버스 렌더러, 캐릭터 포즈/그리기 공용 함수 |
| `audio.js` | 마이크 PCM 녹음, 재생, 음량 측정 |
| `voice.js` | 그레인 피치시프트(헬륨), 리샘플(다람쥐), 링모듈레이션(외계인) |
| `bgm.js` | 펄스파/삼각파/노이즈 8비트 시퀀서 |
| `cues.js` | 제시음 5종 Web Audio 합성 (젖소·경운기·경찰차·수탉·UFO) |
| `score.js` | 볼륨 커브·길이·음높이 패턴 비교 → 싱크로율(55~98) + 심사평 |
| `challengeRenderer.js` | 셀카 필터(볼록렌즈·스티커·흔들림), 2분할 듀엣, 점수 공개, 릴스 타임라인 |
| `stickers.js` | 제시어별 귀·코·모자 SVG 스티커 |
| `capture.js` | 캔버스+오디오 → MediaRecorder 영상 (mp4 우선, 미지원 시 webm) |
| `share.js` | 공유 링크(`#c=…`), 도전장 링크(`?challenge=cow&score=87`) |

## 출시 전에 채울 것

- `src/config.js` — 공식 SNS 주소, 운영자/개인정보 보호책임자 정보(개인정보처리방침에 표시)
- 결제: `src/App.jsx` 의 `subscribe()` 에 PG 결제창 연동 (현재는 "준비 중" 안내만 표시)
- 광고: `AdBanner.jsx`(320×50), `UnlockGate.jsx`(리워드 광고) 의 자리표시자를 실제 광고 SDK 로 교체
- (선택) 칼퇴 결투 배경 영상: 파일을 `public/backdrops/` 에 넣고 `src/engine/scenes.js` 의 `BACKDROPS.duel.src` 에 `'backdrops/파일.mp4'` 로 적기. 비워두면 코드로 그린 하늘을 씁니다
- 유튜브·인스타·틱톡 자동 업로드는 각 플랫폼 계정 연동(서버·API 심사)이 필요 — 현재 화면에는 "준비 중"으로만 표시하고, "인스타에 올리기"는 캡션 복사 + 기기 공유 시트로 연결 (캡션은 `src/config.js` 의 `SHARE_CAPTION`)

## 영상 조립 도구 (`tools/`)

웹 앱과 별개로, AI 로 뽑은 컷 영상을 내 컴퓨터에서 한 편으로 묶는 스크립트입니다. `ffmpeg` 와 `whisper-cli`(`brew install whisper-cpp`) 가 필요합니다.

```bash
# 컷 폴더(01.mp4, 02.mp4 …)를 이어 붙이고 배경음악·내레이션·자막을 얹기 → cuts-final.mp4
tools/assemble.sh cuts -m bgm.mp3 -n narration.mp3 -s
tools/assemble.sh cuts --size 1080x1920        # 릴스 세로

# 영상·음성의 말소리를 글(.txt)과 자막(.srt)으로 받아 적기
tools/transcribe.sh video.mp4 ko
```

옵션 전체는 `tools/assemble.sh --help`. whisper 모델은 `~/.cache/whisper-cpp/` 에 두고, 다른 모델을 쓰려면 `WHISPER_MODEL` 에 경로를 넣습니다.

## 배포 (GitHub Pages)

`.github/workflows/deploy-pages.yml` 이 푸시할 때마다 빌드 후 Pages 에 배포합니다.
처음 한 번만 **Settings → Pages → Build and deployment → Source: GitHub Actions** 로 설정하세요.

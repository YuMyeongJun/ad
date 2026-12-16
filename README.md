# 따라쟁이 릴스 🎬

말하면 캐릭터가 **헬륨 목소리 + 8비트 BGM**으로 춤추며 따라하는 9:16 숏폼 릴스 메이커.
React + Tailwind CSS, 백엔드 없이 브라우저 내장 기능(Web Audio · Canvas · MediaRecorder · Web Share)만 사용합니다.

## 실행

```bash
npm install
npm run dev      # http://localhost:5173 (휴대폰 테스트는 같은 와이파이에서 --host 주소로)
npm run build    # dist/ 를 아무 정적 호스팅(GitHub Pages, Netlify 등)에 올리면 끝
```

> 마이크는 **HTTPS 또는 localhost** 에서만 동작합니다. 휴대폰 실기기 테스트는 배포 후 HTTPS 주소로 접속하세요.

## 기능

| 기능 | 구현 |
| --- | --- |
| 캐릭터 3종 (🦖 아기공룡 · 🐱 직장냥이 · 👽 외계인) | `src/engine/characters.js` — SVG 레이어(몸/팔/머리×입모양 5단계×눈깜빡임)를 캔버스에서 피벗 회전 |
| 마이크 녹음 (최대 10초) + 볼륨 반응 | `src/engine/audio.js` — PCM 직접 수집, AnalyserNode RMS → 입 크기·몸 흔들림 |
| 목소리 변조 | `src/engine/voice.js` — 그레인 OLA 피치시프트(🎈헬륨 ×1.75), 리샘플(🐿️다람쥐), 링모듈레이션(👾외계인) |
| 8비트 BGM | `src/engine/bgm.js` — 펄스파/삼각파/노이즈 칩튠 시퀀서, 캐릭터별 곡 |
| 쇼츠 자막 편집 | 무대 위 입력창에서 바로 수정, 영상 저장 시 캔버스에 같은 위치·크기로 렌더 |
| 릴스/쇼츠용 영상 저장 | `canvas.captureStream` + 오디오 스트림 → MediaRecorder (mp4 우선, 미지원 시 webm), 720×1280 |
| 친구에게 링크 공유 | 캐릭터·자막·목소리 설정을 URL 해시에 담아 Web Share API / 클립보드 복사 |
| 광고 배너 영역 | `src/components/AdBanner.jsx` — 320×50 플레이스홀더 (애드센스 `<ins>` 로 교체) |

## 배포 (GitHub Pages)

`.github/workflows/deploy-pages.yml` 이 푸시할 때마다 빌드 후 Pages 에 배포합니다.
처음 한 번만 **Settings → Pages → Build and deployment → Source: GitHub Actions** 로 설정하세요.

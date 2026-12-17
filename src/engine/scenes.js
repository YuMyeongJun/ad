// 3D 캐릭터의 연출(장면) 목록 — three.js 없이 화면·공유 링크에서도 쓰도록 따로 둔다.
export const SCENES = [
  { id: 'basic', emoji: '🎤', name: '기본' },
  { id: 'duel', emoji: '🔥', name: '칼퇴 결투', outroBeats: 5 }, // 말이 끝난 뒤 마지막 일격까지 보여줄 시간
]
/** 목소리 뒤에 이어질 박자 수. 연출은 3D 캐릭터에만 적용된다 (undefined = 기본값) */
export const outroOf = (is3d, id) => (is3d ? SCENES.find((s) => s.id === id)?.outroBeats : undefined)
export const isScene = (id) => SCENES.some((s) => s.id === id)

/**
 * 장면별 배경 영상 자리. 파일을 public/backdrops/ 에 넣고 src 를 'backdrops/파일이름.mp4' 로 적으면
 * 코드로 그린 하늘 대신 그 영상이 반복 재생된다. (세로 9:16 · 720p · 소리 없는 10초 안팎 권장)
 * src 가 null 이거나 파일이 없거나 재생에 실패하면 코드로 그린 하늘을 쓴다.
 * set: 영상 위에도 시계·부장님 그림자·빌딩을 세울지
 */
export const BACKDROPS = {
  duel: { src: null, set: true },
}

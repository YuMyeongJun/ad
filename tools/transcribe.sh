#!/bin/bash
# 영상·음성 파일의 말소리를 글(.txt)과 자막(.srt)으로 받아 적습니다. (whisper.cpp, 내 컴퓨터에서만 실행)
#
# 사용법:  tools/transcribe.sh <영상 또는 음성 파일> [언어]
#   언어: ko(기본) · en · ja · auto(자동 감지)
#   결과: 입력 파일 옆에 같은 이름의 .txt 와 .srt
#
# 모델 파일을 바꾸려면 WHISPER_MODEL 환경변수에 경로를 넣으세요.
set -euo pipefail

MODEL="${WHISPER_MODEL:-$HOME/.cache/whisper-cpp/ggml-large-v3-turbo-q5_0.bin}"

if [ $# -lt 1 ]; then
  sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'
  exit 1
fi
IN="$1"
LANG_CODE="${2:-ko}"

[ -f "$IN" ] || { echo "파일이 없습니다: $IN" >&2; exit 1; }
[ -f "$MODEL" ] || { echo "whisper 모델이 없습니다: $MODEL" >&2; exit 1; }
command -v whisper-cli >/dev/null || { echo "whisper-cli 가 없습니다. brew install whisper-cpp 로 설치하세요." >&2; exit 1; }

if ! ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$IN" | grep -q .; then
  echo "이 파일에는 소리가 없습니다: $IN" >&2
  exit 1
fi

OUT="${IN%.*}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# whisper 는 16kHz 모노 WAV 를 받습니다.
ffmpeg -v error -y -i "$IN" -vn -ac 1 -ar 16000 "$TMP/audio.wav"
# 자막 한 줄이 너무 길어지지 않게 끊습니다.
whisper-cli -m "$MODEL" -l "$LANG_CODE" -np -ml 40 -sow -otxt -osrt -of "$OUT" "$TMP/audio.wav" >/dev/null 2>"$TMP/log" \
  || { cat "$TMP/log" >&2; exit 1; }

echo "받아쓰기 완료:"
echo "  $OUT.txt"
echo "  $OUT.srt"

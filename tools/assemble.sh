#!/bin/bash
# 컷 영상들을 이름순으로 이어 붙이고 배경음악·내레이션·자막을 얹어 완성본 한 편을 만듭니다. (ffmpeg, 내 컴퓨터에서만 실행)
#
# 사용법:  tools/assemble.sh <컷 폴더> [옵션]
#
#   -o, --out 파일        결과 파일 (기본: <컷 폴더>-final.mp4, 컷 폴더 바로 옆)
#   -m, --music 파일      배경음악. 영상보다 짧으면 반복하고, 끝에서 서서히 줄입니다
#   -n, --narration 파일  내레이션 음성. 영상 처음부터 깔립니다
#   -s, --subs [파일]     자막. .srt 를 주면 그걸 쓰고, 안 주면 내레이션을 받아 적어 만듭니다
#       --size 가로x세로  화면 크기 (기본 1920x1080, 릴스 세로는 1080x1920)
#       --fps 숫자        초당 프레임 (기본 30)
#       --music-vol 숫자  배경음악 음량 (기본 0.8)
#       --clip-vol 숫자   컷에 원래 들어 있는 소리의 음량 (기본 1.0, 0 이면 끔)
#       --lang 언어       자막 받아쓰기 언어 (기본 ko)
#
# 컷은 폴더 안의 mp4·mov·webm·mkv 파일을 이름순으로 씁니다. 01.mp4, 02.mp4 … 처럼 번호를 붙이세요.
# 화면 비율이 다른 컷은 잘리지 않게 줄여서 위아래(또는 좌우)를 검게 채웁니다.
set -euo pipefail

usage() { sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }
die() { echo "$*" >&2; exit 1; }

FFMPEG="${FFMPEG:-ffmpeg}"
SIZE="1920x1080"; FPS=30; MUSIC=""; NARR=""; SUBS=0; SRT=""; OUT=""
MUSIC_VOL="0.8"; CLIP_VOL="1.0"; LANG_CODE="ko"; DIR=""

while [ $# -gt 0 ]; do
  case "$1" in
    -o|--out) OUT="${2:?}"; shift 2 ;;
    -m|--music) MUSIC="${2:?}"; shift 2 ;;
    -n|--narration) NARR="${2:?}"; shift 2 ;;
    -s|--subs)
      SUBS=1; shift
      if [ $# -gt 0 ] && [[ "$1" == *.srt ]]; then SRT="$1"; shift; fi ;;
    --size) SIZE="${2:?}"; shift 2 ;;
    --fps) FPS="${2:?}"; shift 2 ;;
    --music-vol) MUSIC_VOL="${2:?}"; shift 2 ;;
    --clip-vol) CLIP_VOL="${2:?}"; shift 2 ;;
    --lang) LANG_CODE="${2:?}"; shift 2 ;;
    -h|--help) usage ;;
    -*) die "모르는 옵션: $1" ;;
    *) [ -z "$DIR" ] || die "컷 폴더는 하나만 줄 수 있습니다: $1"; DIR="$1"; shift ;;
  esac
done

[ -n "$DIR" ] || usage
[ -d "$DIR" ] || die "폴더가 없습니다: $DIR"
[[ "$SIZE" =~ ^[0-9]+x[0-9]+$ ]] || die "--size 는 1920x1080 같은 꼴이어야 합니다: $SIZE"
W="${SIZE%x*}"; H="${SIZE#*x}"
[ -z "$MUSIC" ] || [ -f "$MUSIC" ] || die "배경음악 파일이 없습니다: $MUSIC"
[ -z "$NARR" ] || [ -f "$NARR" ] || die "내레이션 파일이 없습니다: $NARR"
[ -z "$SRT" ] || [ -f "$SRT" ] || die "자막 파일이 없습니다: $SRT"
if [ "$SUBS" = 1 ] && [ -z "$SRT" ] && [ -z "$NARR" ]; then
  die "자막을 만들려면 .srt 파일을 주거나 --narration 으로 내레이션을 주세요."
fi

abspath() { echo "$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"; }
[ -z "$MUSIC" ] || MUSIC="$(abspath "$MUSIC")"
[ -z "$NARR" ] || NARR="$(abspath "$NARR")"

DIR="${DIR%/}"
OUT="${OUT:-$DIR-final.mp4}"
OUT_ABS="$(cd "$(dirname "$OUT")" && pwd)/$(basename "$OUT")"

# 컷 목록 (이름순). 이전에 만든 결과 파일은 뺍니다.
CLIPS=()
while IFS= read -r f; do
  [ "$(cd "$(dirname "$f")" && pwd)/$(basename "$f")" = "$OUT_ABS" ] && continue
  CLIPS+=("$f")
done < <(find "$DIR" -maxdepth 1 -type f \( -iname '*.mp4' -o -iname '*.mov' -o -iname '*.webm' -o -iname '*.mkv' \) | sort)
[ "${#CLIPS[@]}" -gt 0 ] || die "컷 영상이 없습니다: $DIR"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# 1) 컷마다 크기·프레임·소리 형식을 똑같이 맞춥니다. 소리가 없는 컷에는 무음을 넣습니다.
echo "컷 ${#CLIPS[@]}개를 ${W}x${H} ${FPS}fps 로 맞추는 중…"
VF="scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${FPS},format=yuv420p"
: > "$TMP/list.txt"
i=0
for f in "${CLIPS[@]}"; do
  i=$((i + 1))
  part="$TMP/$(printf '%03d' "$i").mp4"
  if ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$f" | grep -q .; then
    "$FFMPEG" -v error -y -i "$f" -vf "$VF" -af "volume=${CLIP_VOL},aresample=48000" -ac 2 \
      -c:v libx264 -preset fast -crf 16 -c:a aac -b:a 192k -shortest "$part"
  else
    "$FFMPEG" -v error -y -i "$f" -f lavfi -i anullsrc=r=48000:cl=stereo -vf "$VF" \
      -map 0:v:0 -map 1:a:0 -c:v libx264 -preset fast -crf 16 -c:a aac -b:a 192k -shortest "$part"
  fi
  echo "file '$part'" >> "$TMP/list.txt"
  echo "  $(basename "$f")"
done

# 2) 이어 붙이기
"$FFMPEG" -v error -y -f concat -safe 0 -i "$TMP/list.txt" -c copy "$TMP/joined.mp4"
DUR="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$TMP/joined.mp4")"

# 3) 자막 준비
if [ "$SUBS" = 1 ] && [ -z "$SRT" ]; then
  echo "내레이션을 받아 적어 자막을 만드는 중…"
  cp "$NARR" "$TMP/narration.${NARR##*.}"
  "$(dirname "$0")/transcribe.sh" "$TMP/narration.${NARR##*.}" "$LANG_CODE" >/dev/null
  SRT="$TMP/narration.srt"
fi

BURN=0
if [ -n "$SRT" ]; then
  cp "$SRT" "${OUT%.*}.srt" 2>/dev/null || true
  if "$FFMPEG" -hide_banner -filters 2>/dev/null | grep -q ' subtitles '; then
    BURN=1
    cp "$SRT" "$TMP/subs.srt"
  else
    echo "알림: 이 ffmpeg 는 자막을 화면에 새길 수 없어, 자막 파일만 따로 저장합니다 → ${OUT%.*}.srt" >&2
    echo "      화면에 새기려면 'brew install ffmpeg-full' 후 FFMPEG=\$(brew --prefix ffmpeg-full)/bin/ffmpeg 를 앞에 붙여 다시 실행하세요." >&2
  fi
fi

# 4) 소리 섞기 + 자막 새기기
INPUTS=(-i "$TMP/joined.mp4")
AMIX="[0:a]anull[a0]"; LABELS="[a0]"; N=1
if [ -n "$MUSIC" ]; then
  INPUTS+=(-stream_loop -1 -i "$MUSIC")
  FADE_AT="$(awk -v d="$DUR" 'BEGIN { s = d - 1.5; if (s < 0) s = 0; print s }')"
  AMIX="$AMIX;[$N:a]aresample=48000,volume=${MUSIC_VOL},atrim=0:${DUR},afade=t=out:st=${FADE_AT}:d=1.5[a$N]"
  LABELS="$LABELS[a$N]"; N=$((N + 1))
fi
if [ -n "$NARR" ]; then
  INPUTS+=(-i "$NARR")
  AMIX="$AMIX;[$N:a]aresample=48000,atrim=0:${DUR}[a$N]"
  LABELS="$LABELS[a$N]"; N=$((N + 1))
fi
FILTER="$AMIX;${LABELS}amix=inputs=${N}:duration=first:normalize=0,alimiter=limit=0.95[aout]"

echo "완성본을 만드는 중…"
if [ "$BURN" = 1 ]; then
  FONT_SIZE=$((H / 45))
  FILTER="$FILTER;[0:v]subtitles=subs.srt:force_style='FontName=Apple SD Gothic Neo,FontSize=${FONT_SIZE},Outline=2,MarginV=40'[vout]"
  (cd "$TMP" && "$FFMPEG" -v error -y "${INPUTS[@]}" -filter_complex "$FILTER" -map "[vout]" -map "[aout]" \
    -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -t "$DUR" -movflags +faststart "$OUT_ABS")
else
  "$FFMPEG" -v error -y "${INPUTS[@]}" -filter_complex "$FILTER" -map 0:v -map "[aout]" \
    -c:v copy -c:a aac -b:a 192k -t "$DUR" -movflags +faststart "$OUT_ABS"
fi

printf '완성: %s (%.1f초, %sx%s)\n' "$OUT" "$DUR" "$W" "$H"

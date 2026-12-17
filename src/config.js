// 서비스 운영 정보 — 실제 출시 전에 이 파일만 채우면 랜딩/모달 전체에 반영됩니다.
export const SERVICE_NAME = "따라쟁이 릴스";

// TODO(운영자): 실제 공식 계정 주소로 교체하세요. (현재는 각 플랫폼 홈으로 연결되는 자리표시자)
export const SOCIAL_LINKS = [
  {
    id: "instagram",
    name: "Instagram",
    href: "https://www.instagram.com/ttara.reels/",
  },
  { id: "youtube", name: "YouTube", href: "https://www.youtube.com/" },
  { id: "tiktok", name: "TikTok", href: "https://www.tiktok.com/" },
];

// TODO(운영자): 개인정보처리방침에 표시되는 필수 기재 사항. 비워두면 "(운영자 정보 입력 필요)"로 표시됩니다.
export const OPERATOR = {
  name: "", // 상호 또는 운영자명
  privacyOfficer: "", // 개인정보 보호책임자 성명/직책
  email: "", // 문의 이메일
};
export const PRIVACY_EFFECTIVE_DATE = "2026년 12월 16일";

export const PLANS = {
  free: {
    name: "무료",
    price: "0원",
    features: ["광고 포함", "영상에 워터마크 표시", "기본 캐릭터 3종"],
  },
  pro: {
    name: "PRO",
    price: "월 4,900원",
    features: [
      "광고 없이 이용",
      "워터마크 제거",
      "유튜브·인스타·틱톡 자동 업로드 무제한",
    ],
  },
};

// 리워드 광고(자리표시자) 시청 시간(초). 실제 광고 SDK 연동 시 SDK 콜백으로 대체하세요.
export const REWARD_AD_SECONDS = 5;

import Modal from './Modal'
import { OPERATOR, PRIVACY_EFFECTIVE_DATE, SERVICE_NAME } from '../config'

const todo = (v) => v || '(운영자 정보 입력 필요)'

const H = ({ children }) => <h3 className="mt-5 mb-1.5 text-[13px] font-extrabold text-white">{children}</h3>
const P = ({ children }) => <p className="text-[12.5px] leading-relaxed text-white/65">{children}</p>
const Li = ({ children }) => <li className="text-[12.5px] leading-relaxed text-white/65">{children}</li>
const A = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="text-[#A9C4FF] underline underline-offset-2">{children}</a>
)

/** 개인정보처리방침 (개인정보 보호법 제30조 기재 사항 기준) */
export default function PrivacyModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="개인정보처리방침" subtitle={`시행일 ${PRIVACY_EFFECTIVE_DATE}`} z={70}>
      <div className="pb-2">
        <P>
          {todo(OPERATOR.name)}(이하 ‘운영자’)은(는) 「개인정보 보호법」 제30조에 따라 정보주체의 개인정보를 보호하고 이와 관련한 고충을
          신속하게 처리하기 위하여 다음과 같이 {SERVICE_NAME}(이하 ‘서비스’)의 개인정보처리방침을 수립·공개합니다.
        </P>

        <H>제1조 (처리하는 개인정보 항목 및 처리 목적)</H>
        <ul className="grid list-disc gap-1 pl-4">
          <Li>서비스는 회원가입 절차가 없으며, 이름·연락처 등 이용자를 식별할 수 있는 정보를 직접 수집하지 않습니다.</Li>
          <Li>
            <b className="text-white/90">마이크 음성 데이터</b>: 이용자가 녹음한 음성은 목소리 변조 및 영상 생성을 위해{' '}
            <b className="text-white/90">이용자의 브라우저(기기) 안에서만 처리</b>되며, 운영자의 서버로 전송되거나 서버에 저장되지 않습니다.
            녹음 데이터와 생성된 영상은 페이지를 닫거나 새로고침하면 브라우저 메모리에서 삭제됩니다.
          </Li>
          <Li>마이크는 이용자가 브라우저 권한 요청에 동의하고 녹음 버튼을 누른 동안에만 사용됩니다.</Li>
          <Li>
            <b className="text-white/90">카메라 영상 데이터</b>: 듀엣 챌린지에서 이용자가 ‘내 얼굴 셀카’ 모드를 선택한 경우, 셀카 영상은 화면
            표시·필터 적용 및 영상 생성을 위해 <b className="text-white/90">이용자의 브라우저(기기) 안에서만 처리</b>되며, 운영자의 서버로
            전송되거나 서버에 저장되지 않습니다. 촬영한 영상은 페이지를 닫거나 새로고침하면 브라우저 메모리에서 삭제됩니다.
          </Li>
          <Li>
            카메라는 이용자가 브라우저 권한 요청에 동의하고 셀카 모드를 켜 둔 동안에만 사용되며(녹화 전 미리보기 포함), 캐릭터 아바타
            모드로 바꾸거나 듀엣 챌린지 화면을 나가면 꺼집니다. 카메라를 허용하지 않아도 아바타 모드로 이용할 수 있습니다.
          </Li>
          <Li>서비스는 얼굴 인식 기술을 사용하지 않으며, 얼굴 특징정보를 추출하거나 이용자를 식별하지 않습니다.</Li>
          <Li>이용자가 완성된 영상을 직접 저장하거나 다른 앱으로 공유하는 경우, 이후의 처리는 해당 기기·앱의 정책을 따릅니다.</Li>
          <Li>
            링크 공유 기능을 사용할 경우, 이용자가 선택한 캐릭터·연출·자막 문구·목소리 설정이 공유 링크 주소(URL)에 포함됩니다. 음성과
            카메라 영상은 포함되지 않습니다.
          </Li>
          <Li>
            도전장 링크에는 제시음 종류와 싱크로율 점수만 포함되며, 음성과 카메라 영상은 포함되지 않습니다. 링크를 열면 이 값이 접속 주소의
            일부로 호스팅 사업자에게 전달될 수 있습니다.
          </Li>
          <Li>서비스 이용 과정에서 접속 IP 주소, 브라우저 종류, 접속 일시, 쿠키 등이 호스팅·광고 사업자에 의해 자동으로 생성·수집될 수 있습니다.</Li>
        </ul>

        <H>제2조 (쿠키 및 맞춤형 광고에 관한 사항)</H>
        <ul className="grid list-disc gap-1 pl-4">
          <Li>
            서비스는 Google AdSense 등 제3자 광고 사업자의 광고를 게재하며, 이들 사업자는 쿠키(행태정보)를 사용하여 이용자의 본 서비스 및 다른
            웹사이트 방문 기록을 기반으로 맞춤형 광고를 제공할 수 있습니다.
          </Li>
          <Li>수집되는 행태정보: 광고 식별자(쿠키), 방문·이용 기록, 기기·브라우저 정보. 운영자는 이 정보로 개인을 식별하지 않습니다.</Li>
          <Li>
            이용자는 브라우저 설정에서 쿠키 저장을 거부·삭제할 수 있으며,{' '}
            <A href="https://adssettings.google.com">Google 광고 설정</A>에서 맞춤형 광고를 해제할 수 있습니다. Google의 정보 이용 방식은{' '}
            <A href="https://policies.google.com/technologies/partner-sites">Google 파트너 사이트 정책</A>에서 확인할 수 있습니다.
          </Li>
          <Li>쿠키 저장을 거부하더라도 서비스의 핵심 기능(녹음·변조·영상 저장)은 이용할 수 있습니다.</Li>
        </ul>

        <H>제3조 (개인정보의 처리 및 보유 기간)</H>
        <P>
          운영자는 이용자의 음성·영상 데이터를 보유하지 않습니다. 광고 쿠키 등 자동 수집 정보의 보유 기간은 해당 사업자(Google 등)의 정책을
          따릅니다.
        </P>

        <H>제4조 (개인정보의 제3자 제공 및 처리 위탁·국외 이전)</H>
        <P>
          운영자는 이용자의 개인정보를 제3자에게 제공하거나 처리를 위탁하지 않습니다. 다만 광고 게재 과정에서 Google LLC(미국) 등 광고
          사업자가 이용자의 기기에서 쿠키·광고 식별자를 직접 수집할 수 있으며, 이 정보는 해당 사업자의 국외 서버에서 처리될 수 있습니다.
        </P>

        <H>제5조 (개인정보의 파기)</H>
        <P>운영자가 보유하는 개인정보는 없습니다. 브라우저에 저장된 쿠키는 이용자가 브라우저 설정에서 직접 삭제할 수 있습니다.</P>

        <H>제6조 (정보주체와 법정대리인의 권리·의무 및 행사 방법)</H>
        <P>
          이용자는 언제든지 개인정보 열람·정정·삭제·처리정지를 요구할 수 있으며, 아래 개인정보 보호책임자에게 연락하시면 지체 없이
          조치하겠습니다. 서비스는 만 14세 미만 아동의 개인정보를 수집하지 않습니다.
        </P>

        <H>제7조 (개인정보의 안전성 확보 조치)</H>
        <P>서비스는 HTTPS 암호화 통신으로 제공되며, 음성·카메라 영상 데이터를 서버로 전송하지 않는 구조로 설계되어 있습니다.</P>

        <H>제8조 (개인정보 보호책임자)</H>
        <ul className="grid list-disc gap-1 pl-4">
          <Li>책임자: {todo(OPERATOR.privacyOfficer)}</Li>
          <Li>이메일: {todo(OPERATOR.email)}</Li>
        </ul>

        <H>제9조 (권익침해 구제 방법)</H>
        <ul className="grid list-disc gap-1 pl-4">
          <Li>개인정보침해신고센터: (국번 없이) 118 · privacy.kisa.or.kr</Li>
          <Li>개인정보분쟁조정위원회: 1833-6972 · www.kopico.go.kr</Li>
          <Li>대검찰청 사이버수사과: (국번 없이) 1301 · www.spo.go.kr</Li>
          <Li>경찰청 사이버수사국: (국번 없이) 182 · ecrm.police.go.kr</Li>
        </ul>

        <H>제10조 (개인정보처리방침의 변경)</H>
        <P>이 방침은 {PRIVACY_EFFECTIVE_DATE}부터 적용되며, 내용이 변경되는 경우 시행 7일 전부터 서비스 화면을 통해 고지합니다.</P>
      </div>
    </Modal>
  )
}

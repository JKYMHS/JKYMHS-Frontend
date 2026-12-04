import type { ConsentType } from '../api/types'

export type TermItem = {
  id: string
  /** 서버 동의 항목 */
  type: ConsentType
  required: boolean
  name: string
  description?: string
}

/** 약관 필수 3개 + 선택 3개 (PRD 5.1, 6.3) */
export const terms: TermItem[] = [
  { id: 'age', type: 'AGE_14', required: true, name: '만 14세 이상이에요' },
  { id: 'service', type: 'TERMS', required: true, name: '서비스 이용약관' },
  {
    id: 'privacy',
    type: 'PRIVACY',
    required: true,
    name: '개인정보 수집·이용',
    description: '이메일, 여행 조건, 찜·일정 기록',
  },
  {
    id: 'location',
    type: 'LOCATION',
    required: false,
    name: '위치 정보 이용',
    description: '현재 위치를 출발지로 쓸 때',
  },
  {
    id: 'behavior',
    type: 'BEHAVIOR_DATA',
    required: false,
    name: '맞춤 추천을 위한 행동 데이터 수집·이용',
    description: '찜·조회·여행 기록으로 추천을 맞춰요',
  },
  {
    id: 'email',
    type: 'EMAIL_NOTIFICATION',
    required: false,
    name: '이메일 알림 수신',
    description: '다녀온 여행의 방문 확인 메일',
  },
]

/** 약관 본문 자리 (실제 문서는 법무 검토 후 교체) */
export const termBodies: Record<string, string> = {
  age: '어디 갈래는 만 14세 이상만 가입할 수 있어요.\n만 14세 미만이 가입한 사실이 확인되면 계정과 데이터를 지워요.',
  service:
    '제1조 (목적)\n이 약관은 어디 갈래가 제공하는 관광지·축제 탐색, AI 코스 추천, 여행 저장, 캘린더 연동 서비스의 이용 조건을 정해요.\n\n제2조 (계정)\n회원은 이메일 또는 구글 계정으로 가입하고, 계정 정보를 안전하게 관리해야 해요.\n\n제3조 (서비스 변경·중단)\n운영상 필요하면 미리 알린 뒤 서비스 일부를 바꾸거나 멈출 수 있어요.',
  privacy:
    '수집 항목: 이메일, 비밀번호(암호화), 여행 조건, 찜·일정 기록\n이용 목적: 회원 관리, 코스 추천, 여행 저장\n보관 기간: 탈퇴 시까지 (법령에서 정한 경우 제외)',
  location:
    '현재 위치를 출발지로 쓸 때만 좌표를 받아 주소로 바꾸고, 좌표는 저장하지 않아요.\n동의하지 않아도 출발지를 직접 검색해 쓸 수 있어요.',
  behavior:
    '조회·찜·일정 저장·캘린더 등록·방문 만족도를 모아 추천을 맞춰요.\n마이페이지에서 언제든 끌 수 있고, 끄면 모은 데이터를 지워요.',
  email: '여행이 끝난 다음 날 방문 확인 메일을 보내요. 다른 광고 메일은 보내지 않아요.',
}

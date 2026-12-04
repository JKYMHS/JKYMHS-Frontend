import { http, HttpResponse } from 'msw'
import type { ConsentType, ConsentUpdateRequest } from '@/features/consent/api/types'
import type { PreferenceSaveRequest } from '@/features/onboarding/api/types'
import { db } from '../db/state'
import { fail, requireAuth } from './utils'

const STYLES = [
  { id: 'rest', name: '휴식', description: '카페·스파처럼 여유롭게' },
  { id: 'activity', name: '액티비티', description: '체험·레저 위주' },
  { id: 'culture', name: '문화·역사', description: '고궁·박물관·전시' },
  { id: 'food', name: '미식', description: '맛집·시장·로컬 음식' },
  { id: 'nature', name: '자연', description: '산책로·공원·전망' },
  { id: 'shopping', name: '쇼핑', description: '거리·시장·편집숍' },
  { id: 'festival', name: '축제·공연', description: '지역 축제·공연·행사' },
]
const REQUIRED: ConsentType[] = ['AGE_14', 'TERMS', 'PRIVACY']

const preferenceBody = () => ({
  onboardingStatus: db.member.onboardingStatus,
  styleIds: db.preferences?.styleIds ?? null,
  pace: db.preferences?.pace ?? null,
  timeOfDay: db.preferences?.timeOfDay ?? null,
  accessible: db.preferences?.accessible ?? null,
  pet: db.preferences?.pet ?? null,
})

const consentBody = () => ({
  consents: (Object.keys(db.consents) as ConsentType[]).map((type) => ({
    type,
    required: REQUIRED.includes(type),
    agreed: db.consents[type],
    agreedAt: db.consents[type] ? '2026-09-01T10:00:00' : null,
  })),
})

export const memberHandlers = [
  http.get('/api/travel-styles', () => HttpResponse.json({ styles: STYLES })),
  http.get(
    '/api/members/me/preferences',
    ({ request }) => requireAuth(request) ?? HttpResponse.json(preferenceBody()),
  ),
  http.put('/api/members/me/preferences', async ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const body = (await request.json()) as PreferenceSaveRequest
    if (body.styleIds.length < 1 || body.styleIds.length > 3) {
      return fail(400, 'INVALID_INPUT', '여행 스타일을 1~3개 선택해주세요.')
    }
    db.preferences = body
    db.member = { ...db.member, onboardingStatus: 'DONE' }
    return HttpResponse.json(preferenceBody())
  }),
  http.post('/api/members/me/onboarding/skip', ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    db.member = { ...db.member, onboardingStatus: 'SKIPPED' }
    return HttpResponse.json({ onboardingStatus: 'SKIPPED' })
  }),
  http.get(
    '/api/members/me/consents',
    ({ request }) => requireAuth(request) ?? HttpResponse.json(consentBody()),
  ),
  http.put('/api/members/me/consents', async ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const body = (await request.json()) as ConsentUpdateRequest
    if (body.consents.some((c) => REQUIRED.includes(c.type) && !c.agreed)) {
      return fail(
        400,
        'REQUIRED_CONSENT_CANNOT_REVOKE',
        '필수 약관 동의는 철회할 수 없습니다. 회원 탈퇴를 이용해주세요.',
      )
    }
    body.consents.forEach((c) => (db.consents[c.type] = c.agreed))
    // 백엔드처럼 바뀐 항목만 돌려준다
    const changed = body.consents.map((c) => c.type)
    return HttpResponse.json({
      consents: consentBody().consents.filter((c) => changed.includes(c.type)),
    })
  }),
]

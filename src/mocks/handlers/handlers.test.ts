import { contentApi, wishApi } from '@/features/explore/api/requests'
import { recommendApi } from '@/features/recommend/api/requests'
import type { RecommendationCreateRequest } from '@/features/recommend/api/types'
import { planApi, tripApi } from '@/features/trip/api/requests'

/** 목업 API가 백엔드와 같은 규칙으로 답하는지 (화면 테스트의 바탕) */
describe('목업 API', () => {
  it('탐색 목록: 탭·지역·빠른 필터·지도 범위로 거르고 좌표를 준다', async () => {
    const festivals = await contentApi.list({ tab: 'festival' })
    expect(festivals.items.every((i) => i.kind === 'festival' && i.status !== 'ENDED')).toBe(true)
    expect(festivals.items[0]).toMatchObject({ lat: expect.any(Number), lng: expect.any(Number) })

    const weekend = await contentApi.list({ tab: 'festival', chip: 'weekend' })
    expect(weekend.items.map((i) => i.name)).toEqual(
      expect.arrayContaining(['정동야행', '이태원지구촌축제']),
    )

    const jongno = await contentApi.list({ tab: 'place', regionId: 12, sort: 'name' })
    expect(jongno.items.every((i) => i.districtName === '종로구')).toBe(true)

    const inBox = await contentApi.list({ tab: 'place', bbox: '37.57,126.97,37.59,126.99' })
    expect(inBox.items.map((i) => i.name)).toContain('경복궁')
    expect(inBox.items.map((i) => i.name)).not.toContain('국립중앙박물관')
  })

  it('찜 추가·삭제가 목록에 반영된다', async () => {
    await wishApi.add(5)
    expect((await wishApi.list({ tab: 'festival' })).items.map((i) => i.id)).toContain(5)
    await wishApi.remove(5)
    expect((await wishApi.list({ tab: 'festival' })).items.map((i) => i.id)).not.toContain(5)
  })

  const request: RecommendationCreateRequest = {
    regionId: 1,
    startDate: '2026-10-24',
    endDate: '2026-10-25',
    origin: { name: '서울역', lat: 37.5547, lng: 126.9707 },
    companion: 'friends',
    requiredContentIds: [3],
  }

  async function pollToEnd(requestId: number) {
    for (let i = 0; i < 10; i++) {
      const res = await recommendApi.status(requestId)
      if (res.status !== 'PENDING') return res
    }
    throw new Error('끝나지 않음')
  }

  it('추천: 단계를 거쳐 코스 3개를 주고 횟수를 1 쓴다', async () => {
    const before = await recommendApi.quota()
    const accepted = await recommendApi.create(request)
    expect(accepted.left).toBe(before.left - 1)
    const first = await recommendApi.status(accepted.requestId)
    expect(first).toMatchObject({
      status: 'PENDING',
      step: 'CANDIDATES',
      stepIndex: 1,
      stepTotal: 5,
    })
    const result = await pollToEnd(accepted.requestId)
    expect(result.status).toBe('DONE')
    if (result.status !== 'DONE') return
    expect(result.courses).toHaveLength(3)
    expect(result.courses[0].days).toHaveLength(2)
    const place = result.courses[0].days[0].items.find(
      (i) => i.type === 'place' && i.contentId === 3,
    )
    expect(place).toMatchObject({ isRequired: true })
  })

  it('추천: 기본 추천 코스(FALLBACK)는 횟수를 차감하지 않는다 (합의 정책)', async () => {
    const before = await recommendApi.quota()
    const accepted = await recommendApi.create({
      ...request,
      origin: { ...request.origin, name: '서울역 [fallback]' },
    })
    const result = await pollToEnd(accepted.requestId)
    expect(result).toMatchObject({ status: 'FALLBACK', isFallback: true })
    expect((await recommendApi.quota()).left).toBe(before.left)
  })

  it('추천: 꼭 포함할 장소가 10개를 넘으면 SCHEDULE_LIMIT_EXCEEDED', async () => {
    await expect(
      recommendApi.create({
        ...request,
        requiredContentIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 101, 102],
      }),
    ).rejects.toMatchObject({ code: 'SCHEDULE_LIMIT_EXCEEDED' })
  })

  it('일정안 저장: 버전이 다르면 SCHEDULE_VERSION_CONFLICT', async () => {
    const plan = await planApi.detail(1, 1)
    const items = plan.days.flatMap((d) =>
      d.items.map((i, k) => ({ contentId: i.contentId, dayNumber: d.dayNumber, sortOrder: k + 1 })),
    )
    const saved = await planApi.save(1, 1, { version: plan.version, name: '새 이름', items })
    expect(saved.version).toBe(plan.version + 1)
    await expect(
      planApi.save(1, 1, { version: plan.version, name: '새 이름', items }),
    ).rejects.toMatchObject({ code: 'SCHEDULE_VERSION_CONFLICT', status: 409 })
  })

  it('여행 목록: 필터별 개수와 확정안 요약', async () => {
    const list = await tripApi.list({ filter: 'unconfirmed' })
    expect(list.items.map((t) => t.title)).toEqual(['부산 해운대 2박 3일'])
    expect(list.counts).toMatchObject({ all: 4, upcoming: 3, past: 1, unconfirmed: 1 })
  })
})

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { consentApi } from '@/features/consent'
import { useRegions } from '@/features/explore'
import {
  CompanionStep,
  DepartureStep,
  MUST_VISIT_LIMIT,
  MustVisitStep,
  OverPaceDialog,
  PeriodStep,
  RegionStep,
  canExtendTrip,
  exceedsCapacity,
  extendTripEnd,
  recommendApi,
  useCurrentLocation,
  useMustVisit,
  usePlaceSearch,
  usePreferences,
  useQuota,
  useRecommendDraftStore,
  type Companion,
  type CompanionOption,
  type DepartureOption,
  type RecommendDraft,
} from '@/features/recommend'
import { useTripDetail } from '@/features/trip'
import { AppError, isReady } from '@/shared/api'
import { formatShortRange, tripLengthLabel } from '@/shared/lib/date'
import { appToday } from '@/shared/lib/today'
import {
  Button,
  ConfirmDialog,
  Pill,
  ProgressStepHeader,
  StepHeading,
  StepLayout,
  Toast,
} from '@/shared/ui'

const TOTAL = 5
/** 1단계에서 처음 보이는 구·군 수. 나머지는 "+N" */
const DISTRICTS_SHOWN = 8
const START_TIMES = ['09:00', '10:00', '11:00', '13:00'] as const
const TIME_OF_DAY_START = { early: '09:00', morning: '10:00', afternoon: '13:00' } as const
const TIME_OF_DAY_LABEL = { early: '이른 아침', morning: '오전', afternoon: '점심 이후' } as const

const COMPANIONS: CompanionOption[] = [
  { id: 'alone', name: '혼자', description: '내 페이스대로, 1인 입장 가능한 곳 위주' },
  { id: 'couple', name: '연인', description: '야경·산책로·분위기 좋은 식당' },
  { id: 'friends', name: '친구', description: '체험·축제·먹거리, 이동이 조금 길어도 괜찮아요' },
  { id: 'kids', name: '아이 동반', description: '고르면 아이 나이를 한 번 더 물어봐요' },
  { id: 'parents', name: '부모님', description: '걷는 거리 짧게, 쉬는 시간 넉넉하게' },
]

const HEADINGS: Record<number, { title: string; description: string }> = {
  1: { title: '어디로 갈까요?', description: '시·도를 고르고, 원하면 구·군까지 좁혀 주세요.' },
  2: {
    title: '언제 떠나세요?',
    description: '가는 날과 오는 날을 눌러 주세요. 최대 3박 4일까지 짤 수 있어요.',
  },
  3: { title: '어디서 출발하세요?', description: '첫 장소까지의 이동 시간을 계산할 때 써요.' },
  4: {
    title: '누구와 가세요?',
    description: '동행에 맞춰 걷는 거리, 쉬는 시간, 장소 종류를 조절해요.',
  },
  5: {
    title: '꼭 가고 싶은 곳이 있나요?',
    description: `선택 사항이에요. 최대 ${MUST_VISIT_LIMIT}곳까지 코스에 반드시 넣어 드려요.`,
  },
}

function readStep(value: string | null) {
  const n = Number(value)
  return Number.isInteger(n) && n >= 1 && n <= TOTAL ? n : 1
}

/** 단계마다 다음으로 가기 전에 채워야 하는 값 */
function stepReady(step: number, d: RecommendDraft) {
  if (step === 1) return d.regionId !== undefined
  if (step === 2) return Boolean(d.start && d.end)
  if (step === 3) return Boolean(d.origin)
  if (step === 4)
    return Boolean(d.companion) && (d.companion !== 'kids' || Boolean(d.childAgeGroup))
  return true
}

/** 추천 요청 5단계 (디자인 07-1 ~ 07-5) · FUNC-002-07, 003-01 · RECOMMEND_QUOTA, RECOMMEND_REQUEST */
export default function RecommendRequestPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const step = readStep(params.get('step'))
  const draft = useRecommendDraftStore((s) => s.draft)
  const update = useRecommendDraftStore((s) => s.update)
  const regions = useRegions().data?.regions ?? []
  const quota = useQuota().data
  const preferences = usePreferences().data
  const pace = preferences?.pace ?? 'relaxed'
  const today = appToday()
  const [viewMonth, setViewMonth] = useState(() => ({
    year: Number((draft.start ?? today).slice(0, 4)),
    month: Number((draft.start ?? today).slice(5, 7)),
  }))
  const [departureQuery, setDepartureQuery] = useState('')
  const places = usePlaceSearch(departureQuery).data?.items ?? []
  const [mustQuery, setMustQuery] = useState('')
  const must = useMustVisit(draft.mustVisitIds, mustQuery, { start: draft.start, end: draft.end })
  const [consentOpen, setConsentOpen] = useState(false)
  const client = useQueryClient()
  const consents = useQuery({ queryKey: ['consents'], queryFn: consentApi.list })
  const locationAgreed = consents.data?.consents.some((c) => c.type === 'LOCATION' && c.agreed)
  const [overPaceOpen, setOverPaceOpen] = useState(false)
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)
  const { status: locateStatus, locate } = useCurrentLocation(async (lat, lng) => {
    const res = await recommendApi.reverseGeocode(lat, lng)
    return { name: '현재 위치', address: res.roadAddress ?? res.address, lat, lng }
  })

  // 비교·상세에서 넘어오면 그 장소들로 꼭 포함할 장소를 채운다 (PRD 002-08, 002-09)
  const handoff = (location.state as { mustVisitIds?: number[] } | null)?.mustVisitIds
  useEffect(() => {
    if (handoff) update({ mustVisitIds: handoff.slice(0, MUST_VISIT_LIMIT) })
  }, [handoff, update])
  // 지워진 콘텐츠는 뺀다
  const missing = must.missingIds
  useEffect(() => {
    if (missing.length) {
      update({
        mustVisitIds: useRecommendDraftStore
          .getState()
          .draft.mustVisitIds.filter((id) => !missing.includes(id)),
      })
    }
  }, [missing, update])

  // 처음이면 취향의 선호 시간대와 지난 추천 동행으로 채운다
  useEffect(() => {
    if (preferences?.timeOfDay && !draft.start) {
      update({ startTime: TIME_OF_DAY_START[preferences.timeOfDay] })
    }
  }, [preferences?.timeOfDay]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (quota?.defaults.companion && !draft.companion)
      update({ companion: quota.defaults.companion })
  }, [quota?.defaults.companion]) // eslint-disable-line react-hooks/exhaustive-deps

  // 여행 상세 "AI로 추천받기": 그 여행의 기간·동행·출발지로 채우고 같은 여행에 저장한다 (PRD 003-05)
  const tripId = params.get('tripId') ? Number(params.get('tripId')) : undefined
  const trip = useTripDetail(tripId).data
  useEffect(() => {
    if (!trip) return
    update({
      start: trip.startDate,
      end: trip.endDate,
      companion: trip.companion,
      childAgeGroup: trip.childAgeGroup ?? undefined,
      origin: trip.origin ?? undefined,
    })
  }, [trip, update])

  const applyCurrentLocation = async () => {
    const origin = await locate()
    if (origin) update({ origin: { ...origin, current: true } })
  }
  // 어느 여행에 추가할지(tripId)는 단계를 옮겨도 남긴다
  const goTo = (n: number) =>
    setParams({ step: String(n), ...(tripId ? { tripId: String(tripId) } : {}) })

  const region = regions.find((r) => r.id === draft.regionId)
  const districts = region?.children ?? []
  const districtNames = districts.filter((d) => draft.districtIds.includes(d.id)).map((d) => d.name)
  const companion = COMPANIONS.find((c) => c.id === draft.companion)
  const regionLabel = [region?.name, districtNames.join(', ')].filter(Boolean).join(' · ')
  const length = draft.start && draft.end ? tripLengthLabel(draft.start, draft.end) : undefined
  const canNext = stepReady(step, draft)
  const allReady = [1, 2, 3, 4].every((s) => stepReady(s, draft))

  /** 추천 요청 (RECOMMEND_REQUEST). allowOverPace는 서버가 반영하면 쓰인다 (api-readiness overPace) */
  const requestCourse = async (next: RecommendDraft) => {
    if (!allReady) return setError('앞 단계를 먼저 채워 주세요')
    setSubmitting(true)
    try {
      const res = await recommendApi.create({
        regionId: next.regionId!,
        districtIds: next.districtIds,
        startDate: next.start!,
        endDate: next.end!,
        startTime: next.startTime,
        origin: {
          name: next.origin!.name,
          address: next.origin!.address,
          lat: next.origin!.lat,
          lng: next.origin!.lng,
        },
        companion: next.companion!,
        childAgeGroup: next.companion === 'kids' ? next.childAgeGroup : undefined,
        indoor: next.indoor,
        requiredContentIds: next.mustVisitIds,
        targetTripId: tripId,
        ...(next.allowOverPace && isReady('overPace') ? { allowOverPace: true } : {}),
      })
      navigate(`/recommend/${res.requestId}`, { state: { draft: next } })
    } catch (e) {
      // 서버는 아이 동반 보정까지 넣어 용량을 본다. 넘으면 5단계와 같은 확인 모달을 띄운다 (PRD 003-01)
      if (e instanceof AppError && e.is('PACE_CAPACITY_EXCEEDED')) {
        if (next.end !== draft.end) update({ end: next.end })
        setOverPaceOpen(true)
      } else setError(e instanceof AppError ? e.message : '잠시 후 다시 시도해주세요.')
    } finally {
      setSubmitting(false)
    }
  }

  // 꼭 포함할 장소가 여행 일수 × 페이스 상한을 넘으면 확인을 거친다 (PRD 003-01)
  const overPace =
    Boolean(draft.start && draft.end) &&
    exceedsCapacity(draft.mustVisitIds.length, draft.start!, draft.end!, pace)
  const onSubmit = () =>
    overPace ? setOverPaceOpen(true) : void requestCourse({ ...draft, allowOverPace: false })
  // 하루 늘렸는데도 넘으면 모달을 그대로 열어 두고 늘어난 기간으로 다시 묻는다
  const onExtend = () => {
    const extended = { ...draft, end: extendTripEnd(draft.end!), allowOverPace: false }
    update({ end: extended.end })
    if (exceedsCapacity(extended.mustVisitIds.length, extended.start!, extended.end!, pace)) return
    setOverPaceOpen(false)
    void requestCourse(extended)
  }

  // 트레이에는 지금까지 고른 값을 칩으로 모은다 (디자인 07 트레이)
  const chips: ReactNode[] = []
  if (step === 1 || step === 2 || step === 3) chips.push(regionLabel)
  if (step >= 4) chips.push(region?.name)
  if (step === 2 && draft.start && draft.end) {
    chips.push(
      <>
        <span className="font-mono">{formatShortRange(draft.start, draft.end)}</span> · {length} ·{' '}
        <span className="font-mono">{draft.startTime}</span>
      </>,
    )
  }
  if (step >= 3 && length) chips.push(length)
  if (step >= 3 && draft.origin) chips.push(`${draft.origin.name} 출발`)
  if (step >= 4 && companion) chips.push(companion.name)

  const departureResults: DepartureOption[] = [
    ...(draft.origin
      ? [{ id: 'selected', name: draft.origin.name, address: draft.origin.address ?? '' }]
      : []),
    ...places
      .filter((p) => p.name !== draft.origin?.name)
      .map((p) => ({
        id: p.placeId,
        name: p.name,
        address: [p.roadAddress ?? p.address, p.category].filter(Boolean).join(' · '),
      })),
  ]

  return (
    <StepLayout
      header={
        <ProgressStepHeader
          total={TOTAL}
          current={step}
          badge={
            <span className="rounded-full bg-sky-soft px-2.5 py-[5px] text-[13px] font-semibold text-sky-text">
              AI 코스 추천
            </span>
          }
          action={
            <Link to="/explore" className="text-sm font-semibold text-sub hover:text-ink">
              취소
            </Link>
          }
        />
      }
      trayClassName={step === 1 ? 'pl-5' : undefined}
      tray={
        <>
          {step > 1 && (
            <Button variant="secondary" onClick={() => goTo(step - 1)} className="px-4">
              이전
            </Button>
          )}
          {step < 5 ? (
            <div className="flex min-w-0 flex-1 gap-1.5 overflow-hidden">
              {chips.filter(Boolean).map((chip, i) => (
                <Pill key={i}>{chip}</Pill>
              ))}
            </div>
          ) : (
            <>
              <span className="flex-1 text-[13px] text-sub">
                {[region?.name, length, draft.origin?.name, companion?.name]
                  .filter(Boolean)
                  .join(' · ')}{' '}
                · 장소 <span className="font-mono text-ink">{draft.mustVisitIds.length}</span>
              </span>
              <span className="text-[13px] text-sub">
                남은 추천{' '}
                <span className="font-mono font-semibold text-ink">
                  {quota ? `${quota.left}/${quota.total}` : '-'}
                </span>
              </span>
            </>
          )}
          {step < 5 ? (
            <Button disabled={!canNext} onClick={() => goTo(step + 1)} className="px-[22px]">
              다음
            </Button>
          ) : (
            <Button disabled={submitting || quota?.left === 0} onClick={onSubmit}>
              코스 추천받기
            </Button>
          )}
        </>
      }
    >
      <StepHeading
        current={step}
        total={TOTAL}
        title={HEADINGS[step].title}
        description={HEADINGS[step].description}
        aside={
          step === 5 && (
            <button
              type="button"
              onClick={() =>
                void requestCourse({ ...draft, mustVisitIds: [], allowOverPace: false })
              }
              className="text-sm font-semibold text-sub hover:text-ink"
            >
              건너뛰기
            </button>
          )
        }
      />
      {step === 1 && (
        <RegionStep
          regions={regions.map((r) => ({
            id: String(r.id),
            name: r.name,
            festivals: r.festivalCount,
            attractions: r.attractionCount.toLocaleString('ko-KR'),
          }))}
          districts={districts.slice(0, DISTRICTS_SHOWN).map((d) => d.name)}
          moreDistricts={districts.slice(DISTRICTS_SHOWN).map((d) => d.name)}
          regionId={draft.regionId !== undefined ? String(draft.regionId) : ''}
          selectedDistricts={districtNames}
          onRegionChange={(id) => update({ regionId: Number(id), districtIds: [] })}
          onDistrictsChange={(names) =>
            update({
              districtIds: districts.filter((d) => names.includes(d.name)).map((d) => d.id),
            })
          }
        />
      )}
      {step === 2 && (
        <PeriodStep
          year={viewMonth.year}
          month={viewMonth.month}
          today={today}
          onMonthChange={setViewMonth}
          start={draft.start}
          end={draft.end}
          startTime={draft.startTime}
          startTimeOptions={START_TIMES}
          preferenceLabel={TIME_OF_DAY_LABEL[preferences?.timeOfDay ?? 'morning']}
          onRangeChange={(range) => update(range)}
          onStartTimeChange={(startTime) => update({ startTime })}
        />
      )}
      {step === 3 && (
        <DepartureStep
          query={departureQuery}
          results={departureResults}
          locateStatus={locateStatus}
          onUseCurrentLocation={() =>
            locationAgreed ? void applyCurrentLocation() : setConsentOpen(true)
          }
          recent={[]}
          selectedId={draft.origin ? 'selected' : ''}
          onQueryChange={setDepartureQuery}
          onSelect={(id) => {
            const p = places.find((x) => x.placeId === id)
            if (p) {
              update({
                origin: {
                  name: p.name,
                  address: p.roadAddress ?? p.address ?? undefined,
                  lat: p.lat,
                  lng: p.lng,
                },
              })
              setDepartureQuery('')
            }
          }}
        />
      )}
      {step === 4 && (
        <CompanionStep
          options={COMPANIONS}
          companionId={draft.companion}
          childAgeGroup={draft.childAgeGroup}
          indoor={draft.indoor}
          onCompanionChange={(id) => update({ companion: id as Companion })}
          onChildAgeChange={(childAgeGroup) => update({ childAgeGroup })}
          onIndoorChange={(indoor) => update({ indoor })}
        />
      )}
      {step === 5 && (
        <MustVisitStep
          picked={must.picked}
          candidates={must.candidates}
          searchResults={must.searchResults}
          query={mustQuery}
          onQueryChange={setMustQuery}
          selectedIds={draft.mustVisitIds}
          limit={MUST_VISIT_LIMIT}
          onChange={(mustVisitIds) => update({ mustVisitIds })}
        />
      )}
      {draft.start && draft.end && (
        <OverPaceDialog
          open={overPaceOpen}
          onOpenChange={setOverPaceOpen}
          count={draft.mustVisitIds.length}
          periodLabel={tripLengthLabel(draft.start, draft.end)}
          canExtend={canExtendTrip(draft.start, draft.end)}
          onExtend={onExtend}
          onKeep={() => {
            setOverPaceOpen(false)
            void requestCourse({ ...draft, allowOverPace: true })
          }}
        />
      )}
      <ConfirmDialog
        open={consentOpen}
        onOpenChange={setConsentOpen}
        className="w-[440px]"
        title="위치 정보 이용에 동의할까요?"
        description="현재 위치를 출발지 주소로 바꾸는 데만 쓰고, 좌표는 저장하지 않아요. 마이페이지 계정에서 언제든 끌 수 있어요."
        confirmLabel="동의하고 사용하기"
        onConfirm={async () => {
          setConsentOpen(false)
          // 위치 정보 이용 동의를 저장하고 바로 쓴다 (PRD 001-15)
          await consentApi
            .update({ consents: [{ type: 'LOCATION', agreed: true }] })
            .then(() => client.invalidateQueries({ queryKey: ['consents'] }))
            .catch(() => undefined)
          void applyCurrentLocation()
        }}
      />
      {error && <Toast onClose={() => setError(undefined)}>{error}</Toast>}
    </StepLayout>
  )
}

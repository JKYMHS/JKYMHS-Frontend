import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { placeApi } from '@/features/place'
import {
  recommendApi,
  recommendKeys,
  useQuota,
  useRecommendation,
  useRecommendDraftStore,
  type RecommendationResult,
} from '@/features/recommend'
import {
  COMPANION_LABEL,
  CourseMap,
  CourseTimeline,
  DayTabs,
  SaveTripModal,
  courseFromResponse,
  courseRoutes,
  tripKeys,
  useTripTargets,
  type CourseItem,
  type CourseMeal,
  type CourseStop,
  type SaveTarget,
} from '@/features/trip'
import { AppError } from '@/shared/api'
import { formatMonthDay, tripLengthLabel } from '@/shared/lib/date'
import { appToday } from '@/shared/lib/today'
import { GeoPin, MapPanel, RouteLegend } from '@/shared/map'
import { Button, ConfirmDialog, LeftPanel, Modal, PanelTray, SplitLayout, Toast } from '@/shared/ui'
import { GeneratingView } from './generating-view'

function conditionsLabel(r: Pick<RecommendationResult, 'conditions'>['conditions']) {
  return [
    [r.regionName, ...r.districtNames].join(' '),
    tripLengthLabel(r.startDate, r.endDate),
    COMPANION_LABEL[r.companion],
  ].join(' · ')
}

/**
 * AI 생성 중 (08) · 추천 결과 (09) · 저장 위치 모달 (11-4)
 * FUNC-003-02~06, 10, 004-07, 08 · RECOMMEND_RESULT, RECOMMEND_RETRY, RECOMMEND_SAVE
 */
export default function RecommendResultPage() {
  const requestId = Number(useParams().requestId)
  const status = useRecommendation(requestId)
  const draft = useRecommendDraftStore((s) => s.draft)
  const data = status.data

  // 끝나야 차감 여부가 정해진다 (FALLBACK·실패는 차감하지 않음)
  const client = useQueryClient()
  const finished = data !== undefined && data.status !== 'PENDING'
  useEffect(() => {
    if (finished) void client.invalidateQueries({ queryKey: recommendKeys.quota })
  }, [finished, requestId, client])

  if (status.isError) {
    return (
      <p role="alert" className="p-10 text-sm text-sub">
        {status.error.message}{' '}
        <Link to="/recommend?step=5" className="font-semibold text-sky-text">
          다시 추천받기
        </Link>
      </p>
    )
  }
  if (!data || data.status === 'PENDING') {
    const pendingLabel =
      draft.start && draft.end ? `${tripLengthLabel(draft.start, draft.end)} 코스` : 'AI 코스'
    return (
      <GeneratingView
        conditions={pendingLabel}
        status={data?.status === 'PENDING' ? data : undefined}
      />
    )
  }
  if (data.status === 'FAILED') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <h1 className="text-[22px] font-bold">코스를 만들지 못했어요</h1>
        <p role="status" className="text-sm text-sub">
          {data.reason === 'NOT_ENOUGH_CANDIDATES'
            ? '조건에 맞는 장소가 부족해요. 지역이나 기간을 넓혀 보세요.'
            : '추천 서비스를 잠시 사용할 수 없어요. 잠시 후 다시 시도해 주세요.'}
          {data.refunded && ' 추천 횟수는 차감되지 않았어요.'}
        </p>
        <Button asChild>
          <Link to="/recommend?step=5">조건 바꿔서 다시 받기</Link>
        </Button>
      </div>
    )
  }
  return <ResultView key={data.requestId} result={data} />
}

function ResultView({ result }: { result: RecommendationResult }) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const [params] = useSearchParams()
  const quota = useQuota().data
  const [courseIndex, setCourseIndex] = useState(0)
  const source = result.courses[courseIndex]
  const conditions = conditionsLabel(result.conditions)
  const [timelines, setTimelines] = useState(() =>
    result.courses.map((c) => courseFromResponse(c, conditions).timeline),
  )
  const course = { ...courseFromResponse(source, conditions), timeline: timelines[courseIndex] }
  const [day, setDay] = useState(1)
  const [focusedId, setFocusedId] = useState<string>()
  const [mealAt, setMealAt] = useState<number>()
  const [meals, setMeals] = useState<{ name: string; meta: string; contentId: number }[]>([])
  const [retryOpen, setRetryOpen] = useState(false)
  const [saveOpen, setSaveOpen] = useState(params.get('modal') === 'save')
  const [afterSave, setAfterSave] = useState<'trip' | 'edit'>('trip')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()
  const targets = useTripTargets(
    { startDate: result.conditions.startDate, endDate: result.conditions.endDate },
    saveOpen,
  )

  const timeline = course.timeline[day] ?? []
  const stops = timeline.filter((item): item is CourseStop => item.kind === 'place')
  const focused = stops.find((s) => s.id === focusedId)
  const left = quota?.left ?? 0

  const retry = async () => {
    setRetryOpen(false)
    try {
      const res = await recommendApi.retry(result.requestId)
      void client.invalidateQueries({ queryKey: recommendKeys.quota })
      navigate(`/recommend/${res.requestId}`)
    } catch (e) {
      setError(e instanceof AppError ? e.message : '잠시 후 다시 시도해주세요.')
    }
  }

  const openMeal = async (index: number) => {
    const slot = timeline[index] as CourseMeal
    setMealAt(index)
    setMeals([])
    if (!slot.near) return
    const res = await placeApi.nearby({
      type: 'RESTAURANT',
      lat: slot.near.lat,
      lng: slot.near.lng,
    })
    setMeals(
      res.items.map((r) => ({
        contentId: r.id,
        name: r.name,
        meta: `${r.category ?? '음식점'} · 도보 ${Math.max(1, Math.round(r.distanceMeters / 67))}분`,
      })),
    )
  }

  /** 저장 (RECOMMEND_SAVE): 고른 식사만 일정에 넣는다 (PRD 003-10) */
  const save = async (target: SaveTarget) => {
    setSaving(true)
    try {
      const mealSelections = Object.entries(timelines[courseIndex]).flatMap(([d, items]) =>
        items.flatMap((item) =>
          item.kind === 'meal' && item.picked
            ? [{ dayNumber: Number(d), mealType: item.mealType, contentId: item.picked.contentId }]
            : [],
        ),
      )
      const res = await recommendApi.save(result.requestId, {
        courseId: source.courseId,
        target: target.tripId
          ? { tripId: target.tripId }
          : {
              newTrip: {
                title: source.title.slice(0, 30),
                startDate: result.conditions.startDate,
                endDate: result.conditions.endDate,
                companion: result.conditions.companion,
                regionIds: result.conditions.districtIds.length
                  ? result.conditions.districtIds.slice(0, 5)
                  : [result.conditions.regionId],
              },
            },
        planName: target.planName,
        makeConfirmed: target.makeConfirmed,
        mealSelections,
      })
      await client.invalidateQueries({ queryKey: tripKeys.all })
      navigate(
        afterSave === 'edit'
          ? `/trips/${res.tripId}/plans/${res.planId}/edit`
          : `/trips/${res.tripId}`,
      )
    } catch (e) {
      setError(e instanceof AppError ? e.message : '잠시 후 다시 시도해주세요.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <SplitLayout
      left={
        <LeftPanel>
          <div className="flex flex-col gap-3.5 px-6 pt-5">
            <div className="flex items-end justify-between">
              <div className="flex flex-col gap-1">
                <span className="text-[13px] text-sub">{conditions}</span>
                <h1 className="text-[22px] font-bold tracking-[-0.01em]">{course.title}</h1>
              </div>
              <span className="text-[13px] text-sub">
                {course.summary.places}곳 · 이동{' '}
                <span className="font-mono text-ink">{course.summary.moveTime}</span>
              </span>
            </div>
            {result.courses.length > 1 && (
              <div role="tablist" aria-label="추천 코스" className="flex gap-2">
                {result.courses.map((c, i) => (
                  <button
                    key={c.courseId}
                    type="button"
                    role="tab"
                    aria-selected={i === courseIndex}
                    onClick={() => {
                      setCourseIndex(i)
                      setDay(1)
                      setFocusedId(undefined)
                    }}
                    className={
                      i === courseIndex
                        ? 'rounded-full bg-ink px-3 py-1 text-[13px] font-semibold text-white'
                        : 'rounded-full bg-field px-3 py-1 text-[13px] font-semibold text-sub'
                    }
                  >
                    코스 {i + 1}
                  </button>
                ))}
              </div>
            )}
            <DayTabs
              days={course.days}
              value={day}
              onChange={(d) => {
                setDay(d)
                setFocusedId(undefined)
              }}
              className="border-b border-line"
            />
          </div>
          <div className="flex-1 overflow-y-auto px-3 pt-2 pb-[100px]">
            {result.isFallback && (
              <div
                role="status"
                className="mx-3 mb-2 flex flex-col gap-0.5 rounded-[10px] bg-sky-soft px-3.5 py-2.5 text-[13px]"
              >
                <span className="font-semibold text-sky-text">기본 추천 코스예요</span>
                <span className="text-sub">추천 횟수는 차감되지 않았어요</span>
              </div>
            )}
            {result.indoorShortage && (
              <div className="mx-3 mb-2 rounded-[10px] bg-field px-3.5 py-2.5 text-[13px] text-sub">
                실내 장소가 부족해 실외 장소로 채웠어요
              </div>
            )}
            {result.previousRequestId && (
              <div className="mx-3 mb-2 flex items-center justify-between rounded-[10px] bg-sky-soft px-3.5 py-2.5 text-[13px]">
                <span className="font-semibold text-sky-text">
                  같은 조건으로 다시 추천한 코스예요
                </span>
                <button
                  type="button"
                  onClick={() => navigate(`/recommend/${result.previousRequestId}`)}
                  className="font-semibold text-sub hover:text-ink"
                >
                  직전 결과로 돌아가기
                </button>
              </div>
            )}
            <CourseTimeline
              day={day}
              items={timeline}
              focusedId={focusedId}
              onFocus={setFocusedId}
              onPickMeal={(i) => void openMeal(i)}
            />
          </div>
          <PanelTray className="gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={left <= 0}
              onClick={() => setRetryOpen(true)}
              className="h-auto min-h-10 flex-col gap-0 px-3.5 py-1 leading-tight"
            >
              다시 추천
              <span className="font-mono text-xs text-sub">
                {quota ? `${quota.used}/${quota.total}` : '-'}
              </span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="px-3.5"
              onClick={() => {
                setAfterSave('edit')
                setSaveOpen(true)
              }}
            >
              편집하기
            </Button>
            <span className="flex-1" />
            <Button
              size="sm"
              className="px-[18px]"
              onClick={() => {
                setAfterSave('trip')
                setSaveOpen(true)
              }}
            >
              여행에 저장
            </Button>
          </PanelTray>
        </LeftPanel>
      }
      right={
        <>
          <CourseMap
            activeDay={day}
            focus={focused ? { day, n: focused.n } : undefined}
            routes={courseRoutes(course)}
          >
            {focused && (
              <GeoPin position={focused.position} anchor="bottom" z={20} className="-mt-[26px]">
                <div className="flex w-[260px] flex-col gap-1 rounded-[14px] bg-white p-3.5 shadow-[0_10px_28px_rgba(30,36,32,.2)]">
                  <span className="font-mono text-xs font-medium text-sub">
                    {focused.n} · {focused.time}
                  </span>
                  <span className="text-base font-bold">{focused.name}</span>
                  <span className="text-[13px] text-sub">{focused.meta}</span>
                </div>
              </GeoPin>
            )}
          </CourseMap>
          <MapPanel className="top-4 left-4 rounded-[10px] px-3.5 py-3">
            <RouteLegend />
          </MapPanel>
          <ConfirmDialog
            open={retryOpen}
            onOpenChange={setRetryOpen}
            className="w-[440px]"
            title="같은 조건으로 다시 추천할까요?"
            description={`오늘 남은 추천 ${left}회 중 1회를 써요. 지금 결과는 "직전 결과로 돌아가기"로 다시 볼 수 있어요.`}
            confirmLabel="다시 추천"
            onConfirm={() => void retry()}
          />
          {mealAt !== undefined && (
            <Modal
              open
              onOpenChange={() => setMealAt(undefined)}
              closeButton
              title={(timeline[mealAt] as Extract<CourseItem, { kind: 'meal' }>).label}
              description={
                <span className="text-sm">고른 음식점은 일정에 저장되고 캘린더에도 올라가요.</span>
              }
              className="w-[480px] gap-4 rounded-[20px]"
            >
              <ul className="flex flex-col">
                {meals.length === 0 && (
                  <li className="py-6 text-center text-sm text-sub">근처 음식점을 찾고 있어요</li>
                )}
                {meals.map((m) => (
                  <li key={m.contentId}>
                    <button
                      type="button"
                      onClick={() => {
                        setTimelines((all) =>
                          all.map((t, ci) =>
                            ci !== courseIndex
                              ? t
                              : {
                                  ...t,
                                  [day]: t[day].map((it, i) =>
                                    i === mealAt && it.kind === 'meal'
                                      ? { ...it, picked: { contentId: m.contentId, name: m.name } }
                                      : it,
                                  ),
                                },
                          ),
                        )
                        setMealAt(undefined)
                      }}
                      className="flex w-full items-center justify-between rounded-[10px] px-3 py-3 text-left hover:bg-[#F5F8FA]"
                    >
                      <span className="flex flex-col gap-0.5">
                        <span className="text-[15px] font-semibold">{m.name}</span>
                        <span className="text-xs text-sub">{m.meta}</span>
                      </span>
                      <span className="text-[13px] font-semibold text-sky-text">고르기</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Modal>
          )}
          {saveOpen && targets.data && (
            <SaveTripModal
              open
              onOpenChange={setSaveOpen}
              courseLabel={`${source.title} · ${tripLengthLabel(result.conditions.startDate, result.conditions.endDate)} · ${source.summary.places}곳`}
              trips={targets.data.trips
                .filter((t) => t.selectable)
                .map((t) => ({
                  id: t.id,
                  title: t.title,
                  period: t.period,
                  planCount: t.planCount,
                  confirmedPlanName: t.plans.find((p) => p.confirmed)?.name,
                }))}
              matchedTripId={targets.data.defaultTripId ?? undefined}
              defaultPlanName={`AI 추천 · ${formatMonthDay(appToday())}`}
              pending={saving}
              onSave={(target) => void save(target)}
            />
          )}
          {error && <Toast onClose={() => setError(undefined)}>{error}</Toast>}
        </>
      }
    />
  )
}

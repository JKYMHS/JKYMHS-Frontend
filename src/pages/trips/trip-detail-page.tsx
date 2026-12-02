import { ChevronLeft, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  COMPANION_LABEL,
  COMPANION_OPTIONS,
  CourseMap,
  DayTabs,
  PlanStatusChip,
  RenameModal,
  TripInfoModal,
  courseFromPlan,
  courseRoutes,
  toTripPlan,
  tripDday,
  usePlanDetail,
  useTripDetail,
  useTripMutations,
  type CourseStop,
  type TripDetailResponse,
  type TripPlan,
} from '@/features/trip'
import { AppError } from '@/shared/api'
import { dayColor } from '@/shared/config/day-colors'
import { cn } from '@/shared/lib/cn'
import { formatPeriod } from '@/shared/lib/date'
import { appToday } from '@/shared/lib/today'
import { MapPanel } from '@/shared/map'
import {
  Button,
  ConfirmDialog,
  DdayBadge,
  LeftPanel,
  MoreMenu,
  PanelTray,
  SplitLayout,
  Toast,
} from '@/shared/ui'

type Dialog =
  | { type: 'info' }
  | { type: 'rename'; plan: TripPlan }
  | { type: 'confirm'; plan: TripPlan }
  | { type: 'delete-plan'; plan: TripPlan }
  | { type: 'delete-trip' }

type Notice = { text: string; action?: { label: string; onClick: () => void } }

const GRID = 'grid grid-cols-[minmax(0,1fr)_72px_56px_56px_28px] gap-3'
const SYNC_TEXT = {
  synced: ['● 동기화됨', 'text-done'],
  changed: ['● 변경 있음', 'text-warn'],
  none: ['○ 캘린더에 올리기 전', 'text-sub'],
} as const

/** 여행 상세 — 일정안 관리 (디자인 11-2) · FUNC-004-04, 05, 08, 005-03 · TRIP_DETAIL, PLAN_* */
export default function TripDetailPage() {
  const tripId = Number(useParams().tripId)
  const trip = useTripDetail(tripId)
  if (trip.isError) {
    return (
      <p role="alert" className="p-10 text-sm text-sub">
        {trip.error.message}{' '}
        <Link to="/trips" className="font-semibold text-sky-text">
          내 여행으로
        </Link>
      </p>
    )
  }
  if (!trip.data) return <p className="p-10 text-sm text-sub">불러오는 중이에요</p>
  return <TripDetailView trip={trip.data} />
}

function TripDetailView({ trip }: { trip: TripDetailResponse }) {
  const navigate = useNavigate()
  const m = useTripMutations(trip.id)
  const plans = trip.plans.map(toTripPlan)
  const [planId, setPlanId] = useState<number | undefined>(trip.confirmedPlanId ?? plans[0]?.id)
  const plan = plans.find((p) => p.id === planId) ?? plans[0]
  const detail = usePlanDetail(trip.id, plan?.id)
  const course = detail.data ? courseFromPlan(detail.data) : undefined
  const [day, setDay] = useState(1)
  const [dialog, setDialog] = useState<Dialog>()
  const [notice, setNotice] = useState<Notice>()
  const close = () => setDialog(undefined)
  const fail = (e: unknown) =>
    setNotice({ text: e instanceof AppError ? e.message : '잠시 후 다시 시도해주세요.' })

  const sync = trip.calendar?.sync ?? 'none'
  const hasConfirmed = trip.confirmedPlanId !== null
  const regions = trip.regions.map((r) => r.fullName).join('·')
  const stops = (course?.timeline[day] ?? []).filter(
    (item): item is CourseStop => item.kind === 'place',
  )
  const editPath = plan ? `/trips/${trip.id}/plans/${plan.id}/edit` : ''

  const duplicate = (source: TripPlan) =>
    m.copyPlan.mutate(source.id, {
      onSuccess: (res) => {
        setPlanId(res.id)
        setNotice({ text: `"${source.name} 사본"을 만들었어요` })
      },
      onError: fail,
    })

  return (
    <SplitLayout
      left={
        <LeftPanel>
          <div className="flex flex-col gap-4 px-6 pt-5">
            <Link to="/trips" className="flex items-center text-[13px] text-sub hover:text-ink">
              <ChevronLeft size={13} />내 여행
            </Link>
            <div className="flex items-start justify-between">
              <div className="flex flex-col gap-1.5">
                <h1 className="text-[26px] font-bold tracking-[-0.015em]">{trip.title}</h1>
                <span className="text-sm text-sub">
                  {regions} ·{' '}
                  <span className="font-mono">{formatPeriod(trip.startDate, trip.endDate)}</span> ·{' '}
                  {COMPANION_LABEL[trip.companion]}
                  {trip.origin && ` · ${trip.origin.name} 출발`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <DdayBadge className="px-2 py-1 text-[13px]">
                  {tripDday(trip.startDate, trip.endDate, appToday())}
                </DdayBadge>
                <Button
                  variant="secondary"
                  size="xs"
                  className="px-3"
                  onClick={() => setDialog({ type: 'info' })}
                >
                  여행 정보 수정
                </Button>
                <MoreMenu
                  label="여행 메뉴"
                  triggerClassName="size-9 rounded-[9px] border border-line text-ink"
                  items={[
                    {
                      label: '여행 복제',
                      onSelect: () =>
                        m.copy.mutate(undefined, {
                          onSuccess: () =>
                            setNotice({
                              text: `"${trip.title} 사본" 여행을 만들었어요`,
                              action: { label: '내 여행 보기', onClick: () => navigate('/trips') },
                            }),
                          onError: fail,
                        }),
                    },
                    {
                      label: '여행 삭제',
                      danger: true,
                      onSelect: () => setDialog({ type: 'delete-trip' }),
                    },
                  ]}
                />
              </div>
            </div>
            <div className="flex items-center justify-between pt-1.5">
              <h2 className="text-base font-bold">
                일정안{' '}
                <span className="font-mono text-[13px] font-semibold text-sky-text">
                  {plans.length}
                </span>
              </h2>
              <MoreMenu
                label="일정안 추가"
                className="w-[240px]"
                trigger={
                  <Button variant="soft" size="xs" className="px-3">
                    <Plus size={13} strokeWidth={2.5} />
                    일정안 추가
                  </Button>
                }
                items={[
                  {
                    label: 'AI로 추천받기',
                    hint: '이 여행 조건으로 새 코스를 받아요',
                    onSelect: () => navigate(`/recommend?tripId=${trip.id}`),
                  },
                  {
                    label: '직접 만들기',
                    hint: '빈 일정안에 장소를 담아요',
                    onSelect: () =>
                      m.createPlan.mutate(undefined, {
                        onSuccess: (res) => navigate(`/trips/${trip.id}/plans/${res.id}/edit`),
                        onError: fail,
                      }),
                  },
                  ...(plan
                    ? [
                        {
                          label: `"${plan.name}" 복제`,
                          hint: '선택한 일정안을 초안으로 복사해요',
                          onSelect: () => duplicate(plan),
                        },
                      ]
                    : []),
                ]}
              />
            </div>
          </div>
          <div
            className={cn(
              GRID,
              'border-b border-line px-6 pt-2.5 pb-2 text-xs font-semibold text-sub',
            )}
          >
            <span>이름</span>
            <span>상태</span>
            <span>장소</span>
            <span>이동</span>
            <span />
          </div>
          <div className="px-3 pt-1">
            {plans.map((p) => {
              const on = p.id === plan?.id
              return (
                <div
                  key={p.id}
                  role="row"
                  aria-selected={on}
                  onClick={() => setPlanId(p.id)}
                  className={cn(
                    GRID,
                    'cursor-pointer items-center rounded-[10px] px-3 py-2.5',
                    on
                      ? 'bg-sky-soft shadow-[inset_0_0_0_1.5px_var(--color-sky)]'
                      : 'hover:bg-[#F5F8FA]',
                  )}
                >
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[15px] font-semibold">{p.name}</span>
                    <span className="text-xs text-sub">{p.origin}</span>
                  </span>
                  <PlanStatusChip status={p.status} />
                  <span className="font-mono text-[13px] font-medium">{p.places}곳</span>
                  <span className="font-mono text-[13px] font-medium">{p.moveTime}</span>
                  <MoreMenu
                    label={`${p.name} 메뉴`}
                    triggerClassName="text-muted"
                    items={[
                      ...(p.status === '확정'
                        ? []
                        : [
                            {
                              label: '확정으로 바꾸기',
                              onSelect: () => setDialog({ type: 'confirm', plan: p }),
                            },
                          ]),
                      {
                        label: '이름 바꾸기',
                        onSelect: () => setDialog({ type: 'rename', plan: p }),
                      },
                      { label: '복제', onSelect: () => duplicate(p) },
                      {
                        label: '삭제',
                        danger: true,
                        disabled: plans.length === 1,
                        hint: plans.length === 1 ? '마지막 일정안은 지울 수 없어요' : undefined,
                        onSelect: () => setDialog({ type: 'delete-plan', plan: p }),
                      },
                    ]}
                  />
                </div>
              )
            })}
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-1.5 px-6 pt-5 pb-24">
            <div className="flex items-center justify-between border-b border-line">
              <DayTabs
                days={course?.days ?? []}
                value={day}
                onChange={setDay}
                detail={() => ''}
                className="[&>button]:py-[9px] [&>button]:text-sm"
              />
              {plan && (
                <span className="text-xs text-sub">
                  {plan.name} 미리보기 ·{' '}
                  <Link to={editPath} className="font-semibold text-sky-text">
                    편집
                  </Link>
                </span>
              )}
            </div>
            <ol aria-label={`${day}일차 장소`} className="overflow-y-auto">
              {stops.length === 0 && (
                <li className="py-4 text-sm text-sub">
                  아직 담은 장소가 없어요. 편집에서 장소를 담아 주세요
                </li>
              )}
              {stops.map((s) => (
                <li
                  key={s.id}
                  className="grid grid-cols-[52px_24px_minmax(0,1fr)] items-center gap-3 py-[7px]"
                >
                  <span className="font-mono text-[13px] font-medium text-sub">{s.time}</span>
                  <span
                    className="grid size-[22px] place-items-center rounded-full font-mono text-[11px] font-semibold text-white"
                    style={{ background: dayColor(day) }}
                  >
                    {s.n}
                  </span>
                  <span className="text-sm font-semibold">{s.name}</span>
                </li>
              ))}
            </ol>
          </div>
          <PanelTray className="gap-2.5 pl-[18px]">
            <span className="flex-1 text-[13px] text-sub">
              {plan && (
                <>
                  <strong className="font-semibold text-ink">{plan.name}</strong> · {plan.status}
                </>
              )}
              {plan?.status === '확정' ? (
                <>
                  {' · '}
                  <span className={cn('font-semibold', SYNC_TEXT[sync][1])}>
                    {SYNC_TEXT[sync][0]}
                  </span>
                </>
              ) : (
                !hasConfirmed && <span className="font-semibold text-warn"> · 아직 확정 전</span>
              )}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={!plan}
              onClick={() => navigate(editPath)}
            >
              편집
            </Button>
            <Button
              size="sm"
              disabled={plan?.status !== '확정'}
              onClick={() => navigate(`/trips/${trip.id}/calendar`)}
            >
              캘린더에 올리기
            </Button>
          </PanelTray>
        </LeftPanel>
      }
      right={
        <>
          <CourseMap activeDay={day} routes={course ? courseRoutes(course) : []} />
          {plan && (
            <MapPanel className="top-4 left-4 flex flex-col gap-1 px-3.5 py-3 whitespace-nowrap">
              <span className="flex items-center gap-1 text-[13px] font-bold">
                {plan.name}
                <PlanStatusChip status={plan.status} className="ml-1 px-[7px]" />
              </span>
              <span className="text-xs text-sub">
                확정된 일정안만 캘린더에 올라가요 ·{' '}
                <span className={cn('font-semibold', SYNC_TEXT[sync][1])}>
                  {SYNC_TEXT[sync][0]}
                </span>
              </span>
            </MapPanel>
          )}

          {dialog?.type === 'info' && (
            <TripInfoModal
              open
              onOpenChange={close}
              initial={{
                name: trip.title,
                start: trip.startDate,
                end: trip.endDate,
                companion: trip.companion,
              }}
              companions={COMPANION_OPTIONS}
              onSave={(next) =>
                m.update.mutate(
                  {
                    title: next.name,
                    startDate: next.start,
                    endDate: next.end,
                    companion: next.companion,
                  },
                  {
                    onSuccess: () => {
                      close()
                      setNotice({ text: '여행 정보를 저장했어요' })
                    },
                    onError: fail,
                  },
                )
              }
            />
          )}
          {dialog?.type === 'rename' && (
            <RenameModal
              open
              onOpenChange={close}
              initial={dialog.plan.name}
              onSave={(name) =>
                m.renamePlan.mutate(
                  { planId: dialog.plan.id, name },
                  { onSuccess: close, onError: fail },
                )
              }
            />
          )}
          <ConfirmDialog
            open={dialog?.type === 'confirm'}
            onOpenChange={close}
            className="w-[440px]"
            title={dialog?.type === 'confirm' ? `"${dialog.plan.name}"을 확정할까요?` : ''}
            description={
              trip.calendar
                ? '확정을 바꾸면 캘린더 항목도 새 일정안으로 바뀌어요.'
                : '지금 확정안은 초안이 돼요. 확정된 일정안만 캘린더에 올릴 수 있어요.'
            }
            confirmLabel="확정하기"
            onConfirm={() => {
              if (dialog?.type !== 'confirm') return
              const target = dialog.plan
              m.confirm.mutate(target.id, {
                onSuccess: () => {
                  setPlanId(target.id)
                  close()
                },
                onError: fail,
              })
            }}
          />
          <ConfirmDialog
            open={dialog?.type === 'delete-plan'}
            onOpenChange={close}
            className="w-[440px]"
            tone="danger"
            title={dialog?.type === 'delete-plan' ? `"${dialog.plan.name}"을 삭제할까요?` : ''}
            description={
              dialog?.type === 'delete-plan' && dialog.plan.status === '확정'
                ? '확정안이라 캘린더에 올린 일정도 지워지고, 여행은 "확정 전"이 돼요.'
                : '삭제한 일정안은 되돌릴 수 없어요.'
            }
            confirmLabel="삭제"
            onConfirm={() => {
              if (dialog?.type !== 'delete-plan') return
              const target = dialog.plan
              m.removePlan.mutate(target.id, {
                onSuccess: () => {
                  if (planId === target.id) setPlanId(plans.find((p) => p.id !== target.id)?.id)
                  close()
                },
                onError: (e) => {
                  close()
                  fail(e)
                },
              })
            }}
          />
          <ConfirmDialog
            open={dialog?.type === 'delete-trip'}
            onOpenChange={close}
            className="w-[440px]"
            tone="danger"
            title="여행을 삭제할까요?"
            description={`일정안 ${plans.length}개와 캘린더에 올린 일정이 함께 지워져요.`}
            confirmLabel="여행 삭제"
            onConfirm={() =>
              m.remove.mutate(undefined, { onSuccess: () => navigate('/trips'), onError: fail })
            }
          />
          {notice && (
            <Toast
              key={notice.text}
              onClose={() => setNotice(undefined)}
              action={
                notice.action && (
                  <button
                    type="button"
                    onClick={notice.action.onClick}
                    className="rounded-full bg-sky px-3.5 py-1.5 font-semibold"
                  >
                    {notice.action.label}
                  </button>
                )
              }
            >
              {notice.text}
            </Toast>
          )}
        </>
      }
    />
  )
}

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, GripVertical, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { recommendApi } from '@/features/recommend'
import {
  AddPlaceModal,
  CourseMap,
  DayTabs,
  courseDay,
  courseFromPlan,
  courseRoutes,
  editDaysFromPlan,
  editPlan,
  MemoModal,
  planApi,
  StayTimeModal,
  tripKeys,
  usePlanDetail,
  useTripDetail,
  type DayRoute,
  type EditItem,
  type PlanDetailResponse,
  type TripDetailResponse,
} from '@/features/trip'
import { AppError } from '@/shared/api'
import { dayColor } from '@/shared/config/day-colors'
import { cn } from '@/shared/lib/cn'
import { formatPeriod } from '@/shared/lib/date'
import { fromMinutes } from '@/shared/lib/time'
import { decodePolyline, MapPanel, type LatLng, type RouteMode } from '@/shared/map'
import {
  Button,
  ConfirmDialog,
  LeftPanel,
  MoreMenu,
  PanelTray,
  SplitLayout,
  Toast,
  WarningText,
} from '@/shared/ui'

type Dialog =
  | { type: 'stay'; item: EditItem }
  | { type: 'memo'; item: EditItem }
  | { type: 'add' }
  | { type: 'leave' }

type Notice = { text: string; undo?: () => void }
type Segments = Record<number, DayRoute['segments']>

let tempSeq = 0

/**
 * 일정 편집 (디자인 10) · FUNC-003-06, 004-02, 06 · PLAN_DETAIL, PLAN_SAVE, ROUTE_CALCULATE
 * 끌어서 순서 바꾸기(dnd-kit), 항목 메뉴(다른 일차로 옮기기·체류 시간·메모·삭제), 장소 추가,
 * 순서가 바뀌면 임시 직선 + "경로 다시 계산". `?state=reordered`는 디자인 10처럼 끌던 중 상태.
 */
export default function PlanEditPage() {
  const tripId = Number(useParams().tripId)
  const planId = Number(useParams().planId)
  const trip = useTripDetail(tripId)
  const plan = usePlanDetail(tripId, planId)
  // 버전 충돌 안내는 편집기가 새로 그려져도 남아야 해서 여기 둔다
  const [conflict, setConflict] = useState<string>()
  const error = trip.error ?? plan.error
  if (error) {
    return (
      <p role="alert" className="p-10 text-sm text-sub">
        {error.message}{' '}
        <Link to={`/trips/${tripId}`} className="font-semibold text-sky-text">
          여행으로
        </Link>
      </p>
    )
  }
  if (!trip.data || !plan.data) return <p className="p-10 text-sm text-sub">불러오는 중이에요</p>
  // 버전이 바뀌면(저장·충돌 후 다시 받기) 새 내용으로 다시 시작한다
  return (
    <>
      <PlanEditor
        key={`${plan.data.id}-${plan.data.version}`}
        trip={trip.data}
        plan={plan.data}
        onConflict={setConflict}
      />
      {conflict && <Toast onClose={() => setConflict(undefined)}>{conflict}</Toast>}
    </>
  )
}

function PlanEditor({
  trip,
  plan,
  onConflict,
}: {
  trip: TripDetailResponse
  plan: PlanDetailResponse
  onConflict: (message: string) => void
}) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const [params] = useSearchParams()
  const demo = params.get('state') === 'reordered'
  const courseDays = plan.days.map((d) => courseDay(d.dayNumber, d.date))
  const origin: LatLng | undefined = plan.origin ?? undefined

  const [day, setDay] = useState(1)
  const [days, setDays] = useState(() => editDaysFromPlan(plan))
  const [segments, setSegments] = useState<Segments>(() =>
    Object.fromEntries(courseRoutes(courseFromPlan(plan)).map((r) => [r.day, r.segments])),
  )
  const [staleDays, setStaleDays] = useState<number[]>(demo ? [1] : [])
  const [changes, setChanges] = useState(demo ? 1 : 0)
  const [selectedId, setSelectedId] = useState<string>()
  const [title, setTitle] = useState(trip.title)
  const [dialog, setDialog] = useState<Dialog>()
  const [notice, setNotice] = useState<Notice>()
  const [saving, setSaving] = useState(false)
  const [recalcing, setRecalcing] = useState(false)

  const items = days[day] ?? []
  const totalPlaces = Object.values(days).flat().length
  const full = totalPlaces >= editPlan.MAX_PLACES
  const stale = staleDays.includes(day)
  const warnings = Object.values(days)
    .flat()
    .filter((i) => i.warning).length
  const dayLabel = (d: number) => `${d}일차`
  const tripPath = `/trips/${trip.id}`
  const fail = (e: unknown) =>
    setNotice({ text: e instanceof AppError ? e.message : '잠시 후 다시 시도해주세요.' })
  /** 일정을 바꾸고, 순서·구성이 바뀐 일차는 경로를 임시 직선으로 둔다 */
  const update = (next: editPlan.EditDays, staleFor: number[]) => {
    setDays(next)
    setStaleDays((prev) => [...new Set([...prev, ...staleFor])])
    setChanges((n) => n + 1)
  }
  const updateItem = (id: string, fn: (item: EditItem) => EditItem) =>
    update({ ...days, [day]: items.map((i) => (i.id === id ? fn(i) : i)) }, [])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const from = items.findIndex((i) => i.id === active.id)
    const to = items.findIndex((i) => i.id === over.id)
    update({ ...days, [day]: editPlan.reorder(items, from, to) }, [day])
    setSelectedId(String(active.id))
  }

  const remove = (item: EditItem) => {
    const before = days
    const beforeStale = staleDays
    update({ ...days, [day]: items.filter((i) => i.id !== item.id) }, [day])
    setNotice({
      text: `${item.name}을(를) 뺐어요`,
      undo: () => {
        setDays(before)
        setStaleDays(beforeStale)
        setChanges((n) => Math.max(0, n - 1))
      },
    })
  }

  /** 경로 다시 계산 (ROUTE_CALCULATE): 구간별 수단·시간·선을 받아 시각을 다시 매긴다 */
  const recalc = async () => {
    const stops = items.map((i) => i.position)
    const from = day === 1 && origin ? [origin, ...stops] : stops
    const pairs = from.slice(1).map((to, i) => ({ from: from[i], to }))
    setRecalcing(true)
    try {
      const { routes } = pairs.length
        ? await recommendApi.calculateRoutes({ segments: pairs, companion: trip.companion })
        : { routes: [] }
      const offset = from.length - stops.length // 첫날은 출발지 → 첫 장소 구간이 앞에 있다
      let cursor = editPlan.parseRange(items[0]?.time ?? '10:00 – 10:00').start
      const retimed = items.map((item, i) => {
        if (i > 0) cursor += routes[i - 1 + offset]?.minutes ?? editPlan.TEMP_GAP_MINUTES
        const next = editPlan.placeAt(item, cursor)
        cursor = editPlan.parseRange(next.time).end
        return next
      })
      setDays({ ...days, [day]: retimed })
      setSegments((prev) => ({
        ...prev,
        [day]: routes.map((r, i) => ({
          mode: r.mode as RouteMode,
          path: r.polyline ? decodePolyline(r.polyline) : [pairs[i].from, pairs[i].to],
        })),
      }))
      setStaleDays((prev) => prev.filter((d) => d !== day))
      setNotice({ text: `${dayLabel(day)} 경로와 시각을 다시 계산했어요` })
    } catch (e) {
      fail(e)
    } finally {
      setRecalcing(false)
    }
  }

  /** 저장 (PLAN_SAVE): version이 다르면 다른 기기에서 고친 것이라 최신 내용을 다시 받는다 */
  const save = async () => {
    setSaving(true)
    try {
      await planApi.save(trip.id, plan.id, {
        version: plan.version,
        name: plan.name,
        tripTitle: title.trim() !== trip.title ? title.trim() : undefined,
        items: Object.entries(days).flatMap(([d, list]) =>
          list.map((item, i) => {
            const { start, end } = editPlan.parseRange(item.time)
            return {
              itemId: item.itemId,
              contentId: item.contentId,
              dayNumber: Number(d),
              sortOrder: i + 1,
              // 자정을 넘긴 시각은 서버가 받지 못해 비운다
              startTime: start < 1440 ? fromMinutes(start) : null,
              endTime: end < 1440 ? fromMinutes(end) : null,
              stayMinutes: end - start,
              memo: item.memo ?? null,
            }
          }),
        ),
      })
      await client.invalidateQueries({ queryKey: tripKeys.all })
      navigate(tripPath)
    } catch (e) {
      if (e instanceof AppError && e.is('SCHEDULE_VERSION_CONFLICT')) {
        onConflict(e.message)
        void client.invalidateQueries({ queryKey: tripKeys.plan(trip.id, plan.id) })
      } else fail(e)
    } finally {
      setSaving(false)
    }
  }

  return (
    <SplitLayout
      left={
        <LeftPanel>
          <div className="flex flex-col gap-3.5 px-6 pt-5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="뒤로"
                onClick={() => (changes > 0 ? setDialog({ type: 'leave' }) : navigate(tripPath))}
                className="text-sub hover:text-ink"
              >
                <ChevronLeft size={16} />
              </button>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-label="여행 이름"
                className="h-11 flex-1 rounded-[10px] border border-line px-3 text-lg font-bold outline-none focus:border-sky"
              />
              <span className="text-[13px] font-semibold text-sub">
                기간{' '}
                <span className="font-mono text-ink">
                  {formatPeriod(trip.startDate, trip.endDate)}
                </span>
              </span>
            </div>
            <div className="flex items-center border-b border-line">
              <DayTabs
                days={courseDays}
                value={day}
                onChange={(d) => {
                  setDay(d)
                  setSelectedId(undefined)
                }}
                detail={(d) => `${days[d.day]?.length ?? 0}곳`}
              />
              <WarningText className="ml-auto text-[13px]">경고 {warnings}</WarningText>
            </div>
          </div>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis]}
            onDragEnd={onDragEnd}
            accessibility={{
              screenReaderInstructions: {
                draggable: '스페이스로 집고, 위·아래 화살표로 옮긴 뒤 스페이스로 놓아요.',
              },
            }}
          >
            <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
              <ol
                aria-label={`${dayLabel(day)} 일정`}
                className="flex flex-1 flex-col gap-2 overflow-y-auto px-6 pt-3.5 pb-[100px]"
              >
                {items.map((item, i) => (
                  <SortableRow
                    key={item.id}
                    item={item}
                    n={i + 1}
                    day={day}
                    selected={item.id === selectedId}
                    onSelect={() => setSelectedId(item.id)}
                    menu={[
                      ...courseDays
                        .filter((d) => d.day !== day)
                        .map((d) => ({
                          label: `${dayLabel(d.day)}로 옮기기`,
                          onSelect: () => {
                            update(editPlan.moveToDay(days, item.id, d.day), [day, d.day])
                            setNotice({
                              text: `${item.name}을(를) ${dayLabel(d.day)} 끝으로 옮겼어요`,
                            })
                          },
                        })),
                      {
                        label: '체류 시간 바꾸기',
                        onSelect: () => setDialog({ type: 'stay', item }),
                      },
                      {
                        label: item.memo ? '메모 수정' : '메모 추가',
                        onSelect: () => setDialog({ type: 'memo', item }),
                      },
                      { label: '삭제', danger: true, onSelect: () => remove(item) },
                    ]}
                  />
                ))}
                {items.length === 0 && (
                  <li className="py-10 text-center text-sm text-sub">이 날은 아직 장소가 없어요</li>
                )}
                <li>
                  <button
                    type="button"
                    onClick={() => setDialog({ type: 'add' })}
                    disabled={full}
                    className="mt-1 flex h-[46px] w-full items-center justify-center gap-1 rounded-xl border-[1.5px] border-dashed border-line-strong text-sm font-semibold text-sky-text hover:bg-sky-soft disabled:border-line disabled:text-muted disabled:hover:bg-transparent"
                  >
                    {!full && <Plus size={14} strokeWidth={2.5} />}
                    {full
                      ? `일정안에는 장소를 ${editPlan.MAX_PLACES}곳까지 담을 수 있어요`
                      : '장소 추가 (찜 · 검색 · 식사·숙소 추천)'}
                  </button>
                </li>
              </ol>
            </SortableContext>
          </DndContext>
          <PanelTray className="gap-2.5 pl-[18px]">
            <span className="flex-1 text-[13px] text-sub">
              저장 안 된 변경 <span className="font-mono font-semibold text-ink">{changes}</span> ·
              경고가 있어도 저장할 수 있어요
            </span>
            <Button
              variant="secondary"
              size="sm"
              className="px-3.5"
              onClick={() => (changes > 0 ? setDialog({ type: 'leave' }) : navigate(tripPath))}
            >
              취소
            </Button>
            <Button size="sm" className="px-[18px]" disabled={saving} onClick={() => void save()}>
              저장하기
            </Button>
          </PanelTray>
        </LeftPanel>
      }
      right={
        <>
          <CourseMap
            activeDay={day}
            routes={[
              {
                day,
                stops: items.map((i) => i.position),
                // 순서가 바뀐 일차는 서버 경로 대신 임시 직선
                segments: stale
                  ? items.slice(1).map((p, i) => ({
                      path: [items[i].position, p.position],
                      mode: 'temp' as const,
                    }))
                  : segments[day],
              },
            ]}
          />
          {stale && (
            <MapPanel className="top-4 left-1/2 flex -translate-x-1/2 items-center gap-3.5 rounded-full bg-ink py-[7px] pr-[7px] pl-[18px] text-sm whitespace-nowrap text-white shadow-[0_4px_14px_rgba(30,36,32,.2)]">
              순서가 바뀌어 임시로 직선 연결했어요
              <button
                type="button"
                onClick={() => void recalc()}
                disabled={recalcing}
                className="rounded-full bg-sky px-3.5 py-[7px] font-semibold hover:bg-[#178BD3]"
              >
                경로 다시 계산
              </button>
            </MapPanel>
          )}

          {dialog?.type === 'stay' && (
            <StayTimeModal
              open
              onOpenChange={() => setDialog(undefined)}
              placeName={dialog.item.name}
              current={editPlan.stayMinutes(dialog.item)}
              onConfirm={(minutes) => {
                updateItem(dialog.item.id, (i) => editPlan.withStay(i, minutes))
                setStaleDays((prev) => [...new Set([...prev, day])])
                setDialog(undefined)
              }}
            />
          )}
          {dialog?.type === 'memo' && (
            <MemoModal
              open
              onOpenChange={() => setDialog(undefined)}
              placeName={dialog.item.name}
              initial={dialog.item.memo}
              onSave={(memo) => {
                updateItem(dialog.item.id, (i) => ({ ...i, memo: memo || undefined }))
                setDialog(undefined)
              }}
            />
          )}
          {dialog?.type === 'add' && (
            <AddPlaceModal
              open
              onOpenChange={() => setDialog(undefined)}
              dayLabel={dayLabel(day)}
              near={items.at(-1)?.position}
              addedIds={Object.values(days)
                .flat()
                .map((i) => i.contentId)}
              onAdd={(c) => {
                const start = editPlan.nextStart(items)
                tempSeq += 1
                const added: EditItem = {
                  id: `new-${tempSeq}`,
                  contentId: c.id,
                  name: c.name,
                  time: editPlan.formatRange(start, start + c.stay),
                  position: c.position,
                }
                update({ ...days, [day]: [...items, added] }, [day])
                setSelectedId(added.id)
              }}
            />
          )}
          <ConfirmDialog
            open={dialog?.type === 'leave'}
            onOpenChange={() => setDialog(undefined)}
            title="저장하지 않고 나갈까요?"
            description={`바꾼 내용 ${changes}개가 사라져요.`}
            tone="danger"
            cancelLabel="계속 편집"
            confirmLabel="나가기"
            onConfirm={() => navigate(tripPath)}
          />
          {notice && (
            <Toast
              key={notice.text}
              onClose={() => setNotice(undefined)}
              action={
                notice.undo && (
                  <button
                    type="button"
                    onClick={() => {
                      notice.undo?.()
                      setNotice(undefined)
                    }}
                    className="rounded-full bg-sky px-3.5 py-1.5 font-semibold"
                  >
                    되돌리기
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

function SortableRow({
  item,
  n,
  day,
  selected,
  onSelect,
  menu,
}: {
  item: EditItem
  n: number
  day: number
  selected: boolean
  onSelect: () => void
  menu: { label: string; onSelect: () => void; danger?: boolean }[]
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id })

  return (
    <li
      ref={setNodeRef}
      onClick={onSelect}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      aria-current={selected || undefined}
      className={cn(
        'relative grid cursor-pointer grid-cols-[18px_28px_minmax(0,1fr)_28px] items-center gap-2.5 rounded-xl py-3 pr-3 pl-2',
        isDragging
          ? 'z-10 scale-[1.01] bg-sky-soft shadow-[0_0_0_1.5px_var(--color-sky),0_10px_24px_rgba(30,36,32,.16)]'
          : selected
            ? 'bg-sky-soft shadow-[inset_0_0_0_1.5px_var(--color-sky)]'
            : item.warning
              ? 'bg-warn-soft shadow-[inset_0_0_0_1px_#E3C68A]'
              : 'bg-white shadow-[inset_0_0_0_1px_var(--color-line)] hover:shadow-[inset_0_0_0_1px_var(--color-line-strong)]',
      )}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`${item.name} 끌어서 순서 바꾸기`}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'grid h-8 touch-none place-items-center rounded text-[#A3AAB0] hover:text-sub',
          isDragging ? 'cursor-grabbing' : 'cursor-grab',
        )}
      >
        <GripVertical size={14} />
      </button>
      <span
        className="grid size-6 place-items-center rounded-full font-mono text-[11px] font-semibold text-white"
        style={{ background: dayColor(day) }}
      >
        {n}
      </span>
      <span className="flex min-w-0 flex-col gap-[3px]">
        <span className="text-[15px] font-semibold">{item.name}</span>
        <span className="font-mono text-xs font-medium text-sub">{item.time}</span>
        {item.warning && <WarningText>{item.warning}</WarningText>}
        {item.memo && (
          <span className="truncate text-xs text-sub">
            <span className="font-semibold text-ink">메모</span> {item.memo}
          </span>
        )}
      </span>
      <MoreMenu label={`${item.name} 메뉴`} items={menu} />
    </li>
  )
}

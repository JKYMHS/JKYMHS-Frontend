import { useQueryClient } from '@tanstack/react-query'
import { Check, ChevronDown, ChevronLeft } from 'lucide-react'
import { Fragment, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  calendarApi,
  calendarKeys,
  useCalendarJob,
  useCalendarPreview,
  useCalendars,
  useCalendarStatus,
  type CalendarPreviewResponse,
} from '@/features/calendar'
import { courseDay, tripKeys, type CalendarState } from '@/features/trip'
import { AppError } from '@/shared/api'
import { dayColor } from '@/shared/config/day-colors'
import { cn } from '@/shared/lib/cn'
import { durationLabel, toHours, toMinutes } from '@/shared/lib/time'
import { Button, LeftPanel, MoreMenu, PanelTray, Toast } from '@/shared/ui'

const STATE_LABEL: Record<CalendarState, [string, string, string]> = {
  new: ['새 항목', '●', 'text-sky-text'],
  changed: ['변경 있음', '●', 'text-warn'],
  synced: ['동기화됨', '✓', 'text-done'],
  failed: ['동기화 실패', '!', 'text-error'],
}
const FIRST_HOUR = 9
const HOUR_PX = 48
const HOURS = Array.from({ length: 13 }, (_, i) => FIRST_HOUR + i)

type Item = {
  id: number
  day: number
  start: string
  end: string
  duration: string
  name: string
  state: CalendarState
}

function itemsOf(preview: CalendarPreviewResponse): Item[] {
  return preview.days.flatMap((d) =>
    d.items.map((i) => {
      const start = i.startTime ?? '09:00'
      const end = i.endTime ?? start
      return {
        id: i.itemId,
        day: d.dayNumber,
        start,
        end,
        duration: durationLabel(i.durationMinutes ?? toMinutes(end) - toMinutes(start)),
        name: i.name,
        state: i.state,
      }
    }),
  )
}

/** 캘린더에 올리기 (디자인 12) · FUNC-005-03, 04 · CALENDAR_PREVIEW, CALENDAR_UPLOAD. 동기화된 항목은 기본으로 빼 둔다 */
export default function CalendarUploadPage() {
  const tripId = Number(useParams().tripId)
  const preview = useCalendarPreview(tripId)
  if (preview.isError) {
    return (
      <p role="alert" className="p-10 text-sm text-sub">
        {preview.error.message}{' '}
        <Link to={`/trips/${tripId}`} className="font-semibold text-sky-text">
          여행으로
        </Link>
      </p>
    )
  }
  if (!preview.data) return <p className="p-10 text-sm text-sub">불러오는 중이에요</p>
  return <CalendarUpload tripId={tripId} preview={preview.data} />
}

function CalendarUpload({ tripId, preview }: { tripId: number; preview: CalendarPreviewResponse }) {
  const client = useQueryClient()
  const status = useCalendarStatus().data
  const calendars = (useCalendars(status?.linked === true).data?.calendars ?? []).filter(
    (c) => c.writable,
  )
  const items = itemsOf(preview)
  const days = preview.days.map((d) => courseDay(d.dayNumber, d.date))
  const [picked, setPicked] = useState(() =>
    items.filter((i) => i.state !== 'synced').map((i) => i.id),
  )
  const [calendarId, setCalendarId] = useState(preview.calendarId ?? undefined)
  const selectedCalendar =
    calendars.find((c) => c.id === calendarId) ?? calendars.find((c) => c.primary) ?? calendars[0]
  const [jobId, setJobId] = useState<number>()
  const job = useCalendarJob(jobId).data
  const [error, setError] = useState<string>()
  const finished =
    job && (job.status === 'DONE' || job.status === 'PARTIAL_FAILED' || job.status === 'FAILED')

  // 작업이 끝나면 미리보기·여행 동기화 상태를 다시 받는다
  useEffect(() => {
    if (!finished) return
    void client.invalidateQueries({ queryKey: calendarKeys.preview(tripId) })
    void client.invalidateQueries({ queryKey: tripKeys.all })
  }, [finished, client, tripId])

  const upload = async () => {
    try {
      const res = await calendarApi.upload(tripId, {
        calendarId: selectedCalendar?.id,
        itemIds: picked,
      })
      setJobId(res.jobId)
      setPicked([])
    } catch (e) {
      setError(e instanceof AppError ? e.message : '잠시 후 다시 시도해주세요.')
    }
  }
  const toggle = (id: number) =>
    setPicked((list) => (list.includes(id) ? list.filter((v) => v !== id) : [...list, id]))
  const toggleDay = (day: number) => {
    const ids = items.filter((i) => i.day === day).map((i) => i.id)
    const allOn = ids.every((id) => picked.includes(id))
    setPicked((list) =>
      allOn ? list.filter((id) => !ids.includes(id)) : [...new Set([...list, ...ids])],
    )
  }
  const count = (state: CalendarState) =>
    items.filter((i) => i.state === state && picked.includes(i.id)).length

  return (
    <div className="flex min-h-0 flex-1">
      <LeftPanel>
        <div className="flex flex-col gap-3.5 px-6 pt-6">
          <div className="flex flex-col gap-1">
            <Link
              to={`/trips/${tripId}`}
              className="flex items-center text-[13px] text-sub hover:text-ink"
            >
              <ChevronLeft size={13} />
              {preview.planName} <span className="ml-1 font-semibold text-sky-text">(확정)</span>
            </Link>
            <h1 className="text-[22px] font-bold tracking-[-0.01em]">구글 캘린더에 올리기</h1>
          </div>
          <div className="flex items-center gap-3 rounded-xl px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--color-line)]">
            <span className="size-8 rounded-lg border border-line bg-field" />
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-sm font-semibold">{status?.googleEmail ?? '구글 캘린더'}</span>
              {status?.linked ? (
                <span className="text-xs font-semibold text-done">● 연동됨</span>
              ) : (
                <Link to="/my/calendar" className="text-xs font-semibold text-warn">
                  연동이 필요해요 · 마이페이지에서 연동하기
                </Link>
              )}
            </span>
            {selectedCalendar && (
              <MoreMenu
                label="올릴 캘린더"
                className="w-[180px]"
                trigger={
                  <Button variant="secondary" size="xs" className="gap-1.5 px-3">
                    캘린더: {selectedCalendar.name}
                    <ChevronDown size={13} />
                  </Button>
                }
                items={calendars.map((c) => ({
                  label: c.id === selectedCalendar.id ? `✓ ${c.name}` : c.name,
                  onSelect: () => setCalendarId(c.id),
                }))}
              />
            )}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-6 pt-1 pb-[100px]">
          {days.map((d) => {
            const color = dayColor(d.day)
            const dayItems = items.filter((i) => i.day === d.day)
            return (
              <section key={d.day} aria-label={`${d.day}일차`}>
                <div className="flex items-center gap-2.5 pt-3.5 pb-2">
                  <span className="size-3 rounded-full" style={{ background: color }} />
                  <span className="text-sm font-bold">
                    {d.day}일차 · {d.date} {d.weekday}
                  </span>
                  <span className="h-px flex-1 bg-surface" />
                  <button
                    type="button"
                    onClick={() => toggleDay(d.day)}
                    className="text-xs font-semibold text-sky-text"
                  >
                    이 날 전체
                  </button>
                </div>
                {dayItems.map((item, k) => {
                  const on = picked.includes(item.id)
                  const [label, icon, tone] = STATE_LABEL[item.state]
                  const h = Math.max(64, (toHours(item.end) - toHours(item.start)) * 52)
                  return (
                    <Fragment key={item.id}>
                      <div
                        className="grid grid-cols-[52px_24px_minmax(0,1fr)] gap-3"
                        style={{ minHeight: h }}
                      >
                        <span className="pt-2.5 font-mono text-xs font-medium text-sub">
                          {item.start}
                        </span>
                        <div className="flex flex-col items-center">
                          <span
                            className="h-2.5 w-0.5"
                            style={{ background: k === 0 ? 'transparent' : color }}
                          />
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={on}
                            aria-label={`${item.name} 올리기`}
                            onClick={() => toggle(item.id)}
                            className="grid size-5 shrink-0 place-items-center rounded-full border-2 text-white"
                            style={{ borderColor: color, background: on ? color : '#fff' }}
                          >
                            {on && <Check size={11} strokeWidth={4} />}
                          </button>
                          <span className="w-0.5 flex-1 opacity-35" style={{ background: color }} />
                        </div>
                        <div
                          className={cn(
                            'my-1 flex items-start justify-between gap-3 rounded-[10px] px-3.5 py-2.5',
                            on
                              ? 'bg-white shadow-[inset_0_0_0_1px_var(--color-line)]'
                              : 'bg-[#F8FAFB] opacity-60',
                          )}
                        >
                          <span className="flex flex-col gap-0.5">
                            <span className="text-[15px] font-semibold">{item.name}</span>
                            <span className="font-mono text-xs font-medium text-sub">
                              {item.start} – {item.end} · {item.duration}
                            </span>
                          </span>
                          <span className={cn('text-xs font-semibold whitespace-nowrap', tone)}>
                            {icon} {label}
                          </span>
                        </div>
                      </div>
                    </Fragment>
                  )
                })}
              </section>
            )
          })}
        </div>
        <PanelTray className="gap-2.5 pl-[18px]">
          <span className="flex-1 text-[13px] text-sub">
            새 항목 <span className="font-mono font-semibold text-ink">{count('new')}</span> · 변경{' '}
            <span className="font-mono font-semibold text-ink">{count('changed')}</span>
            {job && !finished && (
              <>
                {' '}
                · 올리는 중 {job.succeeded}/{job.total}
              </>
            )}
          </span>
          <Button
            size="sm"
            className="px-[18px]"
            disabled={picked.length === 0 || !status?.linked || (jobId !== undefined && !finished)}
            onClick={() => void upload()}
          >
            <span className="font-mono">{picked.length}</span>개 올리기
          </Button>
        </PanelTray>
      </LeftPanel>
      <section
        aria-label="캘린더 미리보기"
        className="flex min-w-0 flex-1 flex-col gap-3.5 bg-[#F8FAFB] px-8 py-6"
      >
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px] font-bold">캘린더 미리보기</h2>
          <span className="text-xs text-sub">올라갈 모습</span>
        </div>
        <div className="flex flex-1 flex-col overflow-hidden rounded-[14px] bg-white px-4 pt-4 shadow-[inset_0_0_0_1px_var(--color-line)]">
          <div
            className="grid gap-4 border-b border-surface pb-2.5 text-[13px] font-bold"
            style={{ gridTemplateColumns: `48px repeat(${days.length}, 1fr)` }}
          >
            <span />
            {days.map((d) => (
              <span key={d.day}>
                {d.date} {d.weekday}
              </span>
            ))}
          </div>
          <div className="relative flex-1">
            {HOURS.map((h, i) => (
              <div
                key={h}
                className="absolute inset-x-0 border-t border-[#F1F3F5] pt-0.5 font-mono text-[11px] font-medium text-muted"
                style={{ top: i * HOUR_PX }}
              >
                {String(h).padStart(2, '0')}:00
              </div>
            ))}
            {items
              .filter((i) => picked.includes(i.id) || i.state === 'synced')
              .map((i) => (
                <div
                  key={i.id}
                  className="absolute overflow-hidden rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold"
                  style={{
                    left: `calc(64px + (100% - 64px) * ${(i.day - 1) / days.length})`,
                    width: `calc((100% - 64px) / ${days.length} - 12px)`,
                    top: (toHours(i.start) - FIRST_HOUR) * HOUR_PX,
                    height: (toHours(i.end) - toHours(i.start)) * HOUR_PX - 4,
                    boxShadow: `inset 3px 0 0 ${dayColor(i.day)}, inset 0 0 0 1px var(--color-line)`,
                  }}
                >
                  {i.name}
                </div>
              ))}
          </div>
        </div>
      </section>

      {finished && job && (
        <Toast
          onClose={() => setJobId(undefined)}
          action={
            <Link
              to={`/trips/${tripId}`}
              className="rounded-full bg-sky px-3.5 py-1.5 font-semibold text-white"
            >
              여행으로 돌아가기
            </Link>
          }
        >
          {job.failed > 0
            ? `${job.succeeded}개를 올렸고 ${job.failed}개는 실패했어요`
            : `"${selectedCalendar?.name ?? '구글'}" 캘린더에 일정 ${job.succeeded}개를 올렸어요`}
        </Toast>
      )}
      {error && <Toast onClose={() => setError(undefined)}>{error}</Toast>}
    </div>
  )
}

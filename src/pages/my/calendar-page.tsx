import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { startGoogleAuth } from '@/features/auth'
import {
  BulkUploadModal,
  calendarApi,
  calendarKeys,
  useCalendarJob,
  useCalendars,
  useCalendarStatus,
  type BulkResult,
} from '@/features/calendar'
import { tripDday, tripKeys, useTripList } from '@/features/trip'
import { AppError } from '@/shared/api'
import { cn } from '@/shared/lib/cn'
import { formatMonthDay, formatPeriod } from '@/shared/lib/date'
import { appToday } from '@/shared/lib/today'
import { Button, ConfirmDialog, RadioMark, SyncBadge, Toast } from '@/shared/ui'
import { MySection } from './my-section'

/**
 * 마이페이지 — 캘린더 연동 (시안 C-2) → 연동 직후 일괄 업로드 (D-1, D-2) · FUNC-005-01, 02
 * CALENDAR_CONNECT(구글 콜백), CALENDAR_STATUS, CALENDAR_LIST, CALENDAR_DEFAULT, CALENDAR_DISCONNECT, CALENDAR_BULK_UPLOAD
 */
export default function CalendarPage() {
  const client = useQueryClient()
  const [params] = useSearchParams()
  const status = useCalendarStatus().data
  const linked = status?.linked ?? false
  const calendars = (useCalendars(linked).data?.calendars ?? []).filter((c) => c.writable)
  // 연동 직후(콜백에서 ?linked=1) 확정된 여행을 한꺼번에 올릴지 묻는다
  const [bulkOpen, setBulkOpen] = useState(
    params.get('modal') === 'bulk' || params.get('linked') === '1',
  )
  const [unlinkOpen, setUnlinkOpen] = useState(false)
  const [keepEvents, setKeepEvents] = useState(true)
  const [error, setError] = useState<string>()
  const onError = (e: unknown) =>
    setError(e instanceof AppError ? e.message : '잠시 후 다시 시도해주세요.')
  const refresh = () => client.invalidateQueries({ queryKey: calendarKeys.all })

  const changeDefault = useMutation({
    mutationFn: calendarApi.changeDefault,
    onSuccess: refresh,
    onError,
  })
  const disconnect = useMutation({
    mutationFn: () => calendarApi.disconnect(!keepEvents),
    onSuccess: () => {
      setUnlinkOpen(false)
      void refresh()
    },
    onError,
  })

  // 일괄 업로드: 확정된 여행만, 작업은 polling으로 본다
  const trips = (useTripList('all').data?.items ?? []).filter((t) => t.confirmedPlan)
  const unconfirmed = useTripList('unconfirmed').data?.items[0]?.title
  const today = appToday()
  const [jobId, setJobId] = useState<number>()
  const job = useCalendarJob(jobId).data
  const finished =
    job && (job.status === 'DONE' || job.status === 'PARTIAL_FAILED' || job.status === 'FAILED')
  const result: BulkResult | undefined =
    finished && job
      ? {
          succeeded: job.succeeded,
          failed: job.failed,
          trips: job.trips,
          retryable: job.retryable,
          failures: job.failedItems.map((f) => ({
            tripId: f.tripId,
            itemId: f.itemId,
            label: `${f.startLabel} ${f.name}`,
            reason: f.reason,
          })),
        }
      : undefined
  const upload = useMutation({
    mutationFn: ({ tripIds, calendarId }: { tripIds: number[]; calendarId?: string }) =>
      calendarApi.bulkUpload({ type: 'BULK_UPLOAD', tripIds, calendarId }),
    onSuccess: (res) => {
      if (res.jobId) setJobId(res.jobId)
      void client.invalidateQueries({ queryKey: tripKeys.all })
    },
    onError,
  })
  const retry = useMutation({
    mutationFn: () => calendarApi.retryFailed(jobId!),
    onSuccess: (res) => setJobId(res.jobId),
    onError,
  })

  return (
    <MySection
      title="캘린더 연동"
      description="확정한 일정안을 구글 캘린더에 올리고, 바뀌면 자동으로 맞춰요."
    >
      {linked ? (
        <div className="mt-2 rounded-xl shadow-[inset_0_0_0_1px_var(--color-line)]">
          <div className="flex items-center gap-3.5 border-b border-surface px-6 py-5">
            <span className="size-10 rounded-[10px] border border-line bg-field" />
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-[15px] font-semibold">{status?.googleEmail}</span>
              {status?.status === 'REVOKED' ? (
                <span className="text-xs font-semibold text-warn">
                  ● 권한이 만료됐어요 · 다시 연결해 주세요
                </span>
              ) : (
                <span className="text-xs font-semibold text-done">
                  ● 연동됨
                  {status?.linkedAt && ` · ${formatMonthDay(status.linkedAt.slice(0, 10))}부터`}
                </span>
              )}
            </span>
            <Button variant="secondary" size="xs" onClick={() => setUnlinkOpen(true)}>
              연동 해제
            </Button>
          </div>
          <div className="grid grid-cols-[180px_1fr_auto] items-center gap-4 border-b border-surface px-6 py-4">
            <span className="text-sm font-semibold">기본 캘린더</span>
            <span className="text-[13px] text-sub">새 여행을 올릴 때 먼저 골라 둬요</span>
            <select
              aria-label="기본 캘린더"
              value={status?.defaultCalendarId ?? ''}
              onChange={(e) => changeDefault.mutate(e.target.value)}
              className="h-9 rounded-[9px] border border-line px-3 text-[13px] font-semibold"
            >
              {calendars.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-[180px_1fr] items-center gap-4 px-6 py-4">
            <span className="text-sm font-semibold">올라간 여행</span>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-sub">
              {(status?.trips ?? []).map((t) => (
                <span key={t.tripId} className="flex items-center gap-1.5">
                  {t.title}
                  <SyncBadge state={t.sync} />
                </span>
              ))}
            </span>
          </div>
        </div>
      ) : (
        <div className="mt-2 flex items-center gap-[18px] rounded-xl px-6 py-[22px] shadow-[inset_0_0_0_1px_var(--color-line)]">
          <span className="grid size-12 place-items-center rounded-xl border border-line bg-field font-mono text-[13px] font-bold text-sub">
            31
          </span>
          <span className="flex flex-1 flex-col gap-[3px]">
            <span className="text-base font-semibold">구글 캘린더가 연결되지 않았어요</span>
            <span className="text-[13px] text-sub">
              일정 등록·수정과 캘린더 목록 읽기 권한을 요청해요
            </span>
          </span>
          <Button size="sm" onClick={() => startGoogleAuth('calendar')}>
            구글 캘린더 연결
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={unlinkOpen}
        onOpenChange={setUnlinkOpen}
        className="w-[480px]"
        title="캘린더 연동을 해제할까요?"
        description={
          <>
            이미 올린 일정 <b className="font-mono text-ink">{status?.uploadedEventCount ?? 0}</b>
            개를 어떻게 할까요?
          </>
        }
        tone="danger"
        confirmLabel="연동 해제"
        onConfirm={() => disconnect.mutate()}
      >
        <div role="radiogroup" aria-label="올린 일정 처리" className="flex flex-col gap-2">
          {[
            {
              keep: true,
              title: '캘린더에 그대로 두기',
              hint: '앞으로 바뀌는 내용만 반영되지 않아요',
            },
            {
              keep: false,
              title: '캘린더에서 모두 지우기',
              hint: '어디 갈래가 올린 일정만 지워요',
            },
          ].map((o) => (
            <button
              key={o.title}
              type="button"
              role="radio"
              aria-checked={keepEvents === o.keep}
              onClick={() => setKeepEvents(o.keep)}
              className={cn(
                'flex items-center gap-3.5 rounded-xl px-4 py-3.5 text-left',
                keepEvents === o.keep
                  ? 'bg-sky-soft shadow-[inset_0_0_0_1.5px_var(--color-sky)]'
                  : 'shadow-[inset_0_0_0_1px_var(--color-line)]',
              )}
            >
              <RadioMark checked={keepEvents === o.keep} />
              <span className="flex flex-col gap-0.5">
                <span className="text-[15px] font-semibold">{o.title}</span>
                <span className="text-[13px] text-sub">{o.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </ConfirmDialog>

      {bulkOpen && linked && trips.length > 0 && (
        <BulkUploadModal
          open
          onOpenChange={(open) => {
            setBulkOpen(open)
            if (!open) setJobId(undefined)
          }}
          account={status?.googleEmail ?? ''}
          trips={trips.map((t) => ({
            id: t.id,
            title: t.title,
            planName: t.confirmedPlan!.name,
            events: t.confirmedPlan!.placeCount,
            period: formatPeriod(t.startDate, t.endDate),
            dday: tripDday(t.startDate, t.endDate, today),
            past: t.group === 'past',
          }))}
          unconfirmedTitle={unconfirmed}
          calendars={calendars}
          defaultCalendarId={status?.defaultCalendarId ?? undefined}
          uploading={upload.isPending || retry.isPending || (jobId !== undefined && !finished)}
          result={result}
          onUpload={(tripIds, calendarId) => upload.mutate({ tripIds, calendarId })}
          onRetry={() => retry.mutate()}
        />
      )}
      {error && <Toast onClose={() => setError(undefined)}>{error}</Toast>}
    </MySection>
  )
}

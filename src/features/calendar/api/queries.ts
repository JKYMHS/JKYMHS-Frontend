import { useQuery } from '@tanstack/react-query'
import { pollInterval } from '@/shared/api'
import { calendarApi } from './requests'

export const calendarKeys = {
  all: ['calendar'] as const,
  status: ['calendar', 'status'] as const,
  calendars: ['calendar', 'calendars'] as const,
  preview: (tripId: number) => ['calendar', 'preview', tripId] as const,
  job: (jobId: number) => ['calendar', 'job', jobId] as const,
}

/** 연동 상태 (CALENDAR_STATUS) */
export function useCalendarStatus() {
  return useQuery({ queryKey: calendarKeys.status, queryFn: calendarApi.status })
}

/** 쓸 수 있는 구글 캘린더 목록 (CALENDAR_LIST) */
export function useCalendars(enabled = true) {
  return useQuery({ queryKey: calendarKeys.calendars, queryFn: calendarApi.calendars, enabled })
}

/** 업로드 미리보기 (CALENDAR_PREVIEW): 확정 일정안의 항목과 동기화 상태 */
export function useCalendarPreview(tripId: number) {
  return useQuery({
    queryKey: calendarKeys.preview(tripId),
    queryFn: () => calendarApi.preview(tripId),
  })
}

/** 캘린더 작업 진행 (CALENDAR_JOB_STATUS, TRD 6.2): 끝날 때까지 pollAfterMs 간격으로 본다 */
export function useCalendarJob(jobId: number | undefined) {
  return useQuery({
    queryKey: calendarKeys.job(jobId ?? 0),
    queryFn: () => calendarApi.job(jobId!),
    enabled: jobId !== undefined,
    staleTime: 0,
    refetchInterval: (query) => {
      const s = query.state.data?.status
      return s === 'PENDING' || s === 'RUNNING' || !s ? pollInterval(query.state.data) : false
    },
  })
}

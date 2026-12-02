import { api } from '@/shared/api'
import type * as T from './types'

/** FUNC-005 캘린더 API (TRD 6·7장) */
export const calendarApi = {
  connect: (code: string, redirectUri: string) =>
    api.post<T.CalendarConnectResponse>('/api/calendar', { code, redirectUri }),
  status: () => api.get<T.CalendarStatusResponse>('/api/calendar'),
  calendars: () => api.get<T.CalendarListResponse>('/api/calendar/calendars'),
  changeDefault: (calendarId: string) =>
    api.put<{ defaultCalendarId: string }>('/api/calendar/default', { calendarId }),
  /** deleteEvents면 올린 이벤트를 지운 뒤 연동을 끊는다 (202, 작업 id) */
  disconnect: (deleteEvents: boolean) =>
    api.delete<{ jobId: number | null }>('/api/calendar', { params: { deleteEvents } }),
  preview: (tripId: number) =>
    api.get<T.CalendarPreviewResponse>(`/api/trips/${tripId}/calendar-preview`),
  upload: (tripId: number, body: { calendarId?: string; itemIds?: number[] }) =>
    api.post<T.CalendarUploadResponse>(`/api/trips/${tripId}/calendar-uploads`, body),
  bulkUpload: (body: { type: 'BULK_UPLOAD'; tripIds: number[]; calendarId?: string }) =>
    api.post<T.CalendarBulkUploadResponse>('/api/calendar/jobs', body),
  job: (jobId: number) => api.get<T.CalendarJobStatusResponse>(`/api/calendar/jobs/${jobId}`),
  retryFailed: (jobId: number) =>
    api.post<{ jobId: number }>(`/api/calendar/jobs/${jobId}/retry-failed`),
}

import type { CalendarState, TripSyncState } from '@/features/trip/api/types'
import type { HourMinute, IsoDate, IsoDateTime } from '@/shared/api'

/** 백엔드 calendar DTO (develop 2a723ef) · FUNC-005 */
export type CalendarJobType =
  'UPLOAD' | 'BULK_UPLOAD' | 'SYNC' | 'MOVE' | 'DELETE_EVENTS' | 'DELETE_ALL'
export type CalendarJobStatus = 'PENDING' | 'RUNNING' | 'DONE' | 'PARTIAL_FAILED' | 'FAILED'

export type CalendarStatusResponse = {
  linked: boolean
  status: 'ACTIVE' | 'REVOKED' | null
  googleEmail: string | null
  linkedAt: IsoDateTime | null
  defaultCalendarId: string | null
  uploadedEventCount: number
  trips: { tripId: number; title: string; sync: TripSyncState }[]
}
export type CalendarConnectResponse = {
  linked: boolean
  googleEmail: string
  defaultCalendarId: string
}
export type CalendarListResponse = {
  calendars: { id: string; name: string; primary: boolean; writable: boolean }[]
}
export type CalendarPreviewResponse = {
  tripId: number
  planId: number
  planName: string
  calendarId: string | null
  days: {
    dayNumber: number
    date: IsoDate
    items: {
      itemId: number
      name: string
      startTime: HourMinute | null
      endTime: HourMinute | null
      durationMinutes: number | null
      allDay: boolean
      state: CalendarState
    }[]
  }[]
}
export type CalendarUploadResponse = { jobId: number; itemCount: number; pollAfterMs: number }
export type CalendarBulkUploadResponse = {
  jobId: number | null
  trips: { tripId: number; itemCount: number; skipped: 'NOT_CONFIRMED' | 'ALREADY_SYNCED' | null }[]
}
export type CalendarJobStatusResponse = {
  jobId: number
  type: CalendarJobType
  status: CalendarJobStatus
  total: number
  succeeded: number
  failed: number
  failedItems: {
    itemId: number
    tripId: number
    name: string
    startLabel: string
    reasonCode: 'NOT_WRITABLE' | 'AUTH_EXPIRED' | 'GOOGLE_ERROR'
    reason: string
  }[]
  trips: { tripId: number; title: string; succeeded: number; total: number }[]
  retryable: boolean
  pollAfterMs?: number
}

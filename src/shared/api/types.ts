/** 커서 목록 응답 {items, nextCursor, hasNext} (백엔드 CursorPage) */
export type CursorPage<T> = {
  items: T[]
  nextCursor: string | null
  hasNext: boolean
}

/** "YYYY-MM-DD" */
export type IsoDate = string
/** "HH:mm" */
export type HourMinute = string
/** "YYYY-MM-DDTHH:mm:ss" */
export type IsoDateTime = string

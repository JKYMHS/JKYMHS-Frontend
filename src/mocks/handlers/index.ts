import { authHandlers } from './auth'
import { calendarHandlers } from './calendar'
import { contentHandlers } from './contents'
import { memberHandlers } from './member'
import { recommendHandlers } from './recommend'
import { regionHandlers } from './regions'
import { tripHandlers } from './trips'
import { wishHandlers } from './wishes'

/** 백엔드 develop(868b41b)와 같은 경로·응답 형식의 목업 API (TRD 7장) */
export const handlers = [
  ...authHandlers,
  ...memberHandlers,
  ...regionHandlers,
  ...contentHandlers,
  ...wishHandlers,
  ...recommendHandlers,
  ...tripHandlers,
  ...calendarHandlers,
]

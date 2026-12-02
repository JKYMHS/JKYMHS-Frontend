import type { OnboardingStatus } from '@/features/auth/api/types'

export type TravelStyleId =
  'rest' | 'activity' | 'culture' | 'food' | 'nature' | 'shopping' | 'festival'
export type PaceCode = 'relaxed' | 'packed'
export type TimeOfDayCode = 'early' | 'morning' | 'afternoon'

export type TravelStyleListResponse = {
  styles: { id: TravelStyleId; name: string; description: string }[]
}
export type PreferenceSaveRequest = {
  styleIds: TravelStyleId[]
  pace: PaceCode
  timeOfDay: TimeOfDayCode
  accessible: boolean
  pet: boolean
}
/** 온보딩 전이면 취향 값이 null */
export type PreferenceResponse = {
  onboardingStatus: OnboardingStatus
  styleIds: TravelStyleId[] | null
  pace: PaceCode | null
  timeOfDay: TimeOfDayCode | null
  accessible: boolean | null
  pet: boolean | null
}

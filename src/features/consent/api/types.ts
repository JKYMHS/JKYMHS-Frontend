export type ConsentType =
  'AGE_14' | 'TERMS' | 'PRIVACY' | 'LOCATION' | 'BEHAVIOR_DATA' | 'EMAIL_NOTIFICATION'

export type ConsentListResponse = {
  consents: { type: ConsentType; required: boolean; agreed: boolean; agreedAt: string | null }[]
}
export type ConsentUpdateRequest = { consents: { type: ConsentType; agreed: boolean }[] }

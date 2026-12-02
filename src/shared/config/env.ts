/** 환경 변수 (TRD 12장). 값은 .env.local에 넣는다 */
export const env = {
  /** true면 MSW 목업으로 동작한다. 실제 백엔드에 붙일 때 false */
  apiMocking: import.meta.env.VITE_API_MOCKING !== 'false',
  /** 카카오맵 JavaScript 키. 없으면 지도 자리에 정적 바탕을 그린다 */
  kakaoMapAppKey: import.meta.env.VITE_KAKAO_MAP_APP_KEY ?? '',
  googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '',
  googleRedirectUri: import.meta.env.VITE_GOOGLE_REDIRECT_URI ?? '',
  googleCalendarRedirectUri: import.meta.env.VITE_GOOGLE_CALENDAR_REDIRECT_URI ?? '',
}

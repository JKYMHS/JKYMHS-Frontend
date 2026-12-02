import { http, HttpResponse } from 'msw'

/** 서울 25개 구. 앞 8개가 추천 요청 1단계에 먼저 보인다 */
const SEOUL_DISTRICTS = [
  '중구',
  '종로구',
  '용산구',
  '마포구',
  '성동구',
  '송파구',
  '강남구',
  '영등포구',
  '강동구',
  '강북구',
  '강서구',
  '관악구',
  '광진구',
  '구로구',
  '금천구',
  '노원구',
  '도봉구',
  '동대문구',
  '동작구',
  '서대문구',
  '서초구',
  '성북구',
  '양천구',
  '은평구',
  '중랑구',
]

/** 시·도 id 1~, 서울의 구 id 11~ */
export const REGIONS = [
  {
    id: 1,
    name: '서울',
    festivalCount: 9,
    attractionCount: 2410,
    children: SEOUL_DISTRICTS.map((name, i) => ({
      id: 11 + i,
      name,
      festivalCount: i < 3 ? 3 : 1,
      attractionCount: 120 + i * 10,
    })),
  },
  { id: 2, name: '부산', festivalCount: 6, attractionCount: 1120, children: [] },
  { id: 3, name: '제주', festivalCount: 4, attractionCount: 980, children: [] },
  { id: 4, name: '강원', festivalCount: 7, attractionCount: 1540, children: [] },
  { id: 5, name: '경북', festivalCount: 5, attractionCount: 1310, children: [] },
  { id: 6, name: '전북', festivalCount: 3, attractionCount: 860, children: [] },
]

const CATEGORIES = [
  { id: 1, code: 'EV01', name: '문화관광축제', tab: 'festival' },
  { id: 2, code: 'EV02', name: '전통문화축제', tab: 'festival' },
  { id: 3, code: 'EV03', name: '공연축제', tab: 'festival' },
  { id: 11, code: 'HS01', name: '고궁', tab: 'place' },
  { id: 12, code: 'VE01', name: '박물관', tab: 'place' },
  { id: 13, code: 'NA01', name: '공원', tab: 'place' },
  { id: 14, code: 'VE02', name: '전망', tab: 'place' },
]

export const regionHandlers = [
  http.get('/api/regions', () => HttpResponse.json({ regions: REGIONS })),
  http.get('/api/categories', ({ request }) => {
    const tab = new URL(request.url).searchParams.get('tab')
    return HttpResponse.json({ categories: CATEGORIES.filter((c) => !tab || c.tab === tab) })
  }),
]

import { CornerDownLeft, X } from 'lucide-react'
import { Fragment, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Link, NavLink, useNavigate, useSearchParams } from 'react-router'
import { ProfileLink, useSession } from '@/features/auth'
import { useAutocomplete, useRecentSearchStore } from '@/features/explore'
import { cn } from '@/shared/lib/cn'
import { Button, DdayBadge, SearchMark } from '@/shared/ui'

/** 검색어와 같은 부분을 하늘색으로 강조한다 */
function highlight(text: string, query: string): ReactNode {
  const q = query.trim()
  const at = q ? text.indexOf(q) : -1
  if (at < 0) return text
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-transparent text-sky-text">{q}</mark>
      {text.slice(at + q.length)}
    </>
  )
}

/** 추천 검색 칩 → 탐색 빠른 필터 (PRD 002-07) */
const SUGGESTIONS = [
  { label: '이번 주말 축제', to: '/explore?chip=weekend' },
  { label: '지금 진행중', to: '/explore?chip=ongoing' },
  { label: '밤에 가기 좋은 곳', to: '/explore?chip=night' },
  { label: '아이와 함께', to: '/explore?tab=place&chip=with_kids' },
]

/** 검색 시작 (디자인 03-5 첫 화면, 03-6 자동완성) · FUNC-002-07 · CONTENT_AUTOCOMPLETE */
export default function SearchStartPage() {
  const navigate = useNavigate()
  const { isLoggedIn } = useSession()
  const [params] = useSearchParams()
  const [query, setQuery] = useState(params.get('q') ?? '')
  const typing = query.trim().length > 0
  const groups = useAutocomplete(query)
  const options = groups.flatMap((g) => g.items)
  const [active, setActive] = useState(-1)
  const recent = useRecentSearchStore((s) => s.words)
  const addRecent = useRecentSearchStore((s) => s.add)

  const search = (word: string) => {
    if (word) addRecent(word)
    navigate(word ? `/explore?q=${encodeURIComponent(word)}` : '/explore')
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const picked = options[active]
    if (picked) {
      addRecent(picked.title)
      navigate(picked.to)
    } else search(query.trim())
  }
  // ↑↓로 자동완성 항목을 옮겨 다닌다
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!options.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => (i + 1) % options.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => (i <= 0 ? options.length - 1 : i - 1))
    }
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center justify-end gap-7 px-8 text-sm font-semibold text-sub">
        <NavLink to="/recommend" className="hover:text-ink">
          AI 추천
        </NavLink>
        <NavLink to="/trips" className="hover:text-ink">
          내 여행
        </NavLink>
        {isLoggedIn ? (
          <ProfileLink />
        ) : (
          <div className="-ml-2 flex gap-2">
            <Button asChild variant="secondary" size="sm" className="h-[38px] px-3.5">
              <Link to="/login">로그인</Link>
            </Button>
            <Button asChild size="sm" className="h-[38px] px-3.5">
              <Link to="/signup">회원가입</Link>
            </Button>
          </div>
        )}
      </header>
      <main className="flex flex-1 flex-col items-center gap-7 pt-[170px]">
        <h1 className="text-[64px] leading-none font-extrabold tracking-[-0.04em]">어디 갈래</h1>
        <form
          role="search"
          onSubmit={submit}
          className={cn(
            'w-[680px] overflow-hidden rounded-[30px] border bg-white transition-shadow',
            typing
              ? 'border-line shadow-[0_6px_24px_rgba(30,36,32,.16)]'
              : 'border-map shadow-[0_2px_10px_rgba(30,36,32,.08)] focus-within:border-sky-line focus-within:shadow-[0_4px_18px_rgba(30,157,235,.18)]',
          )}
        >
          <div
            className={cn(
              'flex h-[58px] items-center gap-3.5 pr-2 pl-6',
              typing && 'border-b border-surface',
            )}
          >
            <SearchMark active={typing} className="size-4" />
            <input
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActive(-1)
              }}
              onKeyDown={onKeyDown}
              aria-label="축제, 관광지, 지역 이름으로 찾기"
              placeholder="축제, 관광지, 지역 이름으로 찾기"
              className="h-full min-w-0 flex-1 bg-transparent text-[17px] caret-sky outline-none placeholder:text-muted"
            />
            {typing && (
              <button
                type="button"
                aria-label="지우기"
                onClick={() => setQuery('')}
                className="px-2 text-muted"
              >
                <X size={16} />
              </button>
            )}
            <button
              type="submit"
              className="grid h-11 place-items-center rounded-[22px] bg-sky px-[22px] text-[15px] font-semibold text-white"
            >
              검색
            </button>
          </div>
          {typing && (
            <>
              <div role="listbox" aria-label="자동완성" className="flex flex-col pt-2 pb-2.5">
                {groups.length === 0 && (
                  <span className="px-6 py-3 text-sm text-sub">
                    {query.trim().length < 2 ? '두 글자 이상 입력해 주세요' : '맞는 곳이 없어요'}
                  </span>
                )}
                {groups.map((group, gi) => (
                  <Fragment key={group.label}>
                    <span
                      className={cn(
                        'px-6 pt-2 pb-1 text-xs font-bold text-sub',
                        gi > 0 && 'mt-1.5 border-t border-surface pt-3',
                      )}
                    >
                      {group.label}
                    </span>
                    {group.items.map((item) => {
                      const on = options[active]?.key === item.key
                      return (
                        <Link
                          key={item.key}
                          role="option"
                          aria-selected={on}
                          to={item.to}
                          onClick={() => addRecent(item.title)}
                          className={cn(
                            'grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3.5 px-6 py-2 hover:bg-[#F5F8FA]',
                            on && 'bg-[#F5F8FA]',
                          )}
                        >
                          <span className="grid h-[34px] w-11 place-items-center rounded-[7px] bg-[#E3E8EC] text-[13px] text-sub">
                            {item.icon && '◎'}
                          </span>
                          <span className="flex flex-col gap-px">
                            <span className="text-[15px] font-semibold">
                              {highlight(item.title, query)}
                            </span>
                            <span className="text-xs text-sub">
                              {item.meta}
                              {item.metaMono && <span className="font-mono">{item.metaMono}</span>}
                            </span>
                          </span>
                          {item.dday ? (
                            <DdayBadge className="rounded-[5px] px-[7px] py-0.5 text-[11px]">
                              {item.dday}
                            </DdayBadge>
                          ) : on ? (
                            <CornerDownLeft size={12} className="text-muted" />
                          ) : (
                            <span />
                          )}
                        </Link>
                      )
                    })}
                  </Fragment>
                ))}
              </div>
              <div className="flex h-10 items-center justify-between border-t border-surface bg-[#F8FAFB] px-6 text-xs text-muted">
                <span>
                  <span className="font-mono">↑↓</span> 이동 · <span className="font-mono">↵</span>{' '}
                  탐색에서 보기
                </span>
                {recent.length > 0 && <span>최근 검색: {recent.slice(0, 3).join(', ')}</span>}
              </div>
            </>
          )}
        </form>
        {!typing && (
          <div className="flex flex-col items-center gap-4">
            <div className="flex gap-2">
              {SUGGESTIONS.map((chip) => (
                <Link
                  key={chip.label}
                  to={chip.to}
                  className="rounded-full bg-field px-3.5 py-2 text-sm font-semibold hover:bg-surface"
                >
                  {chip.label}
                </Link>
              ))}
            </div>
            {recent.length > 0 && (
              <div aria-label="최근 검색" className="flex items-center gap-2 text-[13px] text-sub">
                최근 검색
                {recent.map((word) => (
                  <button
                    key={word}
                    type="button"
                    onClick={() => search(word)}
                    className="font-semibold text-ink hover:underline"
                  >
                    {word}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  )
}

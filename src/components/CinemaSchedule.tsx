import { useState } from 'react'
import { Link } from '../components'
import { listAllSchedules } from '../api/catalog-data'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'

export function CinemaSchedule({ movie, cinemaOnly }: { movie: string; cinemaOnly?: string }) {
  const dates = nextDates()
  const [city, setCity] = useState('')
  const [cinema, setCinema] = useState(cinemaOnly ?? '')
  const [date, setDate] = useState(dates[0]!.value)
  const api = useApiResource(`movie-schedule:${movie}:${cinemaOnly ?? ''}:${date}`, () =>
    listAllSchedules({ date, movieSlug: movie, ...(cinemaOnly ? { venueSlug: cinemaOnly } : {}) }),
  )
  const sessions = api.data ?? []
  const cities = [...new Set(sessions.map((session) => session.city.name))]
  const venues = [...new Map(sessions.map((session) => [session.cinemaId, { slug: session.cinemaId, name: session.cinemaName, city: session.city.name, citySlug: session.city.slug }])).values()]
  const filteredVenues = venues.filter((venue) => (!city || venue.city === city) && (!cinema || venue.slug === cinema))
  const filteredSessions = sessions.filter((session) => (!city || session.city.name === city) && (!cinema || session.cinemaId === cinema))
  return <section className="my-10">
    <h2 className="section-title">Lịch chiếu</h2>
    <div className="my-6 flex overflow-x-auto border-b border-[#034ea2] pb-5">{dates.map((option) => <button key={option.value} onClick={() => setDate(option.value)} aria-pressed={date === option.value} className={'shrink-0 rounded px-5 py-3 text-sm ' + (date === option.value ? 'bg-[#034ea2] text-white' : '')}><span className="block">{option.label}</span><strong className="mt-1 block">{displayDate(option.value)}</strong></button>)}</div>
    <div className="mb-6 flex gap-4">
      <select aria-label="Khu vực lịch chiếu" className="ui-input" value={city} onChange={(event) => { setCity(event.target.value); setCinema(cinemaOnly ?? '') }}><option value="">Toàn quốc</option>{cities.map((item) => <option key={item}>{item}</option>)}</select>
      <select aria-label="Rạp lịch chiếu" className="ui-input" value={cinema} disabled={Boolean(cinemaOnly)} onChange={(event) => setCinema(event.target.value)}><option value="">Tất cả rạp</option>{venues.filter((venue) => !city || venue.city === city).map((venue) => <option key={venue.slug} value={venue.slug}>{venue.name}</option>)}</select>
    </div>
    <ApiResourceMessage state={api} isEmpty={api.status === 'ready' && filteredSessions.length === 0} empty="Chưa có suất chiếu được công bố cho ngày này." />
    {filteredVenues.filter((venue) => filteredSessions.some((session) => session.cinemaId === venue.slug)).map((venue) => <article key={venue.slug} className="border-b border-line py-5">
      <h3 className="mb-5 font-semibold">{venue.name}</h3>
      {[...new Set(filteredSessions.filter((session) => session.cinemaId === venue.slug).map((session) => session.format))].map((format) => <div key={format} className="mb-4 flex flex-wrap items-center gap-4"><span className="w-40 text-sm">{format}</span>{filteredSessions.filter((session) => session.cinemaId === venue.slug && session.format === format).map((session) => <Link key={session.id} to={'/booking?' + new URLSearchParams({ movie, cinema: venue.slug, city: venue.citySlug, day: date, time: session.time, sessionId: session.id })} className="rounded border border-[#ccc] px-5 py-2 text-sm hover:border-brand hover:text-brand">{session.time}</Link>)}</div>)}
    </article>)}
  </section>
}

function nextDates(): Array<{ value: string; label: string }> {
  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date()
    date.setDate(date.getDate() + offset)
    return { value: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`, label: offset === 0 ? 'Hôm nay' : new Intl.DateTimeFormat('vi-VN', { weekday: 'long' }).format(date) }
  })
}

function displayDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return match ? `${match[3]}/${match[2]}` : value
}

// Results.jsx: the list of attempts.
//   student    -> "My results": only their own attempts (the server filters by the logged-in student)
//   instructor -> "Student scores": every attempt on THEIR quizzes, with the student's name,
//                 search by student or quiz, and a Delete button that lets a student retry.
import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { fmt, STATUS_LABEL } from '../format.js'
import Pager from './Pager.jsx'

export default function Results({ user, go }) {
  const isStudent = user.role === 'student'
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    const qs = new URLSearchParams({ page })
    if (query) qs.set('search', query)
    api.get(`attempts.php?${qs}`).then((d) => { setData(d); setError('') }).catch((e) => setError(e.message))
  }, [page, query, reload])

  function submitSearch(e) {
    e.preventDefault()
    setPage(1)
    setQuery(search.trim())
  }

  async function remove(a) {
    if (!window.confirm(`Delete ${a.student_name}'s attempt on "${a.quiz_title}"?\n\nThe student will be able to take the quiz again.`)) return
    try {
      await api.del(`attempts.php?id=${a.id}`)
      setReload((n) => n + 1)
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <>
      <h1>{isStudent ? 'My results' : 'Student scores'}</h1>
      <form className="toolbar" onSubmit={submitSearch}>
        <input
          type="search"
          placeholder={isStudent ? 'Search by quiz title' : 'Search by student or quiz'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search results"
        />
        <button className="ghost">Search</button>
      </form>

      {error && <p className="error" role="alert">{error}</p>}
      {!data && !error && <p className="status">Loading…</p>}
      {data && data.items.length === 0 && (
        <p className="status">{isStudent ? 'You have not taken any quiz yet.' : 'No student has taken your quizzes yet.'}</p>
      )}

      {data && data.items.length > 0 && (
        <ul className="quiz-list">
          {data.items.map((a) => (
            <li key={a.id}>
              <div>
                <h2>{a.quiz_title}</h2>
                {!isStudent && <p>{a.student_name}</p>}
                <p className="meta">{STATUS_LABEL[a.status]}{a.submitted_at ? `. Finished ${fmt(a.submitted_at)}` : ''}</p>
              </div>
              <div className="side">
                {/* score is null while the attempt is still in progress */}
                <span className="score-small">
                  {a.status === 'in_progress' ? 'Not finished' : `${a.score ?? 0} / ${a.total_points}`}
                </span>
                <div className="actions">
                  {a.status !== 'in_progress' && (
                    <button className="ghost" onClick={() => go('attempt', { id: a.id })}>View answers</button>
                  )}
                  {!isStudent && <button className="danger" onClick={() => remove(a)}>Delete</button>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pager data={data} onPage={setPage} />
    </>
  )
}

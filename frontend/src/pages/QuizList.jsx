// QuizList.jsx: the quiz list for both roles. quizzes.php answers differently by role:
//   instructor -> only MY quizzes, with question_count, plus New / Questions / Edit / Delete
//   student    -> every quiz, with is_open and MY attempt, plus Start / Continue / View result
import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { fmt, STATUS_LABEL } from '../format.js'
import Pager from './Pager.jsx'

export default function QuizList({ user, go }) {
  const isStudent = user.role === 'student'
  const [data, setData] = useState(null) // { items, page, total_pages, ... } from PHP
  const [error, setError] = useState('')
  const [search, setSearch] = useState('') // what is typed in the search box
  const [query, setQuery] = useState('') // what was actually searched (set when the form is submitted)
  const [status, setStatus] = useState('') // instructor filter: '' | open | upcoming | closed
  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0) // adding 1 makes the list load again (after a delete)

  // Load the list whenever the page, search, filter or reload counter changes.
  useEffect(() => {
    const qs = new URLSearchParams({ page })
    if (query) qs.set('search', query)
    if (status && !isStudent) qs.set('status', status)
    api.get(`quizzes.php?${qs}`).then((d) => { setData(d); setError('') }).catch((e) => setError(e.message))
  }, [page, query, status, reload, isStudent])

  function submitSearch(e) {
    e.preventDefault() // do not reload the page
    setPage(1) // a new search starts on page 1
    setQuery(search.trim())
  }

  // Student: ask before starting, because the timer begins immediately.
  function start(q) {
    const ok = window.confirm(
      `Start "${q.title}"?\n\nYou have ${q.time_limit_minutes} minutes. The timer starts now and cannot be paused.`
    )
    if (ok) go('take', { quizId: q.id })
  }

  // Instructor: deleting a quiz also deletes its questions and attempts (ON DELETE CASCADE).
  async function remove(q) {
    if (!window.confirm(`Delete "${q.title}"?\n\nIts questions and all student attempts are deleted too.`)) return
    try {
      await api.del(`quizzes.php?id=${q.id}`)
      setReload((n) => n + 1)
    } catch (e) {
      setError(e.message)
    }
  }

  // The button a student sees depends on the quiz and on their own attempt.
  function studentAction(q) {
    if (q.attempt_status === 'in_progress')
      return <button className="primary" onClick={() => go('take', { quizId: q.id, attemptId: q.attempt_id })}>Continue</button>
    if (q.attempt_status) // submitted or expired
      return <button className="ghost" onClick={() => go('attempt', { id: q.attempt_id })}>View result</button>
    if (q.is_open) return <button className="primary" onClick={() => start(q)}>Start quiz</button>
    return <span>Not available</span> // closed (ended) and never taken: no way to answer it
  }

  return (
    <>
      <div className="heading-row">
        <h1>{isStudent ? 'Available quizzes' : 'Your quizzes'}</h1>
        {!isStudent && <button className="primary" onClick={() => go('quizForm')}>New quiz</button>}
      </div>

      {/* Search by title; instructors can also filter by status. */}
      <form className="toolbar" onSubmit={submitSearch}>
        <input type="search" placeholder="Search by title" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search quizzes" />
        {!isStudent && (
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} aria-label="Filter by status">
            <option value="">All statuses</option>
            <option value="open">Open now</option>
            <option value="upcoming">Not open yet</option>
            <option value="closed">Ended</option>
          </select>
        )}
        <button className="ghost">Search</button>
      </form>

      {error && <p className="error" role="alert">{error}</p>}
      {!data && !error && <p className="status">Loading quizzes…</p>}

      {data && data.items.length === 0 && (
        <p className="status">{isStudent ? 'No quizzes found.' : 'No quizzes yet. Select New quiz to create one.'}</p>
      )}

      {data && data.items.length > 0 && (
        <ul className="quiz-list">
          {data.items.map((q) => (
            <li key={q.id}>
              <div>
                <h2>{q.title}</h2>
                {q.description && <p>{q.description}</p>}
                <p className="meta">
                  {q.time_limit_minutes} minutes. Opens {fmt(q.opens_at)}, closes {fmt(q.closes_at)}.
                </p>
              </div>
              <div className="side">
                {isStudent ? (
                  <>
                    <span className={q.is_open ? 'badge open' : 'badge'}>{q.is_open ? 'Open' : 'Closed'}</span>
                    <span>{STATUS_LABEL[q.attempt_status] ?? 'Not started'}</span>
                    {studentAction(q)}
                  </>
                ) : (
                  <>
                    <span>{q.question_count} questions</span>
                    <div className="actions">
                      <button className="ghost" onClick={() => go('questions', { quiz: q })}>Questions</button>
                      <button className="ghost" onClick={() => go('quizForm', { quiz: q })}>Edit</button>
                      <button className="danger" onClick={() => remove(q)}>Delete</button>
                    </div>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pager data={data} onPage={setPage} />
    </>
  )
}

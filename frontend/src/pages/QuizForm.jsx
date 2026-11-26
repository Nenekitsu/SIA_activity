// QuizForm.jsx: the instructor creates a new quiz, or edits an existing one.
// A quiz cannot be started by students until it has at least one question,
// so after creating one we go straight to the questions page.
import { useState } from 'react'
import { api } from '../api.js'
import { inputDate, toInput } from '../format.js'

export default function QuizForm({ quiz, go }) {
  const editing = Boolean(quiz) // a quiz was passed in -> we are editing it
  const [form, setForm] = useState({
    title: quiz?.title ?? '',
    description: quiz?.description ?? '',
    time_limit_minutes: quiz?.time_limit_minutes ?? 10,
    // New quizzes default to "opens now, closes in 7 days"; editing shows the saved times.
    opens_at: quiz ? toInput(quiz.opens_at) : inputDate(new Date()),
    closes_at: quiz ? toInput(quiz.closes_at) : inputDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (editing) {
        await api.put(`quizzes.php?id=${quiz.id}`, form) // update
        go('quizzes')
      } else {
        const saved = await api.post('quizzes.php', form) // create -> { id }
        go('questions', { quiz: { id: saved.id, title: form.title } }) // next: add questions
      }
    } catch (err) {
      setError(err.message) // PHP validates everything again, e.g. "closes_at must be after opens_at"
      setBusy(false)
    }
  }

  return (
    <>
      <h1>{editing ? 'Edit quiz' : 'New quiz'}</h1>
      <form className="form" onSubmit={submit}>
        <label>
          Title
          <input value={form.title} onChange={set('title')} required maxLength={150} />
        </label>
        <label>
          Description (optional)
          <textarea rows={3} value={form.description} onChange={set('description')} />
        </label>
        <label>
          Time limit in minutes
          <input type="number" min={1} max={600} value={form.time_limit_minutes} onChange={set('time_limit_minutes')} required />
        </label>
        {/* Two columns on a laptop, one on a phone. */}
        <div className="two">
          <label>
            Opens
            <input type="datetime-local" value={form.opens_at} onChange={set('opens_at')} required />
          </label>
          <label>
            Closes
            <input type="datetime-local" value={form.closes_at} onChange={set('closes_at')} required />
          </label>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button className="primary" disabled={busy}>{editing ? 'Save changes' : 'Create quiz'}</button>
          <button type="button" className="ghost" onClick={() => go('quizzes')}>Cancel</button>
        </div>
      </form>
    </>
  )
}

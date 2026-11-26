// Questions.jsx: the instructor adds, edits and deletes the multiple-choice questions of one quiz.
// Only instructors can load this data, which is why correct_choice is available here.
import { useEffect, useState } from 'react'
import { api } from '../api.js'

const LETTERS = ['A', 'B', 'C', 'D']
const blank = { question_text: '', choice_a: '', choice_b: '', choice_c: '', choice_d: '', correct_choice: 'A', points: 1 }

export default function Questions({ quiz, go }) {
  const [list, setList] = useState(null)
  const [form, setForm] = useState(blank)
  const [editingId, setEditingId] = useState(null) // null = adding a new question
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () =>
    api.get(`questions.php?quiz_id=${quiz.id}`).then(setList).catch((e) => setError(e.message))
  useEffect(() => { load() }, []) // load once when the page opens

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (editingId) await api.put(`questions.php?id=${editingId}`, form)
      else await api.post('questions.php', { ...form, quiz_id: quiz.id })
      setForm(blank) // clear the form for the next question
      setEditingId(null)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function edit(q) {
    setEditingId(q.id)
    setForm({ ...q }) // copy the saved question into the form
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function remove(q) {
    if (!window.confirm('Delete this question?')) return
    try {
      await api.del(`questions.php?id=${q.id}`)
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <div className="heading-row">
        <h1>Questions: {quiz.title}</h1>
        <button className="ghost" onClick={() => go('quizzes')}>Done</button>
      </div>

      <form className="form" onSubmit={submit}>
        <h2>{editingId ? 'Edit question' : 'Add a question'}</h2>
        <label>
          Question
          <textarea rows={2} value={form.question_text} onChange={set('question_text')} required />
        </label>
        {/* One input per choice, A to D. */}
        {LETTERS.map((L) => (
          <label key={L}>
            Choice {L}
            <input value={form['choice_' + L.toLowerCase()]} onChange={set('choice_' + L.toLowerCase())} required maxLength={255} />
          </label>
        ))}
        <div className="two">
          <label>
            Correct answer
            <select value={form.correct_choice} onChange={set('correct_choice')}>
              {LETTERS.map((L) => <option key={L} value={L}>{L}</option>)}
            </select>
          </label>
          <label>
            Points
            <input type="number" min={1} max={100} value={form.points} onChange={set('points')} required />
          </label>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button className="primary" disabled={busy}>{editingId ? 'Save question' : 'Add question'}</button>
          {editingId && (
            <button type="button" className="ghost" onClick={() => { setEditingId(null); setForm(blank) }}>Cancel edit</button>
          )}
        </div>
      </form>

      <h2 className="section">{list ? `${list.length} question${list.length === 1 ? '' : 's'}` : 'Loading…'}</h2>
      {list && list.length === 0 && <p className="status">No questions yet. Students cannot start this quiz until you add one.</p>}
      <ol className="question-list">
        {list?.map((q) => (
          <li key={q.id}>
            <p><strong>{q.question_text}</strong> ({q.points} pt)</p>
            <ul>
              {LETTERS.map((L) => (
                <li key={L} className={q.correct_choice === L ? 'key' : ''}>
                  {L}. {q['choice_' + L.toLowerCase()]} {q.correct_choice === L && <b> (correct answer)</b>}
                </li>
              ))}
            </ul>
            <div className="actions">
              <button className="ghost" onClick={() => edit(q)}>Edit</button>
              <button className="danger" onClick={() => remove(q)}>Delete</button>
            </div>
          </li>
        ))}
      </ol>
    </>
  )
}

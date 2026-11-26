// AttemptDetail.jsx: one finished attempt with its score and answers.
//   student    -> their OWN answers, marked Correct or Wrong. The answer key is never sent to them.
//   instructor -> the student's answers plus the correct answer (the instructor owns the quiz).
import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { fmt, STATUS_LABEL } from '../format.js'

const LETTERS = ['A', 'B', 'C', 'D']

export default function AttemptDetail({ id, user, go }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const isStudent = user.role === 'student'

  useEffect(() => {
    api.get(`attempts.php?id=${id}`).then(setD).catch((e) => setError(e.message))
  }, [id])

  if (error) return <><p className="error" role="alert">{error}</p><button className="ghost" onClick={() => go('results')}>Back</button></>
  if (!d) return <p className="status">Loading…</p>

  return (
    <>
      <div className="heading-row">
        <h1>{d.quiz_title}</h1>
        <button className="ghost" onClick={() => go('results')}>Back to {isStudent ? 'my results' : 'student scores'}</button>
      </div>

      <section className="summary">
        {!isStudent && <p><strong>Student:</strong> {d.student_name}</p>}
        <p className="score">{d.score ?? 0} <span>/ {d.total_points} points</span></p>
        <p>{STATUS_LABEL[d.status]}{d.submitted_at ? `. Finished ${fmt(d.submitted_at)}.` : '.'}</p>
      </section>

      {d.answers?.length === 0 && (
        <p className="status">
          {d.status === 'expired' ? 'Time ran out before answers were submitted, so none were saved.' : 'No answers to show.'}
        </p>
      )}

      <ol className="review">
        {d.answers?.map((a) => {
          const right = Number(a.is_correct) === 1
          return (
            <li key={a.question_id}>
              <p><strong>{a.question_text}</strong> ({Number(a.points)} pt)</p>
              {!a.selected_choice && <p className="meta">Not answered.</p>}
              <ul>
                {LETTERS.map((L) => {
                  const mine = a.selected_choice === L
                  const key = a.correct_choice === L // only instructors receive correct_choice
                  // Words as well as colors, so the meaning never depends on color alone.
                  const cls = mine ? (right ? 'pick ok' : 'pick bad') : key ? 'key' : ''
                  return (
                    <li key={L} className={cls}>
                      {L}. {a['choice_' + L.toLowerCase()]}
                      {mine && <b> {isStudent ? '(your answer: ' : '(student answer: '}{right ? 'correct)' : 'wrong)'}</b>}
                      {key && !mine && <b> (correct answer)</b>}
                    </li>
                  )
                })}
              </ul>
            </li>
          )
        })}
      </ol>
    </>
  )
}

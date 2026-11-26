// TakeQuiz.jsx: the student answers a quiz against the clock.
//
// HOW THE TIME LIMIT WORKS:
//   1. Starting (POST attempts.php) makes the SERVER save started_at = NOW().
//   2. The server then tells us seconds_left. We count down from that number.
//      The countdown is only a display: the server measures the real time itself.
//   3. When the countdown reaches 0 we submit automatically.
//   4. PHP re-checks the time on submit. If the student was too late (for example they
//      paused this timer in dev tools), PHP rejects the answers, so cheating the display gains nothing.
import { useEffect, useRef, useState } from 'react'
import { api } from '../api.js'
import { mmss } from '../format.js'

const LETTERS = ['A', 'B', 'C', 'D']

export default function TakeQuiz({ quizId, attemptId, go }) {
  const [data, setData] = useState(null) // { attempt_id, quiz_title, seconds_left, questions }
  const [picked, setPicked] = useState({}) // { questionId: 'A' }
  const [left, setLeft] = useState(0) // seconds shown on the clock
  const [error, setError] = useState('')
  const [closed, setClosed] = useState(false) // true when the server refused (time up, already taken ...)
  const [submitting, setSubmitting] = useState(false)

  const began = useRef(false) // stops the start request from running twice (React dev mode runs effects twice)
  const sent = useRef(false) // stops a double submit (auto-submit + button)
  const deadline = useRef(0) // when the clock reaches zero, measured with performance.now()
  const pickedRef = useRef({}) // always holds the latest answers, for the automatic submit

  // Step 1: start a new attempt (or continue an existing one), then load the questions.
  useEffect(() => {
    if (began.current) return
    began.current = true
    async function begin() {
      try {
        let id = attemptId
        if (!id) id = (await api.post('attempts.php', { quiz_id: quizId })).attempt_id // starts the server clock
        const q = await api.get(`attempts.php?id=${id}&view=questions`) // questions WITHOUT the answer key
        deadline.current = performance.now() + q.seconds_left * 1000
        setLeft(q.seconds_left)
        setData(q)
      } catch (e) {
        setError(e.message) // e.g. "You have already taken this quiz" or "This quiz is not open right now"
        setClosed(true)
      }
    }
    begin()
  }, [])

  // Step 2: once the questions are loaded, tick the clock twice a second.
  useEffect(() => {
    if (!data) return
    const timer = setInterval(() => {
      const secs = Math.max(0, Math.round((deadline.current - performance.now()) / 1000))
      setLeft(secs)
      if (secs === 0) {
        clearInterval(timer)
        submit(true) // time is up: send whatever has been answered
      }
    }, 500)
    return () => clearInterval(timer) // stop the clock when leaving the page
  }, [data])

  function choose(questionId, letter) {
    pickedRef.current = { ...pickedRef.current, [questionId]: letter }
    setPicked(pickedRef.current)
  }

  // Sends the answers. "auto" is true when the clock ran out.
  async function submit(auto = false) {
    if (sent.current) return
    if (!auto) {
      const missing = data.questions.length - Object.keys(pickedRef.current).length
      if (missing > 0 && !window.confirm(`You left ${missing} question${missing === 1 ? '' : 's'} unanswered. Submit anyway?`)) return
    }
    sent.current = true
    setSubmitting(true)
    try {
      await api.put(`attempts.php?id=${data.attempt_id}`, { answers: pickedRef.current })
      go('attempt', { id: data.attempt_id }) // show the score and the student's answers
    } catch (e) {
      setError(e.message) // e.g. "Time is up. This attempt was closed and your answers were not accepted."
      setSubmitting(false)
      if (e.status === 0) sent.current = false // network problem: allow trying again
      else setClosed(true) // the server refused: nothing more can be sent
    }
  }

  // The server refused (or the start failed): explain and offer a way back.
  if (closed)
    return (
      <>
        <p className="error" role="alert">{error}</p>
        <div className="actions">
          <button className="primary" onClick={() => go('quizzes')}>Back to quizzes</button>
          {attemptId || data ? <button className="ghost" onClick={() => go('results')}>My results</button> : null}
        </div>
      </>
    )
  if (!data) return <p className="status">Starting your quiz…</p>

  return (
    <>
      {/* The clock stays at the top while scrolling. It turns red in the last minute. */}
      <div className={left <= 60 ? 'timer low' : 'timer'} role="timer">
        <span>{data.quiz_title}</span>
        <strong>{mmss(left)}</strong>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); submit(false) }}>
        {data.questions.map((q, i) => (
          <fieldset className="question" key={q.id}>
            <legend>Question {i + 1} ({Number(q.points)} {Number(q.points) === 1 ? 'point' : 'points'})</legend>
            <p>{q.question_text}</p>
            {LETTERS.map((L) => (
              <label className="choice" key={L}>
                <input
                  type="radio"
                  name={`q${q.id}`}
                  value={L}
                  checked={picked[q.id] === L}
                  onChange={() => choose(q.id, L)}
                  disabled={submitting}
                />
                <span><b>{L}.</b> {q['choice_' + L.toLowerCase()]}</span>
              </label>
            ))}
          </fieldset>
        ))}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit answers'}</button>
      </form>
    </>
  )
}

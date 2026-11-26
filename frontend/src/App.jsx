// App.jsx: the top-level component. It decides what the user sees.
import { useEffect, useState } from 'react'
import { api } from './api.js'
import Login from './pages/Login.jsx'
import QuizList from './pages/QuizList.jsx'
import QuizForm from './pages/QuizForm.jsx'
import Questions from './pages/Questions.jsx'
import TakeQuiz from './pages/TakeQuiz.jsx'
import Results from './pages/Results.jsx'
import AttemptDetail from './pages/AttemptDetail.jsx'
import './App.css'

// Pages are switched with a simple "view" state instead of a router:
//   { name: 'quizzes' }                       quiz list (both roles)
//   { name: 'quizForm', quiz? }               instructor: create or edit a quiz
//   { name: 'questions', quiz }               instructor: manage a quiz's questions
//   { name: 'take', quizId, attemptId? }      student: take a quiz against the clock
//   { name: 'results' }                       student: my results | instructor: student scores
//   { name: 'attempt', id }                   one attempt with its answers
// The role in React is only for display. PHP checks the real role on every request.
export default function App() {
  const [user, setUser] = useState(null) // the logged-in user, or null
  const [checking, setChecking] = useState(true) // true while we ask the server who is logged in
  const [view, setView] = useState({ name: 'quizzes' }) // which page is showing

  // Pages call go('results') or go('take', { quizId: 3 }) to move around.
  const go = (name, params = {}) => setView({ name, ...params })

  // On page load, ask the server who is logged in (this is why a refresh keeps you logged in).
  useEffect(() => {
    api.get('me.php').then(setUser).catch(() => setUser(null)).finally(() => setChecking(false))
  }, [])

  async function logout() {
    try {
      await api.post('logout.php') // destroy the PHP session
    } finally {
      setUser(null)
      setView({ name: 'quizzes' }) // the next person to log in starts on the quiz list
    }
  }

  if (checking) return <p className="status">Loading…</p>
  if (!user) return <Login onLoggedIn={setUser} />

  const isStudent = user.role === 'student'
  const taking = view.name === 'take' // hide the menu during a quiz so nobody leaves by accident
  const onResults = view.name === 'results' || view.name === 'attempt'

  // Chooses which page component to show for the current view.
  function page() {
    switch (view.name) {
      case 'quizForm': return <QuizForm quiz={view.quiz} go={go} />
      case 'questions': return <Questions quiz={view.quiz} go={go} />
      case 'take': return <TakeQuiz quizId={view.quizId} attemptId={view.attemptId} go={go} />
      case 'results': return <Results user={user} go={go} />
      case 'attempt': return <AttemptDetail id={view.id} user={user} go={go} />
      default: return <QuizList user={user} go={go} />
    }
  }

  return (
    <>
      <header className="topbar">
        <strong className="brand">PagsusulitLumina</strong>
        {/* The menu: two tabs, with the current one underlined. */}
        {!taking && (
          <nav className="tabs">
            <button className={onResults ? 'tab' : 'tab on'} onClick={() => go('quizzes')}>Quizzes</button>
            <button className={onResults ? 'tab on' : 'tab'} onClick={() => go('results')}>
              {isStudent ? 'My results' : 'Student scores'}
            </button>
          </nav>
        )}
        <div className="who">
          <span>{user.name}</span>
          <span className="badge">{user.role}</span>
          {!taking && <button className="ghost" onClick={logout}>Log out</button>}
        </div>
      </header>
      <main className="page">{page()}</main>
    </>
  )
}

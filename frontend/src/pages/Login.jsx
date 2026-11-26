// Login.jsx: one form that works as both "Sign in" and "Create account".
import { useState } from 'react' // useState keeps the form values and messages
import { api } from '../api.js' // our helper for calling PHP

// The sample accounts created by database.sql, shown on the page so they are one click away.
// SAMPLE DATA ONLY: this page is public, so never put a real password here.
const DEMO_ACCOUNTS = [
  { label: 'Instructor', email: 'instructor@example.com' }, // can manage quizzes and see all attempts
  { label: 'Student One', email: 'student1@example.com' }, // has no attempts yet, good for testing the timer
  { label: 'Student Two', email: 'student2@example.com' }, // already has a finished attempt on quiz 1
]
const DEMO_PASSWORD = 'password123' // the password you hashed into database.sql

// "onLoggedIn" is a function passed down from App; we call it with the user after a successful login.
// Registering always makes a STUDENT, because register.php ignores any role sent from here.
export default function Login({ onLoggedIn }) {
  const [mode, setMode] = useState('login') // which form is showing: 'login' or 'register'
  const [form, setForm] = useState({ name: '', email: '', password: '' }) // what the user has typed
  const [error, setError] = useState('') // the error message to show, empty when there is none
  const [busy, setBusy] = useState(false) // true while a request is running (disables the button)

  const isRegister = mode === 'register' // a handy true/false used several times below
  // Makes a change handler for one field. It copies the form and replaces just that field.
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  // Runs when a sample account is clicked: switch to Sign in and fill in its email and password.
  function fillDemo(account) {
    setMode('login') // sample accounts already exist, so we always want the Sign in form
    setForm({ ...form, email: account.email, password: DEMO_PASSWORD }) // fill the two fields
    setError('') // clear any old error
  }

  // Runs when the form is submitted (button click or the Enter key).
  async function submit(e) {
    e.preventDefault() // stop the browser from reloading the page
    setError('') // clear any old error
    setBusy(true) // disable the button while we wait
    try {
      // Creating an account: send name, email and password to register.php first.
      if (isRegister) await api.post('register.php', form)
      // register.php does not start a session, so we sign in right after creating the account.
      const user = await api.post('login.php', { email: form.email, password: form.password })
      onLoggedIn(user) // tell App who is logged in, so it switches to the main page
    } catch (err) {
      setError(err.message) // show PHP's message, e.g. "Invalid email or password"
    } finally {
      setBusy(false) // re-enable the button whether it worked or not
    }
  }

  return (
    // The full-page layout: art panel on one side, form on the other (stacked on a phone).
    <div className="login">
      {/* The big clock panel. aria-hidden hides it from screen readers because it is decoration. */}
      <section className="login-art" aria-hidden="true">
        {/* A fake countdown that shows the idea of the app: a timer. */}
        <div className="clock">09:59</div>
        {/* A short sentence that explains the key feature. */}
        <p>The clock is kept by the server, not by your browser.</p>
      </section>

      {/* The form. onSubmit runs our submit() function. */}
      <form className="login-form" onSubmit={submit}>
        {/* The title changes with the mode. */}
        <h1>{isRegister ? 'Create a student account' : 'Sign in'}</h1>

        {/* The name field only appears when creating an account. */}
        {isRegister && (
          <label>
            Full name
            {/* value + onChange make this a "controlled" input; autoComplete lets the browser autofill;
                required blocks empty submits; maxLength 100 matches the database column. */}
            <input value={form.name} onChange={set('name')} autoComplete="name" required maxLength={100} />
          </label>
        )}
        {/* The email field. type="email" gives basic email checking and the right phone keyboard. */}
        <label>
          Email
          <input type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
        </label>
        {/* The password field. type="password" hides the typing. */}
        <label>
          Password
          {/* autoComplete tells the browser whether to fill a saved password or suggest a new one;
              minLength 8 only applies when registering, matching the rule in register.php. */}
          <input
            type="password"
            value={form.password}
            onChange={set('password')}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            required
            minLength={isRegister ? 8 : undefined}
          />
          {/* A hint that only shows when registering. */}
          {isRegister && <small>At least 8 characters.</small>}
        </label>

        {/* Show the error text only when there is one. role="alert" makes screen readers announce it. */}
        {error && <p className="error" role="alert">{error}</p>}

        {/* The submit button. It is disabled while busy, and its label changes with the mode. */}
        <button className="primary" disabled={busy}>
          {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
        </button>

        {/* Switches between the two modes. type="button" stops it from submitting the form. */}
        <button
          type="button"
          className="link"
          onClick={() => {
            setMode(isRegister ? 'login' : 'register') // flip the mode
            setError('') // clear the old error when switching
          }}
        >
          {isRegister ? 'I already have an account' : 'New student? Create an account'}
        </button>

        {/* The sample accounts box. Clicking an account fills the form above; it does not sign in by itself. */}
        <div className="demo">
          {/* A heading that also shows the shared password. */}
          <p className="demo-title">Sample accounts. Password for all: {DEMO_PASSWORD}</p>
          {/* One row per account in DEMO_ACCOUNTS; "key" helps React track each row. */}
          <ul>
            {DEMO_ACCOUNTS.map((a) => (
              <li key={a.email}>
                {/* type="button" stops it from submitting the form; onClick fills in the fields. */}
                <button type="button" className="demo-btn" onClick={() => fillDemo(a)}>
                  {/* The role name, then the email under it. */}
                  <strong>{a.label}</strong>
                  <span>{a.email}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </form>
    </div>
  )
}

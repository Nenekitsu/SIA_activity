// api.js: the ONE place where React talks to your PHP files.
// Every other file calls api.get / api.post / api.put / api.del instead of using fetch directly.
// While "npm run dev" runs, vite.config.js forwards "/api/..." to PHP on XAMPP,
// so the browser sees a single address and the PHP session cookie is sent automatically.

// A custom error type that carries the HTTP status number along with the message.
export class ApiError extends Error {
  // The constructor runs when we write: new ApiError('message', 401)
  constructor(message, status) {
    super(message) // pass the message up to the normal Error class
    this.status = status // keep the status: 401 = not logged in, 403 = wrong role, 409 = rule broken
  }
}

// Sends one request to PHP. "async" lets us use "await" inside to wait for the reply.
// method defaults to 'GET'; body is optional JSON data for POST and PUT.
async function request(path, method = 'GET', body) {
  let res // will hold the raw response from the server
  try {
    // fetch() sends the HTTP request. The template literal builds e.g. "/api/login.php".
    res = await fetch(`/api/${path}`, {
      method, // GET, POST, PUT or DELETE
      credentials: 'same-origin', // send the session cookie with the request
      // Only tell PHP the body is JSON when there is a body (PHP's json_in() reads it).
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      // Turn the JavaScript object into JSON text. Skip it when there is no body.
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    // fetch only throws when the request never reached the server (Apache stopped, no network).
    throw new ApiError('Cannot reach the server. Check that Apache and MySQL are running.', 0)
  }

  let data = null // will hold the decoded JSON from PHP
  try {
    data = await res.json() // read the reply body and parse it as JSON
  } catch {
    // an empty or non-JSON reply: leave data as null
  }

  // res.ok is true for status 200 to 299. PHP sends { error: "..." } for every failure,
  // so we show that message, or a generic one if PHP sent none.
  if (!res.ok) throw new ApiError(data?.error || `Request failed (${res.status})`, res.status)
  return data // success: hand the decoded JSON back to the caller
}

// The shortcuts the rest of the app uses.
export const api = {
  get: (path) => request(path), // read data: api.get('quizzes.php')
  post: (path, body) => request(path, 'POST', body ?? {}), // create or act: api.post('login.php', {...})
  put: (path, body) => request(path, 'PUT', body ?? {}), // update: api.put('attempts.php?id=2', {...})
  del: (path) => request(path, 'DELETE'), // delete: api.del('quizzes.php?id=5')
}

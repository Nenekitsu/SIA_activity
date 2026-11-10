## My system: <PagsusulitLumina: Timed Online Quiz>

**Developer:** <Plaza, Joffrey A.> (<BSIT 3A>)

### The problem in my own words
Online quizzes in LCC classes run through free form tools that don't enforce time limits, show answers in the page source, and let students submit more than once.

### Roles
| Role | What they can do |
| --- | --- |
| Instructors | can manage and see all attempts in their classes and create questionaires for students |
| Students | get one attempt per quiz, only while it is open, and see only their own score. |

### Resources (my database tables)
| Resource | Fields |
| --- | --- |
| users | id, name, email, password_hash, role (instructor/student), created_at |
| quizzes | id, instructor_id, title, description, time_limit_minutes, opens_at, closes_at, created_at |
| questions | id, quiz_id, question_text, choice_a, choice_b, choice_c, choice_d, correct_choice, points |
| attempts | id, quiz_id, student_id, started_at, submitted_at, score, status (in_progress/submitted/expired) |
| attempt_answers | id, attempt_id, question_id, selected_choice, is_correct |

### Key feature
The server records the start time when a student begins a quiz, rejects any answers submitted after the time limit, and computes the score itself. This has to be enforced in PHP because anything in React (the timer, the answer key) can be edited or read in the browser's dev tools.

### Rules (who can do what)
- Only instructors can create, edit, and delete quizzes and questions, and only for their own classes/quizzes.
- Students can start a quiz only while it is open (between opens_at and closes_at), and only once per quiz.
- Students can view only their own attempts and scores.
- Instructors can view all attempts for their own quizzes.
- `correct_choice` is never included in any API response sent to a student.
- Every PHP endpoint checks the user's session and role before doing anything.
# PagsusulitLumina: Timed Online Quiz

**Developer:** Joffrey A. Plaza (BSIT-3A) · **Course:** IT304

## The problem

Online quizzes in LCC classes run through free form tools that don't enforce time limits, show answers in the page source, and let students submit more than once. A student can pause the clock, read the answer key in their browser's dev tools, or take the same quiz again.

## What it does

PagsusulitLumina is a quiz system where the **server** keeps the rules, not the browser.

- **Instructors** create quizzes with a time limit and open and close times, add multiple-choice questions, and see every student's score and answers on their own quizzes. They can also delete an attempt so a student can retry.
- **Students** see which quizzes are open, take each one once against a live countdown, and review their own score and answers afterwards.

### What makes it different

- **The server runs the timer.** When a student starts, the server records the start time with its own clock. Late answers are rejected, and the countdown on the screen is only a display.
- **The answer key never leaves the server.** The questions sent to a student do not include the correct answers, and grading happens in PHP.
- **One attempt per student per quiz.** PHP checks it, and the database refuses a duplicate even if two requests arrive at once.
- **Roles are checked on every request.** Passwords are hashed, every query uses prepared statements, and instructors can only touch their own quizzes.

## How to use it

1. Open the site and sign in. The login page has a **Sample accounts** box: click an instructor or student to fill in the email and password, then press Sign in. You can also create your own student account.
2. **As an instructor:** choose **New quiz**, set the time limit and the open and close times, then add questions. Check **Student scores** to see results.
3. **As a student:** pick an open quiz and choose **Start quiz**. Answer before the clock runs out, then open **My results** to see your score and answers.

## Built with

React (Vite) · PHP · MySQL · designed to work on a phone and a laptop.

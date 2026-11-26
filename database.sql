-- PagsusulitLumina: Timed Online Quiz
-- Safe to import more than once (drops and recreates everything).
-- SAMPLE DATA ONLY. Do not put real student data here.

-- No CREATE DATABASE or USE lines: the server picks the database.

-- Drop in child-to-parent order so foreign keys don't block it
DROP TABLE IF EXISTS attempt_answers;
DROP TABLE IF EXISTS attempts;
DROP TABLE IF EXISTS questions;
DROP TABLE IF EXISTS quizzes;
DROP TABLE IF EXISTS users;

-- ---------- Tables ----------

CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('instructor','student') NOT NULL DEFAULT 'student',
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE quizzes (
  id                 INT AUTO_INCREMENT PRIMARY KEY,
  instructor_id      INT NOT NULL,
  title              VARCHAR(150) NOT NULL,
  description        TEXT,
  time_limit_minutes INT NOT NULL,
  opens_at           DATETIME NOT NULL,
  closes_at          DATETIME NOT NULL,
  created_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (instructor_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE questions (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  quiz_id        INT NOT NULL,
  question_text  TEXT NOT NULL,
  choice_a       VARCHAR(255) NOT NULL,
  choice_b       VARCHAR(255) NOT NULL,
  choice_c       VARCHAR(255) NOT NULL,
  choice_d       VARCHAR(255) NOT NULL,
  correct_choice ENUM('A','B','C','D') NOT NULL,
  points         INT NOT NULL DEFAULT 1,
  FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE attempts (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  quiz_id      INT NOT NULL,
  student_id   INT NOT NULL,
  started_at   DATETIME NOT NULL,
  submitted_at DATETIME NULL,
  score        INT NULL,
  status       ENUM('in_progress','submitted','expired') NOT NULL DEFAULT 'in_progress',
  -- one attempt per student per quiz, enforced by the database itself
  UNIQUE KEY one_attempt_per_quiz (quiz_id, student_id),
  FOREIGN KEY (quiz_id)    REFERENCES quizzes(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES users(id)   ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE attempt_answers (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  attempt_id      INT NOT NULL,
  question_id     INT NOT NULL,
  selected_choice ENUM('A','B','C','D') NULL,
  is_correct      TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY one_answer_per_question (attempt_id, question_id),
  FOREIGN KEY (attempt_id)  REFERENCES attempts(id)  ON DELETE CASCADE,
  FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- Sample data ----------
-- Replace PASTE_HASH_HERE with a real hash, for example the output of:
--   php -r "echo password_hash('password123', PASSWORD_DEFAULT);"
-- Use the same hash for all three sample users. Hashes only, no plain passwords.

INSERT INTO users (id, name, email, password_hash, role) VALUES
  (1, 'Sample Instructor', 'instructor@example.com', '$2y$12$zTD.jQrvTHYgrnptEhCU2egCX09BBSHCxsX.TvnoLwR5.BMs8alC6', 'instructor'),
  (2, 'Sample Student One', 'student1@example.com',   '$2y$12$zTD.jQrvTHYgrnptEhCU2egCX09BBSHCxsX.TvnoLwR5.BMs8alC6', 'student'),
  (3, 'Sample Student Two', 'student2@example.com',   '$2y$12$zTD.jQrvTHYgrnptEhCU2egCX09BBSHCxsX.TvnoLwR5.BMs8alC6', 'student');

-- Opens now-ish and stays open for a year, so it is always testable.
INSERT INTO quizzes (id, instructor_id, title, description, time_limit_minutes, opens_at, closes_at) VALUES
  (1, 1, 'Intro to Databases', 'Sample quiz on basic database concepts.', 10,
      NOW() - INTERVAL 1 DAY, NOW() + INTERVAL 365 DAY),
  (2, 1, 'PHP Basics', 'Sample quiz on PHP fundamentals.', 5,
      NOW() - INTERVAL 1 DAY, NOW() + INTERVAL 365 DAY),
  (3, 1, 'Closed Sample Quiz', 'Already closed, for testing the open/close check.', 5,
      NOW() - INTERVAL 30 DAY, NOW() - INTERVAL 10 DAY);

INSERT INTO questions (quiz_id, question_text, choice_a, choice_b, choice_c, choice_d, correct_choice, points) VALUES
  (1, 'What does SQL stand for?', 'Structured Query Language', 'Simple Question Logic', 'Sequential Query List', 'System Query Layer', 'A', 1),
  (1, 'Which keyword removes rows from a table?', 'REMOVE', 'DELETE', 'DROP ROW', 'ERASE', 'B', 1),
  (1, 'Which key uniquely identifies a row?', 'Foreign key', 'Index key', 'Primary key', 'Secondary key', 'C', 1),
  (2, 'Which function hashes a password in PHP?', 'md5()', 'password_hash()', 'hash_pass()', 'crypt_text()', 'B', 1),
  (2, 'Which symbol starts a PHP variable?', '@', '#', '&', '$', 'D', 1),
  (3, 'Sample question on a closed quiz.', 'Option A', 'Option B', 'Option C', 'Option D', 'A', 1);

-- Student Two already finished quiz 1, so the results pages have data to show.
INSERT INTO attempts (id, quiz_id, student_id, started_at, submitted_at, score, status) VALUES
  (1, 1, 3, NOW() - INTERVAL 2 HOUR, NOW() - INTERVAL 2 HOUR + INTERVAL 6 MINUTE, 2, 'submitted');

INSERT INTO attempt_answers (attempt_id, question_id, selected_choice, is_correct) VALUES
  (1, 1, 'A', 1),
  (1, 2, 'B', 1),
  (1, 3, 'A', 0);
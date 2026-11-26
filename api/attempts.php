<?php
// REST endpoint: /api/attempts.php  (the key feature)
//   POST   {quiz_id}             -> START an attempt (student). Server saves started_at.
//   GET    ?id=&view=questions   -> the questions to answer, WITHOUT correct_choice (student)
//   PUT    ?id= {answers:{"<question_id>":"A"}} -> SUBMIT (student). Rejected if time is up.
//   GET    ?search=&page=        -> list (student: own attempts | instructor: attempts on own quizzes)
//   GET    ?id=                  -> one attempt (student: own score + own answers once finished | instructor: with answers and key)
//   DELETE ?id=                  -> instructor deletes an attempt on their own quiz (lets a student retry)
//
// HOW THE TIMER WORKS (why a student can't cheat it):
//   1. START: the server saves started_at = NOW() using MySQL's clock. The browser's
//      clock and the React countdown are never used for the deadline.
//   2. QUESTIONS: the server sends the questions and the seconds left. The SQL lists the
//      columns by name and leaves out correct_choice, so the answer key never reaches
//      the browser. (Never use SELECT * here.)
//   3. SUBMIT: the server measures the time that passed since started_at. If it is over
//      the quiz's time limit (plus GRACE_SECONDS for network delay), the attempt is closed
//      as 'expired' and the answers are rejected. Otherwise the server grades the answers
//      itself and saves the score.
//   4. ONE ATTEMPT: the database has UNIQUE (quiz_id, student_id), and the PHP checks first
//      to give a friendly message. A second submit changes nothing because the UPDATE only
//      matches rows whose status is still 'in_progress'.
//   5. ROLES: students can only touch their own attempts (a.student_id = my id).
//      Instructors can only see or delete attempts on quizzes they own (q.instructor_id = my id).
declare(strict_types=1);
require __DIR__ . '/_auth.php';

const GRACE_SECONDS = 5;   // small allowance for network delay

$user = require_login();
$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int)$_GET['id'] : null;
$view = (string)($_GET['view'] ?? '');

function total_points(int $quizId): int {
    $stmt = db()->prepare('SELECT COALESCE(SUM(points), 0) FROM questions WHERE quiz_id = ?');
    $stmt->execute([$quizId]);
    return (int)$stmt->fetchColumn();
}

// Loads a student's own attempt. Time is measured by MySQL's clock (NOW()), not the browser's.
// If the time (plus grace) has run out, the attempt is closed as 'expired' right here.
function load_attempt(int $id, int $studentId): array {
    $stmt = db()->prepare(
        'SELECT a.*, q.title AS quiz_title, q.time_limit_minutes,
                TIMESTAMPDIFF(SECOND, a.started_at, NOW()) AS elapsed
         FROM attempts a JOIN quizzes q ON q.id = a.quiz_id
         WHERE a.id = ? AND a.student_id = ?'
    );
    $stmt->execute([$id, $studentId]);
    $a = $stmt->fetch();
    if (!$a) json_out(['error' => 'Attempt not found'], 404);

    $limit = (int)$a['time_limit_minutes'] * 60;
    if ($a['status'] === 'in_progress' && (int)$a['elapsed'] > $limit + GRACE_SECONDS) {
        db()->prepare("UPDATE attempts SET status = 'expired', submitted_at = NOW(), score = 0
                       WHERE id = ? AND status = 'in_progress'")->execute([$id]);
        $a['status'] = 'expired';
        $a['score'] = 0;
    }
    $a['seconds_left'] = max(0, $limit - (int)$a['elapsed']);
    return $a;
}

switch ($method) {
    // ---------- READ ----------
    case 'GET':
        if ($id) {
            if ($user['role'] === 'instructor') {
                $stmt = db()->prepare(
                    'SELECT a.id, a.quiz_id, a.student_id, a.started_at, a.submitted_at, a.score, a.status,
                            q.title AS quiz_title, u.name AS student_name
                     FROM attempts a JOIN quizzes q ON q.id = a.quiz_id JOIN users u ON u.id = a.student_id
                     WHERE a.id = ? AND q.instructor_id = ?'
                );
                $stmt->execute([$id, $user['id']]);
                $a = $stmt->fetch();
                if (!$a) json_out(['error' => 'Attempt not found'], 404);

                $ans = db()->prepare(
                    'SELECT qu.id AS question_id, qu.question_text, qu.choice_a, qu.choice_b, qu.choice_c, qu.choice_d,
                            qu.correct_choice, qu.points, aa.selected_choice, aa.is_correct
                     FROM attempt_answers aa JOIN questions qu ON qu.id = aa.question_id
                     WHERE aa.attempt_id = ? ORDER BY qu.id'
                );
                $ans->execute([$id]);
                $a['total_points'] = total_points((int)$a['quiz_id']);
                $a['answers'] = $ans->fetchAll();
                json_out($a);
            }

            // Student
            $a = load_attempt($id, $user['id']);

            if ($view === 'questions') {
                if ($a['status'] !== 'in_progress') json_out(['error' => 'This attempt is closed'], 403);
                if ($a['seconds_left'] <= 0) json_out(['error' => 'Time is up'], 403);
                // correct_choice is deliberately NOT in this column list
                $stmt = db()->prepare(
                    'SELECT id, question_text, choice_a, choice_b, choice_c, choice_d, points
                     FROM questions WHERE quiz_id = ? ORDER BY id'
                );
                $stmt->execute([$a['quiz_id']]);
                json_out([
                    'attempt_id' => (int)$a['id'],
                    'quiz_title' => $a['quiz_title'],
                    'seconds_left' => $a['seconds_left'],
                    'questions' => $stmt->fetchAll(),
                ]);
            }

            $finished = $a['status'] !== 'in_progress';
            $out = [
                'id' => (int)$a['id'],
                'quiz_id' => (int)$a['quiz_id'],
                'quiz_title' => $a['quiz_title'],
                'status' => $a['status'],
                'started_at' => $a['started_at'],
                'submitted_at' => $a['submitted_at'],
                'score' => $finished ? (int)$a['score'] : null,
                'total_points' => total_points((int)$a['quiz_id']),
                'seconds_left' => $finished ? 0 : $a['seconds_left'],
            ];
            // After submitting, a student may review THEIR OWN answers and which were right or wrong.
            // correct_choice is deliberately never selected: the answer key still never reaches the browser.
            if ($finished) {
                $ans = db()->prepare(
                    'SELECT qu.id AS question_id, qu.question_text, qu.choice_a, qu.choice_b, qu.choice_c, qu.choice_d,
                            qu.points, aa.selected_choice, aa.is_correct
                     FROM attempt_answers aa JOIN questions qu ON qu.id = aa.question_id
                     WHERE aa.attempt_id = ? ORDER BY qu.id'
                );
                $ans->execute([$id]);
                $out['answers'] = $ans->fetchAll();
            }
            json_out($out);
        }

        // List with search + pagination
        $search = search_param();
        [$page, $perPage, $offset] = page_params();
        $from = 'FROM attempts a JOIN quizzes q ON q.id = a.quiz_id JOIN users u ON u.id = a.student_id';
        $params = [$user['id']];

        if ($user['role'] === 'instructor') {
            $where = 'q.instructor_id = ?';
            if ($search !== '') {
                $where .= ' AND (u.name LIKE ? OR q.title LIKE ?)';
                $params[] = '%' . $search . '%';
                $params[] = '%' . $search . '%';
            }
        } else {
            $where = 'a.student_id = ?';
            if ($search !== '') { $where .= ' AND q.title LIKE ?'; $params[] = '%' . $search . '%'; }
        }

        $total = count_rows("SELECT COUNT(*) $from WHERE $where", $params);
        $items = fetch_page(
            "SELECT a.id, a.quiz_id, q.title AS quiz_title, u.name AS student_name,
                    a.started_at, a.submitted_at, a.score, a.status,
                    (SELECT COALESCE(SUM(points), 0) FROM questions WHERE quiz_id = a.quiz_id) AS total_points
             $from WHERE $where ORDER BY a.id DESC",
            $params, $perPage, $offset
        );
        page_out($items, $total, $page, $perPage);

    // ---------- CREATE (start) ----------
    case 'POST':
        $user = require_role('student');
        $quizId = (int)(json_in()['quiz_id'] ?? 0);
        if (!$quizId) json_out(['error' => 'Missing quiz_id'], 400);

        $stmt = db()->prepare(
            'SELECT id, time_limit_minutes, (NOW() BETWEEN opens_at AND closes_at) AS is_open
             FROM quizzes WHERE id = ?'
        );
        $stmt->execute([$quizId]);
        $quiz = $stmt->fetch();
        if (!$quiz) json_out(['error' => 'Quiz not found'], 404);
        if (!(int)$quiz['is_open']) json_out(['error' => 'This quiz is not open right now'], 403);
        if (total_points($quizId) === 0) json_out(['error' => 'This quiz has no questions yet'], 409);

        $dup = db()->prepare('SELECT id FROM attempts WHERE quiz_id = ? AND student_id = ?');
        $dup->execute([$quizId, $user['id']]);
        if ($dup->fetch()) json_out(['error' => 'You have already taken this quiz'], 409);

        try {
            // started_at comes from the SERVER clock. This is what makes the timer enforceable.
            $ins = db()->prepare("INSERT INTO attempts (quiz_id, student_id, started_at, status)
                                  VALUES (?, ?, NOW(), 'in_progress')");
            $ins->execute([$quizId, $user['id']]);
        } catch (PDOException $e) {
            // The UNIQUE key blocks a double-click / race that slipped past the check above.
            if ($e->getCode() === '23000') json_out(['error' => 'You have already taken this quiz'], 409);
            throw $e;
        }
        json_out([
            'attempt_id' => (int)db()->lastInsertId(),
            'time_limit_minutes' => (int)$quiz['time_limit_minutes'],
            'seconds_left' => (int)$quiz['time_limit_minutes'] * 60,
        ], 201);

    // ---------- UPDATE (submit) ----------
    case 'PUT':
        $user = require_role('student');
        if (!$id) json_out(['error' => 'Missing id'], 400);

        $a = load_attempt($id, $user['id']);   // also closes the attempt if time ran out
        if ($a['status'] === 'expired') {
            json_out(['error' => 'Time is up. This attempt was closed and your answers were not accepted.'], 403);
        }
        if ($a['status'] !== 'in_progress') json_out(['error' => 'This attempt was already submitted'], 409);

        $in = json_in();
        $given = is_array($in['answers'] ?? null) ? $in['answers'] : [];

        // Grade on the server, against the answer key in the database.
        $qs = db()->prepare('SELECT id, correct_choice, points FROM questions WHERE quiz_id = ?');
        $qs->execute([$a['quiz_id']]);
        $score = 0;
        $rows = [];
        foreach ($qs->fetchAll() as $q) {
            $v = $given[(string)$q['id']] ?? '';
            $pick = is_string($v) ? strtoupper(trim($v)) : '';
            if (!in_array($pick, ['A', 'B', 'C', 'D'], true)) $pick = null;
            $ok = $pick !== null && $pick === $q['correct_choice'];
            if ($ok) $score += (int)$q['points'];
            $rows[] = [(int)$q['id'], $pick, $ok ? 1 : 0];
        }

        $pdo = db();
        $pdo->beginTransaction();
        // The status check in WHERE means a second submit changes nothing.
        $upd = $pdo->prepare("UPDATE attempts SET status = 'submitted', submitted_at = NOW(), score = ?
                              WHERE id = ? AND status = 'in_progress'");
        $upd->execute([$score, $id]);
        if ($upd->rowCount() !== 1) {
            $pdo->rollBack();
            json_out(['error' => 'This attempt was already submitted'], 409);
        }
        $ins = $pdo->prepare('INSERT INTO attempt_answers (attempt_id, question_id, selected_choice, is_correct)
                              VALUES (?, ?, ?, ?)');
        foreach ($rows as $r) $ins->execute([$id, $r[0], $r[1], $r[2]]);
        $pdo->commit();

        json_out(['status' => 'submitted', 'score' => $score, 'total_points' => total_points((int)$a['quiz_id'])]);

    // ---------- DELETE ----------
    case 'DELETE':
        require_role('instructor');
        if (!$id) json_out(['error' => 'Missing id'], 400);
        $stmt = db()->prepare(
            'DELETE a FROM attempts a JOIN quizzes q ON q.id = a.quiz_id WHERE a.id = ? AND q.instructor_id = ?'
        );
        $stmt->execute([$id, $user['id']]);
        if ($stmt->rowCount() === 0) json_out(['error' => 'Attempt not found'], 404);
        json_out(['ok' => true]);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}

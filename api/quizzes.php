<?php
// Quizzes.      Endpoint: /api/quizzes.php
//
// INSTRUCTORS get full CRUD on their own quizzes:
//   GET    (no id)  -> list MY quizzes. Optional: ?search=text&status=open|upcoming|closed&page=1
//   GET    ?id=5    -> one of my quizzes
//   POST   {title, description, time_limit_minutes, opens_at, closes_at} -> create
//   PUT    ?id=5    {same fields} -> update
//   DELETE ?id=5    -> delete (its questions and attempts go too, by ON DELETE CASCADE)
//
// STUDENTS can only READ (GET). They see every quiz, whether it is open right now,
// and their own attempt on it, so the app can show a "Start" button. They never
// receive questions or answers from this file.
//
// How the safety works:
//   1. The role comes from the server SESSION (_auth.php), not from anything React sends.
//   2. Instructor queries always include "instructor_id = ?" with the session's id,
//      so an instructor can only see or change their OWN quizzes.
//   3. All input is validated here on the server, and every query uses ? placeholders.
declare(strict_types=1);

require __DIR__ . '/_auth.php';

$user   = require_login();
$method = $_SERVER['REQUEST_METHOD'];
$id     = isset($_GET['id']) ? (int)$_GET['id'] : null;

// Turns "2026-12-01T08:00" (from <input type="datetime-local">) or
// "2026-12-01 08:00:00" into MySQL's "2026-12-01 08:00:00". Returns null if invalid.
function clean_datetime($value): ?string {
    if (!is_string($value) || trim($value) === '') return null;
    $time = strtotime($value);
    return $time === false ? null : date('Y-m-d H:i:s', $time);
}

// Checks the quiz fields sent by React. The server must validate everything,
// because checks that only exist in the browser can be skipped by anyone.
// Returns [title, description, minutes, opens_at, closes_at] or stops with a 422.
function validated_quiz(array $in): array {
    $title       = trim((string)($in['title'] ?? ''));
    $description = trim((string)($in['description'] ?? ''));
    $minutes     = $in['time_limit_minutes'] ?? null;
    $opens       = clean_datetime($in['opens_at'] ?? null);
    $closes      = clean_datetime($in['closes_at'] ?? null);

    if ($title === '' || mb_strlen($title) > 150) {
        json_out(['error' => 'Title is required (max 150 characters)'], 422);
    }
    if (!is_numeric($minutes) || (int)$minutes < 1 || (int)$minutes > 600) {
        json_out(['error' => 'Time limit must be 1 to 600 minutes'], 422);
    }
    if ($opens === null || $closes === null) {
        json_out(['error' => 'Valid opens_at and closes_at are required'], 422);
    }
    if ($closes <= $opens) {   // this date format compares correctly as plain text
        json_out(['error' => 'closes_at must be after opens_at'], 422);
    }
    return [$title, $description, (int)$minutes, $opens, $closes];
}

// ---------------------------------------------------------------
// STUDENTS: read-only
// ---------------------------------------------------------------
if ($user['role'] === 'student') {
    if ($method !== 'GET') json_out(['error' => 'Forbidden'], 403);

    // is_open is decided by MySQL's clock (NOW()), not the browser's.
    $open = '(NOW() BETWEEN z.opens_at AND z.closes_at)';

    if ($id) {
        $stmt = db()->prepare(
            "SELECT z.id, z.title, z.description, z.time_limit_minutes, z.opens_at, z.closes_at,
                    $open AS is_open
             FROM quizzes z WHERE z.id = ?"
        );
        $stmt->execute([$id]);
        $quiz = $stmt->fetch();
        if (!$quiz) json_out(['error' => 'Quiz not found'], 404);
        $quiz['is_open'] = (bool)(int)$quiz['is_open'];
        json_out($quiz);
    }

    // LEFT JOIN attaches THIS student's attempt (if any) to each quiz. The student id
    // is the first "?" in the SQL, so it goes first in $params.
    $search = search_param();
    [$page, $perPage, $offset] = page_params();
    $from   = 'FROM quizzes z LEFT JOIN attempts a ON a.quiz_id = z.id AND a.student_id = ?';
    $where  = '1 = 1';
    $params = [$user['id']];
    if ($search !== '') {
        $where   .= ' AND z.title LIKE ?';
        $params[] = '%' . $search . '%';
    }

    $total = count_rows("SELECT COUNT(*) $from WHERE $where", $params);
    $items = fetch_page(
        "SELECT z.id, z.title, z.description, z.time_limit_minutes, z.opens_at, z.closes_at,
                $open AS is_open, a.id AS attempt_id, a.status AS attempt_status
         $from WHERE $where ORDER BY is_open DESC, z.opens_at DESC",
        $params, $perPage, $offset
    );
    // MySQL returns "0"/"1"; turn it into a real true/false (the string "0" is truthy in JS).
    foreach ($items as &$item) $item['is_open'] = (bool)(int)$item['is_open'];
    unset($item);
    page_out($items, $total, $page, $perPage);
}

// ---------------------------------------------------------------
// INSTRUCTORS: full CRUD on their own quizzes
// ---------------------------------------------------------------
$user = require_role('instructor');

switch ($method) {
    // ---------- READ ----------
    case 'GET':
        if ($id) json_out(owned_quiz($id, $user['id']));   // 404 if it is not mine

        // Build the WHERE part step by step. Only "?" values come from the user.
        $search = search_param();
        [$page, $perPage, $offset] = page_params();
        $where  = 'z.instructor_id = ?';
        $params = [$user['id']];
        if ($search !== '') {
            $where   .= ' AND z.title LIKE ?';
            $params[] = '%' . $search . '%';
        }

        // Status filter: compared against fixed words, never put into the SQL.
        $status = (string)($_GET['status'] ?? '');
        if ($status === 'open')         $where .= ' AND NOW() BETWEEN z.opens_at AND z.closes_at';
        elseif ($status === 'upcoming') $where .= ' AND z.opens_at > NOW()';
        elseif ($status === 'closed')   $where .= ' AND z.closes_at < NOW()';

        $total = count_rows("SELECT COUNT(*) FROM quizzes z WHERE $where", $params);
        $items = fetch_page(
            "SELECT z.id, z.title, z.description, z.time_limit_minutes, z.opens_at, z.closes_at,
                    (SELECT COUNT(*) FROM questions q WHERE q.quiz_id = z.id) AS question_count
             FROM quizzes z WHERE $where ORDER BY z.id DESC",
            $params, $perPage, $offset
        );
        page_out($items, $total, $page, $perPage);

    // ---------- CREATE ----------
    case 'POST':
        [$title, $description, $minutes, $opens, $closes] = validated_quiz(json_in());
        // instructor_id comes from the session, never from the request body.
        $stmt = db()->prepare(
            'INSERT INTO quizzes (instructor_id, title, description, time_limit_minutes, opens_at, closes_at)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([$user['id'], $title, $description, $minutes, $opens, $closes]);
        json_out(['id' => (int)db()->lastInsertId()], 201);

    // ---------- UPDATE ----------
    case 'PUT':
        if (!$id) json_out(['error' => 'Missing id'], 400);
        owned_quiz($id, $user['id']);   // 404 if it is not mine
        [$title, $description, $minutes, $opens, $closes] = validated_quiz(json_in());
        $stmt = db()->prepare(
            'UPDATE quizzes
             SET title = ?, description = ?, time_limit_minutes = ?, opens_at = ?, closes_at = ?
             WHERE id = ? AND instructor_id = ?'
        );
        $stmt->execute([$title, $description, $minutes, $opens, $closes, $id, $user['id']]);
        json_out(['ok' => true]);

    // ---------- DELETE ----------
    case 'DELETE':
        if (!$id) json_out(['error' => 'Missing id'], 400);
        owned_quiz($id, $user['id']);   // 404 if it is not mine
        db()->prepare('DELETE FROM quizzes WHERE id = ? AND instructor_id = ?')
            ->execute([$id, $user['id']]);
        json_out(['ok' => true]);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}

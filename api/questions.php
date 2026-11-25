<?php
// Instructor CRUD for multiple-choice questions.      Endpoint: /api/questions.php
//
//   GET    ?quiz_id=5  -> all questions of one of my quizzes (includes correct_choice)
//   GET    ?id=9       -> one question
//   POST   {quiz_id, question_text, choice_a..choice_d, correct_choice, points} -> create
//   PUT    ?id=9  {same fields without quiz_id} -> update
//   DELETE ?id=9       -> delete
//
// This endpoint is INSTRUCTOR ONLY, which is why it may return correct_choice.
// Students never use this file; they get their questions from attempts.php,
// which leaves the answer key out.
//
// Ownership: a question belongs to a quiz, and a quiz belongs to an instructor,
// so every check goes through the quizzes table (instructor_id = my id).
declare(strict_types=1);

require __DIR__ . '/_auth.php';

$user   = require_role('instructor');
$method = $_SERVER['REQUEST_METHOD'];
$id     = isset($_GET['id']) ? (int)$_GET['id'] : null;

// Finds a question only if its quiz belongs to this instructor (JOIN on quizzes).
function owned_question(int $id, int $instructorId): array {
    $stmt = db()->prepare(
        'SELECT q.id, q.quiz_id, q.question_text, q.choice_a, q.choice_b, q.choice_c, q.choice_d,
                q.correct_choice, q.points
         FROM questions q
         JOIN quizzes z ON z.id = q.quiz_id
         WHERE q.id = ? AND z.instructor_id = ?'
    );
    $stmt->execute([$id, $instructorId]);
    $question = $stmt->fetch();
    if (!$question) json_out(['error' => 'Question not found'], 404);
    return $question;
}

// Validates the question fields. Returns
// [text, a, b, c, d, correct_choice, points] or stops with a 422.
function validated_question(array $in): array {
    $text = trim((string)($in['question_text'] ?? ''));
    if ($text === '' || mb_strlen($text) > 2000) {
        json_out(['error' => 'Question text is required (max 2000 characters)'], 422);
    }

    $choices = [];
    foreach (['choice_a', 'choice_b', 'choice_c', 'choice_d'] as $field) {
        $value = trim((string)($in[$field] ?? ''));
        if ($value === '' || mb_strlen($value) > 255) {
            json_out(['error' => "$field is required (max 255 characters)"], 422);
        }
        $choices[] = $value;
    }

    $correct = strtoupper(trim((string)($in['correct_choice'] ?? '')));
    if (!in_array($correct, ['A', 'B', 'C', 'D'], true)) {
        json_out(['error' => 'correct_choice must be A, B, C or D'], 422);
    }

    $points = $in['points'] ?? 1;
    if (!is_numeric($points) || (int)$points < 1 || (int)$points > 100) {
        json_out(['error' => 'Points must be 1 to 100'], 422);
    }

    return [$text, $choices[0], $choices[1], $choices[2], $choices[3], $correct, (int)$points];
}

switch ($method) {
    case 'GET':
        if ($id) json_out(owned_question($id, $user['id']));

        $quizId = (int)($_GET['quiz_id'] ?? 0);
        if (!$quizId) json_out(['error' => 'Missing quiz_id'], 400);
        owned_quiz($quizId, $user['id']);   // 404 if it is not my quiz (from _auth.php)

        $stmt = db()->prepare(
            'SELECT id, quiz_id, question_text, choice_a, choice_b, choice_c, choice_d, correct_choice, points
             FROM questions WHERE quiz_id = ? ORDER BY id'
        );
        $stmt->execute([$quizId]);
        json_out($stmt->fetchAll());

    case 'POST':
        $in     = json_in();
        $quizId = (int)($in['quiz_id'] ?? 0);
        if (!$quizId) json_out(['error' => 'Missing quiz_id'], 400);
        owned_quiz($quizId, $user['id']);   // 404 if it is not my quiz (from _auth.php)

        [$text, $a, $b, $c, $d, $correct, $points] = validated_question($in);
        $stmt = db()->prepare(
            'INSERT INTO questions
               (quiz_id, question_text, choice_a, choice_b, choice_c, choice_d, correct_choice, points)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([$quizId, $text, $a, $b, $c, $d, $correct, $points]);
        json_out(['id' => (int)db()->lastInsertId()], 201);

    case 'PUT':
        if (!$id) json_out(['error' => 'Missing id'], 400);
        owned_question($id, $user['id']);   // 404 if it is not mine

        [$text, $a, $b, $c, $d, $correct, $points] = validated_question(json_in());
        $stmt = db()->prepare(
            'UPDATE questions
             SET question_text = ?, choice_a = ?, choice_b = ?, choice_c = ?, choice_d = ?,
                 correct_choice = ?, points = ?
             WHERE id = ?'
        );
        $stmt->execute([$text, $a, $b, $c, $d, $correct, $points, $id]);
        json_out(['ok' => true]);

    case 'DELETE':
        if (!$id) json_out(['error' => 'Missing id'], 400);
        owned_question($id, $user['id']);   // 404 if it is not mine
        db()->prepare('DELETE FROM questions WHERE id = ?')->execute([$id]);
        json_out(['ok' => true]);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}

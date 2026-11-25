<?php
// Session + role helpers and small shared helpers.
// Every protected endpoint starts with:
//   require __DIR__ . '/_auth.php';
//   $user = require_role('instructor');   // or 'student', or require_login()
declare(strict_types=1);

require_once __DIR__ . '/db.php';

if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax']);
    session_start();
}

// The role always comes from the server-side session, never from the request.
function require_login(): array {
    if (!isset($_SESSION['user_id'], $_SESSION['role'])) {
        json_out(['error' => 'Not logged in'], 401);
    }
    return ['id' => (int)$_SESSION['user_id'], 'role' => (string)$_SESSION['role']];
}

function require_role(string $role): array {
    $user = require_login();
    if ($user['role'] !== $role) {
        json_out(['error' => 'Forbidden'], 403);
    }
    return $user;
}

// ---------- Search + pagination helpers ----------

function search_param(): string {
    return mb_substr(trim((string)($_GET['search'] ?? '')), 0, 100);
}

// Returns [page, perPage, offset]
function page_params(int $perPage = 10): array {
    $page = max(1, (int)($_GET['page'] ?? 1));
    return [$page, $perPage, ($page - 1) * $perPage];
}

function count_rows(string $sql, array $params): int {
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    return (int)$stmt->fetchColumn();
}

// Runs $sql with LIMIT/OFFSET bound as integers (still a prepared statement).
function fetch_page(string $sql, array $params, int $limit, int $offset): array {
    $stmt = db()->prepare($sql . ' LIMIT ? OFFSET ?');
    $i = 1;
    foreach ($params as $p) {
        $stmt->bindValue($i++, $p, is_int($p) ? PDO::PARAM_INT : PDO::PARAM_STR);
    }
    $stmt->bindValue($i++, $limit, PDO::PARAM_INT);
    $stmt->bindValue($i, $offset, PDO::PARAM_INT);
    $stmt->execute();
    return $stmt->fetchAll();
}

function page_out(array $items, int $total, int $page, int $perPage): void {
    json_out([
        'items' => $items,
        'page' => $page,
        'per_page' => $perPage,
        'total' => $total,
        'total_pages' => max(1, (int)ceil($total / $perPage)),
    ]);
}

// ---------- Ownership check ----------

// Returns the quiz only if it belongs to this instructor.
// Others get a 404 (not 403) so nobody can probe which quiz ids exist.
function owned_quiz(int $quizId, int $instructorId): array {
    $stmt = db()->prepare('SELECT * FROM quizzes WHERE id = ? AND instructor_id = ?');
    $stmt->execute([$quizId, $instructorId]);
    $quiz = $stmt->fetch();
    if (!$quiz) json_out(['error' => 'Quiz not found'], 404);
    return $quiz;
}

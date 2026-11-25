<?php
// POST {email, password} -> starts a session
declare(strict_types=1);
require __DIR__ . '/_auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_out(['error' => 'Method not allowed'], 405);

$in = json_in();
$email = strtolower(trim((string)($in['email'] ?? '')));
$password = (string)($in['password'] ?? '');
if ($email === '' || $password === '') json_out(['error' => 'Email and password are required'], 422);

$stmt = db()->prepare('SELECT id, name, role, password_hash FROM users WHERE email = ?');
$stmt->execute([$email]);
$row = $stmt->fetch();

// Same message for "no such email" and "wrong password" so attackers can't tell which.
if (!$row || !password_verify($password, $row['password_hash'])) {
    json_out(['error' => 'Invalid email or password'], 401);
}

session_regenerate_id(true);
$_SESSION['user_id'] = (int)$row['id'];
$_SESSION['role'] = $row['role'];

json_out(['id' => (int)$row['id'], 'name' => $row['name'], 'role' => $row['role']]);

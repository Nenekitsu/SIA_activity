<?php
// POST {name, email, password} -> creates a STUDENT account
declare(strict_types=1);
require __DIR__ . '/_auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_out(['error' => 'Method not allowed'], 405);

$in = json_in();
$name = trim((string)($in['name'] ?? ''));
$email = strtolower(trim((string)($in['email'] ?? '')));
$password = (string)($in['password'] ?? '');

if ($name === '' || mb_strlen($name) > 100) json_out(['error' => 'Name is required (max 100 characters)'], 422);
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 150) json_out(['error' => 'A valid email is required'], 422);
if (strlen($password) < 8) json_out(['error' => 'Password must be at least 8 characters'], 422);

$check = db()->prepare('SELECT id FROM users WHERE email = ?');
$check->execute([$email]);
if ($check->fetch()) json_out(['error' => 'That email is already registered'], 409);

// The role is fixed here on purpose. Anything sent as "role" is ignored,
// so nobody can make themselves an instructor.
$stmt = db()->prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'student')");
$stmt->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT)]);

json_out(['id' => (int)db()->lastInsertId(), 'name' => $name, 'role' => 'student'], 201);

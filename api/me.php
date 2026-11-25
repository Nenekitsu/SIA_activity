<?php
// GET -> who is logged in? React calls this on page load to restore the session.
declare(strict_types=1);
require __DIR__ . '/_auth.php';

$user = require_login();
$stmt = db()->prepare('SELECT id, name, email, role FROM users WHERE id = ?');
$stmt->execute([$user['id']]);
$row = $stmt->fetch();
if (!$row) json_out(['error' => 'Not logged in'], 401);
json_out($row);

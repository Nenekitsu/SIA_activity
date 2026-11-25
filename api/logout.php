<?php
// POST -> ends the session
declare(strict_types=1);
require __DIR__ . '/_auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_out(['error' => 'Method not allowed'], 405);

$_SESSION = [];
session_destroy();
json_out(['ok' => true]);

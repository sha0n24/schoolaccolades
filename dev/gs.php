<?php
// Local testing only: serves the real server/*.gs files to the browser as JavaScript.
$allowed = ['config', 'repo', 'auth', 'audit', 'api', 'dashboard', 'setup'];
$f = isset($_GET['f']) ? $_GET['f'] : '';
if (!in_array($f, $allowed, true)) { http_response_code(404); exit; }
header('Content-Type: application/javascript; charset=utf-8');
header('Cache-Control: no-store');
readfile(__DIR__ . '/../../server/' . $f . '.gs');

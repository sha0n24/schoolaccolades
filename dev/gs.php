<?php
// Local testing only: serves the real server/*.gs files to the browser as JavaScript.
$allowed = ['config', 'tabs', 'accounts', 'templates', 'school', 'recovery', 'profile', 'manage', 'staff', 'routine', 'repo', 'validators', 'auth', 'audit', 'api', 'dashboard', 'students', 'teachers', 'classes', 'comms', 'attendance',
  'exams', 'marks', 'results', 'fees', 'salaries', 'expenses', 'notices', 'logs', 'reports', 'settings', 'setup'];
$f = isset($_GET['f']) ? $_GET['f'] : '';
if (!in_array($f, $allowed, true)) { http_response_code(404); exit; }
header('Content-Type: application/javascript; charset=utf-8');
header('Cache-Control: no-store');
readfile(__DIR__ . '/../../server/' . $f . '.gs');

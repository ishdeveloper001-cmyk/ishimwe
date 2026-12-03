<?php
declare(strict_types=1);

$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');
ini_set('display_errors', '0');
session_name('clinic_session');
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => $https,
    'httponly' => true,
    'samesite' => 'Lax',
]);
ini_set('session.use_strict_mode', '1');
session_start();
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

function db(): PDO
{
    static $pdo;
    if ($pdo instanceof PDO) return $pdo;
    $c = require __DIR__ . '/config.php';
    $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $c['host'], $c['port'], $c['name']);
    $pdo = new PDO($dsn, $c['user'], $c['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    return $pdo;
}

function body(): array
{
    if (str_starts_with(strtolower((string)($_SERVER['CONTENT_TYPE'] ?? '')), 'multipart/form-data')) {
        $raw = $_POST['payload'] ?? '';
        if (!is_string($raw) || strlen($raw) > 1024 * 1024) fail('Request payload is invalid or too large.', 413);
        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) fail('Request payload must be a valid JSON object.', 400);
        return $decoded;
    }
    $raw = file_get_contents('php://input');
    if ($raw === '' || $raw === false) return [];
    if (strlen($raw) > 12 * 1024 * 1024) fail('Request body is too large.', 413);
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) fail('Request body must be a valid JSON object.', 400);
    return $decoded;
}

function respond(mixed $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function fail(string $message, int $status = 400): never
{
    respond(['error' => $message], $status);
}

function uuid(): string { return bin2hex(random_bytes(16)); }

function requireFields(array $data, array $fields): void
{
    foreach ($fields as $field) {
        if (!array_key_exists($field, $data) || !is_scalar($data[$field]) || trim((string)$data[$field]) === '') {
            fail("$field is required.");
        }
    }
}

function validatePassword(string $password): void
{
    if (strlen($password) < 10 || strlen($password) > 200
        || !preg_match('/[a-z]/', $password)
        || !preg_match('/[A-Z]/', $password)
        || !preg_match('/[0-9]/', $password)
        || !preg_match('/[^A-Za-z0-9]/', $password)) {
        fail('Password must be 10–200 characters and include uppercase, lowercase, a number, and a symbol.');
    }
}

function validDate(string $date): bool
{
    $parsed = DateTimeImmutable::createFromFormat('!Y-m-d', $date);
    return $parsed !== false && $parsed->format('Y-m-d') === $date;
}

function validDateTime(string $value): bool
{
    if (!preg_match('/^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/', $value, $matches)) return false;
    return validDate($matches[1]);
}

function currentUser(bool $required = true): ?array
{
    $id = $_SESSION['user_id'] ?? null;
    if (!$id) {
        if ($required) fail('Authentication required.', 401);
        return null;
    }
    $s = db()->prepare(
        'SELECT u.id,u.role,u.name,u.email,u.phone,u.profile_image,d.profile_image AS doctor_profile_image,u.is_active,u.date_of_birth,p.address
         FROM users u LEFT JOIN patient_profiles p ON p.user_id=u.id LEFT JOIN doctor_profiles d ON d.user_id=u.id
         WHERE u.id=? LIMIT 1'
    );
    $s->execute([$id]);
    $user = $s->fetch();
    if (!$user || !(int)$user['is_active']) {
        $_SESSION = [];
        session_destroy();
        if ($required) fail('Authentication required.', 401);
        return null;
    }
    return $user;
}

function requireRole(array $roles): array
{
    $user = currentUser();
    if (!in_array($user['role'], $roles, true)) fail('You are not authorized to perform this action.', 403);
    return $user;
}

function canAccessRecord(array $user, string $ownerId): bool
{
    return $user['role'] === 'admin' || hash_equals((string)$user['id'], $ownerId);
}

function userPayload(array $row): array
{
    return [
        'id' => $row['id'], 'name' => $row['name'], 'email' => $row['email'],
        'phone' => $row['phone'] ?? null, 'role' => $row['role'],
        'profileImage' => $row['profile_image'] ?? $row['doctor_profile_image'] ?? null,
        'dateOfBirth' => $row['date_of_birth'] ?? null, 'address' => $row['address'] ?? null,
    ];
}

function idFrom(array $data, string $field): string
{
    $value = trim((string)($data[$field] ?? ''));
    if ($value === '' || strlen($value) > 64) fail("$field is invalid.");
    return $value;
}

function checkSameOrigin(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin === '') return;
    $host = $_SERVER['HTTP_HOST'] ?? '';
    $originHost = parse_url($origin, PHP_URL_HOST);
    $originPort = parse_url($origin, PHP_URL_PORT);
    $hostOnly = strtolower((string)preg_replace('/:\d+$/', '', $host));
    $localHosts = ['localhost', '127.0.0.1', '::1'];
    $localPorts = ['5713', '5173', '8009'];
    if (is_string($originHost)
        && in_array(strtolower($originHost), $localHosts, true)
        && ($originPort === null || in_array((string)$originPort, $localPorts, true))) {
        return;
    }
    if (!is_string($originHost) || strtolower($originHost) !== $hostOnly
        || ($originPort !== null && (string)$originPort !== (string)($_SERVER['SERVER_PORT'] ?? ''))) {
        fail('Cross-origin request rejected.', 403);
    }
}

function allData(): array
{
    $pdo = db();
    $user = currentUser(false);
    $doctors = $pdo->query(
        'SELECT u.id,u.name,u.email,u.phone,u.date_of_birth,u.profile_image AS user_profile_image,u.is_active,u.created_at,d.specialization,d.specialization_id,d.experience,d.rating,d.consultation_fee,d.status,d.education,d.work_history,d.profile_image,d.license_number,d.qualifications,d.bio,d.consultation_duration,d.working_start,d.working_end,d.is_active AS profile_active
         FROM users u JOIN doctor_profiles d ON d.user_id=u.id WHERE u.is_active=1 AND d.is_active=1 ORDER BY u.name'
    )->fetchAll();
    $availability = [];
    foreach ($pdo->query('SELECT doctor_id,weekday FROM doctor_availability') as $row) {
        $availability[$row['doctor_id']][] = $row['weekday'];
    }
    foreach ($doctors as &$d) {
        $d['role'] = 'doctor';
        $d['availability'] = $availability[$d['id']] ?? [];
        $d['workingHours'] = ['start' => $d['working_start'], 'end' => $d['working_end']];
        $d['consultationFee'] = (float)$d['consultation_fee'];
        $d['profileImage'] = $d['user_profile_image'] ?: $d['profile_image'];
        $d['dateOfBirth'] = $d['date_of_birth'];
        $d['consultationDuration'] = (int)$d['consultation_duration'];
        $d['isActive'] = (bool)$d['profile_active'];
        $d['specializationId'] = $d['specialization_id'];
        $d['workHistory'] = $d['work_history'];
        $d['licenseNumber'] = $d['license_number'];
        unset($d['profile_active'], $d['user_profile_image'], $d['date_of_birth']);
    }
    unset($d);

    $patients = [];
    $appointments = [];
    $consultations = [];
    $ratings = [];
    $notifications = [];
    $scheduleBlocks = [];
    $dateAvailability = [];
    $admin = null;
    $specializations = $pdo->query('SELECT id,name,description,department,is_active AS isActive FROM specializations ORDER BY name')->fetchAll();

    if ($user && $user['role'] === 'admin') {
        $patients = $pdo->query(
            'SELECT u.id,u.name,u.email,u.phone,u.date_of_birth,p.date_of_birth AS patient_date_of_birth,u.profile_image AS profileImage,u.created_at,p.gender,p.address,p.emergency_contact,p.medical_history,p.registration_date,p.is_active
             FROM users u JOIN patient_profiles p ON p.user_id=u.id WHERE u.is_active=1 ORDER BY u.name'
        )->fetchAll();
        foreach ($patients as &$p) {
            $p['role'] = 'patient'; $p['dateOfBirth'] = $p['date_of_birth'] ?: $p['patient_date_of_birth'];
            $p['registrationDate'] = $p['registration_date']; $p['medicalHistory'] = $p['medical_history'];
            $p['emergencyContact'] = $p['emergency_contact']; $p['isActive'] = (bool)$p['is_active'];
            unset($p['date_of_birth'], $p['patient_date_of_birth'], $p['registration_date'], $p['medical_history'], $p['emergency_contact'], $p['is_active']);
        }
        unset($p);
        $appointments = $pdo->query(
            'SELECT id,patient_id AS patientId,doctor_id AS doctorId,appointment_date AS date,appointment_time AS time,duration,appointment_type AS appointmentType,status,reason,notes,rejection_reason AS rejectionReason,created_at AS createdAt FROM appointments ORDER BY appointment_date,appointment_time'
        )->fetchAll();
        $consultations = $pdo->query('SELECT id,appointment_id AS appointmentId,patient_id AS patientId,doctor_id AS doctorId,consultation_date AS consultationDate,diagnosis,treatment,prescription,notes,follow_up_date AS followUpDate,status FROM consultations ORDER BY consultation_date DESC')->fetchAll();
        $ratings = $pdo->query('SELECT id,appointment_id AS appointmentId,patient_id AS patientId,doctor_id AS doctorId,rated_by AS ratedBy,rating,feedback,created_at AS createdAt FROM ratings ORDER BY created_at DESC')->fetchAll();
        $scheduleBlocks = $pdo->query('SELECT id,doctor_id AS doctorId,starts_at AS startsAt,ends_at AS endsAt,reason FROM schedule_blocks ORDER BY starts_at')->fetchAll();
        $dateAvailability = $pdo->query('SELECT id,doctor_id AS doctorId,available_date AS date,start_time AS startTime,end_time AS endTime,is_available AS isAvailable,reason FROM date_availability ORDER BY available_date')->fetchAll();
        $notifications = $pdo->query('SELECT id,user_id AS userId,type,title,message,read_at AS readAt,created_at AS createdAt FROM notifications ORDER BY created_at DESC LIMIT 500')->fetchAll();
        $a = $pdo->query("SELECT * FROM users WHERE role='admin' AND is_active=1 ORDER BY created_at LIMIT 1")->fetch();
        if ($a) $admin = userPayload($a);
    } elseif ($user) {
        $id = $user['id'];
        $where = $user['role'] === 'doctor' ? 'doctor_id' : 'patient_id';
        $s = $pdo->prepare(
            "SELECT id,patient_id AS patientId,doctor_id AS doctorId,appointment_date AS date,appointment_time AS time,duration,appointment_type AS appointmentType,status,reason,notes,rejection_reason AS rejectionReason,created_at AS createdAt FROM appointments WHERE $where=? ORDER BY appointment_date,appointment_time"
        );
        $s->execute([$id]); $appointments = $s->fetchAll();
        $s = $pdo->prepare('SELECT id,user_id AS userId,type,title,message,read_at AS readAt,created_at AS createdAt FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 100');
        $s->execute([$id]); $notifications = $s->fetchAll();
        if ($user['role'] === 'patient') {
            $s = $pdo->prepare('SELECT id,appointment_id AS appointmentId,patient_id AS patientId,doctor_id AS doctorId,consultation_date AS consultationDate,diagnosis,treatment,prescription,notes,follow_up_date AS followUpDate,status FROM consultations WHERE patient_id=? ORDER BY consultation_date DESC');
            $s->execute([$id]); $consultations = $s->fetchAll();
            $s = $pdo->prepare('SELECT id,appointment_id AS appointmentId,patient_id AS patientId,doctor_id AS doctorId,rated_by AS ratedBy,rating,feedback,created_at AS createdAt FROM ratings WHERE patient_id=? ORDER BY created_at DESC');
            $s->execute([$id]); $ratings = $s->fetchAll();
        } else {
            $s = $pdo->prepare('SELECT id,appointment_id AS appointmentId,patient_id AS patientId,doctor_id AS doctorId,consultation_date AS consultationDate,diagnosis,treatment,prescription,notes,follow_up_date AS followUpDate,status FROM consultations WHERE doctor_id=? ORDER BY consultation_date DESC');
            $s->execute([$id]); $consultations = $s->fetchAll();
            $s = $pdo->prepare('SELECT id,appointment_id AS appointmentId,patient_id AS patientId,doctor_id AS doctorId,rated_by AS ratedBy,rating,feedback,created_at AS createdAt FROM ratings WHERE doctor_id=? ORDER BY created_at DESC');
            $s->execute([$id]); $ratings = $s->fetchAll();
            $s = $pdo->prepare('SELECT id,doctor_id AS doctorId,starts_at AS startsAt,ends_at AS endsAt,reason FROM schedule_blocks WHERE doctor_id=? ORDER BY starts_at');
            $s->execute([$id]); $scheduleBlocks = $s->fetchAll();
            $s = $pdo->prepare('SELECT id,doctor_id AS doctorId,available_date AS date,start_time AS startTime,end_time AS endTime,is_available AS isAvailable,reason FROM date_availability WHERE doctor_id=? ORDER BY available_date');
            $s->execute([$id]); $dateAvailability = $s->fetchAll();
        }
        if ($user['role'] === 'patient') {
            $scheduleBlocks = $pdo->query('SELECT id,doctor_id AS doctorId,starts_at AS startsAt,ends_at AS endsAt FROM schedule_blocks ORDER BY starts_at')->fetchAll();
            $dateAvailability = $pdo->query('SELECT id,doctor_id AS doctorId,available_date AS date,start_time AS startTime,end_time AS endTime,is_available AS isAvailable FROM date_availability ORDER BY available_date')->fetchAll();
        }
    }
    foreach ($appointments as &$a) $a['duration'] = (int)$a['duration'];
    unset($a);
    foreach ($ratings as &$r) $r['rating'] = (int)$r['rating'];
    unset($r);
    if ($admin === null) {
        $publicAdmin = $pdo->query("SELECT id,role,name,email,phone,profile_image FROM users WHERE role='admin' AND is_active=1 ORDER BY created_at LIMIT 1")->fetch();
        if ($publicAdmin) $admin = userPayload($publicAdmin);
    }
    return [
        'doctors' => $doctors, 'patients' => $patients, 'appointments' => $appointments, 'admin' => $admin,
        'specializations' => $specializations, 'consultations' => $consultations,
        'ratings' => $ratings, 'feedback' => $ratings, 'notifications' => $notifications,
        'scheduleBlocks' => $scheduleBlocks, 'dateAvailability' => $dateAvailability,
    ];
}

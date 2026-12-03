<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/mail.php';

function emailValue(mixed $value): string
{
    $email = strtolower(trim((string)$value));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) fail('A valid email address is required.');
    return $email;
}

function profileImageUploadPresent(): bool
{
    if (!isset($_FILES['profileImage'])) return false;
    $error = $_FILES['profileImage']['error'] ?? UPLOAD_ERR_NO_FILE;
    if ($error === UPLOAD_ERR_NO_FILE) return false;
    if ($error !== UPLOAD_ERR_OK) fail('The profile image could not be uploaded.');
    return true;
}

function storeProfileImageUpload(): string
{
    $file = $_FILES['profileImage'];
    if (!is_uploaded_file($file['tmp_name']) || !is_int($file['size']) || $file['size'] < 1 || $file['size'] > 5 * 1024 * 1024) {
        fail('Profile images must be valid files no larger than 5 MB.');
    }

    $extension = strtolower(pathinfo((string)$file['name'], PATHINFO_EXTENSION));
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
    $allowed = [
        'image/jpeg' => ['jpg', 'jpeg'],
        'image/png' => ['png'],
        'image/webp' => ['webp'],
    ];
    $image = @getimagesize($file['tmp_name']);
    if (!is_string($mime) || !isset($allowed[$mime]) || !in_array($extension, $allowed[$mime], true)
        || $image === false || ($image['mime'] ?? null) !== $mime
        || $image[0] < 1 || $image[1] < 1 || $image[0] * $image[1] > 25000000) {
        fail('Profile image must be a valid JPG, JPEG, PNG, or WEBP file.');
    }

    $storedExtension = $mime === 'image/jpeg' ? 'jpg' : ($mime === 'image/png' ? 'png' : 'webp');
    $directory = __DIR__ . '/uploads/profiles';
    if (!is_dir($directory) && !mkdir($directory, 0755, true) && !is_dir($directory)) {
        fail('The profile image storage directory is unavailable.', 500);
    }
    $filename = bin2hex(random_bytes(16)) . '.' . $storedExtension;
    $destination = $directory . '/' . $filename;
    if (!move_uploaded_file($file['tmp_name'], $destination)) {
        fail('Unable to store the profile image.', 500);
    }
    return '/api/uploads/profiles/' . $filename;
}

function deleteProfileImageFile(?string $path): void
{
    if (!is_string($path) || !preg_match('#^/api/uploads/profiles/[a-f0-9]{32}\.(?:jpg|png|webp)$#', $path, $matches)) return;
    $filename = basename($path);
    $file = __DIR__ . '/uploads/profiles/' . $filename;
    if (is_file($file) && !unlink($file)) error_log('Unable to remove obsolete profile image: ' . $filename);
}

function reportFail(PDO $pdo, string $message, int $status = 400): never
{
    if ($pdo->inTransaction()) $pdo->rollBack();
    fail($message, $status);
}

function recordMedicalReportRevision(PDO $pdo, string $reportId, array $report, string $userId): void
{
    $s = $pdo->prepare('SELECT COALESCE(MAX(revision_number),0)+1 FROM medical_report_revisions WHERE report_id=?');
    $s->execute([$reportId]);
    $revision = (int)$s->fetchColumn();
    $pdo->prepare(
        'INSERT INTO medical_report_revisions
         (id,report_id,revision_number,examination_date,findings,diagnosis,laboratory_results,treatment,prescription,recommendations,saved_by)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)'
    )->execute([
        uuid(),$reportId,$revision,$report['examination_date'],$report['findings'],$report['diagnosis'],
        $report['laboratory_results'],$report['treatment'],$report['prescription'],$report['recommendations'],$userId,
    ]);
}

function recordMedicalReportAudit(
    PDO $pdo,
    string $reportId,
    ?string $previousStatus,
    string $newStatus,
    string $action,
    array $user,
    ?string $feedback = null
): void {
    $pdo->prepare(
        'INSERT INTO medical_report_audit
         (id,report_id,previous_status,new_status,action,performed_by,performed_role,feedback)
         VALUES (?,?,?,?,?,?,?,?)'
    )->execute([uuid(),$reportId,$previousStatus,$newStatus,$action,$user['id'],$user['role'],$feedback]);
}

function profileImageRemovalRequested(array $data): bool
{
    if (!array_key_exists('removeProfileImage', $data)) return false;
    if (is_bool($data['removeProfileImage'])) return $data['removeProfileImage'];
    if (in_array($data['removeProfileImage'], ['1', 1, 'true'], true)) return true;
    if (in_array($data['removeProfileImage'], ['0', 0, 'false', ''], true)) return false;
    fail('Profile image removal value is invalid.');
}

function ensureUniqueEmail(PDO $pdo, string $email, ?string $excludeId = null): void
{
    $sql = 'SELECT id FROM users WHERE email=?';
    $values = [$email];
    if ($excludeId !== null) { $sql .= ' AND id<>?'; $values[] = $excludeId; }
    $s = $pdo->prepare($sql . ' LIMIT 1'); $s->execute($values);
    if ($s->fetch()) fail('Email address is already in use.', 409);
}

function profileImageValue(mixed $value): ?string
{
    if ($value === null || $value === '') return null;
    if (!is_string($value) || strlen($value) > 15000000) fail('Profile image is invalid or too large.');
    if (preg_match('#^https://[a-z0-9.-]+(?::\d+)?(?:/[^\s]*)?$#i', $value)
        || preg_match('#^/api/uploads/(?:profiles/)?[a-f0-9]{32}\.(?:jpg|jpeg|png|gif|webp)$#', $value)) return $value;
    if (preg_match('#^data:image/(?:jpeg|png|gif|webp);base64,#i', $value, $match)) {
        $bytes = base64_decode(substr($value, strlen($match[0])), true);
        if ($bytes === false || strlen($bytes) > 5 * 1024 * 1024 || @getimagesizefromstring($bytes) === false) {
            fail('Profile image must be a valid image under 5 MB.');
        }
        return $value;
    }
    fail('Profile image must use HTTPS or be a validated image upload.');
}

function notifyUser(PDO $pdo, string $userId, string $type, string $title, string $message): void
{
    $s = $pdo->prepare('INSERT INTO notifications (id,user_id,type,title,message) VALUES (?,?,?,?,?)');
    $s->execute([uuid(), $userId, $type, $title, $message]);
}

function appointmentTimeCheck(PDO $pdo, array $data, ?string $excludeId = null): void
{
    requireFields($data, ['doctorId','patientId','date','time','reason']);
    $doctorId = (string)$data['doctorId']; $patientId = (string)$data['patientId'];
    $date = (string)$data['date']; $time = substr((string)$data['time'], 0, 5);
    $duration = filter_var($data['duration'] ?? 30, FILTER_VALIDATE_INT);
    if (!validDate($date) || $date < date('Y-m-d')) fail('Appointments cannot be booked for a past date.');
    if (!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $time)) fail('Appointment time is invalid.');
    if ($date === date('Y-m-d') && $time <= date('H:i')) fail('Appointments cannot be booked for a past time.');
    if ($duration === false || $duration < 10 || $duration > 480) fail('Appointment duration must be from 10 to 480 minutes.');
    $doctor = $pdo->prepare(
        'SELECT u.is_active,d.is_active AS profile_active,d.status,d.working_start,d.working_end
         FROM users u JOIN doctor_profiles d ON d.user_id=u.id WHERE u.id=?'
    );
    $doctor->execute([$doctorId]); $profile = $doctor->fetch();
    if (!$profile || !(int)$profile['is_active'] || !(int)$profile['profile_active'] || $profile['status'] === 'unavailable') {
        fail('The selected doctor is not available.', 409);
    }
    $start = strtotime("$date $time:00"); $end = $start + $duration * 60;
    if ($time < substr($profile['working_start'], 0, 5) || date('H:i:s', $end) > $profile['working_end'] || date('Y-m-d', $end) !== $date) {
        fail('The appointment falls outside the doctor’s working hours.', 409);
    }
    $weekday = date('l', strtotime($date));
    $s = $pdo->prepare('SELECT COUNT(*) FROM doctor_availability WHERE doctor_id=?');
    $s->execute([$doctorId]); $hasWeekdays = (int)$s->fetchColumn() > 0;
    if ($hasWeekdays) {
        $s = $pdo->prepare('SELECT COUNT(*) FROM doctor_availability WHERE doctor_id=? AND weekday=?');
        $s->execute([$doctorId, $weekday]);
        if ((int)$s->fetchColumn() === 0) fail('The doctor is not scheduled on that weekday.', 409);
    }
    $s = $pdo->prepare('SELECT is_available,start_time,end_time FROM date_availability WHERE doctor_id=? AND available_date=?');
    $s->execute([$doctorId, $date]); $override = $s->fetch();
    if ($override) {
        if (!(int)$override['is_available']) fail('The doctor is not available on that date.', 409);
        if ($override['start_time'] && $time < substr($override['start_time'], 0, 5)) fail('The appointment is outside the available hours.', 409);
        if ($override['end_time'] && date('H:i:s', $end) > $override['end_time']) fail('The appointment is outside the available hours.', 409);
    }
    $s = $pdo->prepare('SELECT COUNT(*) FROM schedule_blocks WHERE doctor_id=? AND starts_at < ? AND ends_at > ?');
    $s->execute([$doctorId, date('Y-m-d H:i:s', $end), date('Y-m-d H:i:s', $start)]);
    if ((int)$s->fetchColumn()) fail('The doctor is unavailable during that time.', 409);

    $sql = "SELECT COUNT(*) FROM appointments WHERE status IN ('pending','confirmed','approved','scheduled')
            AND appointment_date=? AND ((doctor_id=? AND ADDTIME(appointment_time,SEC_TO_TIME(duration*60))>TIME(?)
            AND ADDTIME(?,SEC_TO_TIME(?*60))>appointment_time) OR
            (patient_id=? AND ADDTIME(appointment_time,SEC_TO_TIME(duration*60))>TIME(?)
            AND ADDTIME(?,SEC_TO_TIME(?*60))>appointment_time))";
    $args = [$date, $doctorId, $time, $time, $duration, $patientId, $time, $time, $duration];
    if ($excludeId !== null) { $sql .= ' AND id<>?'; $args[] = $excludeId; }
    $s = $pdo->prepare($sql); $s->execute($args);
    if ((int)$s->fetchColumn()) fail('The appointment overlaps an existing appointment.', 409);
}

function hasUnratedCompletedAppointment(PDO $pdo, string $patientId): bool
{
    $s = $pdo->prepare(
        "SELECT 1 FROM appointments a
         WHERE a.patient_id=? AND a.status='completed'
           AND NOT EXISTS (
               SELECT 1 FROM ratings r WHERE r.appointment_id=a.id AND r.rated_by=?
           )
         LIMIT 1"
    );
    $s->execute([$patientId,$patientId]);
    return (bool)$s->fetchColumn();
}

function saveAppointment(PDO $pdo, array $data, string $operation, array $user): array
{
    $pdo->beginTransaction();
    $id = (string)($data['id'] ?? uuid());
    $existing = null;
    if ($operation === 'update') {
        $s = $pdo->prepare('SELECT * FROM appointments WHERE id=? FOR UPDATE'); $s->execute([$id]); $existing = $s->fetch();
        if (!$existing) fail('Appointment not found.', 404);
        if ($user['role'] === 'patient' && $existing['patient_id'] !== $user['id']) fail('You may only update your appointments.', 403);
        if ($user['role'] === 'doctor' && $existing['doctor_id'] !== $user['id']) fail('You may only update your appointments.', 403);
        if ($existing['status'] === 'cancelled') fail('Cancelled appointments cannot be updated.', 409);
        if ($user['role'] === 'patient' && in_array(($data['status'] ?? null), ['completed','cancelled'], true)) {
            $data = array_intersect_key($data, array_flip(['entity','operation','id','status']));
        }
        if ($existing['status'] === 'approved' && (
            !in_array($user['role'], ['patient','admin'], true)
            || !in_array(($data['status'] ?? null), ['completed','cancelled'], true)
            || array_diff(array_keys($data), ['entity','operation','id','status'])
        )) fail('Approved appointments can only be completed or cancelled by the patient or administrator.', 403);
        if ($existing['status'] === 'completed') fail('Completed appointments cannot be updated.', 409);
        if ($existing['status'] !== 'pending' && $existing['status'] !== 'approved') fail('Only pending appointments can be edited.', 409);
        if ($user['role'] === 'doctor' && array_diff(array_keys($data), ['entity','operation','id','status','rejectionReason'])) fail('Doctors may only approve or reject appointments.', 403);
        if ($user['role'] === 'patient' && $existing['status'] !== 'pending' && $existing['status'] !== 'approved') fail('This appointment can no longer be changed.', 409);
        $patientId = (string)($data['patientId'] ?? $existing['patient_id']);
        $doctorId = (string)($data['doctorId'] ?? $existing['doctor_id']);
        if ($user['role'] === 'patient') $patientId = $user['id'];
        if ($user['role'] === 'doctor') $doctorId = $user['id'];
    } else {
        $patientId = (string)($data['patientId'] ?? ($user['role'] === 'patient' ? $user['id'] : ''));
        $doctorId = (string)($data['doctorId'] ?? '');
        if ($user['role'] === 'patient') $patientId = $user['id'];
    }
    if ($user['role'] === 'doctor' && $operation === 'create') fail('Doctors cannot create appointments.', 403);
    if ($user['role'] !== 'admin' && $user['role'] !== 'patient' && $operation === 'create') fail('You are not authorized.', 403);
    $lock = $pdo->prepare('SELECT id FROM users WHERE id IN (?,?) ORDER BY id FOR UPDATE');
    $lock->execute([$doctorId,$patientId]);
    $patient = $pdo->prepare("SELECT 1 FROM users u JOIN patient_profiles p ON p.user_id=u.id WHERE u.id=? AND u.role='patient' AND u.is_active=1 AND p.is_active=1");
    $patient->execute([$patientId]); if (!$patient->fetchColumn()) fail('The selected patient is not available.', 404);
    $data['doctorId'] = $doctorId; $data['patientId'] = $patientId;
    $data['date'] = (string)($data['date'] ?? $existing['appointment_date'] ?? '');
    $data['time'] = (string)($data['time'] ?? $existing['appointment_time'] ?? '');
    $data['reason'] = (string)($data['reason'] ?? $existing['reason'] ?? '');
    if (trim($data['reason']) === '') fail('Appointment reason is required.');
    if (mb_strlen(trim($data['reason'])) > 255) fail('Appointment reason cannot exceed 255 characters.');
    if (mb_strlen((string)($data['notes'] ?? $existing['notes'] ?? '')) > 2000) fail('Appointment notes cannot exceed 2,000 characters.');
    $data['duration'] = $data['duration'] ?? $existing['duration'] ?? 30;
    $scheduleChanged = $operation === 'create'
        || $patientId !== ($existing['patient_id'] ?? null)
        || $doctorId !== ($existing['doctor_id'] ?? null)
        || $data['date'] !== ($existing['appointment_date'] ?? null)
        || substr($data['time'], 0, 5) !== substr((string)($existing['appointment_time'] ?? ''), 0, 5)
        || (int)$data['duration'] !== (int)($existing['duration'] ?? 0);
    if ($scheduleChanged) appointmentTimeCheck($pdo, $data, $operation === 'update' ? $id : null);
    $type = (string)($data['appointmentType'] ?? $data['appointment_type'] ?? $existing['appointment_type'] ?? 'in_person');
    if (!in_array($type, ['in_person','video','phone'], true)) fail('Appointment type is invalid.');
    $status = (string)($data['status'] ?? $existing['status'] ?? 'pending');
    $oldStatus = $existing['status'] ?? null;
    if ($operation === 'create') $status = 'pending';
    $allowed = ['pending','confirmed','rejected','approved','scheduled','completed','postponed','overdue','cancelled'];
    if (!in_array($status, $allowed, true)) fail('Appointment status is invalid.');
    if ($operation === 'update') {
        if ($status === 'completed' && $user['role'] !== 'patient') fail('Only the patient can mark an appointment as completed.', 403);
        $transitions = [
            'pending' => ['confirmed','rejected','cancelled','approved','scheduled','postponed','overdue'],
            'confirmed' => ['rejected','cancelled','completed','postponed','overdue'],
            'approved' => ['confirmed','rejected','cancelled','completed','postponed','overdue'],
            'scheduled' => ['confirmed','rejected','cancelled','completed','postponed','overdue'],
            'postponed' => ['confirmed','approved','scheduled','cancelled','completed','overdue'],
            'overdue' => ['completed','cancelled','postponed'],
            'rejected' => ['postponed','cancelled'], 'cancelled' => [], 'completed' => [],
        ];
        if ($status !== $oldStatus && !in_array($status, $transitions[$oldStatus] ?? [], true)) fail('Invalid appointment status transition.', 409);
        if ($user['role'] === 'patient' && $status !== $oldStatus && !in_array($status, ['cancelled','completed'], true)) fail('Patients may only cancel or complete their appointments.', 403);
        if ($user['role'] === 'doctor' && ($oldStatus !== 'pending' || !in_array($status, ['approved','rejected'], true) || $status === $oldStatus)) fail('Doctors may only approve or reject pending appointments.', 403);
        if ($user['role'] === 'admin' && $status !== $oldStatus && in_array('rejected', [$oldStatus, $status], true)) fail('Only the assigned doctor may reject an appointment.', 403);
        if ($user['role'] === 'admin' && $status !== $oldStatus && in_array('postponed', [$oldStatus, $status], true)) fail('Administrators may not change postponed appointment status.', 403);
        if ($user['role'] === 'admin' && $status !== $oldStatus && in_array($status, ['pending','confirmed','approved'], true)) fail('Only the assigned doctor may approve an appointment.', 403);
    }
    $notes = $data['notes'] ?? $existing['notes'] ?? null;
    $rejection = $data['rejectionReason'] ?? $data['rejection_reason'] ?? $existing['rejection_reason'] ?? null;
    if ($status === 'rejected' && trim((string)$rejection) === '') fail('A rejection reason is required.');
    if ($rejection !== null && mb_strlen((string)$rejection) > 255) fail('Rejection reason cannot exceed 255 characters.');
    try {
        if ($operation === 'create') {
            $s = $pdo->prepare('INSERT INTO appointments (id,patient_id,doctor_id,appointment_date,appointment_time,duration,appointment_type,status,reason,notes,rejection_reason) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
            $s->execute([$id,$patientId,$doctorId,$data['date'],$data['time'],$data['duration'],$type,$status,trim($data['reason']),$notes,$rejection]);
            notifyUser($pdo, $doctorId, 'appointment', 'New appointment request', 'A patient requested an appointment.');
            notifyUser($pdo, $patientId, 'appointment', 'Appointment requested', 'Your appointment request has been submitted.');
        } else {
            $s = $pdo->prepare('UPDATE appointments SET patient_id=?,doctor_id=?,appointment_date=?,appointment_time=?,duration=?,appointment_type=?,status=?,reason=?,notes=?,rejection_reason=? WHERE id=?');
            $s->execute([$patientId,$doctorId,$data['date'],$data['time'],$data['duration'],$type,$status,trim($data['reason']),$notes,$rejection,$id]);
            if ($status !== $oldStatus) notifyUser($pdo, $existing['patient_id'], 'appointment', 'Appointment updated', 'Your appointment status changed to ' . $status . '.');
        }
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
    return ['id' => $id, 'status' => $status];
}

function savePerson(PDO $pdo, array $data, string $entity, string $operation, ?array $user): array
{
    $selfManage = $user && $operation === 'update' && $user['role'] === $entity
        && (string)($data['id'] ?? '') === (string)$user['id'];
    if (!$user && !($entity === 'patient' && $operation === 'create')) {
        fail('Authentication is required.', 401);
    }
    if ($user && $user['role'] !== 'admin' && !$selfManage && !($entity === 'patient' && $operation === 'create')) {
        fail('Only administrators may manage this account.', 403);
    }
    requireFields($data, ['name','email']);
    $id = (string)($data['id'] ?? uuid());
    $name = trim((string)$data['name']);
    if (mb_strlen($name) < 2 || mb_strlen($name) > 150) fail('Name must contain 2–150 characters.');
    $email = emailValue($data['email']); ensureUniqueEmail($pdo, $email, $operation === 'update' ? $id : null);
    $phone = trim((string)($data['phone'] ?? '')) ?: null;
    if ($phone !== null && mb_strlen($phone) > 40) fail('Phone number cannot exceed 40 characters.');
    if ($phone !== null) {
        $normalizedPhone = preg_replace('/[\s().-]+/', '', $phone);
        $normalizedPhone = preg_replace('/^0(7[2893][0-9]{7})$/', '$1', $normalizedPhone);
        if (!preg_match('/^(?:\+250|250)?(?:7(?:8|9|2|3))[0-9]{7}$/', $normalizedPhone)) fail('A valid Rwanda mobile number is required.');
    }
    $removeProfileImage = profileImageRemovalRequested($data);
    $hasProfileImageUpload = profileImageUploadPresent();
    if ($removeProfileImage && $hasProfileImageUpload) fail('Choose either a new profile image or remove the current one.');
    $oldProfileImage = null;
    $newProfileImage = null;
    $uploadedProfileImage = null;
    $dob = $data['dateOfBirth'] ?? null;
    if ($dob !== null && $dob !== '' && (!validDate((string)$dob) || (string)$dob > date('Y-m-d'))) fail('Date of birth is invalid.');
    $dob = $dob ?: null;
    $address = $data['address'] ?? null;
    if ($address !== null && mb_strlen((string)$address) > 255) fail('Address cannot exceed 255 characters.');
    $pdo->beginTransaction();
    try {
        if ($operation === 'create') {
            $password = (string)($data['password'] ?? '');
            validatePassword($password);
            $s = $pdo->prepare('INSERT INTO users (id,role,name,email,phone,date_of_birth,address,password_hash) VALUES (?,?,?,?,?,?,?,?)');
            $s->execute([$id,$entity,$name,$email,$phone,$dob,$address,password_hash($password,PASSWORD_DEFAULT)]);
        } else {
            $s = $pdo->prepare("SELECT role,profile_image FROM users WHERE id=? AND is_active=1"); $s->execute([$id]); $row = $s->fetch();
            if (!$row || $row['role'] !== $entity) fail(ucfirst($entity) . ' not found.', 404);
            $oldProfileImage = $row['profile_image'];
            $userFields = ['name=?','email=?','phone=?'];
            $userValues = [$name,$email,$phone];
            if (array_key_exists('address', $data)) {
                $userFields[] = 'address=?';
                $userValues[] = $address;
            }
            $userValues[] = $id;
            $pdo->prepare('UPDATE users SET ' . implode(',', $userFields) . ' WHERE id=?')->execute($userValues);
            if (!empty($data['password'])) { validatePassword((string)$data['password']); $s = $pdo->prepare('UPDATE users SET password_hash=? WHERE id=?'); $s->execute([password_hash($data['password'],PASSWORD_DEFAULT),$id]); }
        }
        $newProfileImage = $removeProfileImage ? null : $oldProfileImage;
        if ($entity === 'doctor') {
            $specialization = trim((string)($data['specialization'] ?? ''));
            if ($specialization === '') fail('Specialization is required.');
            $specId = $data['specializationId'] ?? null;
            if (!$specId) {
                $s = $pdo->prepare('SELECT id FROM specializations WHERE name=?'); $s->execute([$specialization]); $specId = $s->fetchColumn() ?: null;
            }
            if ($specId) { $s = $pdo->prepare('SELECT name FROM specializations WHERE id=? AND is_active=1'); $s->execute([$specId]); $specName = $s->fetchColumn(); if (!$specName) fail('Specialization is invalid.'); $specialization = $specName; }
            $start = (string)($data['workingHours']['start'] ?? '09:00');
            $end = (string)($data['workingHours']['end'] ?? '17:00');
            if (!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $start) || !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $end) || $start >= $end) fail('Working hours are invalid.');
            $experience = filter_var($data['experience'] ?? 0, FILTER_VALIDATE_INT);
            $fee = $data['consultationFee'] ?? 0;
            if ($experience === false || $experience < 0 || $experience > 80 || !is_numeric($fee) || (float)$fee < 0 || (float)$fee > 10000000) fail('Doctor experience or consultation fee is invalid.');
            $rating = $data['rating'] ?? 0;
            if (!is_numeric($rating) || (float)$rating < 0 || (float)$rating > 5) fail('Rating must be between 0 and 5.');
            $education = trim((string)($data['education'] ?? ''));
            if ($education === '' || mb_strlen($education) < 2 || mb_strlen($education) > 255) fail('Education must contain 2–255 characters.');
            if (mb_strlen((string)($data['workHistory'] ?? '')) > 2000) fail('Work history cannot exceed 2,000 characters.');
            $profileImage = ($removeProfileImage || $hasProfileImageUpload) ? null : profileImageValue($data['profileImage'] ?? null);
            $s = $pdo->prepare(
                'INSERT INTO doctor_profiles (user_id,specialization,specialization_id,experience,rating,consultation_fee,status,education,work_history,profile_image,license_number,qualifications,bio,consultation_duration,working_start,working_end)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE specialization=VALUES(specialization),specialization_id=VALUES(specialization_id),experience=VALUES(experience),rating=VALUES(rating),consultation_fee=VALUES(consultation_fee),status=VALUES(status),education=VALUES(education),work_history=VALUES(work_history),profile_image=VALUES(profile_image),license_number=VALUES(license_number),qualifications=VALUES(qualifications),bio=VALUES(bio),consultation_duration=VALUES(consultation_duration),working_start=VALUES(working_start),working_end=VALUES(working_end)'
            );
            $s->execute([$id,$specialization,$specId,$experience,$rating,$fee,$data['status']??'available',$data['education']??null,$data['workHistory']??null,$profileImage,$data['licenseNumber']??null,$data['qualifications']??null,$data['bio']??null,max(10,min(480,(int)($data['consultationDuration']??30))),$start,$end]);
            $availability = $data['availability'] ?? [];
            $days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
            if (!is_array($availability) || !$availability
                || array_filter($availability, static fn($day) => !is_string($day) || !in_array($day, $days, true))) {
                fail('Select at least one valid available day.');
            }
            $pdo->prepare('DELETE FROM doctor_availability WHERE doctor_id=?')->execute([$id]);
            $s = $pdo->prepare('INSERT INTO doctor_availability (doctor_id,weekday) VALUES (?,?)');
            foreach (array_unique($availability) as $day) $s->execute([$id,$day]);
        } else {
            $gender = $data['gender'] ?? null;
            if ($gender !== null && $gender !== '' && !in_array((string)$gender,['Male','Female','Other'],true)) fail('Gender is invalid.');
            $emergencyContact = $data['emergencyContact'] ?? null;
            $medicalHistory = $data['medicalHistory'] ?? null;
            if ($emergencyContact !== null && mb_strlen((string)$emergencyContact) > 150) fail('Emergency contact cannot exceed 150 characters.');
            if ($medicalHistory !== null && mb_strlen((string)$medicalHistory) > 2000) fail('Medical history cannot exceed 2,000 characters.');
            $dateOfBirthUpdate = $operation === 'create' || array_key_exists('dateOfBirth', $data)
                ? 'date_of_birth=VALUES(date_of_birth),'
                : '';
            $addressUpdate = $operation === 'create' || array_key_exists('address', $data)
                ? 'address=VALUES(address),'
                : '';
            $s = $pdo->prepare(
                'INSERT INTO patient_profiles (user_id,date_of_birth,gender,address,emergency_contact,medical_history,registration_date)
                 VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE ' . $dateOfBirthUpdate . 'gender=VALUES(gender),' . $addressUpdate . 'emergency_contact=VALUES(emergency_contact),medical_history=VALUES(medical_history)'
            );
            $s->execute([$id,$dob,$data['gender']??null,$address,$data['emergencyContact']??null,$data['medicalHistory']??null,$data['registrationDate']??date('Y-m-d')]);
            if ($operation === 'create' || array_key_exists('dateOfBirth', $data)) {
                $pdo->prepare('UPDATE users SET date_of_birth=? WHERE id=?')->execute([$dob,$id]);
            }
            if ($operation === 'create' || array_key_exists('address', $data)) {
                $pdo->prepare('UPDATE users SET address=? WHERE id=?')->execute([$address,$id]);
            }
        }
        if ($hasProfileImageUpload) {
            $newProfileImage = storeProfileImageUpload();
            $uploadedProfileImage = $newProfileImage;
        }
        if ($hasProfileImageUpload || $removeProfileImage) {
            $pdo->prepare('UPDATE users SET profile_image=? WHERE id=?')->execute([$newProfileImage,$id]);
            if ($entity === 'doctor') {
                $pdo->prepare('UPDATE doctor_profiles SET profile_image=? WHERE user_id=?')->execute([$newProfileImage,$id]);
            }
        }
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        deleteProfileImageFile($uploadedProfileImage);
        throw $e;
    }
    if ($oldProfileImage !== $newProfileImage) deleteProfileImageFile($oldProfileImage);
    return ['id' => $id];
}

try {
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $action = (string)($_GET['action'] ?? 'data');
    if ($method !== 'GET') checkSameOrigin();
    $data = $method === 'GET' || $action === 'upload' ? [] : body();
    $pdo = db();

    if ($method === 'POST' && $action !== 'logout') {
        $actor = currentUser(false);
        $isRatingSubmission = $action === 'save' && in_array(($data['entity'] ?? null), ['rating','feedback'], true);
        if ($actor && $actor['role'] === 'patient' && !$isRatingSubmission
            && hasUnratedCompletedAppointment($pdo, (string)$actor['id'])) {
            fail('Please rate each completed appointment before continuing.', 409);
        }
    }

    if ($method === 'GET' && $action === 'data') respond(allData());
    if ($method === 'GET' && $action === 'medical-reports') {
        $u = currentUser();
        $values = [];
        if ($u['role'] === 'admin') {
            $where = "r.status<>'draft'";
        } elseif ($u['role'] === 'doctor') {
            $where = 'r.doctor_id=?';
            $values[] = $u['id'];
        } else {
            $where = "r.patient_id=? AND r.status='published'";
            $values[] = $u['id'];
        }
        $s = $pdo->prepare(
            "SELECT r.id,r.appointment_id AS appointmentId,r.patient_id AS patientId,r.doctor_id AS doctorId,
                    r.examination_date AS examinationDate,r.findings,r.diagnosis,r.laboratory_results AS laboratoryResults,
                    r.treatment,r.prescription,r.recommendations,r.status,r.admin_feedback AS adminFeedback,
                    r.submitted_at AS submittedAt,r.approved_at AS approvedAt,r.published_at AS publishedAt,
                    r.created_at AS createdAt,r.updated_at AS updatedAt,a.appointment_date AS appointmentDate,
                    a.appointment_time AS appointmentTime,a.reason AS appointmentReason,p.name AS patientName,
                    d.name AS doctorName,approver.name AS approverName,publisher.name AS publisherName
             FROM medical_reports r
             JOIN appointments a ON a.id=r.appointment_id
             JOIN users p ON p.id=r.patient_id
             JOIN users d ON d.id=r.doctor_id
             LEFT JOIN users approver ON approver.id=r.approved_by
             LEFT JOIN users publisher ON publisher.id=r.published_by
             WHERE $where ORDER BY r.updated_at DESC"
        );
        $s->execute($values);
        $reports = $s->fetchAll();
        if ($u['role'] !== 'patient') {
            foreach ($reports as &$report) {
                $history = $pdo->prepare(
                    'SELECT h.previous_status AS previousStatus,h.new_status AS newStatus,h.action,
                            h.performed_role AS performedRole,h.feedback,h.created_at AS createdAt,u.name AS performedBy
                     FROM medical_report_audit h JOIN users u ON u.id=h.performed_by
                     WHERE h.report_id=? ORDER BY h.created_at,h.id'
                );
                $history->execute([$report['id']]);
                $report['history'] = $history->fetchAll();
                $revisions = $pdo->prepare(
                    'SELECT v.revision_number AS revisionNumber,v.examination_date AS examinationDate,v.findings,
                            v.diagnosis,v.laboratory_results AS laboratoryResults,v.treatment,v.prescription,
                            v.recommendations,v.saved_at AS savedAt,u.name AS savedBy
                     FROM medical_report_revisions v JOIN users u ON u.id=v.saved_by
                     WHERE v.report_id=? ORDER BY v.revision_number DESC'
                );
                $revisions->execute([$report['id']]);
                $report['revisions'] = $revisions->fetchAll();
            }
            unset($report);
        }
        respond($reports);
    }
    if ($method === 'POST' && $action === 'login') {
        requireFields($data, ['email','password']);
        $loginEmail = strtolower(trim((string)$data['email']));
        if (!filter_var($loginEmail, FILTER_VALIDATE_EMAIL) || trim((string)$data['password']) === '') fail('Email and password are required.',400);
        $s = $pdo->prepare('SELECT u.*,d.profile_image AS doctor_profile_image FROM users u LEFT JOIN doctor_profiles d ON d.user_id=u.id WHERE u.email=? AND u.is_active=1 LIMIT 1');
        $s->execute([$loginEmail]); $u = $s->fetch();
        if (!$u || !password_verify((string)$data['password'], $u['password_hash'])) fail('Invalid email or password.', 401);
        if (password_needs_rehash($u['password_hash'], PASSWORD_DEFAULT)) {
            $s = $pdo->prepare('UPDATE users SET password_hash=? WHERE id=?');
            $s->execute([password_hash((string)$data['password'], PASSWORD_DEFAULT),$u['id']]);
        }
        session_regenerate_id(true); $_SESSION['user_id'] = $u['id'];
        respond(userPayload($u));
    }
    if ($method === 'GET' && in_array($action, ['me','current-user','currentUser'], true)) {
        $u = currentUser(); respond(userPayload($u));
    }
    if ($method === 'POST' && $action === 'logout') {
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time()-42000, $params['path'], '', $params['secure'], $params['httponly']);
        }
        session_destroy(); respond(['success' => true]);
    }
    if ($method === 'POST' && $action === 'request-password-reset') {
        requireFields($data, ['email']);
        $config = require __DIR__ . '/config.php';
        $from = trim((string)$config['mail_from']);
        $appUrl = trim((string)$config['app_url']);
        if ($from === '' || !filter_var($from, FILTER_VALIDATE_EMAIL)
            || !filter_var($appUrl, FILTER_VALIDATE_URL)
            || !in_array(strtolower((string)parse_url($appUrl, PHP_URL_SCHEME)), ['http','https'], true)) {
            fail('Password reset email is not configured. Contact the clinic administrator.', 503);
        }
        $email = emailValue($data['email']);
        $s = $pdo->prepare('SELECT id,name,email FROM users WHERE email=? AND is_active=1 LIMIT 1');
        $s->execute([$email]); $record = $s->fetch();
        if ($record) {
            $token = bin2hex(random_bytes(32));
            $tokenHash = hash('sha256', $token);
            $pdo->prepare('DELETE FROM password_reset_tokens WHERE user_id=? AND used_at IS NULL')
                ->execute([$record['id']]);
            $pdo->prepare('INSERT INTO password_reset_tokens (token_hash,user_id,expires_at) VALUES (?,?,DATE_ADD(NOW(),INTERVAL 1 HOUR))')
                ->execute([$tokenHash,$record['id']]);
            $resetUrl = $appUrl . '/?reset_token=' . rawurlencode($token);
            $subject = 'Reset your clinic account password';
            $message = "Hello {$record['name']},\n\nUse the link below to set a new password. This link expires in one hour and can only be used once.\n\n{$resetUrl}\n\nIf you did not request this, you can ignore this email.\n";
            try {
                sendPasswordResetEmail($config, $record['email'], $subject, $message);
            } catch (PHPMailer\PHPMailer\Exception $exception) {
                $pdo->prepare('DELETE FROM password_reset_tokens WHERE token_hash=?')->execute([$tokenHash]);
                error_log('Password reset email delivery failed: ' . $exception->getMessage());
                fail('Unable to send the password reset email right now. Contact the clinic administrator.', 503);
            }
        }
        respond(['message'=>'If an active account matches that email address, a password reset link has been sent.']);
    }
    if ($method === 'POST' && $action === 'reset-password') {
        requireFields($data, ['token','password']);
        validatePassword((string)$data['password']);
        $tokenHash = hash('sha256', (string)$data['token']);
        $pdo->beginTransaction();
        $s = $pdo->prepare('SELECT user_id FROM password_reset_tokens WHERE token_hash=? AND used_at IS NULL AND expires_at>NOW() FOR UPDATE');
        $s->execute([$tokenHash]); $record = $s->fetch();
        if (!$record) {
            $pdo->rollBack();
            fail('This password reset link is invalid or has expired. Request a new one.', 400);
        }
        $pdo->prepare('UPDATE users SET password_hash=? WHERE id=? AND is_active=1')
            ->execute([password_hash((string)$data['password'], PASSWORD_DEFAULT), $record['user_id']]);
        $pdo->prepare('UPDATE password_reset_tokens SET used_at=NOW() WHERE token_hash=?')->execute([$tokenHash]);
        $pdo->prepare('DELETE FROM password_reset_tokens WHERE user_id=? AND token_hash<>?')->execute([$record['user_id'],$tokenHash]);
        $pdo->commit();
        respond(['success' => true]);
    }
    if ($method === 'POST' && $action === 'account') {
        $u = currentUser();
        $requestedId = (string)($data['id'] ?? $u['id']);
        if ($u['role'] !== 'admin' && $u['id'] !== $requestedId) fail('You may only update your own account.', 403);
        $id = $u['id'];
        $s = $pdo->prepare('SELECT * FROM users WHERE id=?'); $s->execute([$id]); $record = $s->fetch();
        if (!$record) fail('Account not found.', 404);
        $fields = []; $values = [];
        foreach (['name'=>'name','email'=>'email','phone'=>'phone'] as $key=>$column) {
            if (array_key_exists($key,$data)) {
                $value = $data[$key];
                if ($key === 'name' && (mb_strlen(trim((string)$value)) < 2 || mb_strlen(trim((string)$value)) > 150)) fail('Name is invalid.');
                if ($key === 'email') { $value = emailValue($value); ensureUniqueEmail($pdo,$value,$id); }
                if ($key === 'phone' && mb_strlen(trim((string)$value)) > 40) fail('Phone number cannot exceed 40 characters.');
                $fields[] = "$column=?"; $values[] = $value;
            }
        }
        if (isset($data['password']) && $data['password'] !== '') {
            validatePassword((string)$data['password']);
            if (!isset($data['currentPassword']) || !password_verify((string)$data['currentPassword'], $record['password_hash'])) {
                fail('Current password is incorrect.', 401);
            }
            $fields[] = 'password_hash=?'; $values[] = password_hash((string)$data['password'],PASSWORD_DEFAULT);
        }
        $removeProfileImage = profileImageRemovalRequested($data);
        $hasProfileImageUpload = profileImageUploadPresent();
        if ($removeProfileImage && $hasProfileImageUpload) fail('Choose either a new profile image or remove the current one.');
        $oldProfileImage = $record['profile_image'];
        $newProfileImage = $removeProfileImage ? null : $oldProfileImage;
        if ($hasProfileImageUpload || $removeProfileImage) {
            $fields[] = 'profile_image=?';
            $values[] = null;
        }
        $dob = $data['dateOfBirth'] ?? null;
        $address = $data['address'] ?? null;
        if (array_key_exists('dateOfBirth', $data) || array_key_exists('address', $data)) {
            if ($dob !== null && $dob !== '' && (!validDate((string)$dob) || (string)$dob > date('Y-m-d'))) fail('Date of birth is invalid.');
            if ($address !== null && mb_strlen((string)$address) > 255) fail('Address cannot exceed 255 characters.');
        }
        if (array_key_exists('dateOfBirth', $data)) {
            $fields[] = 'date_of_birth=?';
            $values[] = $dob ?: null;
        }
        if (array_key_exists('address', $data)) {
            $fields[] = 'address=?';
            $values[] = $address;
        }
        $uploadedProfileImage = null;
        if ($hasProfileImageUpload) {
            $newProfileImage = storeProfileImageUpload();
            $uploadedProfileImage = $newProfileImage;
        }
        if ($hasProfileImageUpload) {
            $values[count($values) - 1] = $newProfileImage;
        }
        try {
            $pdo->beginTransaction();
            if ($fields) { $values[]=$id; $pdo->prepare('UPDATE users SET '.implode(',',$fields).' WHERE id=?')->execute($values); }
            if ($u['role'] === 'patient') {
                $profileFields = [];
                $profileValues = [];
                if (array_key_exists('dateOfBirth', $data)) {
                    $profileFields[] = 'date_of_birth=?';
                    $profileValues[] = $dob ?: null;
                }
                if (array_key_exists('address', $data)) {
                    $profileFields[] = 'address=?';
                    $profileValues[] = $address;
                }
                if ($profileFields) {
                    $profileValues[] = $id;
                    $pdo->prepare('UPDATE patient_profiles SET ' . implode(',', $profileFields) . ' WHERE user_id=?')
                        ->execute($profileValues);
                }
            }
            if (($hasProfileImageUpload || $removeProfileImage) && $u['role'] === 'doctor') {
                $pdo->prepare('UPDATE doctor_profiles SET profile_image=? WHERE user_id=?')->execute([$newProfileImage,$id]);
            }
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            deleteProfileImageFile($uploadedProfileImage);
            throw $e;
        }
        if ($oldProfileImage !== $newProfileImage) deleteProfileImageFile($oldProfileImage);
        $s = $pdo->prepare('SELECT u.id,u.role,u.name,u.email,u.phone,u.date_of_birth,u.address,u.profile_image,d.profile_image AS doctor_profile_image FROM users u LEFT JOIN doctor_profiles d ON d.user_id=u.id WHERE u.id=?'); $s->execute([$id]);
        respond(['success'=>true,'user'=>userPayload($s->fetch())]);
    }
    if ($method === 'POST' && $action === 'medical-report') {
        requireFields($data, ['operation']);
        $operation = (string)$data['operation'];
        if (!in_array($operation, ['save','submit','approve','reject','publish'], true)) {
            fail('Medical report action is invalid.');
        }

        if ($operation === 'save') {
            $u = requireRole(['doctor']);
            requireFields($data, ['appointmentId','examinationDate']);
            $appointmentId = (string)$data['appointmentId'];
            $examinationDate = (string)$data['examinationDate'];
            if (!validDate($examinationDate)) fail('Examination date is invalid.');
            $content = [];
            foreach ([
                'findings','diagnosis','laboratoryResults','treatment','prescription','recommendations',
            ] as $field) {
                $value = $data[$field] ?? '';
                if (!is_string($value)) fail(ucfirst($field) . ' must be text.');
                if (mb_strlen($value) > 20000) fail(ucfirst($field) . ' cannot exceed 20,000 characters.');
                $content[$field] = trim($value);
            }
            $reportId = isset($data['id']) && trim((string)$data['id']) !== ''
                ? idFrom($data, 'id')
                : null;

            $pdo->beginTransaction();
            try {
                if ($reportId !== null) {
                    $s = $pdo->prepare('SELECT id,appointment_id,doctor_id,status FROM medical_reports WHERE id=? FOR UPDATE');
                    $s->execute([$reportId]);
                    $report = $s->fetch();
                    if (!$report) reportFail($pdo, 'Medical report not found.', 404);
                    if ($report['doctor_id'] !== $u['id']) reportFail($pdo, 'You may only manage your own reports.', 403);
                    if (!in_array($report['status'], ['draft','rejected'], true)) {
                        reportFail($pdo, 'Only draft or rejected reports can be edited.', 409);
                    }
                    if ($report['appointment_id'] !== $appointmentId) {
                        reportFail($pdo, 'A report cannot be moved to another appointment.', 409);
                    }
                    $pdo->prepare(
                        'UPDATE medical_reports
                         SET examination_date=?,findings=?,diagnosis=?,laboratory_results=?,treatment=?,prescription=?,recommendations=?
                         WHERE id=?'
                    )->execute([
                        $examinationDate,$content['findings'],$content['diagnosis'],$content['laboratoryResults'],
                        $content['treatment'],$content['prescription'],$content['recommendations'],$reportId,
                    ]);
                    $snapshot = [
                        'examination_date'=>$examinationDate,'findings'=>$content['findings'],'diagnosis'=>$content['diagnosis'],
                        'laboratory_results'=>$content['laboratoryResults'],'treatment'=>$content['treatment'],
                        'prescription'=>$content['prescription'],'recommendations'=>$content['recommendations'],
                    ];
                    recordMedicalReportRevision($pdo, $reportId, $snapshot, $u['id']);
                    recordMedicalReportAudit($pdo, $reportId, $report['status'], $report['status'], 'saved', $u);
                } else {
                    $s = $pdo->prepare(
                        'SELECT patient_id,doctor_id,status FROM appointments WHERE id=? FOR UPDATE'
                    );
                    $s->execute([$appointmentId]);
                    $appointment = $s->fetch();
                    if (!$appointment) reportFail($pdo, 'Appointment not found.', 404);
                    if ($appointment['doctor_id'] !== $u['id']) {
                        reportFail($pdo, 'You may only create reports for your own appointments.', 403);
                    }
                    if (!in_array($appointment['status'], ['confirmed','approved','scheduled','completed'], true)) {
                        reportFail($pdo, 'A report requires an accepted appointment.', 409);
                    }
                    $s = $pdo->prepare('SELECT id FROM medical_reports WHERE appointment_id=?');
                    $s->execute([$appointmentId]);
                    if ($s->fetch()) reportFail($pdo, 'A report already exists for this appointment.', 409);
                    $reportId = uuid();
                    $pdo->prepare(
                        'INSERT INTO medical_reports
                         (id,appointment_id,patient_id,doctor_id,examination_date,findings,diagnosis,
                          laboratory_results,treatment,prescription,recommendations,status)
                         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'
                    )->execute([
                        $reportId,$appointmentId,$appointment['patient_id'],$appointment['doctor_id'],$examinationDate,
                        $content['findings'],$content['diagnosis'],$content['laboratoryResults'],$content['treatment'],
                        $content['prescription'],$content['recommendations'],'draft',
                    ]);
                    $snapshot = [
                        'examination_date'=>$examinationDate,'findings'=>$content['findings'],'diagnosis'=>$content['diagnosis'],
                        'laboratory_results'=>$content['laboratoryResults'],'treatment'=>$content['treatment'],
                        'prescription'=>$content['prescription'],'recommendations'=>$content['recommendations'],
                    ];
                    recordMedicalReportRevision($pdo, $reportId, $snapshot, $u['id']);
                    recordMedicalReportAudit($pdo, $reportId, null, 'draft', 'created', $u);
                }
                $pdo->commit();
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                throw $e;
            }
            respond(['id'=>$reportId,'status'=>$report['status'] ?? 'draft']);
        }

        requireFields($data, ['id']);
        $reportId = idFrom($data, 'id');
        if ($operation === 'submit') {
            $u = requireRole(['doctor']);
        } else {
            $u = requireRole(['admin']);
        }
        $feedback = null;
        if ($operation === 'reject') {
            requireFields($data, ['feedback']);
            $feedback = trim((string)$data['feedback']);
            if ($feedback === '') fail('A rejection explanation is required.');
            if (mb_strlen($feedback) > 4000) fail('Administrator feedback cannot exceed 4,000 characters.');
        }
        $pdo->beginTransaction();
        try {
            $s = $pdo->prepare('SELECT * FROM medical_reports WHERE id=? FOR UPDATE');
            $s->execute([$reportId]);
            $report = $s->fetch();
            if (!$report) reportFail($pdo, 'Medical report not found.', 404);
            if ($u['role'] === 'doctor' && $report['doctor_id'] !== $u['id']) {
                reportFail($pdo, 'You may only submit your own reports.', 403);
            }

            $previousStatus = $report['status'];
            if ($operation === 'submit') {
                if (!in_array($previousStatus, ['draft','rejected'], true)) {
                    reportFail($pdo, 'Only draft or rejected reports can be submitted.', 409);
                }
                if (trim((string)$report['findings']) === '' || trim((string)$report['diagnosis']) === '') {
                    reportFail($pdo, 'Examination findings and diagnosis are required before submission.', 400);
                }
                $newStatus = 'pending_review';
                $auditAction = $previousStatus === 'rejected' ? 'resubmitted' : 'submitted';
                $pdo->prepare(
                    'UPDATE medical_reports SET status=?,submitted_at=NOW(),admin_feedback=NULL WHERE id=?'
                )->execute([$newStatus,$reportId]);
            } elseif ($operation === 'approve' || $operation === 'reject') {
                if ($previousStatus !== 'pending_review') {
                    reportFail($pdo, 'Only reports pending review can be approved or rejected.', 409);
                }
                $newStatus = $operation === 'approve' ? 'approved' : 'rejected';
                $auditAction = $operation === 'approve' ? 'approved' : 'rejected';
                if ($operation === 'approve') {
                    $pdo->prepare(
                        'UPDATE medical_reports SET status=?,approved_by=?,approved_at=NOW(),admin_feedback=NULL WHERE id=?'
                    )->execute([$newStatus,$u['id'],$reportId]);
                } else {
                    $pdo->prepare(
                        'UPDATE medical_reports SET status=?,admin_feedback=? WHERE id=?'
                    )->execute([$newStatus,$feedback,$reportId]);
                }
            } else {
                if ($previousStatus !== 'approved') {
                    reportFail($pdo, 'Only approved reports can be published.', 409);
                }
                $newStatus = 'published';
                $auditAction = 'published';
                $pdo->prepare(
                    'UPDATE medical_reports SET status=?,published_by=?,published_at=NOW() WHERE id=?'
                )->execute([$newStatus,$u['id'],$reportId]);
            }
            recordMedicalReportAudit($pdo, $reportId, $previousStatus, $newStatus, $auditAction, $u, $feedback);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
        respond(['id'=>$reportId,'status'=>$newStatus]);
    }

    if ($method === 'POST' && $action === 'save') {
        requireFields($data,['entity','operation']);
        $entity = (string)$data['entity']; $operation = (string)$data['operation'];
        if (!in_array($operation,['create','update'],true)) fail('Operation must be create or update.');
        if ($entity === 'appointment') respond(saveAppointment($pdo,$data,$operation,currentUser()));
        if (in_array($entity,['doctor','patient'],true)) {
            respond(savePerson($pdo,$data,$entity,$operation,currentUser(false)));
        }
        if ($entity === 'specialization') {
            $u = requireRole(['admin']); requireFields($data,['name']);
            $id = (string)($data['id'] ?? uuid());
            $name = trim((string)$data['name']);
            $description = $data['description'] ?? null;
            $department = $data['department'] ?? null;
            if (mb_strlen($name) < 2 || mb_strlen($name) > 100) fail('Specialization name must contain 2–100 characters.');
            if ($department !== null && mb_strlen((string)$department) > 100) fail('Department cannot exceed 100 characters.');
            if ($description !== null && mb_strlen((string)$description) > 2000) fail('Description cannot exceed 2,000 characters.');
            $s = $pdo->prepare('SELECT id FROM specializations WHERE LOWER(name)=LOWER(?) AND id<>? LIMIT 1');
            $s->execute([$name,$operation === 'update' ? $id : '']);
            if ($s->fetch()) fail('This specialization already exists.',409);
            if ($operation === 'create') $pdo->prepare('INSERT INTO specializations (id,name,description,department,is_active) VALUES (?,?,?,?,?)')->execute([$id,$name,$description,$department,(int)($data['isActive']??true)]);
            else $pdo->prepare('UPDATE specializations SET name=?,description=?,department=?,is_active=? WHERE id=?')->execute([$name,$description,$department,(int)($data['isActive']??true),$id]);
            respond(['id'=>$id]);
        }
        if ($entity === 'scheduleBlock') {
            $u = requireRole(['admin','doctor']);
            $id = (string)($data['id'] ?? uuid()); $doctorId = $u['role'] === 'doctor' ? $u['id'] : (string)($data['doctorId'] ?? '');
            requireFields(['doctorId'=>$doctorId,'startsAt'=>$data['startsAt']??null,'endsAt'=>$data['endsAt']??null],['doctorId','startsAt','endsAt']);
            $blockStart = strtotime((string)$data['startsAt']); $blockEnd = strtotime((string)$data['endsAt']);
            if ($blockStart === false || $blockEnd === false || $blockEnd <= $blockStart) fail('Schedule block end must follow its start.');
            if ($blockStart < time()) fail('Schedule block cannot start in the past.');
            if (!validDateTime((string)$data['startsAt']) || !validDateTime((string)$data['endsAt'])) fail('Schedule date and time is invalid.');
            if (mb_strlen((string)($data['reason'] ?? '')) > 255) fail('Schedule block reason cannot exceed 255 characters.');
            if ($operation === 'create') $pdo->prepare('INSERT INTO schedule_blocks (id,doctor_id,starts_at,ends_at,reason) VALUES (?,?,?,?,?)')->execute([$id,$doctorId,$data['startsAt'],$data['endsAt'],$data['reason']??null]);
            else {
                $s = $pdo->prepare('SELECT doctor_id FROM schedule_blocks WHERE id=?'); $s->execute([$id]); $owner = $s->fetchColumn();
                if (!$owner || ($u['role'] !== 'admin' && $owner !== $u['id'])) fail('Schedule block not found.',404);
                $pdo->prepare('UPDATE schedule_blocks SET starts_at=?,ends_at=?,reason=? WHERE id=?')->execute([$data['startsAt'],$data['endsAt'],$data['reason']??null,$id]);
            }
            respond(['id'=>$id]);
        }
        if ($entity === 'dateAvailability') {
            $u = requireRole(['admin','doctor']);
            $doctorId = $u['role'] === 'doctor' ? $u['id'] : (string)($data['doctorId']??'');
            requireFields(['doctorId'=>$doctorId,'date'=>$data['date']??null],['doctorId','date']);
            if (!validDate((string)$data['date'])) fail('Availability date is invalid.');
            if ((string)$data['date'] < date('Y-m-d')) fail('Availability date cannot be in the past.');
            $start = $data['startTime'] ?? null; $end = $data['endTime'] ?? null;
            if (($start !== null && !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/',(string)$start))
                || ($end !== null && !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/',(string)$end))
                || ($start && $end && $start >= $end)) fail('Availability hours are invalid.');
            $id = (string)($data['id']??uuid());
            $sql = 'INSERT INTO date_availability (id,doctor_id,available_date,start_time,end_time,is_available,reason) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE start_time=VALUES(start_time),end_time=VALUES(end_time),is_available=VALUES(is_available),reason=VALUES(reason)';
            $pdo->prepare($sql)->execute([$id,$doctorId,$data['date'],$start,$end,(int)($data['isAvailable']??true),$data['reason']??null]);
            respond(['id'=>$id]);
        }
        if ($entity === 'consultation') {
            $u = requireRole(['admin','doctor']); requireFields($data,['appointmentId']);
            foreach (['diagnosis','treatment','prescription','notes'] as $field) {
                if (isset($data[$field]) && mb_strlen((string)$data[$field]) > 4000) fail(ucfirst($field).' cannot exceed 4,000 characters.');
            }
            if (trim((string)($data['diagnosis'] ?? '')) === '') fail('Diagnosis is required.');
            $followUpDate = $data['followUpDate'] ?? null;
            if ($followUpDate && (!validDate((string)$followUpDate) || (string)$followUpDate < date('Y-m-d'))) fail('Follow-up date cannot be in the past.');
            if (!in_array((string)($data['status'] ?? 'open'), ['open','completed','cancelled'], true)) fail('Consultation status is invalid.');
            $id = (string)($data['id']??uuid()); $s = $pdo->prepare('SELECT patient_id,doctor_id,status FROM appointments WHERE id=?'); $s->execute([$data['appointmentId']]); $appointment = $s->fetch();
            if (!$appointment) fail('Appointment not found.',404);
            if ($u['role']==='doctor' && $appointment['doctor_id']!==$u['id']) fail('You may only manage your consultations.',403);
            if (!in_array($appointment['status'],['confirmed','approved','scheduled','completed'],true)) fail('Consultation requires an accepted appointment.',409);
            $values = [$data['appointmentId'],$appointment['patient_id'],$appointment['doctor_id'],$data['consultationDate']??date('Y-m-d H:i:s'),$data['diagnosis']??null,$data['treatment']??null,$data['prescription']??null,$data['notes']??null,$data['followUpDate']??null,$data['status']??'open'];
            $pdo->prepare('INSERT INTO consultations (id,appointment_id,patient_id,doctor_id,consultation_date,diagnosis,treatment,prescription,notes,follow_up_date,status) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE consultation_date=VALUES(consultation_date),diagnosis=VALUES(diagnosis),treatment=VALUES(treatment),prescription=VALUES(prescription),notes=VALUES(notes),follow_up_date=VALUES(follow_up_date),status=VALUES(status)')->execute(array_merge([$id],$values));
            respond(['id'=>$id]);
        }
        if ($entity === 'rating' || $entity === 'feedback') {
            $u = requireRole(['patient','admin']); requireFields($data,['appointmentId','rating']);
            $rating = filter_var($data['rating'],FILTER_VALIDATE_INT); if ($rating===false || $rating<1 || $rating>5) fail('Rating must be between 1 and 5.');
            $feedback = $data['feedback'] ?? '';
            if ($feedback !== null && !is_string($feedback)) fail('Feedback must be text.');
            $feedback = $feedback ?? '';
            if (mb_strlen($feedback) > 2000) fail('Feedback cannot exceed 2,000 characters.');
            $pdo->beginTransaction();
            try {
                $s=$pdo->prepare("SELECT patient_id,doctor_id,status,appointment_date,appointment_time FROM appointments WHERE id=? FOR UPDATE");
                $s->execute([$data['appointmentId']]); $apt=$s->fetch();
                if (!$apt || ($u['role']==='patient' && $apt['patient_id']!==$u['id'])) fail('Appointment not found.',404);
                if ($apt['status'] !== 'completed') fail('Only completed appointments can be rated.',409);
                $duplicate = $pdo->prepare('SELECT 1 FROM ratings WHERE appointment_id=? AND rated_by=? LIMIT 1');
                $duplicate->execute([$data['appointmentId'],$u['id']]);
                if ($duplicate->fetchColumn()) fail('You have already rated this appointment.',409);
                if ($u['role'] === 'admin') {
                    $clientRating = $pdo->prepare('SELECT 1 FROM ratings WHERE appointment_id=? AND rated_by=patient_id LIMIT 1');
                    $clientRating->execute([$data['appointmentId']]);
                    if ($clientRating->fetchColumn()) fail('The client has already rated this appointment.',409);
                }
                $id=(string)($data['id']??uuid());
                $pdo->prepare('INSERT INTO ratings (id,appointment_id,patient_id,doctor_id,rated_by,rating,feedback) VALUES (?,?,?,?,?,?,?)')
                    ->execute([$id,$data['appointmentId'],$apt['patient_id'],$apt['doctor_id'],$u['id'],$rating,$feedback]);
                $pdo->prepare('UPDATE doctor_profiles SET rating=(SELECT AVG(rating) FROM ratings WHERE doctor_id=?) WHERE user_id=?')->execute([$apt['doctor_id'],$apt['doctor_id']]);
                $pdo->commit();
            } catch (PDOException $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                if (($e->errorInfo[1] ?? null) === 1062) fail('You have already rated this appointment.',409);
                throw $e;
            }
            respond(['id'=>$id]);
        }
        fail('Unsupported entity.',404);
    }
    if ($method === 'POST' && $action === 'delete') {
        requireFields($data,['entity','id']);
        $entity=(string)$data['entity']; $id=(string)$data['id']; $u=currentUser();
        $tables=['appointment'=>'appointments','doctor'=>'users','patient'=>'users','specialization'=>'specializations','scheduleBlock'=>'schedule_blocks','dateAvailability'=>'date_availability'];
        if (!isset($tables[$entity])) fail('Unsupported entity.',404);
        if (in_array($entity,['doctor','patient','specialization'],true)) {
            requireRole(['admin']);
            if (in_array($entity,['doctor','patient'],true)) {
                $s=$pdo->prepare('UPDATE users SET is_active=0,deactivated_at=NOW() WHERE id=? AND role=?'); $s->execute([$id,$entity]);
                if ($entity==='doctor') $pdo->prepare('UPDATE doctor_profiles SET is_active=0,deactivated_at=NOW() WHERE user_id=?')->execute([$id]);
                else $pdo->prepare('UPDATE patient_profiles SET is_active=0,deactivated_at=NOW() WHERE user_id=?')->execute([$id]);
            } else $pdo->prepare('UPDATE specializations SET is_active=0 WHERE id=?')->execute([$id]);
        } elseif ($entity==='appointment') {
            $s=$pdo->prepare('SELECT patient_id,doctor_id,status FROM appointments WHERE id=?'); $s->execute([$id]); $a=$s->fetch();
            if (!$a) fail('Appointment not found.',404);
            if (in_array($a['status'], ['approved','cancelled','completed'], true)) fail('Approved, completed, or cancelled appointments cannot be deleted.', 409);
            if ($u['role']==='patient' && ($a['patient_id']!==$u['id'] || !in_array($a['status'],['pending','confirmed'],true))) fail('You may not delete this appointment.',403);
            if ($u['role']==='doctor' && ($a['doctor_id']!==$u['id'] || !in_array($a['status'],['pending','confirmed','approved','scheduled'],true))) fail('You may not delete this appointment.',403);
            if (!in_array($u['role'],['admin','doctor','patient'],true)) fail('Not authorized.',403);
            $pdo->prepare("UPDATE appointments SET status='cancelled' WHERE id=?")->execute([$id]);
        } else {
            $u=requireRole(['admin','doctor']);
            if ($u['role']==='doctor') {
                $column='doctor_id';
                $s=$pdo->prepare("DELETE FROM {$tables[$entity]} WHERE id=? AND $column=?"); $s->execute([$id,$u['id']]);
            } else $pdo->prepare("DELETE FROM {$tables[$entity]} WHERE id=?")->execute([$id]);
        }
        respond(['success'=>true]);
    }
    if ($method === 'POST' && $action === 'notification') {
        $u=currentUser(); requireFields($data,['id']);
        $s=$pdo->prepare('UPDATE notifications SET read_at=NOW() WHERE id=? AND user_id=?'); $s->execute([$data['id'],$u['id']]);
        respond(['success'=>true]);
    }
    if ($method === 'POST' && $action === 'upload') {
        $u=currentUser(); if ($u['role']==='patient') fail('Not authorized to upload this image.',403);
        if (!isset($_FILES['image']) || $_FILES['image']['error']!==UPLOAD_ERR_OK) fail('A valid image file is required.');
        $file=$_FILES['image'];
        if ($file['size']>5*1024*1024 || !is_uploaded_file($file['tmp_name'])) fail('Image must be 5 MB or smaller.');
        $mime=(new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
        $extensions=['image/jpeg'=>'jpg','image/png'=>'png','image/gif'=>'gif','image/webp'=>'webp'];
        if (!isset($extensions[$mime]) || @getimagesize($file['tmp_name'])===false) fail('Only JPEG, PNG, GIF, or WEBP images are allowed.');
        $dir=__DIR__.'/uploads';
        if (!is_dir($dir) && !mkdir($dir,0750,true) && !is_dir($dir)) fail('Image storage is unavailable.',500);
        $name=uuid().'.'.$extensions[$mime];
        if (!move_uploaded_file($file['tmp_name'],$dir.'/'.$name)) fail('Unable to store image.',500);
        respond(['url'=>'/api/uploads/'.$name]);
    }
    if ($method === 'GET' && in_array($action,['analytics','reports','report'],true)) {
        requireRole(['admin']);
        $summary=$pdo->query("SELECT COUNT(*) total, SUM(status='pending') pending, SUM(status IN ('confirmed','approved','scheduled')) accepted, SUM(status='completed') completed, SUM(status='cancelled') cancelled FROM appointments")->fetch();
        $byMonth=$pdo->query("SELECT DATE_FORMAT(appointment_date,'%Y-%m') month,COUNT(*) appointments FROM appointments GROUP BY month ORDER BY month DESC LIMIT 12")->fetchAll();
        $byDoctor=$pdo->query(
            'SELECT u.id doctorId,u.name doctorName,COALESCE(a.appointments,0) appointments,COALESCE(r.rating,0) rating
             FROM users u JOIN doctor_profiles d ON d.user_id=u.id
             LEFT JOIN (SELECT doctor_id,COUNT(*) appointments FROM appointments GROUP BY doctor_id) a ON a.doctor_id=u.id
             LEFT JOIN (SELECT doctor_id,AVG(rating) rating FROM ratings GROUP BY doctor_id) r ON r.doctor_id=u.id
             WHERE u.is_active=1 ORDER BY appointments DESC'
        )->fetchAll();
        respond(['summary'=>$summary,'appointmentsByMonth'=>$byMonth,'doctors'=>$byDoctor]);
    }
    if ($method === 'GET' && $action === 'notifications') {
        $u=currentUser();
        $s=$pdo->prepare('SELECT id,type,title,message,read_at AS readAt,created_at AS createdAt FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 100');
        $s->execute([$u['id']]); respond($s->fetchAll());
    }
    if ($method === 'GET' && $action === 'specializations') {
        respond($pdo->query('SELECT id,name,description,department,is_active AS isActive FROM specializations WHERE is_active=1 ORDER BY name')->fetchAll());
    }
    if ($method === 'GET' && $action === 'patients') requireRole(['admin']);
    if ($method === 'GET' && in_array($action,['doctors','patients','appointments','consultations','ratings','scheduleBlocks','dateAvailability'],true)) {
        $all=allData();
        $key=['scheduleBlocks'=>'scheduleBlocks','dateAvailability'=>'dateAvailability'][$action]??$action;
        if (!array_key_exists($key,$all)) fail('Unsupported collection.',404);
        respond($all[$key]);
    }
    fail('Unsupported API request.',404);
} catch (PDOException $e) {
    error_log('Clinic API database error: '.$e->getMessage());
    $code = $e->getCode() === '23000' ? 409 : 500;
    respond(['error'=>$code===409 ? 'A record conflicts with existing data.' : 'Database request failed.'],$code);
} catch (Throwable $e) {
    error_log('Clinic API error: '.$e->getMessage());
    respond(['error'=>'Server error.'],500);
}

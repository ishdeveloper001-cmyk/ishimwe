<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require __DIR__ . '/bootstrap.php';
$pdo = db();
$pdo->beginTransaction();
try {
    $specializations = [
        ['Cardiology','Heart and cardiovascular care'],
        ['Dermatology','Skin, hair, and nail care'],
        ['General Medicine','Primary and preventive care'],
        ['Neurology','Brain and nervous system care'],
        ['Obstetrics and Gynecology','Reproductive and maternal care'],
        ['Ophthalmology','Eye care'],
        ['Orthopedics','Bone and joint care'],
        ['Pediatrics','Care for infants, children, and adolescents'],
    ];
    $insertSpecialization = $pdo->prepare(
        'INSERT INTO specializations (id,name,description) VALUES (?,?,?) ON DUPLICATE KEY UPDATE description=VALUES(description)'
    );
    foreach ($specializations as [$name,$description]) {
        $insertSpecialization->execute([uuid(),$name,$description]);
    }

    $email = 'ishimwe@clinic.com';
    $lookup = $pdo->prepare('SELECT id FROM users WHERE email=?');
    $lookup->execute([$email]); $existing = $lookup->fetchColumn();
    $adminPassword = getenv('CLINIC_ADMIN_PASSWORD');
    if (!$existing) {
        if (!$adminPassword) $adminPassword = 'Cl!nic-' . bin2hex(random_bytes(12)) . 'A9';
        validatePassword($adminPassword);
        $id = 'admin000000000000000000000000001';
        $pdo->prepare(
            "INSERT INTO users (id,role,name,email,password_hash) VALUES (?,'admin','Ishimwe',?,?)"
        )->execute([$id,$email,password_hash($adminPassword,PASSWORD_DEFAULT)]);
        echo "Created admin account: $email\n";
        if (!getenv('CLINIC_ADMIN_PASSWORD')) echo "One-time generated admin password: $adminPassword\n";
    } else {
        $pdo->prepare("UPDATE users SET name='Ishimwe' WHERE id=?")->execute([$existing]);
        echo "Admin account already exists; its password was not changed.\n";
    }

    if (getenv('CLINIC_SEED_DEMO') === '1') {
        $demoUsers = [
            ['doctor.demo@clinic.com','Sample Doctor','doctor'],
            ['patient.demo@clinic.com','Sample Patient','patient'],
        ];
        foreach ($demoUsers as [$demoEmail,$demoName,$role]) {
            $lookup->execute([$demoEmail]); $demoId = $lookup->fetchColumn();
            if ($demoId) {
                echo "Sample $role account already exists: $demoEmail\n";
                continue;
            }
            $passwordEnv = 'CLINIC_' . strtoupper($role) . '_DEMO_PASSWORD';
            $password = getenv($passwordEnv) ?: 'D3mo!' . bin2hex(random_bytes(10)) . 'aA';
            validatePassword($password);
            $demoId = uuid();
            $pdo->prepare(
                'INSERT INTO users (id,role,name,email,password_hash) VALUES (?,?,?,?,?)'
            )->execute([$demoId,$role,$demoName,$demoEmail,password_hash($password,PASSWORD_DEFAULT)]);
            if ($role === 'doctor') {
                $spec = $pdo->prepare('SELECT id FROM specializations WHERE name=?');
                $spec->execute(['General Medicine']); $specId = $spec->fetchColumn();
                $pdo->prepare(
                    "INSERT INTO doctor_profiles (user_id,specialization,specialization_id,experience,consultation_fee,education,working_start,working_end)
                     VALUES (?,?,?,8,35,'Medical degree','09:00:00','17:00:00')"
                )->execute([$demoId,'General Medicine',$specId ?: null]);
                $day = $pdo->prepare('INSERT INTO doctor_availability (doctor_id,weekday) VALUES (?,?)');
                foreach (['Monday','Tuesday','Wednesday','Thursday','Friday'] as $weekday) $day->execute([$demoId,$weekday]);
            } else {
                $pdo->prepare(
                    'INSERT INTO patient_profiles (user_id,date_of_birth,gender,address,emergency_contact,registration_date) VALUES (?,?,?,?,?,?)'
                )->execute([$demoId,'1995-06-15','Other','Kigali','Emergency contact',date('Y-m-d')]);
                $pdo->prepare('UPDATE users SET date_of_birth=?,address=? WHERE id=?')
                    ->execute(['1995-06-15','Kigali',$demoId]);
            }
            echo "Created sample $role account: $demoEmail\n";
            if (!getenv($passwordEnv)) echo "One-time generated password: $password\n";
        }
    }
    $pdo->commit();
    echo "Seed complete. Set CLINIC_ADMIN_PASSWORD before first use to provide a managed admin password.\n";
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    throw $e;
}

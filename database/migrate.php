<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

$config = require __DIR__ . '/../api/config.php';
$pdo = new PDO(
    sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $config['host'], $config['port'], $config['name']),
    $config['user'],
    $config['password'],
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false]
);

$columns = [
    'specializations' => [
        'department' => 'VARCHAR(100) NULL',
    ],
    'users' => [
        'is_active' => 'TINYINT(1) NOT NULL DEFAULT 1',
        'deactivated_at' => 'DATETIME NULL',
        'updated_at' => 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP',
        'profile_image' => 'VARCHAR(255) NULL',
    ],
    'doctor_profiles' => [
        'specialization_id' => 'CHAR(32) NULL',
        'license_number' => 'VARCHAR(100) NULL',
        'qualifications' => 'TEXT NULL',
        'bio' => 'TEXT NULL',
        'consultation_duration' => 'SMALLINT UNSIGNED NOT NULL DEFAULT 30',
        'is_active' => 'TINYINT(1) NOT NULL DEFAULT 1',
        'deactivated_at' => 'DATETIME NULL',
    ],
    'patient_profiles' => [
        'is_active' => 'TINYINT(1) NOT NULL DEFAULT 1',
        'deactivated_at' => 'DATETIME NULL',
    ],
    'appointments' => [
        'appointment_type' => "ENUM('in_person','video','phone') NOT NULL DEFAULT 'in_person'",
        'rejection_reason' => 'VARCHAR(255) NULL',
        'updated_at' => 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP',
    ],
    'ratings' => [
        'rated_by' => 'CHAR(32) NULL',
    ],
];

$passwordResetTable = <<<'SQL'
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    token_hash CHAR(64) PRIMARY KEY,
    user_id CHAR(32) NOT NULL,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_password_reset_user (user_id,expires_at)
) ENGINE=InnoDB
SQL;
$pdo->exec($passwordResetTable);
echo "Password reset token table ready\n";

$legacyColumns = $pdo->prepare(
    'SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME="users" AND COLUMN_NAME IN ("security_question","security_answer")'
);
$legacyColumns->execute();
foreach ($legacyColumns->fetchAll(PDO::FETCH_COLUMN) as $column) {
    $pdo->exec("ALTER TABLE users DROP COLUMN `$column`");
    echo "Removed legacy users.$column\n";
}

foreach ($columns as $table => $definitions) {
    foreach ($definitions as $column => $definition) {
        $check = $pdo->prepare(
            'SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?'
        );
        $check->execute([$table, $column]);
        if (!(int)$check->fetchColumn()) {
            $pdo->exec("ALTER TABLE `$table` ADD COLUMN `$column` $definition");
            echo "Added $table.$column\n";
        }
    }
}

$ratingRaterNullable = $pdo->query(
    "SELECT IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ratings' AND COLUMN_NAME='rated_by'"
)->fetchColumn();
if ($ratingRaterNullable !== false) {
    $pdo->exec('UPDATE ratings SET rated_by=patient_id WHERE rated_by IS NULL');
    if ($ratingRaterNullable === 'YES') {
        $pdo->exec('ALTER TABLE ratings MODIFY rated_by CHAR(32) NOT NULL');
        echo "Backfilled rating authors\n";
    }
}

$ratingIndexes = $pdo->query(
    "SELECT INDEX_NAME,GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS indexed_columns
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ratings' AND NON_UNIQUE=0
     GROUP BY INDEX_NAME"
)->fetchAll(PDO::FETCH_ASSOC);
$hasRatingAuthorUnique = false;
foreach ($ratingIndexes as $index) {
    if ($index['indexed_columns'] === 'appointment_id,rated_by') $hasRatingAuthorUnique = true;
}
if (!$hasRatingAuthorUnique) {
    $pdo->exec('ALTER TABLE ratings ADD UNIQUE KEY uq_rating_appointment_rater (appointment_id,rated_by)');
    echo "Added per-user rating uniqueness\n";
}
foreach ($ratingIndexes as $index) {
    if ($index['INDEX_NAME'] !== 'PRIMARY' && $index['indexed_columns'] === 'appointment_id') {
        $pdo->exec('ALTER TABLE ratings DROP INDEX `' . str_replace('`', '``', $index['INDEX_NAME']) . '`');
        echo "Allowed separate ratings per user\n";
    }
}

$ratingAuthorFk = $pdo->query(
    "SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
     WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='ratings' AND COLUMN_NAME='rated_by' AND REFERENCED_TABLE_NAME='users'"
)->fetchColumn();
if (!(int)$ratingAuthorFk) {
    $pdo->exec('ALTER TABLE ratings ADD CONSTRAINT fk_rating_author FOREIGN KEY (rated_by) REFERENCES users(id)');
    echo "Added rating author relation\n";
}

$statusType = $pdo->query(
    "SELECT COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='appointments' AND COLUMN_NAME='status'"
)->fetchColumn();
if ($statusType !== false
    && (!str_contains((string)$statusType, "'confirmed'")
        || !str_contains((string)$statusType, "'postponed'")
        || !str_contains((string)$statusType, "'overdue'"))) {
    $pdo->exec("ALTER TABLE appointments MODIFY status ENUM('pending','confirmed','rejected','approved','scheduled','completed','postponed','overdue','cancelled') NOT NULL DEFAULT 'pending'");
    echo "Extended appointment status values\n";
}

$fk = $pdo->query(
    "SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='doctor_profiles' AND COLUMN_NAME='specialization_id' AND REFERENCED_TABLE_NAME='specializations'"
)->fetchColumn();
if (!(int)$fk) {
    $pdo->exec('ALTER TABLE doctor_profiles ADD CONSTRAINT fk_doctor_specialization FOREIGN KEY (specialization_id) REFERENCES specializations(id) ON DELETE SET NULL');
    echo "Added doctor specialization relation\n";
}
echo "Database migration complete\n";

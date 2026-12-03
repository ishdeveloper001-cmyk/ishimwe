<?php
declare(strict_types=1);

return [
    'host' => getenv('CLINIC_DB_HOST') ?: '127.0.0.1',
    'port' => getenv('CLINIC_DB_PORT') ?: '3306',
    'name' => getenv('CLINIC_DB_NAME') ?: 'clinic_management',
    'user' => getenv('CLINIC_DB_USER') ?: 'root',
    'password' => getenv('CLINIC_DB_PASSWORD') ?: '1234',
    'mail_from' => getenv('CLINIC_MAIL_FROM') ?: 'ishdeveloper001@gmail.com',
    'mail_host' => getenv('CLINIC_MAIL_HOST') ?: 'smtp.gmail.com',
    'mail_port' => (int)(getenv('CLINIC_MAIL_PORT') ?: '587'),
    'mail_username' => getenv('CLINIC_MAIL_USERNAME') ?: 'ishdeveloper001@gmail.com',
    'mail_password' => getenv('CLINIC_MAIL_PASSWORD') ?: '',
    'mail_encryption' => getenv('CLINIC_MAIL_ENCRYPTION') ?: 'tls',
    'app_url' => rtrim(getenv('CLINIC_APP_URL') ?: 'http://localhost:5713', '/'),
];

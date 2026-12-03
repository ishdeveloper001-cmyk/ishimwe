<?php
declare(strict_types=1);

require_once __DIR__ . '/../vendor/autoload.php';

use PHPMailer\PHPMailer\Exception as MailException;
use PHPMailer\PHPMailer\PHPMailer;

function sendPasswordResetEmail(array $config, string $recipient, string $subject, string $message): void
{
    $from = trim((string)$config['mail_from']);
    $host = trim((string)$config['mail_host']);
    $username = trim((string)$config['mail_username']);
    $password = (string)$config['mail_password'];
    $encryption = strtolower(trim((string)$config['mail_encryption']));
    $port = (int)$config['mail_port'];

    if (!filter_var($from, FILTER_VALIDATE_EMAIL) || $host === '' || $username === ''
        || $password === '' || $port < 1 || $port > 65535
        || !in_array($encryption, ['tls', 'ssl'], true)) {
        throw new MailException('SMTP configuration is incomplete or invalid.');
    }

    $mailer = new PHPMailer(true);
    $mailer->isSMTP();
    $mailer->Host = $host;
    $mailer->Port = $port;
    $mailer->SMTPAuth = true;
    $mailer->Username = $username;
    $mailer->Password = $password;
    $mailer->SMTPSecure = $encryption === 'ssl'
        ? PHPMailer::ENCRYPTION_SMTPS
        : PHPMailer::ENCRYPTION_STARTTLS;
    $mailer->setFrom($from, 'Clinic account');
    $mailer->addAddress($recipient);
    $mailer->Subject = $subject;
    $mailer->Body = $message;
    $mailer->isHTML(false);
    $mailer->send();
}

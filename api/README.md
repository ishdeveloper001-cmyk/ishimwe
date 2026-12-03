# Password reset email

Reset links are sent through Gmail SMTP using PHPMailer. Install the PHP dependency from the repository root with `composer install`, then make these environment variables available to the PHP process:

```sh
CLINIC_MAIL_FROM=ishdeveloper001@gmail.com
CLINIC_MAIL_USERNAME=ishdeveloper001@gmail.com
CLINIC_MAIL_PASSWORD=<new Google app password>
CLINIC_APP_URL=https://your-clinic-domain.example
```

The SMTP defaults are `smtp.gmail.com`, port `587`, and STARTTLS. Override them with `CLINIC_MAIL_HOST`, `CLINIC_MAIL_PORT`, and `CLINIC_MAIL_ENCRYPTION` if needed. Keep the app password in the hosting provider's secret/environment settings, not in `.env`, source code, or version control. Revoke any app password that has been shared or exposed and generate a new one.

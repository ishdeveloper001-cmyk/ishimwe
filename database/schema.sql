CREATE DATABASE IF NOT EXISTS clinic_management CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE clinic_management;

CREATE TABLE IF NOT EXISTS users (
    id CHAR(32) PRIMARY KEY,
    role ENUM('admin','doctor','patient') NOT NULL,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    phone VARCHAR(40),
    date_of_birth DATE NULL,
    address VARCHAR(255) NULL,
    profile_image VARCHAR(255) NULL,
    password_hash VARCHAR(255) NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    deactivated_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_users_role_active (role,is_active)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS specializations (
    id CHAR(32) PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    department VARCHAR(100),
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS doctor_profiles (
    user_id CHAR(32) PRIMARY KEY,
    specialization VARCHAR(100) NOT NULL,
    specialization_id CHAR(32) NULL,
    experience SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    rating DECIMAL(3,2) NOT NULL DEFAULT 0,
    consultation_fee DECIMAL(10,2) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'available',
    education VARCHAR(255),
    work_history TEXT,
    profile_image MEDIUMTEXT,
    license_number VARCHAR(100),
    qualifications TEXT,
    bio TEXT,
    consultation_duration SMALLINT UNSIGNED NOT NULL DEFAULT 30,
    working_start TIME NOT NULL DEFAULT '09:00:00',
    working_end TIME NOT NULL DEFAULT '17:00:00',
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    deactivated_at DATETIME NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_doctor_specialization FOREIGN KEY (specialization_id) REFERENCES specializations(id) ON DELETE SET NULL,
    INDEX idx_doctor_specialization (specialization_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS doctor_availability (
    doctor_id CHAR(32) NOT NULL,
    weekday ENUM('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday') NOT NULL,
    PRIMARY KEY (doctor_id,weekday),
    FOREIGN KEY (doctor_id) REFERENCES doctor_profiles(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS date_availability (
    id CHAR(32) PRIMARY KEY,
    doctor_id CHAR(32) NOT NULL,
    available_date DATE NOT NULL,
    start_time TIME NULL,
    end_time TIME NULL,
    is_available TINYINT(1) NOT NULL DEFAULT 1,
    reason VARCHAR(255),
    FOREIGN KEY (doctor_id) REFERENCES doctor_profiles(user_id) ON DELETE CASCADE,
    UNIQUE KEY uq_doctor_available_date (doctor_id,available_date),
    INDEX idx_date_availability (available_date,doctor_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS schedule_blocks (
    id CHAR(32) PRIMARY KEY,
    doctor_id CHAR(32) NOT NULL,
    starts_at DATETIME NOT NULL,
    ends_at DATETIME NOT NULL,
    reason VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (doctor_id) REFERENCES doctor_profiles(user_id) ON DELETE CASCADE,
    INDEX idx_schedule_block_time (doctor_id,starts_at,ends_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS patient_profiles (
    user_id CHAR(32) PRIMARY KEY,
    date_of_birth DATE NULL,
    gender VARCHAR(20),
    address VARCHAR(255),
    emergency_contact VARCHAR(150),
    medical_history TEXT,
    registration_date DATE NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    deactivated_at DATETIME NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS appointments (
    id CHAR(32) PRIMARY KEY,
    patient_id CHAR(32) NOT NULL,
    doctor_id CHAR(32) NOT NULL,
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    duration SMALLINT UNSIGNED NOT NULL DEFAULT 30,
    appointment_type ENUM('in_person','video','phone') NOT NULL DEFAULT 'in_person',
    status ENUM('pending','confirmed','rejected','approved','scheduled','completed','postponed','overdue','cancelled') NOT NULL DEFAULT 'pending',
    reason VARCHAR(255) NOT NULL,
    notes TEXT,
    rejection_reason VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patient_profiles(user_id),
    FOREIGN KEY (doctor_id) REFERENCES doctor_profiles(user_id),
    INDEX idx_doctor_date (doctor_id,appointment_date),
    INDEX idx_patient_date (patient_id,appointment_date),
    INDEX idx_appointment_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS consultations (
    id CHAR(32) PRIMARY KEY,
    appointment_id CHAR(32) NOT NULL UNIQUE,
    patient_id CHAR(32) NOT NULL,
    doctor_id CHAR(32) NOT NULL,
    consultation_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    diagnosis TEXT,
    treatment TEXT,
    prescription TEXT,
    notes TEXT,
    follow_up_date DATE NULL,
    status ENUM('open','completed','cancelled') NOT NULL DEFAULT 'open',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
    FOREIGN KEY (patient_id) REFERENCES patient_profiles(user_id),
    FOREIGN KEY (doctor_id) REFERENCES doctor_profiles(user_id),
    INDEX idx_consultation_patient (patient_id,consultation_date),
    INDEX idx_consultation_doctor (doctor_id,consultation_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS medical_reports (
    id CHAR(32) PRIMARY KEY,
    appointment_id CHAR(32) NOT NULL UNIQUE,
    patient_id CHAR(32) NOT NULL,
    doctor_id CHAR(32) NOT NULL,
    examination_date DATE NOT NULL,
    findings TEXT NULL,
    diagnosis TEXT NULL,
    laboratory_results TEXT NULL,
    treatment TEXT NULL,
    prescription TEXT NULL,
    recommendations TEXT NULL,
    status ENUM('draft','pending_review','rejected','approved','published') NOT NULL DEFAULT 'draft',
    admin_feedback TEXT NULL,
    submitted_at DATETIME NULL,
    approved_by CHAR(32) NULL,
    approved_at DATETIME NULL,
    published_by CHAR(32) NULL,
    published_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (appointment_id) REFERENCES appointments(id),
    FOREIGN KEY (patient_id) REFERENCES patient_profiles(user_id),
    FOREIGN KEY (doctor_id) REFERENCES doctor_profiles(user_id),
    FOREIGN KEY (approved_by) REFERENCES users(id),
    FOREIGN KEY (published_by) REFERENCES users(id),
    INDEX idx_medical_reports_doctor_status (doctor_id,status),
    INDEX idx_medical_reports_patient_status (patient_id,status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS medical_report_revisions (
    id CHAR(32) PRIMARY KEY,
    report_id CHAR(32) NOT NULL,
    revision_number INT UNSIGNED NOT NULL,
    examination_date DATE NOT NULL,
    findings TEXT NULL,
    diagnosis TEXT NULL,
    laboratory_results TEXT NULL,
    treatment TEXT NULL,
    prescription TEXT NULL,
    recommendations TEXT NULL,
    saved_by CHAR(32) NOT NULL,
    saved_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_medical_report_revision (report_id,revision_number),
    FOREIGN KEY (report_id) REFERENCES medical_reports(id),
    FOREIGN KEY (saved_by) REFERENCES users(id),
    INDEX idx_medical_report_revisions_report (report_id,saved_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS medical_report_audit (
    id CHAR(32) PRIMARY KEY,
    report_id CHAR(32) NOT NULL,
    previous_status VARCHAR(24) NULL,
    new_status VARCHAR(24) NOT NULL,
    action VARCHAR(32) NOT NULL,
    performed_by CHAR(32) NOT NULL,
    performed_role ENUM('admin','doctor') NOT NULL,
    feedback TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (report_id) REFERENCES medical_reports(id),
    FOREIGN KEY (performed_by) REFERENCES users(id),
    INDEX idx_medical_report_audit_report (report_id,created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ratings (
    id CHAR(32) PRIMARY KEY,
    appointment_id CHAR(32) NOT NULL,
    patient_id CHAR(32) NOT NULL,
    doctor_id CHAR(32) NOT NULL,
    rated_by CHAR(32) NOT NULL,
    rating TINYINT UNSIGNED NOT NULL,
    feedback TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
    FOREIGN KEY (patient_id) REFERENCES patient_profiles(user_id),
    FOREIGN KEY (doctor_id) REFERENCES doctor_profiles(user_id),
    FOREIGN KEY (rated_by) REFERENCES users(id),
    UNIQUE KEY uq_rating_appointment_rater (appointment_id,rated_by),
    CHECK (rating BETWEEN 1 AND 5),
    INDEX idx_rating_doctor (doctor_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
    id CHAR(32) PRIMARY KEY,
    user_id CHAR(32) NOT NULL,
    type VARCHAR(50) NOT NULL DEFAULT 'general',
    title VARCHAR(180) NOT NULL,
    message TEXT NOT NULL,
    read_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_notification_user_read (user_id,read_at,created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    token_hash CHAR(64) PRIMARY KEY,
    user_id CHAR(32) NOT NULL,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_password_reset_user (user_id,expires_at)
) ENGINE=InnoDB;

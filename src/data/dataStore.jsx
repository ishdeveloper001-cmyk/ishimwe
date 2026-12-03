import { generateId } from '../utils/validation.jsx';

export const APPOINTMENT_STATUS_OPTIONS = ['pending', 'confirmed', 'rejected', 'approved', 'scheduled', 'completed', 'postponed', 'overdue', 'cancelled'];

const API_URL = import.meta.env.VITE_API_URL || '/api/index.php';

export const apiRequest = async (action, options = {}) => {
  const isMultipart = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = isMultipart
    ? options.headers
    : { 'Content-Type': 'application/json', ...options.headers };
  const response = await fetch(`${API_URL}?action=${action}`, {
    credentials: 'same-origin',
    ...options,
    headers,
  });
  const payload = await response.json();
  if (!response.ok) {
    const error = new Error(payload.error || 'API request failed');
    error.status = response.status;
    throw error;
  }
  return payload;
};

const requestBody = (data) => {
  const { profileImageFile, ...payload } = data;
  const hasFile = typeof File !== 'undefined' && profileImageFile instanceof File;
  if (!hasFile && !payload.removeProfileImage) return JSON.stringify(data);

  if (hasFile || payload.removeProfileImage) payload.profileImage = null;
  const formData = new FormData();
  formData.append('payload', JSON.stringify(payload));
  if (hasFile) formData.append('profileImage', profileImageFile);
  return formData;
};

class DataStore {
  constructor() {
    this.doctors = [];
    this.patients = [];
    this.appointments = [];
    this.specializations = [];
    this.consultations = [];
    this.ratings = [];
    this.notifications = [];
    this.scheduleBlocks = [];
    this.dateAvailability = [];
    this.admin = null;
    this.ready = this.hydrate();
  }

  async hydrate() {
    try {
      const data = await apiRequest('data');
      this.doctors = data.doctors || [];
      this.patients = data.patients || [];
      this.appointments = data.appointments || [];
      this.specializations = data.specializations || [];
      this.consultations = data.consultations || [];
      this.ratings = data.ratings || data.feedback || [];
      this.notifications = data.notifications || [];
      this.scheduleBlocks = data.scheduleBlocks || [];
      this.dateAvailability = data.dateAvailability || [];
      this.admin = data.admin || null;
      window.dispatchEvent(new CustomEvent('clinic-data-ready'));
    } catch (error) { console.error('Unable to load clinic data from the database:', error.message); }
  }

  async login(email, password) {
    const user = await apiRequest('login', { method: 'POST', body: JSON.stringify({ email, password }) });
    await this.hydrate();
    return user;
  }

  getCurrentUser = async () => {
    try {
      return await apiRequest('me');
    } catch (error) {
      if (error.status === 401) return null;
      throw error;
    }
  };

  async logout() {
    return apiRequest('logout', { method: 'POST', body: JSON.stringify({}) });
  }

  generateClinicEmail = (fullName, preferredEmail = '') => {
    const source = (preferredEmail || fullName || '').trim();
    if (source.includes('@')) return source.toLowerCase();
    const localPart = String(source)
      .toLowerCase()
      .replace(/@clinic\.com$/i, '')
      .replace(/\s+/g, '.')
      .replace(/[^a-z0-9._-]/g, '')
      .replace(/\.+/g, '.')
      .replace(/^\.|\.$/g, '') || 'doctor';

    let candidate = `${localPart}@clinic.com`;
    let counter = 1;
    const existingEmails = new Set(this.getAllUsers().map(user => user.email && user.email.toLowerCase()));

    while (existingEmails.has(candidate.toLowerCase())) {
      candidate = `${localPart}${counter}@clinic.com`;
      counter += 1;
    }

    return candidate;
  };

  // Doctor operations (password included)
  getDoctors = () => [...this.doctors];

  getDoctorById = (id) => this.doctors.find(d => d.id === id);

  addDoctor = async (doctor) => {
    const email = this.generateClinicEmail(doctor?.name || '', doctor?.email || '');
    const newDoctor = { 
      ...doctor,
      email,
      id: generateId(), 
      createdAt: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`,
      role: 'doctor', // Explicit role
    };
    await this.saveRecord('doctor', 'create', newDoctor);
    return newDoctor;
  };

  updateDoctor = async (id, updates) => {
    const index = this.doctors.findIndex(d => d.id === id);
    if (index !== -1) {
      const updatedDoctor = { ...this.doctors[index], ...updates };
      await this.saveRecord('doctor', 'update', updatedDoctor);
      return updatedDoctor;
    }
    return null;
  };

  deleteDoctor = (id) => {
    const index = this.doctors.findIndex(d => d.id === id);
    if (index !== -1) {
      this.doctors.splice(index, 1);
      apiRequest('delete', { method: 'POST', body: JSON.stringify({ entity: 'doctor', id }) }).then(() => this.hydrate()).catch(console.error);
      return true;
    }
    return false;
  };

  // Patient operations (password included)
  getPatients = () => [...this.patients];

  getPatientById = (id) => this.patients.find(p => p.id === id);

  addPatient = async (patient) => {
    const newPatient = { 
      ...patient,
      id: generateId(), 
      registrationDate: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`,
      role: 'patient', // Explicit role
    };
    await this.saveRecord('patient', 'create', newPatient);
    return newPatient;
  };

  updatePatient = async (id, updates) => {
    const index = this.patients.findIndex(p => p.id === id);
    if (index !== -1) {
      const updatedPatient = { ...this.patients[index], ...updates };
      await this.saveRecord('patient', 'update', updatedPatient);
      return updatedPatient;
    }
    return null;
  };

  deletePatient = (id) => {
    const index = this.patients.findIndex(p => p.id === id);
    if (index !== -1) {
      this.patients.splice(index, 1);
      apiRequest('delete', { method: 'POST', body: JSON.stringify({ entity: 'patient', id }) }).then(() => this.hydrate()).catch(console.error);
      return true;
    }
    return false;
  };

  // Admin operations
  getAdmin = () => ({ ...this.admin });

  updateAdmin = (updates) => {
    this.admin = { ...this.admin, ...updates };
    apiRequest('account', { method: 'POST', body: JSON.stringify({ id: this.admin.id, ...updates }) }).catch(console.error);
    return { ...this.admin };
  };

  updateAccount = async (updates) => {
    const result = await apiRequest('account', {
      method: 'POST',
      body: requestBody(updates),
    });
    await this.hydrate();
    if (result.user) window.dispatchEvent(new CustomEvent('clinic-user-updated', { detail: result.user }));
    return result;
  };

  // Get all users for auth (patients + doctors + admin)
  getAllUsers = () => {
    return [
      ...(this.admin ? [{ ...this.admin, role: 'admin' }] : []),
      ...this.doctors.map((doctor) => ({ ...doctor, role: 'doctor' })),
      ...this.patients.map((patient) => ({ ...patient, role: 'patient' }))
    ];
  };

  requestPasswordReset = (email) => apiRequest('request-password-reset', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });

  resetPassword = (token, password) => apiRequest('reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, password }),
  });

  // Appointment operations
  getAppointments = () => [...this.appointments];

  getAppointmentById = (id) => this.appointments.find(a => a.id === id);

  getAppointmentsByDoctor = (doctorId) => this.appointments.filter(a => a.doctorId === doctorId);

  getAppointmentsByPatient = (patientId) => this.appointments.filter(a => a.patientId === patientId);

  getAppointmentsForUser = (user) => {
    if (!user) return [];
    if (user.role === 'patient') return this.getAppointmentsByPatient(user.id);
    if (user.role === 'doctor') return this.getAppointmentsByDoctor(user.id);
    return [...this.appointments];
  };

  getAppointmentsByDate = (date) => this.appointments.filter(a => a.date === date);

  addAppointment = (appointment) => {
    const newAppointment = {
      ...appointment,
      id: generateId(),
      status: APPOINTMENT_STATUS_OPTIONS.includes(appointment?.status) ? appointment.status : 'pending',
      createdAt: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`
    };
    this.appointments.push(newAppointment);
    apiRequest('save', { method: 'POST', body: JSON.stringify({ entity: 'appointment', operation: 'create', ...newAppointment }) }).then(() => this.hydrate()).catch(console.error);
    return newAppointment;
  };

  updateAppointment = (id, updates) => {
    const index = this.appointments.findIndex(a => a.id === id);
    if (index !== -1) {
      this.appointments[index] = {
        ...this.appointments[index],
        ...updates,
        status: APPOINTMENT_STATUS_OPTIONS.includes(updates?.status) ? updates.status : this.appointments[index].status
      };
      apiRequest('save', { method: 'POST', body: JSON.stringify({ entity: 'appointment', operation: 'update', ...this.appointments[index] }) }).then(() => this.hydrate()).catch(console.error);
      return this.appointments[index];
    }
    return null;
  };

  approveAppointment = (id) => {
    return this.decideAppointment(id, 'approved');
  };

  decideAppointment = async (id, status, rejectionReason = '') => {
    const result = await apiRequest('save', {
      method: 'POST',
      body: JSON.stringify({
        entity: 'appointment',
        operation: 'update',
        id,
        status,
        ...(status === 'rejected' ? { rejectionReason } : {}),
      }),
    });
    await this.hydrate();
    return result;
  };

  deleteAppointment = (id) => {
    const index = this.appointments.findIndex(a => a.id === id);
    if (index !== -1) {
      this.appointments.splice(index, 1);
      apiRequest('delete', { method: 'POST', body: JSON.stringify({ entity: 'appointment', id }) }).then(() => this.hydrate()).catch(console.error);
      return true;
    }
    return false;
  };

  // Check for appointment conflicts
  hasConflict = (doctorId, date, time, duration, excludeId = null) => {
    const newStart = new Date(`${date}T${time}`);
    const newEnd = new Date(newStart.getTime() + duration * 60000);

    return this.appointments.some(appointment => {
      if (excludeId && appointment.id === excludeId) return false;
      if (appointment.doctorId !== doctorId) return false;
      if (appointment.date !== date) return false;

      const existingTime = String(appointment.time || '').slice(0, 5);
      const existingStart = new Date(`${appointment.date}T${existingTime}`);
      const existingEnd = new Date(existingStart.getTime() + appointment.duration * 60000);

      return newStart < existingEnd && newEnd > existingStart;
    });
  };

  getSpecializations = () => [...this.specializations];
  getConsultations = () => [...this.consultations];
  getRatings = () => [...this.ratings];
  getNotifications = () => [...this.notifications];
  getScheduleBlocks = () => [...this.scheduleBlocks];
  getDateAvailability = () => [...this.dateAvailability];

  saveRecord = async (entity, operation, record) => {
    const result = await apiRequest('save', {
      method: 'POST',
      body: requestBody({ entity, operation, ...record }),
    });
    await this.hydrate();
    return result;
  };

  deleteRecord = async (entity, id) => {
    const result = await apiRequest('delete', {
      method: 'POST',
      body: JSON.stringify({ entity, id }),
    });
    await this.hydrate();
    return result;
  };

  markNotificationRead = (id) => apiRequest('notification', {
    method: 'POST',
    body: JSON.stringify({ id }),
  }).then(() => this.hydrate());
}

// Create singleton instance
const dataStore = new DataStore();
export default dataStore;


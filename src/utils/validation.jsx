// Email validation regex pattern
export const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Phone validation regex pattern for Rwanda mobile numbers
export const phoneRegex = /^(?:\+250|250)?(?:7(?:8|9|2|3))[0-9]{7}$/;

// Image type validation
export const validImageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

// Maximum image size (5MB)
export const maxImageSize = 5 * 1024 * 1024;

// Validate email
export const validateEmail = (email) => {
  if (!email || email.trim() === '') {
    return { isValid: false, error: 'Email is required' };
  }
  if (!emailRegex.test(email)) {
    return { isValid: false, error: 'Please enter a valid email address' };
  }
  return { isValid: true, error: '' };
};

// Validate phone number
export const validatePhone = (phone) => {
  if (!phone || phone.trim() === '') {
    return { isValid: false, error: 'Phone number is required' };
  }

  const normalizedPhone = phone.trim().replace(/[\s().-]+/g, '');
  const internationalPhone = normalizedPhone.replace(/^0(7[28923][0-9]{7})$/, '$1');
  if (!phoneRegex.test(internationalPhone)) {
    return { isValid: false, error: 'Enter a valid Rwanda mobile number, e.g. 0781234567 or +250781234567' };
  }

  return { isValid: true, error: '' };
};

// Validate required field
export const validateRequired = (value, fieldName) => {
  if (!value || value.toString().trim() === '') {
    return { isValid: false, error: `${fieldName} is required` };
  }
  return { isValid: true, error: '' };
};

export const validatePassword = (password, confirmPassword) => {
  const value = String(password || '');
  if (value.length < 10 || value.length > 200
    || !/[a-z]/.test(value) || !/[A-Z]/.test(value)
    || !/[0-9]/.test(value) || !/[^A-Za-z0-9]/.test(value)) {
    return { isValid: false, error: 'Use 10–200 characters with uppercase, lowercase, a number, and a symbol.' };
  }
  if (confirmPassword !== undefined && value !== confirmPassword) {
    return { isValid: false, error: 'Passwords do not match.' };
  }
  return { isValid: true, error: '' };
};

export const validateName = (value, fieldName = 'Name', minLength = 2) => {
  const name = String(value || '').trim();
  if (!name) return { isValid: false, error: `${fieldName} is required` };
  if (name.length < minLength) return { isValid: false, error: `${fieldName} must contain at least ${minLength} characters` };
  if (name.length > 150) return { isValid: false, error: `${fieldName} cannot exceed 150 characters` };
  if (!/^[\p{L}][\p{L}\p{M} .'-]*$/u.test(name)) {
    return { isValid: false, error: 'Use letters, spaces, apostrophes, periods, or hyphens only' };
  }
  return { isValid: true, error: '' };
};

export const validateDate = (value, fieldName = 'Date', options = {}) => {
  if (!value) return { isValid: false, error: `${fieldName} is required` };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return { isValid: false, error: `Enter a valid ${fieldName.toLowerCase()}` };
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (
    Number.isNaN(date.getTime())
    || date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
  ) {
    return { isValid: false, error: `Enter a valid ${fieldName.toLowerCase()}` };
  }
  if (options.notPast) {
    const today = new Date();
    const todayString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    if (value < todayString) return { isValid: false, error: `${fieldName} cannot be in the past` };
  }
  if (options.notFuture) {
    const today = new Date();
    const todayString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    if (value > todayString) return { isValid: false, error: `${fieldName} cannot be in the future` };
  }
  return { isValid: true, error: '' };
};

export const getLocalDateString = (date = new Date()) => {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export const validateDateTime = (value, fieldName = 'Date and time', options = {}) => {
  if (!value) return { isValid: false, error: `${fieldName} is required` };
  const match = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return { isValid: false, error: `Enter a valid ${fieldName.toLowerCase()}` };
  const dateValidation = validateDate(match[1], 'Date');
  if (!dateValidation.isValid) return { isValid: false, error: `Enter a valid ${fieldName.toLowerCase()}` };
  const selected = new Date(`${match[1]}T${match[2]}:${match[3]}:00`);
  if (Number.isNaN(selected.getTime())) return { isValid: false, error: `Enter a valid ${fieldName.toLowerCase()}` };
  if (options.notPast && selected.getTime() < Date.now()) {
    return { isValid: false, error: `${fieldName} cannot be in the past` };
  }
  return { isValid: true, error: '' };
};

// Validate image type
export const validateImageType = (file) => {
  if (!file) {
    return { isValid: false, error: 'Please select an image' };
  }
  if (!validImageTypes.includes(file.type)) {
    return { isValid: false, error: 'Only JPEG, PNG, GIF, and WebP images are allowed' };
  }
  return { isValid: true, error: '' };
};

// Validate image size
export const validateImageSize = (file) => {
  if (!file) {
    return { isValid: false, error: 'Please select an image' };
  }
  if (file.size > maxImageSize) {
    return { isValid: false, error: 'Image size must be less than 5MB' };
  }
  return { isValid: true, error: '' };
};

// Validate image (type and size)
export const validateImage = (file) => {
  const typeValidation = validateImageType(file);
  if (!typeValidation.isValid) {
    return typeValidation;
  }
  const sizeValidation = validateImageSize(file);
  if (!sizeValidation.isValid) {
    return sizeValidation;
  }
  return { isValid: true, error: '' };
};

// Validate appointment time conflict
export const validateAppointmentConflict = (newAppointment, existingAppointments) => {
  const newStart = new Date(newAppointment.date + 'T' + newAppointment.time);
  const newEnd = new Date(newStart.getTime() + newAppointment.duration * 60000);

  for (const appointment of existingAppointments) {
    if (appointment.doctorId !== newAppointment.doctorId) continue;
    
    const existingStart = new Date(appointment.date + 'T' + appointment.time);
    const existingEnd = new Date(existingStart.getTime() + appointment.duration * 60000);

    // Check for overlap
    if (newStart < existingEnd && newEnd > existingStart) {
      return {
        isValid: false,
        error: `This time slot conflicts with an existing appointment at ${appointment.time}`
      };
    }
  }

  return { isValid: true, error: '' };
};

// Generate unique ID
export const generateId = () => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

// Format date
export const formatDate = (dateString) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

// Format time
export const formatTime = (timeString) => {
  const [hours, minutes] = timeString.split(':');
  const hour = parseInt(hours, 10);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;
  return `${hour12}:${minutes} ${ampm}`;
};

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Grid,
  MenuItem,
  Box,
  Divider,
  Typography,
  FormControl,
  InputLabel,
  Select,
  OutlinedInput,
  Checkbox,
  ListItemText,
  Alert,
  CircularProgress,
} from '@mui/material';
import dataStore from '../../data/dataStore.jsx';
import { validateEmail, validatePhone, validateRequired, validatePassword } from '../../utils/validation.jsx';
import ImageUpload from '../common/ImageUpload.jsx';

const availabilityOptions = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const normalizeTime = (value, fallback) => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(String(value || '').trim());
  return match ? `${match[1]}:${match[2]}` : fallback;
};

const statusOptions = [
  { value: 'available', label: 'Available' },
  { value: 'busy', label: 'Busy' },
  { value: 'offline', label: 'Offline' },
];

const DoctorForm = ({ open, onClose, onSave, doctor }) => {
  const isEdit = Boolean(doctor);
  const [formData, setFormData] = useState({
    name: '', email: '', phone: '', specialization: '', experience: '',
    rating: '', consultationFee: '', status: 'available', education: '',
    workHistory: '', profileImage: null, profileImageFile: null, removeProfileImage: false, availability: [], password: '', confirmPassword: '',
    workingHours: { start: '09:00', end: '17:00' },
  });
  const [errors, setErrors] = useState({});
  const [imageError, setImageError] = useState('');
  const [imagePreview, setImagePreview] = useState(null);
  const [specializations, setSpecializations] = useState([]);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setSpecializations(dataStore.getSpecializations().filter((item) => item.isActive !== false).map((item) => item.name));
    if (doctor) {
      setFormData({
        ...doctor,
        profileImage: doctor.profileImage || null,
        profileImageFile: null,
        removeProfileImage: false,
        password: '',
        confirmPassword: '',
        workingHours: {
          start: normalizeTime(doctor.workingHours?.start, '09:00'),
          end: normalizeTime(doctor.workingHours?.end, '17:00'),
        },
      });
      setImagePreview(doctor.profileImage || null);
    } else {
      resetForm();
    }
  }, [doctor, open]);

  const resetForm = () => {
    setFormData({
      name: '', email: '', phone: '', specialization: '', experience: '',
      rating: '', consultationFee: '', status: 'available', education: '',
      workHistory: '', profileImage: null, profileImageFile: null, removeProfileImage: false, availability: [], password: '', confirmPassword: '',
      workingHours: { start: '09:00', end: '17:00' },
    });
    setErrors({});
    setImageError('');
    setImagePreview(null);
    setSaveError('');
    setSaving(false);
  };

  const handleChange = (field) => (event) => {
    const value = event.target.value;
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const handleAvailabilityChange = (event) => {
    setFormData((prev) => ({ ...prev, availability: event.target.value }));
    if (errors.availability) setErrors((prev) => ({ ...prev, availability: '' }));
  };

  const handleWorkingHoursChange = (field) => (event) => {
    setFormData((prev) => ({
      ...prev, workingHours: { ...prev.workingHours, [field]: event.target.value },
    }));
    setErrors((prev) => ({
      ...prev,
      [field === 'start' ? 'workingStart' : 'workingEnd']: '',
    }));
  };

  const handleImageChange = (value, error) => {
    if (error) {
      setImageError(error);
    } else {
      setImageError('');
      if (value) {
        setFormData((prev) => ({ ...prev, profileImage: value.preview, profileImageFile: value.file, removeProfileImage: false }));
        setImagePreview(value.preview);
      } else {
        setFormData((prev) => ({ ...prev, profileImage: null, profileImageFile: null, removeProfileImage: Boolean(doctor?.profileImage) }));
        setImagePreview(null);
      }
    }
  };

  const validateForm = () => {
    const newErrors = {};
    const name = String(formData.name || '').trim();
    const email = String(formData.email || '').trim().toLowerCase();
    const education = String(formData.education || '').trim();

    if (!name) newErrors.name = 'Full name is required';
    else if (name.length < 3) newErrors.name = 'Full name must contain at least 3 characters';
    else if (name.length > 100) newErrors.name = 'Full name cannot exceed 100 characters';
    else if (!/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ .'-]*$/.test(name)) newErrors.name = 'Use letters, spaces, apostrophes, periods, or hyphens only';

    const emailValidation = validateEmail(email);
    if (!emailValidation.isValid) newErrors.email = emailValidation.error;
    else if (email.length > 190) newErrors.email = 'Email cannot exceed 190 characters';
    else if (dataStore.getAllUsers().some((existingUser) => existingUser.id !== doctor?.id && existingUser.email?.toLowerCase() === email)) newErrors.email = 'This email is already registered';
    const phoneValidation = validatePhone(formData.phone);
    if (!phoneValidation.isValid) newErrors.phone = phoneValidation.error;
    if (!specializations.includes(formData.specialization)) newErrors.specialization = 'Select a valid specialization';
    if (formData.experience === '' || formData.experience === null) newErrors.experience = 'Years of experience is required';
    else if (!/^\d+$/.test(String(formData.experience)) || Number(formData.experience) > 60) newErrors.experience = 'Enter a whole number from 0 to 60';
    if (formData.consultationFee === '' || formData.consultationFee === null) newErrors.consultationFee = 'Consultation fee is required';
    else if (!/^\d+(\.\d{1,2})?$/.test(String(formData.consultationFee)) || Number(formData.consultationFee) < 0 || Number(formData.consultationFee) > 1000000) newErrors.consultationFee = 'Enter a valid fee from 0 to 1,000,000 with up to 2 decimals';
    if (!education) newErrors.education = 'Education is required';
    else if (education.length < 2 || education.length > 255) newErrors.education = 'Education must contain 2–255 characters';
    if (String(formData.workHistory || '').length > 2000) newErrors.workHistory = 'Work history cannot exceed 2,000 characters';
    if (formData.rating !== '' && (!/^\d+(\.\d{1,2})?$/.test(String(formData.rating)) || Number(formData.rating) < 0 || Number(formData.rating) > 5)) newErrors.rating = 'Rating must be between 0 and 5';
    if (!statusOptions.some((option) => option.value === formData.status)) newErrors.status = 'Select a valid status';
    if (!Array.isArray(formData.availability) || formData.availability.length === 0) newErrors.availability = 'Select at least one available day';
    const start = formData.workingHours?.start;
    const end = formData.workingHours?.end;
    if (!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(start || '')) newErrors.workingStart = 'Enter a valid start time';
    if (!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(end || '')) newErrors.workingEnd = 'Enter a valid end time';
    if (!newErrors.workingStart && !newErrors.workingEnd && start >= end) newErrors.workingEnd = 'End time must be later than start time';
    if (!isEdit) {
      const passwordValidation = validatePassword(formData.password, formData.confirmPassword);
      if (!passwordValidation.isValid) {
        if (passwordValidation.error === 'Passwords do not match.') newErrors.confirmPassword = passwordValidation.error;
        else newErrors.password = passwordValidation.error;
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;
    setSaveError('');
    const doctorData = {
      ...formData,
      name: String(formData.name).trim(),
      education: String(formData.education).trim(),
      workHistory: String(formData.workHistory || '').trim(),
      email: String(formData.email).trim().toLowerCase(),
      experience: Number(formData.experience),
      rating: Number(formData.rating) || 0,
      consultationFee: Number(formData.consultationFee),
      workingHours: {
        start: normalizeTime(formData.workingHours?.start, '09:00'),
        end: normalizeTime(formData.workingHours?.end, '17:00'),
      },
    };
    setSaving(true);
    try {
      if (isEdit) await dataStore.updateDoctor(doctor.id, doctorData);
      else await dataStore.addDoctor(doctorData);
      onSave();
    } catch (error) {
      setSaveError(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 3, boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)' } }}>
      <DialogTitle sx={{ 
        pb: 2,
        background: 'linear-gradient(135deg, #6366f1 0%, #ec4899 100%)',
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        backgroundClip: 'text',
        fontWeight: 700,
      }}>
        {isEdit ? 'Edit Doctor' : 'Add New Doctor'}
      </DialogTitle>
      <DialogContent dividers>
        <Box sx={{ pt: 2 }}>
          {saveError && <Alert severity="error" sx={{ mb: 2 }}>{saveError}</Alert>}
          <Grid container spacing={3}>
            <Grid item xs={12}><Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2, color: 'primary.main' }}>Personal Information</Typography></Grid>
            <Grid item xs={12} md={6}>
              <TextField fullWidth label="Full Name" value={formData.name} onChange={handleChange('name')} error={Boolean(errors.name)} helperText={errors.name} required sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Email Address"
                value={formData.email}
                onChange={handleChange('email')}
                error={Boolean(errors.email)}
                helperText={errors.email || 'Use a complete email address, such as doctor@gmail.com'}
                required
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField fullWidth label="Phone Number" value={formData.phone} onChange={handleChange('phone')} error={Boolean(errors.phone)} helperText={errors.phone} required sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
            </Grid>
            {!isEdit && <>
              <Grid item xs={12}><Divider sx={{ my: 1 }} /><Typography variant="subtitle1" sx={{ fontWeight: 600, color: 'primary.main' }}>Account Password</Typography></Grid>
              <Grid item xs={12} md={6}><TextField fullWidth type="password" label="Password" value={formData.password} onChange={handleChange('password')} error={Boolean(errors.password)} helperText={errors.password} autoComplete="new-password" required /></Grid>
              <Grid item xs={12} md={6}><TextField fullWidth type="password" label="Confirm Password" value={formData.confirmPassword} onChange={handleChange('confirmPassword')} error={Boolean(errors.confirmPassword)} helperText={errors.confirmPassword} autoComplete="new-password" required /></Grid>
            </>}
            <Grid item xs={12} md={6}>
              <FormControl fullWidth error={Boolean(errors.specialization)}>
                <InputLabel>Specialization *</InputLabel>
                <Select value={formData.specialization} onChange={handleChange('specialization')} label="Specialization *" sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}>
                  {specializations.map((spec) => <MenuItem key={spec} value={spec}>{spec}</MenuItem>)}
                </Select>
                {errors.specialization && <Typography variant="caption" color="error" sx={{ mt: 0.5, ml: 1.5 }}>{errors.specialization}</Typography>}
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField fullWidth label="Years of Experience" type="number" value={formData.experience} onChange={handleChange('experience')} error={Boolean(errors.experience)} helperText={errors.experience} inputProps={{ min: 0 }} required sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField fullWidth label="Consultation Fee ($)" type="number" value={formData.consultationFee} onChange={handleChange('consultationFee')} error={Boolean(errors.consultationFee)} helperText={errors.consultationFee} inputProps={{ min: 0 }} required sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select value={formData.status} onChange={handleChange('status')} label="Status" error={Boolean(errors.status)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}>
                  {statusOptions.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
                </Select>
                {errors.status && <Typography variant="caption" color="error" sx={{ mt: 0.5, ml: 1.5 }}>{errors.status}</Typography>}
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField fullWidth label="Rating (0-5)" type="number" value={formData.rating} onChange={handleChange('rating')} error={Boolean(errors.rating)} helperText={errors.rating || 'Optional; enter a value from 0 to 5'} inputProps={{ min: 0, max: 5, step: 0.1 }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
            </Grid>
            <Grid item xs={12}><Divider sx={{ my: 2 }} /><Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2, color: 'primary.main' }}>Professional Information</Typography></Grid>
            <Grid item xs={12}>
              <TextField fullWidth label="Education" value={formData.education} onChange={handleChange('education')} error={Boolean(errors.education)} helperText={errors.education} required placeholder="e.g., Harvard Medical School - MD" sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth label="Work History" value={formData.workHistory} onChange={handleChange('workHistory')} error={Boolean(errors.workHistory)} helperText={errors.workHistory || `${String(formData.workHistory || '').length}/2000 characters`} multiline rows={3} placeholder="Describe previous work experience..." inputProps={{ maxLength: 2000 }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
            </Grid>
            <Grid item xs={12}><Divider sx={{ my: 2 }} /><Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2, color: 'primary.main' }}>Availability</Typography></Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Available Days</InputLabel>
                <Select multiple value={formData.availability} onChange={handleAvailabilityChange} input={<OutlinedInput label="Available Days" sx={{ borderRadius: 2 }} />} error={Boolean(errors.availability)} renderValue={(selected) => selected.join(', ')}>
                  {availabilityOptions.map((day) => <MenuItem key={day} value={day}><Checkbox checked={formData.availability.indexOf(day) > -1} /><ListItemText primary={day} /></MenuItem>)}
                </Select>
              </FormControl>
              {errors.availability && <Typography variant="caption" color="error" sx={{ mt: 0.5, ml: 1.5 }}>{errors.availability}</Typography>}
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField fullWidth label="Working Hours Start" type="time" value={formData.workingHours.start} onChange={handleWorkingHoursChange('start')} error={Boolean(errors.workingStart)} helperText={errors.workingStart} InputLabelProps={{ shrink: true }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField fullWidth label="Working Hours End" type="time" value={formData.workingHours.end} onChange={handleWorkingHoursChange('end')} error={Boolean(errors.workingEnd)} helperText={errors.workingEnd} InputLabelProps={{ shrink: true }} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
            </Grid>
            <Grid item xs={12}><Divider sx={{ my: 2 }} /><Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2, color: 'primary.main' }}>Profile Image</Typography><ImageUpload value={imagePreview} onChange={handleImageChange} error={imageError} aspectRatio={1} /></Grid>
          </Grid>
        </Box>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} disabled={saving} variant="outlined" color="inherit" sx={{ borderRadius: 2 }}>Cancel</Button>
        <Button onClick={handleSubmit} disabled={saving} variant="contained" sx={{ borderRadius: 2, background: 'linear-gradient(135deg, #6366f1 0%, #ec4899 100%)', '&:hover': { background: 'linear-gradient(135deg, #4f46e5 0%, #db2777 100%)' } }}>{saving ? <CircularProgress size={22} color="inherit" /> : `${isEdit ? 'Update' : 'Add'} Doctor`}</Button>
      </DialogActions>
    </Dialog>
  );
};

export default DoctorForm;

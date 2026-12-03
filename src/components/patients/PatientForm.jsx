import React, { useState, useEffect } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, Grid, Box, Divider, Typography, MenuItem, Alert, CircularProgress } from '@mui/material';
import dataStore from '../../data/dataStore.jsx';
import ProfilePhotoField from '../common/ProfilePhotoField.jsx';
import { validateEmail, validatePhone, validateRequired, validateName, validateDate, validatePassword, getLocalDateString } from '../../utils/validation.jsx';

const genderOptions = [{ value: 'Male', label: 'Male' }, { value: 'Female', label: 'Female' }, { value: 'Other', label: 'Other' }];

const PatientForm = ({ open, onClose, onSave, patient }) => {
  const isEdit = Boolean(patient);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    dateOfBirth: '',
    gender: '',
    address: '',
    emergencyContact: '',
    medicalHistory: '',
  });
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState('');
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [removeProfileImage, setRemoveProfileImage] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (patient) {
      setFormData({
        ...patient,
        dateOfBirth: patient.dateOfBirth || '',
        password: '',
        confirmPassword: '',
      });
      setProfilePhoto(null);
      setRemoveProfileImage(false);
      setPhotoError('');
      setSaveError('');
    }
    else resetForm();
  }, [patient, open]);

  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      dateOfBirth: '',
      gender: '',
      address: '',
      emergencyContact: '',
      medicalHistory: '',
    });
    setErrors({});
    setSaveError('');
    setProfilePhoto(null);
    setRemoveProfileImage(false);
    setPhotoError('');
    setSaving(false);
  };

  const handleChange = (field) => (event) => { setFormData((prev) => ({ ...prev, [field]: event.target.value })); if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' })); };
  const handleProfilePhotoChange = (photo, remove, error) => {
    setProfilePhoto(photo);
    setRemoveProfileImage(remove);
    setPhotoError(error);
  };

  const validateForm = () => {
    const newErrors = {};
    const nameValidation = validateName(formData.name, 'Name'); if (!nameValidation.isValid) newErrors.name = nameValidation.error;
    const emailValidation = validateEmail(formData.email); if (!emailValidation.isValid) newErrors.email = emailValidation.error;
    else if (dataStore.getAllUsers().some((user) => user.id !== patient?.id && user.email?.toLowerCase() === String(formData.email).trim().toLowerCase())) newErrors.email = 'This email is already registered';
    const phoneValidation = validatePhone(formData.phone); if (!phoneValidation.isValid) newErrors.phone = phoneValidation.error;
    const dobValidation = validateDate(formData.dateOfBirth, 'Date of Birth', { notFuture: true }); if (!dobValidation.isValid) newErrors.dateOfBirth = dobValidation.error;
    const genderValidation = validateRequired(formData.gender, 'Gender'); if (!genderValidation.isValid) newErrors.gender = genderValidation.error;
    const addressValidation = validateRequired(formData.address, 'Address'); if (!addressValidation.isValid) newErrors.address = addressValidation.error;
    else if (String(formData.address).length > 255) newErrors.address = 'Address cannot exceed 255 characters';
    const emergencyValidation = validateRequired(formData.emergencyContact, 'Emergency Contact'); if (!emergencyValidation.isValid) newErrors.emergencyContact = emergencyValidation.error;
    else if (String(formData.emergencyContact).length > 150) newErrors.emergencyContact = 'Emergency Contact cannot exceed 150 characters';
    if (String(formData.medicalHistory || '').length > 2000) newErrors.medicalHistory = 'Medical history cannot exceed 2,000 characters';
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
    setSaving(true);
    try {
      const payload = {
        ...formData,
        profileImageFile: profilePhoto?.file || null,
        removeProfileImage,
      };
      if (isEdit) await dataStore.updatePatient(patient.id, payload);
      else await dataStore.addPatient(payload);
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
        {isEdit ? 'Edit Patient' : 'Add New Patient'}
      </DialogTitle>
      <DialogContent dividers>
        <Box sx={{ pt: 2 }}>
          {saveError && <Alert severity="error" sx={{ mb: 2 }}>{saveError}</Alert>}
          <Grid container spacing={3}>
            <Grid item xs={12}><Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2, color: 'primary.main' }}>Personal Information</Typography></Grid>
            <Grid item xs={12} md={6}><TextField fullWidth label="Full Name" value={formData.name} onChange={handleChange('name')} error={Boolean(errors.name)} helperText={errors.name} required sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} /></Grid>
            <Grid item xs={12} md={6}><TextField fullWidth label="Email Address" type="email" value={formData.email} onChange={handleChange('email')} error={Boolean(errors.email)} helperText={errors.email} required sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} /></Grid>
            <Grid item xs={12} md={6}><TextField fullWidth label="Phone Number" value={formData.phone} onChange={handleChange('phone')} error={Boolean(errors.phone)} helperText={errors.phone} required sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} /></Grid>
            <Grid item xs={12} md={6}><TextField fullWidth label="Date of Birth" type="date" value={formData.dateOfBirth} onChange={handleChange('dateOfBirth')} error={Boolean(errors.dateOfBirth)} helperText={errors.dateOfBirth} InputLabelProps={{ shrink: true }} inputProps={{ max: getLocalDateString() }} required sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} /></Grid>
            <Grid item xs={12} md={6}><TextField fullWidth select label="Gender" value={formData.gender} onChange={handleChange('gender')} error={Boolean(errors.gender)} helperText={errors.gender} required sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}>{genderOptions.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}</TextField></Grid>
            <Grid item xs={12}><ProfilePhotoField value={profilePhoto?.preview || (removeProfileImage ? null : patient?.profileImage)} name={formData.name} onChange={handleProfilePhotoChange} error={photoError} /></Grid>
            {!isEdit && (
              <>
                <Grid item xs={12}><Divider sx={{ my: 2 }} /><Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2, color: 'primary.main' }}>Login Credentials</Typography></Grid>
                <Grid item xs={12} md={6}><TextField fullWidth type="password" label="Password" value={formData.password} onChange={handleChange('password')} error={Boolean(errors.password)} helperText={errors.password} required autoComplete="new-password" /></Grid>
                <Grid item xs={12} md={6}><TextField fullWidth type="password" label="Confirm Password" value={formData.confirmPassword} onChange={handleChange('confirmPassword')} error={Boolean(errors.confirmPassword)} helperText={errors.confirmPassword} required autoComplete="new-password" /></Grid>
              </>
            )}
            <Grid item xs={12}><Divider sx={{ my: 2 }} /><Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2, color: 'primary.main' }}>Address & Contact</Typography></Grid>
            <Grid item xs={12}><TextField fullWidth label="Address" value={formData.address} onChange={handleChange('address')} error={Boolean(errors.address)} helperText={errors.address} required placeholder="Street, City, State, ZIP" sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} /></Grid>
            <Grid item xs={12}><TextField fullWidth label="Emergency Contact" value={formData.emergencyContact} onChange={handleChange('emergencyContact')} error={Boolean(errors.emergencyContact)} helperText={errors.emergencyContact} required placeholder="Name - Phone Number" sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} /></Grid>
            <Grid item xs={12}><Divider sx={{ my: 2 }} /><Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2, color: 'primary.main' }}>Medical Information</Typography></Grid>
            <Grid item xs={12}><TextField fullWidth label="Medical History" value={formData.medicalHistory} onChange={handleChange('medicalHistory')} error={Boolean(errors.medicalHistory)} helperText={errors.medicalHistory || `${String(formData.medicalHistory || '').length}/2000 characters`} multiline rows={3} inputProps={{ maxLength: 2000 }} placeholder="Known allergies, chronic conditions, current medications..." sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} /></Grid>
          </Grid>
        </Box>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}><Button onClick={onClose} disabled={saving} variant="outlined" color="inherit" sx={{ borderRadius: 2 }}>Cancel</Button><Button onClick={handleSubmit} disabled={saving} variant="contained" sx={{ borderRadius: 2, background: 'linear-gradient(135deg, #6366f1 0%, #ec4899 100%)', '&:hover': { background: 'linear-gradient(135deg, #4f46e5 0%, #db2777 100%)' } }}>{saving ? <CircularProgress size={22} color="inherit" /> : `${isEdit ? 'Update' : 'Add'} Patient`}</Button></DialogActions>
    </Dialog>
  );
};

export default PatientForm;

import React, { useEffect, useState } from 'react';
import {
  Box,
  Container,
  Paper,
  Typography,
  Grid,
  Card,
  CardContent,
  TextField,
  Button,
  Divider,
  Chip,
  Alert,
  CircularProgress,
} from '@mui/material';
import {
  Person,
  Email,
  Phone,
  CalendarToday,
  LocationOn,
  Edit,
  Save,
  Cancel,
} from '@mui/icons-material';
import dataStore from '../../data/dataStore.jsx';
import { validateName, validateEmail, validatePhone, validateDate, getLocalDateString } from '../../utils/validation.jsx';
import UserAvatar from '../common/UserAvatar.jsx';
import ProfilePhotoField from '../common/ProfilePhotoField.jsx';

const Profile = ({ user }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [removeProfileImage, setRemoveProfileImage] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    address: user?.address || '',
    dateOfBirth: user?.dateOfBirth || '',
  });

  useEffect(() => {
    setFormData({
      name: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
      address: user?.address || '',
      dateOfBirth: user?.dateOfBirth || '',
    });
  }, [user]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    if (errors[e.target.name]) setErrors((prev) => ({ ...prev, [e.target.name]: '' }));
  };

  const handleSave = async () => {
    const nextErrors = {};
    const nameValidation = validateName(formData.name, 'Full Name');
    if (!nameValidation.isValid) nextErrors.name = nameValidation.error;
    const emailValidation = validateEmail(formData.email);
    if (!emailValidation.isValid) nextErrors.email = emailValidation.error;
    else if (dataStore.getAllUsers().some((existing) => existing.id !== user.id && existing.email?.toLowerCase() === String(formData.email).trim().toLowerCase())) nextErrors.email = 'This email is already registered';
    if (formData.phone) {
      const phoneValidation = validatePhone(formData.phone);
      if (!phoneValidation.isValid) nextErrors.phone = phoneValidation.error;
    }
    if (formData.dateOfBirth) {
      const dobValidation = validateDate(formData.dateOfBirth, 'Date of Birth', { notFuture: true });
      if (!dobValidation.isValid) nextErrors.dateOfBirth = dobValidation.error;
    }
    if (String(formData.address || '').length > 255) nextErrors.address = 'Address cannot exceed 255 characters';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setSaveError('');
    setSaveSuccess('');
    setSaving(true);
    try {
      await dataStore.updateAccount({
        id: user.id,
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim(),
        dateOfBirth: formData.dateOfBirth,
        address: formData.address.trim(),
        profileImageFile: profilePhoto?.file || null,
        removeProfileImage,
      });
      setIsEditing(false);
      setProfilePhoto(null);
      setRemoveProfileImage(false);
      setSaveSuccess('Your profile was updated successfully.');
    } catch (error) {
      setSaveError(error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setFormData({
      name: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
      address: user?.address || '',
      dateOfBirth: user?.dateOfBirth || '',
    });
    setProfilePhoto(null);
    setRemoveProfileImage(false);
    setPhotoError('');
    setSaveError('');
    setSaveSuccess('');
    setIsEditing(false);
  };

  const handleProfilePhotoChange = (photo, remove, error) => {
    setProfilePhoto(photo);
    setRemoveProfileImage(remove);
    setPhotoError(error);
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box sx={{ mb: 4 }}>
        <Typography
          variant="h4"
          sx={{
            fontWeight: 700,
            background: 'linear-gradient(135deg, #6366f1 0%, #ec4899 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
          }}
        >
          My Profile
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          View and manage your personal information
        </Typography>
      </Box>

      <Grid container spacing={3}>
        <Grid item xs={12} md={4}>
          <Paper
            elevation={0}
            sx={{
              p: 3,
              borderRadius: 3,
              boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
              textAlign: 'center',
            }}
          >
            {isEditing ? (
              <ProfilePhotoField
                value={profilePhoto?.preview || (removeProfileImage ? null : user?.profileImage)}
                name={user?.name}
                onChange={handleProfilePhotoChange}
                error={photoError}
              />
            ) : (
              <UserAvatar
                name={user?.name}
                profileImage={user?.profileImage}
                size={120}
                sx={{ mb: 2, fontSize: '3rem', boxShadow: '0 4px 16px rgba(99, 102, 241, 0.4)' }}
              />
            )}
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 0.5 }}>
              {user?.name || 'User Name'}
            </Typography>
            <Chip
              label={user?.role?.charAt(0).toUpperCase() + user?.role?.slice(1) || 'User'}
              size="small"
              sx={{
                background: 'linear-gradient(135deg, #6366f1 0%, #ec4899 100%)',
                color: 'white',
                fontWeight: 600,
              }}
            />
            <Box sx={{ mt: 3, textAlign: 'left' }}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Email fontSize="small" />
                  {user?.email || 'No email'}
                </Box>
              </Typography>
              <Typography variant="body2" color="text.secondary">
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CalendarToday fontSize="small" />
                  Member since {new Date().getFullYear()}
                </Box>
              </Typography>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={8}>
          <Paper
            elevation={0}
            sx={{
              p: 3,
              borderRadius: 3,
              boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                Personal Information
              </Typography>
              {!isEditing ? (
                <Button
                  variant="outlined"
                  startIcon={<Edit />}
                  onClick={() => setIsEditing(true)}
                  sx={{
                    borderRadius: 2,
                    fontWeight: 600,
                    px: 2,
                  }}
                >
                  Edit Profile
                </Button>
              ) : (
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button
                    variant="outlined"
                    startIcon={<Cancel />}
                    onClick={handleCancel}
                    disabled={saving}
                    sx={{
                      borderRadius: 2,
                      fontWeight: 600,
                      px: 2,
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="contained"
                    startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <Save />}
                    onClick={handleSave}
                    disabled={saving}
                    sx={{
                      borderRadius: 2,
                      fontWeight: 600,
                      px: 2,
                      background: 'linear-gradient(135deg, #6366f1 0%, #ec4899 100%)',
                      '&:hover': {
                        background: 'linear-gradient(135deg, #4f46e5 0%, #db2777 100%)',
                      },
                    }}
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </Button>
                </Box>
              )}
            </Box>

            <Divider sx={{ mb: 3 }} />
            {saveError && <Alert severity="error" sx={{ mb: 2 }}>{saveError}</Alert>}
            {saveSuccess && <Alert severity="success" sx={{ mb: 2 }}>{saveSuccess}</Alert>}

            <Grid container spacing={3}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Full Name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  disabled={!isEditing}
                  error={Boolean(errors.name)}
                  helperText={errors.name}
                  required
                  InputProps={{
                    startAdornment: <Person sx={{ mr: 1, color: 'text.secondary' }} />,
                  }}
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 2,
                    },
                  }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Email Address"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  disabled={!isEditing}
                  error={Boolean(errors.email)}
                  helperText={errors.email}
                  required
                  InputProps={{
                    startAdornment: <Email sx={{ mr: 1, color: 'text.secondary' }} />,
                  }}
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 2,
                    },
                  }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Phone Number"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  disabled={!isEditing}
                  error={Boolean(errors.phone)}
                  helperText={errors.phone}
                  InputProps={{
                    startAdornment: <Phone sx={{ mr: 1, color: 'text.secondary' }} />,
                  }}
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 2,
                    },
                  }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Date of Birth"
                  name="dateOfBirth"
                  type="date"
                  value={formData.dateOfBirth}
                  onChange={handleChange}
                  disabled={!isEditing}
                  error={Boolean(errors.dateOfBirth)}
                  helperText={errors.dateOfBirth}
                  inputProps={{ max: getLocalDateString() }}
                  InputLabelProps={{
                    shrink: true,
                  }}
                  InputProps={{
                    startAdornment: <CalendarToday sx={{ mr: 1, color: 'text.secondary' }} />,
                  }}
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 2,
                    },
                  }}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Address"
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  disabled={!isEditing}
                  multiline
                  rows={3}
                  error={Boolean(errors.address)}
                  helperText={errors.address || `${String(formData.address || '').length}/255 characters`}
                  inputProps={{ maxLength: 255 }}
                  InputProps={{
                    startAdornment: <LocationOn sx={{ mr: 1, color: 'text.secondary', mt: 1 }} />,
                  }}
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 2,
                    },
                  }}
                />
              </Grid>
            </Grid>
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
};

export default Profile;

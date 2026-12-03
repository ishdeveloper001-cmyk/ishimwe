import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  InputAdornment,
  Paper,
  TextField,
  Typography,
} from '@mui/material';
import { LocalHospital, Visibility, VisibilityOff } from '@mui/icons-material';
import dataStore from '../../data/dataStore.jsx';
import PatientForm from '../patients/PatientForm.jsx';
import { validateEmail, validatePassword } from '../../utils/validation.jsx';

const gradient = 'linear-gradient(135deg, #6366f1 0%, #ec4899 100%)';

const inputStyles = {
  '& .MuiOutlinedInput-root': {
    height: 56,
    borderRadius: '14px',
    color: '#f8fafc',
    backgroundColor: '#1e293b',
    '& fieldset': { borderColor: '#334155' },
    '&:hover fieldset': { borderColor: '#64748b' },
    '&.Mui-focused fieldset': { borderColor: '#818cf8', borderWidth: '2px' },
  },
  '& .MuiInputLabel-root': { color: '#94a3b8' },
  '& .MuiInputLabel-root.Mui-focused': { color: '#a5b4fc' },
  '& .MuiFormHelperText-root': { marginLeft: '4px', color: '#fda4af' },
};

const primaryButtonStyles = {
  height: 54,
  borderRadius: '999px',
  textTransform: 'none',
  fontSize: '1rem',
  fontWeight: 750,
  background: gradient,
  boxShadow: '0 10px 24px rgba(99, 102, 241, 0.28)',
  transition: 'transform 160ms ease, box-shadow 160ms ease, filter 160ms ease',
  '&:hover': {
    background: 'linear-gradient(135deg, #5558df 0%, #db2777 100%)',
    boxShadow: '0 13px 28px rgba(99, 102, 241, 0.38)',
    transform: 'translateY(-1px)',
  },
  '&:active': { transform: 'translateY(1px)', filter: 'brightness(0.96)' },
  '&.Mui-disabled': { color: '#cbd5e1', background: '#475569', boxShadow: 'none' },
};

const Login = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.search).get('reset_token') || '');
  const [resetLinkMode, setResetLinkMode] = useState(() => Boolean(new URLSearchParams(window.location.search).get('reset_token')));
  const [registerOpen, setRegisterOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const pageTitle = resetLinkMode ? 'Reset password' : showForgotPassword ? 'Forgot password?' : 'Welcome back';
  const pageSubtitle = resetLinkMode
    ? 'Choose a new password to secure your account.'
    : showForgotPassword
      ? 'Enter your email and we’ll send you a reset link.'
      : 'Sign in to continue to your clinic account.';

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    const emailValidation = validateEmail(email);
    if (!emailValidation.isValid) nextErrors.email = emailValidation.error;
    if (!password) nextErrors.password = 'Password is required';

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setError('Please correct the highlighted fields.');
      setSuccess('');
      return;
    }

    setLoading(true);
    try {
      const user = await dataStore.login(email.trim(), password);
      setError('');
      setSuccess('');
      onLogin(user);
    } catch (loginError) {
      setError(loginError.message || 'Invalid email or password.');
      setSuccess('');
    } finally {
      setLoading(false);
    }
  };

  const resetForgotPasswordState = () => {
    setShowForgotPassword(false);
    setResetEmail('');
    setFieldErrors({});
    setError('');
  };

  const handleForgotPasswordSubmit = async (event) => {
    event.preventDefault();
    const emailValidation = validateEmail(resetEmail);
    if (!emailValidation.isValid) {
      setFieldErrors({ resetEmail: emailValidation.error });
      setError(emailValidation.error);
      setSuccess('');
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const result = await dataStore.requestPasswordReset(resetEmail.trim());
      setError('');
      setSuccess(result.message);
    } catch (requestError) {
      setError(requestError.message);
      setSuccess('');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (event) => {
    event.preventDefault();
    const passwordValidation = validatePassword(newPassword, confirmPassword);
    if (!passwordValidation.isValid) {
      setFieldErrors({ newPassword: passwordValidation.error });
      setError(passwordValidation.error);
      setSuccess('');
      return;
    }

    setLoading(true);
    try {
      await dataStore.resetPassword(resetToken, newPassword);
      setError('');
      setSuccess('Password reset successful. Please sign in with your new password.');
      setResetLinkMode(false);
      setResetToken('');
      setNewPassword('');
      setConfirmPassword('');
      window.history.replaceState({}, '', window.location.pathname);
    } catch (resetError) {
      setError(resetError.message);
      setSuccess('');
    } finally {
      setLoading(false);
    }
  };

  const passwordAdornment = (visible, toggle) => (
    <InputAdornment position="end">
      <IconButton
        aria-label={visible ? 'Hide password' : 'Show password'}
        onClick={toggle}
        onMouseDown={(event) => event.preventDefault()}
        edge="end"
        sx={{ color: '#94a3b8' }}
      >
        {visible ? <VisibilityOff /> : <Visibility />}
      </IconButton>
    </InputAdornment>
  );

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflowX: 'hidden',
        px: { xs: 2, sm: 3 },
        py: { xs: 2.5, sm: 4 },
        background:
          'radial-gradient(circle at 12% 18%, rgba(99, 102, 241, 0.11), transparent 29%), radial-gradient(circle at 88% 82%, rgba(236, 72, 153, 0.10), transparent 27%), #f5f7fb',
      }}
    >
      <Paper
        elevation={0}
        sx={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          maxWidth: 460,
          p: { xs: 3, sm: 4.25 },
          borderRadius: { xs: '28px', sm: '32px' },
          bgcolor: '#111827',
          color: '#f8fafc',
          border: '1px solid rgba(148, 163, 184, 0.12)',
          boxShadow: '0 28px 70px rgba(15, 23, 42, 0.24)',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1.25 }}>
          <Box
            aria-hidden="true"
            sx={{
              width: { xs: 54, sm: 58 },
              height: { xs: 54, sm: 58 },
              flexShrink: 0,
              display: 'grid',
              placeItems: 'center',
              borderRadius: '50%',
              color: '#fff',
              background: gradient,
              boxShadow: '0 10px 24px rgba(99, 102, 241, 0.32)',
            }}
          >
            <LocalHospital sx={{ fontSize: { xs: 28, sm: 32 } }} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography
              component="p"
              sx={{
                color: '#a5b4fc',
                fontSize: '0.78rem',
                fontWeight: 800,
                letterSpacing: '0.16em',
                lineHeight: 1.2,
                mb: 0.6,
              }}
            >
              ISHIMWE CLINIC
            </Typography>
            <Typography
              component="h1"
              sx={{
                m: 0,
                fontSize: { xs: '1.65rem', sm: '1.9rem' },
                lineHeight: 1.15,
                fontWeight: 800,
                color: '#f8fafc',
              }}
            >
              {pageTitle}
            </Typography>
          </Box>
        </Box>

        <Typography sx={{ mb: 3, color: '#94a3b8', fontSize: '0.94rem', lineHeight: 1.55 }}>
          {pageSubtitle}
        </Typography>

        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: '12px' }}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: 2, borderRadius: '12px' }}>{success}</Alert>}

        {resetLinkMode ? (
          <Box component="form" onSubmit={handleResetPasswordSubmit} noValidate>
            <TextField
              fullWidth
              required
              label="New Password"
              placeholder="Enter a strong password"
              type={showNewPassword ? 'text' : 'password'}
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value);
                setFieldErrors((previous) => ({ ...previous, newPassword: '' }));
              }}
              error={Boolean(fieldErrors.newPassword)}
              helperText={fieldErrors.newPassword}
              autoComplete="new-password"
              sx={{ ...inputStyles, mb: 2 }}
              InputProps={{
                endAdornment: passwordAdornment(showNewPassword, () => setShowNewPassword((value) => !value)),
              }}
            />
            <TextField
              fullWidth
              required
              label="Confirm New Password"
              placeholder="Re-enter your password"
              type={showNewPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              sx={{ ...inputStyles, mb: 2.5 }}
            />
            <Button type="submit" fullWidth variant="contained" disabled={loading} sx={primaryButtonStyles}>
              {loading ? <CircularProgress size={22} color="inherit" /> : 'Reset Password'}
            </Button>
            <Button
              type="button"
              fullWidth
              onClick={() => {
                setResetLinkMode(false);
                setResetToken('');
                window.history.replaceState({}, '', window.location.pathname);
              }}
              sx={{ mt: 1.5, color: '#c7d2fe', textTransform: 'none' }}
            >
              Back to Sign In
            </Button>
          </Box>
        ) : showForgotPassword ? (
          <Box component="form" onSubmit={handleForgotPasswordSubmit} noValidate>
            <TextField
              fullWidth
              required
              label="Email Address"
              placeholder="name@clinic.com"
              type="email"
              value={resetEmail}
              onChange={(event) => {
                setResetEmail(event.target.value);
                setFieldErrors((previous) => ({ ...previous, resetEmail: '' }));
              }}
              error={Boolean(fieldErrors.resetEmail)}
              helperText={fieldErrors.resetEmail}
              autoComplete="email"
              sx={{ ...inputStyles, mb: 2.5 }}
            />
            <Button type="submit" fullWidth variant="contained" disabled={loading} sx={primaryButtonStyles}>
              {loading ? <CircularProgress size={22} color="inherit" /> : 'Send Reset Link'}
            </Button>
            <Button
              type="button"
              fullWidth
              onClick={resetForgotPasswordState}
              sx={{ mt: 1.5, color: '#c7d2fe', textTransform: 'none' }}
            >
              Back to Sign In
            </Button>
          </Box>
        ) : (
          <Box component="form" onSubmit={handleSubmit} noValidate>
            <TextField
              fullWidth
              required
              label="Email Address"
              placeholder="name@clinic.com"
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setFieldErrors((previous) => ({ ...previous, email: '' }));
              }}
              error={Boolean(fieldErrors.email)}
              helperText={fieldErrors.email}
              autoComplete="email"
              sx={{ ...inputStyles, mb: 2 }}
            />
            <TextField
              fullWidth
              required
              label="Password"
              placeholder="Enter your password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setFieldErrors((previous) => ({ ...previous, password: '' }));
              }}
              error={Boolean(fieldErrors.password)}
              helperText={fieldErrors.password}
              autoComplete="current-password"
              sx={{ ...inputStyles, mb: 2.5 }}
              InputProps={{
                endAdornment: passwordAdornment(showPassword, () => setShowPassword((value) => !value)),
              }}
            />
            <Button type="submit" fullWidth variant="contained" disabled={loading} sx={primaryButtonStyles}>
              {loading ? <CircularProgress size={22} color="inherit" /> : 'Sign In'}
            </Button>
            <Button
              type="button"
              fullWidth
              onClick={() => {
                setShowForgotPassword(true);
                setError('');
                setSuccess('');
                setResetEmail(email);
                setFieldErrors({});
              }}
              sx={{ mt: 1.25, color: '#a5b4fc', textTransform: 'none', fontWeight: 700 }}
            >
              Forgot Password?
            </Button>
            <Button
              type="button"
              fullWidth
              variant="outlined"
              onClick={() => setRegisterOpen(true)}
              sx={{
                mt: 1,
                height: 54,
                borderRadius: '999px',
                borderColor: 'rgba(129, 140, 248, 0.72)',
                color: '#c7d2fe',
                textTransform: 'none',
                fontSize: '1rem',
                fontWeight: 750,
                '&:hover': {
                  borderColor: '#a5b4fc',
                  backgroundColor: 'rgba(99, 102, 241, 0.10)',
                },
              }}
            >
              Create Account
            </Button>
          </Box>
        )}

        <PatientForm
          open={registerOpen}
          onClose={() => setRegisterOpen(false)}
          onSave={() => {
            setRegisterOpen(false);
            setSuccess('Account created successfully. Please sign in with your new account.');
            setError('');
          }}
          patient={null}
        />
      </Paper>
    </Box>
  );
};

export default Login;

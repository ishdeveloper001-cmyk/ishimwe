import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Rating,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import dataStore from '../../data/dataStore.jsx';

export default function AppointmentRatingDialog({ appointment, onClose, onSubmitted }) {
  const [rating, setRating] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setRating(null);
    setFeedback('');
    setError('');
    setSubmitting(false);
  }, [appointment?.id]);

  const submit = async () => {
    setError('');
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      setError('Please select a rating from 1 to 5 stars.');
      return;
    }
    if (feedback.length > 2000) {
      setError('Feedback cannot exceed 2,000 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await dataStore.saveRecord('rating', 'create', {
        appointmentId: appointment.id,
        rating,
        feedback,
      });
      await onSubmitted();
    } catch (submitError) {
      setError(submitError.message || 'Unable to save your rating.');
    } finally {
      setSubmitting(false);
    }
  };

  const doctorName = appointment
    ? dataStore.getDoctorById(appointment.doctorId)?.name || 'your doctor'
    : 'your doctor';

  return (
    <Dialog open={Boolean(appointment)} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Rate your doctor</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Typography>
            Rate {doctorName} for your appointment on {appointment?.date} at {String(appointment?.time || '').slice(0, 5)}.
          </Typography>
          {error && <Alert severity="error">{error}</Alert>}
          <div>
            <Typography mb={1}>Rating *</Typography>
            <Rating value={rating} onChange={(_, value) => setRating(value)} />
          </div>
          <TextField
            label="Written feedback (optional)"
            multiline
            minRows={3}
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            helperText={`${feedback.length}/2000 characters`}
            inputProps={{ maxLength: 2000 }}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={submitting}>Cancel</Button>
        <Button
          variant="contained"
          onClick={submit}
          disabled={submitting || !Number.isInteger(rating) || rating < 1 || rating > 5 || feedback.length > 2000}
        >
          {submitting ? 'Submitting…' : 'Submit rating'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

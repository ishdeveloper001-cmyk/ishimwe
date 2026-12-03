import React, { useEffect, useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Stack, Typography, Paper, Rating, Alert } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import dataStore from '../../data/dataStore.jsx';

export default function RatingPage({ user }) {
  const [, setDataRevision] = useState(0);
  const [open, setOpen] = useState(false);
  const [appointmentId, setAppointmentId] = useState('');
  const [rating, setRating] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const refreshData = () => setDataRevision((revision) => revision + 1);
    window.addEventListener('clinic-data-ready', refreshData);
    return () => window.removeEventListener('clinic-data-ready', refreshData);
  }, []);

  const ratings = dataStore.getRatings();
  const ratedIds = new Set(
    ratings
      .filter((item) => user?.role === 'admin' || item.ratedBy === user?.id)
      .map((item) => item.appointmentId)
  );
  const eligible = dataStore.getAppointments().filter((appointment) =>
    appointment.status === 'completed'
      && (user?.role === 'admin' || appointment.patientId === user?.id)
      && !ratedIds.has(appointment.id)
  );

  const submit = async () => {
    setError('');
    if (!appointmentId) {
      setError('Select a completed appointment from the list.');
      return;
    }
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
      await dataStore.saveRecord('rating', 'create', { appointmentId, rating, feedback });
      setOpen(false);
      setAppointmentId('');
      setRating(null);
      setFeedback('');
      setSuccess('Your rating was submitted successfully.');
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    ...(user?.role === 'admin' ? [
      {
        field: 'appointmentId',
        headerName: 'Appointment',
        width: 180,
        valueGetter: ({ row }) => {
          const appointment = dataStore.getAppointmentById(row.appointmentId);
          return appointment
            ? `${appointment.date} ${String(appointment.time || '').slice(0, 5)}`
            : row.appointmentId;
        },
      },
      {
        field: 'patientId',
        headerName: 'Client',
        flex: 1,
        valueGetter: ({ value }) => dataStore.getPatientById(value)?.name || value,
      },
    ] : []),
    { field: 'doctorId', headerName: 'Doctor', flex: 1, valueGetter: ({ value }) => dataStore.getDoctorById(value)?.name || value },
    ...(user?.role === 'admin' ? [{
      field: 'ratedBy',
      headerName: 'Rated by',
      width: 130,
      valueGetter: ({ row }) => row.ratedBy === row.patientId ? 'Client' : 'Administrator',
    }] : []),
    { field: 'rating', headerName: 'Rating', width: 150, renderCell: (params) => {
      const feedbackRating = typeof params.row.feedback === 'string' && params.row.feedback.trim() !== ''
        ? Number(params.row.feedback)
        : NaN;
      const ratingValue = Number.isFinite(feedbackRating) && feedbackRating >= 1 && feedbackRating <= 5
        ? feedbackRating
        : Number(params.value);
      return <Rating value={ratingValue} precision={0.1} readOnly />;
    } },
    { field: 'feedback', headerName: 'Feedback', flex: 2 },
    { field: 'createdAt', headerName: 'Submitted', width: 180 },
  ];

  const appointmentColumns = [
    { field: 'date', headerName: 'Date', width: 150 },
    { field: 'time', headerName: 'Time', width: 120 },
    { field: 'doctorId', headerName: 'Doctor', flex: 1, minWidth: 160, valueGetter: ({ value }) => dataStore.getDoctorById(value)?.name || value },
    { field: 'reason', headerName: 'Reason', flex: 1, minWidth: 180 },
    {
      field: 'rate',
      headerName: 'Action',
      width: 150,
      sortable: false,
      filterable: false,
      renderCell: ({ row }) => (
        <Button
          variant="outlined"
          size="small"
          onClick={() => {
            setError('');
            setSuccess('');
            setAppointmentId(row.id);
            setOpen(true);
          }}
        >
          Rate doctor
        </Button>
      ),
    },
  ];

  const selectedAppointment = eligible.find((appointment) => appointment.id === appointmentId);

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5" fontWeight={700}>Ratings & Feedback</Typography>
      </Stack>
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}
      {eligible.length > 0 && (
        <>
          <Typography variant="h6" fontWeight={600} sx={{ mb: 1 }}>Completed appointments to rate</Typography>
          <Paper sx={{ height: 320, mb: 3 }}>
            <DataGrid rows={eligible} columns={appointmentColumns} getRowId={(row) => row.id} />
          </Paper>
        </>
      )}
      <Typography variant="h6" fontWeight={600} sx={{ mb: 1 }}>Submitted ratings</Typography>
      <Paper sx={{ height: 520 }}><DataGrid rows={ratings} columns={columns} getRowId={(row) => row.id} /></Paper>
      <Dialog open={open} onClose={() => { if (!submitting) { setOpen(false); setAppointmentId(''); } }} fullWidth maxWidth="sm">
        <DialogTitle>Rate your doctor</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography>
              {selectedAppointment
                ? `${selectedAppointment.date} ${String(selectedAppointment.time || '').slice(0, 5)} - ${dataStore.getDoctorById(selectedAppointment.doctorId)?.name || 'Doctor'}`
                : 'The selected appointment is no longer available to rate.'}
            </Typography>
            <Box>
              <Typography mb={1}>Rating *</Typography>
              <Rating value={rating} onChange={(_, value) => setRating(value)} />
              {error && !rating && <Typography variant="caption" color="error">Select a rating from 1 to 5 stars.</Typography>}
            </Box>
            <TextField label="Written feedback" multiline rows={3} value={feedback} onChange={(e) => setFeedback(e.target.value)} helperText={`${String(feedback).length}/2000 characters`} inputProps={{ maxLength: 2000 }} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setOpen(false); setAppointmentId(''); }} disabled={submitting}>Cancel</Button>
          <Button variant="contained" onClick={submit} disabled={submitting || !selectedAppointment || !Number.isInteger(rating) || rating < 1 || rating > 5 || feedback.length > 2000}>{submitting ? 'Submitting…' : 'Submit'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

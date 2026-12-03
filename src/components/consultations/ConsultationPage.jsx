import React, { useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, MenuItem, Stack, Typography, Paper, Alert } from '@mui/material';
import { Add, Edit } from '@mui/icons-material';
import { DataGrid } from '@mui/x-data-grid';
import dataStore from '../../data/dataStore.jsx';
import { validateDate, getLocalDateString } from '../../utils/validation.jsx';

export default function ConsultationPage({ user }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ appointmentId: '', diagnosis: '', treatment: '', prescription: '', notes: '', followUpDate: '', status: 'open' });
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState('');
  const consultations = dataStore.getConsultations();
  const eligibleAppointments = dataStore.getAppointments().filter((a) =>
    ['confirmed', 'approved', 'scheduled', 'completed'].includes(a.status)
    && (user?.role !== 'doctor' || a.doctorId === user.id)
  );

  const save = async () => {
    const nextErrors = {};
    if (!form.appointmentId) nextErrors.appointmentId = 'Appointment is required';
    if (!String(form.diagnosis || '').trim()) nextErrors.diagnosis = 'Diagnosis is required';
    else if (String(form.diagnosis).length > 4000) nextErrors.diagnosis = 'Diagnosis cannot exceed 4,000 characters';
    if (String(form.treatment || '').length > 4000) nextErrors.treatment = 'Treatment cannot exceed 4,000 characters';
    if (String(form.prescription || '').length > 4000) nextErrors.prescription = 'Prescription cannot exceed 4,000 characters';
    if (String(form.notes || '').length > 4000) nextErrors.notes = 'Notes cannot exceed 4,000 characters';
    if (form.followUpDate) {
      const followUpValidation = validateDate(form.followUpDate, 'Follow-up date', { notPast: true });
      if (!followUpValidation.isValid) nextErrors.followUpDate = followUpValidation.error;
    }
    if (!['open','completed','cancelled'].includes(form.status)) nextErrors.status = 'Select a valid status';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setSaveError('');
    try {
      await dataStore.saveRecord('consultation', form.id ? 'update' : 'create', form);
      setOpen(false);
    } catch (error) {
      setSaveError(error.message);
    }
  };

  const columns = [
    { field: 'appointmentId', headerName: 'Appointment', width: 180 },
    { field: 'consultationDate', headerName: 'Date', width: 170 },
    { field: 'patientId', headerName: 'Patient', flex: 1, valueGetter: ({ value }) => dataStore.getPatientById(value)?.name || value },
    { field: 'doctorId', headerName: 'Doctor', flex: 1, valueGetter: ({ value }) => dataStore.getDoctorById(value)?.name || value },
    { field: 'diagnosis', headerName: 'Diagnosis', flex: 1 },
    { field: 'status', headerName: 'Status', width: 130 },
    { field: 'actions', headerName: '', width: 80, renderCell: ({ row }) => <Button size="small" startIcon={<Edit />} onClick={() => { setForm(row); setOpen(true); }} /> },
  ];

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5" fontWeight={700}>Consultations</Typography>
        {user?.role === 'doctor' && <Button variant="contained" startIcon={<Add />} onClick={() => setOpen(true)}>Record Consultation</Button>}
      </Stack>
      <Paper sx={{ height: 520 }}><DataGrid rows={consultations} columns={columns} getRowId={(row) => row.id} /></Paper>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Consultation Record</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          {saveError && <Alert severity="error" sx={{ mb: 2 }}>{saveError}</Alert>}
          <Stack spacing={2} sx={{ mt: 1 }}>
            {!form.id && <TextField required select label="Appointment" value={form.appointmentId} onChange={(e) => setForm({ ...form, appointmentId: e.target.value })} error={Boolean(errors.appointmentId)} helperText={errors.appointmentId}>{eligibleAppointments.map((a) => <MenuItem key={a.id} value={a.id}>{a.date} {a.time} - {dataStore.getPatientById(a.patientId)?.name}</MenuItem>)}</TextField>}
            <TextField required label="Diagnosis" multiline rows={2} value={form.diagnosis || ''} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} error={Boolean(errors.diagnosis)} helperText={errors.diagnosis} inputProps={{ maxLength: 4000 }} />
            <TextField label="Treatment recommendations" multiline rows={2} value={form.treatment || ''} onChange={(e) => setForm({ ...form, treatment: e.target.value })} error={Boolean(errors.treatment)} helperText={errors.treatment} inputProps={{ maxLength: 4000 }} />
            <TextField label="Prescribed medication" multiline rows={2} value={form.prescription || ''} onChange={(e) => setForm({ ...form, prescription: e.target.value })} error={Boolean(errors.prescription)} helperText={errors.prescription} inputProps={{ maxLength: 4000 }} />
            <TextField label="Follow-up instructions" multiline rows={2} value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} error={Boolean(errors.notes)} helperText={errors.notes} inputProps={{ maxLength: 4000 }} />
            <TextField label="Follow-up date" type="date" value={form.followUpDate || ''} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} error={Boolean(errors.followUpDate)} helperText={errors.followUpDate} inputProps={{ min: getLocalDateString() }} InputLabelProps={{ shrink: true }} />
            <TextField required select label="Status" value={form.status || 'open'} onChange={(e) => setForm({ ...form, status: e.target.value })} error={Boolean(errors.status)} helperText={errors.status}><MenuItem value="open">Open</MenuItem><MenuItem value="completed">Completed</MenuItem><MenuItem value="cancelled">Cancelled</MenuItem></TextField>
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="contained" onClick={save} disabled={!form.appointmentId}>Save</Button></DialogActions>
      </Dialog>
    </Box>
  );
}

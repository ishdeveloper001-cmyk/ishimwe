import React, { useEffect, useState } from 'react';
import { Box, Stack, Typography, Paper, Chip } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import dataStore from '../../data/dataStore.jsx';

export default function SchedulePage({ user }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const appointments = dataStore.getAppointmentsForUser(user).map((appointment) => ({
    ...appointment,
    doctorName: dataStore.getDoctorById(appointment.doctorId)?.name || appointment.doctorId,
    patientName: dataStore.getPatientById(appointment.patientId)?.name || appointment.patientId,
  })).filter((appointment) => appointment.status === 'approved');
  const getRemainingTime = (appointment) => {
    const startsAt = new Date(`${appointment.date}T${String(appointment.time).slice(0, 5)}:00`).getTime();
    const endsAt = startsAt + Number(appointment.duration || 30) * 60000;
    const remaining = startsAt - now;

    if (Number.isNaN(startsAt)) return { label: 'Time unavailable', color: 'default' };
    if (remaining > 0) {
      const minutes = Math.ceil(remaining / 60000);
      const days = Math.floor(minutes / 1440);
      const hours = Math.floor((minutes % 1440) / 60);
      const remainingMinutes = minutes % 60;
      const label = days > 0
        ? `Starts in ${days}d ${hours}h`
        : hours > 0
          ? `Starts in ${hours}h ${remainingMinutes}m`
          : `Starts in ${remainingMinutes}m`;
      return { label, color: 'info' };
    }

    return now < endsAt
      ? { label: 'In progress', color: 'success' }
      : { label: 'Ended', color: 'default' };
  };
  const appointmentColumns = [
    { field: 'date', headerName: 'Date', width: 130 },
    { field: 'time', headerName: 'Time', width: 110 },
    { field: 'doctorName', headerName: 'Doctor', flex: 1, minWidth: 160 },
    { field: 'patientName', headerName: 'Patient', flex: 1, minWidth: 160 },
    { field: 'reason', headerName: 'Reason', flex: 1, minWidth: 180 },
    { field: 'status', headerName: 'Time remaining', width: 180, renderCell: ({ row }) => {
      const remaining = getRemainingTime(row);
      return <Chip label={remaining.label} color={remaining.color} size="small" />;
    } },
  ];

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h5" fontWeight={700}>Doctor Schedules</Typography>
      </Stack>
      <Paper sx={{ height: 520 }}>
        <DataGrid
          rows={appointments}
          columns={appointmentColumns}
          getRowId={(row) => row.id}
        />
      </Paper>
    </Box>
  );
}

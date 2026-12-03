import React, { useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Stack, Typography, Paper, IconButton, Switch, FormControlLabel } from '@mui/material';
import { Add, Delete, Edit } from '@mui/icons-material';
import { DataGrid } from '@mui/x-data-grid';
import dataStore from '../../data/dataStore.jsx';

const empty = { name: '', description: '', department: '', isActive: true };

export default function SpecializationPage() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const rows = dataStore.getSpecializations();

  const save = async () => {
    const nextErrors = {};
    const name = String(form.name || '').trim();
    if (!name) nextErrors.name = 'Specialization name is required';
    else if (name.length < 2 || name.length > 100) nextErrors.name = 'Name must contain 2–100 characters';
    else if (rows.some((row) => row.id !== form.id && row.name.toLowerCase() === name.toLowerCase())) nextErrors.name = 'This specialization already exists';
    if (String(form.department || '').length > 100) nextErrors.department = 'Department cannot exceed 100 characters';
    if (String(form.description || '').length > 2000) nextErrors.description = 'Description cannot exceed 2,000 characters';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    await dataStore.saveRecord('specialization', form.id ? 'update' : 'create', form);
    setOpen(false);
    setForm(empty);
  };

  const columns = [
    { field: 'name', headerName: 'Name', flex: 1, minWidth: 180 },
    { field: 'description', headerName: 'Description', flex: 2, minWidth: 220 },
    { field: 'department', headerName: 'Department', width: 160 },
    { field: 'isActive', headerName: 'Active', width: 100, renderCell: ({ value }) => value ? 'Active' : 'Inactive' },
    { field: 'actions', headerName: 'Actions', width: 130, sortable: false,
      renderCell: ({ row }) => <Box><IconButton onClick={() => { setForm(row); setOpen(true); }}><Edit /></IconButton><IconButton color="error" onClick={() => dataStore.deleteRecord('specialization', row.id)}><Delete /></IconButton></Box> },
  ];

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5" fontWeight={700}>Medical Specializations</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={() => { setForm(empty); setOpen(true); }}>Add Specialization</Button>
      </Stack>
      <Paper sx={{ height: 520, width: '100%' }}><DataGrid rows={rows} columns={columns} getRowId={(row) => row.id} pageSizeOptions={[10, 25]} /></Paper>
      <Dialog open={open} onClose={() => { setOpen(false); setErrors({}); }} fullWidth maxWidth="sm">
        <DialogTitle>{form.id ? 'Edit' : 'Add'} Specialization</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Specialization name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={Boolean(errors.name)} helperText={errors.name} inputProps={{ maxLength: 100 }} required />
            <TextField label="Department" value={form.department || ''} onChange={(e) => setForm({ ...form, department: e.target.value })} error={Boolean(errors.department)} helperText={errors.department} inputProps={{ maxLength: 100 }} />
            <TextField label="Description" multiline rows={3} value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} error={Boolean(errors.description)} helperText={errors.description || `${String(form.description || '').length}/2000 characters`} inputProps={{ maxLength: 2000 }} />
            <FormControlLabel control={<Switch checked={form.isActive !== false} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />} label="Active" />
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="contained" onClick={save} disabled={!form.name}>Save</Button></DialogActions>
      </Dialog>
    </Box>
  );
}

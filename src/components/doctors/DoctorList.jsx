import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Chip,
  TextField,
  InputAdornment,
  Paper,
  Typography,
} from '@mui/material';
import {
  DataGrid,
  GridActionsCellItem,
} from '@mui/x-data-grid';
import {
  Add,
  Search,
  Visibility,
  Edit,
  Delete,
  LocalHospital,
} from '@mui/icons-material';
import dataStore from '../../data/dataStore.jsx';
import UserAvatar from '../common/UserAvatar.jsx';
import DoctorForm from './DoctorForm.jsx';
import DoctorViewModal from './DoctorViewModal.jsx';
import ConfirmDialog from '../common/ConfirmDialog.jsx';

const DoctorList = ({ user }) => {
  const [doctors, setDoctors] = useState([]);
  const [filteredDoctors, setFilteredDoctors] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [doctorToDelete, setDoctorToDelete] = useState(null);

  useEffect(() => {
    loadDoctors();
  }, [user?.id, user?.role]);

  useEffect(() => {
    const filtered = doctors.filter((doctor) =>
      doctor.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doctor.specialization.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doctor.email.toLowerCase().includes(searchQuery.toLowerCase())
    );
    setFilteredDoctors(filtered);
  }, [searchQuery, doctors]);

  const loadDoctors = () => {
    let data = dataStore.getDoctors();

    if (user?.role === 'patient') {
      const patientDoctorIds = new Set(
        dataStore
          .getAppointmentsByPatient(user.id)
          .map((appointment) => appointment.doctorId)
          .filter(Boolean)
      );
      data = data.filter((doctor) => patientDoctorIds.has(doctor.id));
    }

    setDoctors(data);
    setFilteredDoctors(data);
  };

  const handleAddDoctor = () => {
    setSelectedDoctor(null);
    setFormOpen(true);
  };

  const handleEditDoctor = (doctor) => {
    setSelectedDoctor(doctor);
    setFormOpen(true);
  };

  const handleViewDoctor = (doctor) => {
    setSelectedDoctor(doctor);
    setViewModalOpen(true);
  };

  const handleDeleteClick = (doctor) => {
    setDoctorToDelete(doctor);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (doctorToDelete) {
      dataStore.deleteDoctor(doctorToDelete.id);
      loadDoctors();
      setDoctorToDelete(null);
    }
  };

  const handleFormClose = () => {
    setFormOpen(false);
    setSelectedDoctor(null);
  };

  const handleFormSave = () => {
    loadDoctors();
    handleFormClose();
  };

  const EmptyDoctors = () => (
    <Box sx={{ minHeight: 260, display: 'flex', alignItems: 'center', justifyContent: 'center', px: 2 }}>
      <Box sx={{ textAlign: 'center', maxWidth: 420 }}>
        <Box sx={{ width: 64, height: 64, mx: 'auto', mb: 1.5, borderRadius: '50%', display: 'grid', placeItems: 'center', color: 'primary.main', bgcolor: 'rgba(99, 102, 241, 0.1)' }}>
          <LocalHospital sx={{ fontSize: 34 }} />
        </Box>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>{searchQuery ? 'No doctors found' : 'No doctors registered yet'}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{searchQuery ? 'Try a different name, specialization, or email.' : 'Add a doctor to begin managing specializations, availability and professional information.'}</Typography>
        {!searchQuery && user?.role === 'admin' && <Button variant="contained" startIcon={<Add />} onClick={handleAddDoctor} sx={{ borderRadius: 2, background: 'linear-gradient(135deg, #6366f1 0%, #ec4899 100%)' }}>Add Doctor</Button>}
      </Box>
    </Box>
  );
  const columns = [
    {
      field: 'profileImage',
      headerName: 'Photo',
      width: 70,
      sortable: false,
      filterable: false,
      renderCell: (params) => (
        <UserAvatar name={params.row.name} profileImage={params.row.profileImage} />
      ),
    },
    {
      field: 'name',
      headerName: 'Doctor Name',
      flex: 1,
      minWidth: 180,
    },
    {
      field: 'specialization',
      headerName: 'Specialization',
      flex: 1,
      minWidth: 150,
      renderCell: (params) => (
        <Chip
          label={params.value}
          size="small"
          color="primary"
          variant="outlined"
        />
      ),
    },
    {
      field: 'experience',
      headerName: 'Experience',
      width: 120,
      renderCell: (params) => `${params.value} years`,
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => (
        <Chip
          label={params.value}
          size="small"
          color={params.value === 'available' ? 'success' : 'warning'}
          variant="filled"
        />
      ),
    },
    {
      field: 'consultationFee',
      headerName: 'Fee',
      width: 120,
      renderCell: (params) => `$${params.value}`,
    },
    {
      field: 'actions',
      type: 'actions',
      headerName: 'Actions',
      width: 150,
      getActions: (params) => {
        const actions = [
          <GridActionsCellItem
            key="view"
            icon={<Visibility />}
            label="View"
            onClick={() => handleViewDoctor(params.row)}
            title="View"
          />,
        ];
        if (user?.role === 'admin') {
          actions.push(
            <GridActionsCellItem
              key="edit"
              icon={<Edit />}
              label="Edit"
              onClick={() => handleEditDoctor(params.row)}
              title="Edit"
            />,
            <GridActionsCellItem
              key="delete"
              icon={<Delete />}
              label="Delete"
              onClick={() => handleDeleteClick(params.row)}
              title="Delete"
              sx={{ color: 'error.main' }}
            />,
          );
        }
        return actions;
      },
    },
  ];

  return (
    <Box sx={{ width: '100%', minWidth: 0, maxWidth: '100%', boxSizing: 'border-box' }}>
      <Box sx={{ mb: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' }, flexWrap: 'wrap', gap: 1.5 }}>
        <Box sx={{ flex: '1 1 420px', minWidth: 0 }}>
          <Typography variant="h4" sx={{ mb: 0.5, fontWeight: 700, fontSize: { xs: '1.65rem', sm: '2rem' } }}>Doctor Management</Typography>
          <Typography variant="body2" color="text.secondary">Manage doctors, specializations, availability and professional information.</Typography>
        </Box>
        {user?.role === 'admin' && (
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={handleAddDoctor}
            sx={{ flexShrink: 0, alignSelf: { xs: 'stretch', sm: 'center' }, borderRadius: 2, background: 'linear-gradient(135deg, #6366f1 0%, #ec4899 100%)', boxShadow: '0 4px 12px rgba(99, 102, 241, 0.3)', '&:hover': { background: 'linear-gradient(135deg, #4f46e5 0%, #db2777 100%)' } }}
          >Add New Doctor</Button>
        )}
      </Box>

      <Box sx={{ mb: 2, width: '100%', maxWidth: 420 }}>
        <TextField
          placeholder={user?.role === 'patient' ? 'Search my doctors...' : 'Search doctors...'}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          size="small"
          sx={{ 
            width: '100%',
            '& .MuiOutlinedInput-root': {
              borderRadius: 2,
              transition: 'all 0.2s',
              '&:hover': {
                '& .MuiOutlinedInput-notchedOutline': {
                  borderColor: 'primary.main',
                },
              },
              '&.Mui-focused': {
                '& .MuiOutlinedInput-notchedOutline': {
                  borderColor: 'primary.main',
                  borderWidth: 2,
                },
              },
            },
          }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search sx={{ color: 'text.secondary' }} />
              </InputAdornment>
            ),
          }}
        />
      </Box>

      <Paper 
        sx={{ 
          width: '100%', 
          maxWidth: '100%',
          minWidth: 0,
          borderRadius: 2,
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.05)',
        }}
      >
        <Box sx={{ width: '100%', maxWidth: '100%', overflowX: 'auto', overflowY: 'hidden' }}>
          <Box sx={{ minWidth: { xs: 900, lg: 0 } }}>
            <DataGrid
              rows={filteredDoctors}
              columns={columns}
              slots={{ noRowsOverlay: EmptyDoctors }}
              initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } }, sorting: { sortModel: [{ field: 'name', sort: 'asc' }] } }}
              pageSizeOptions={[5, 10, 25]}
              checkboxSelection
              disableRowSelectionOnClick
              autoHeight
              sx={{ minHeight: 300, border: 0, '& .MuiDataGrid-columnHeaders': { bgcolor: 'action.hover', '& .MuiDataGrid-columnHeaderTitle': { fontWeight: 600 } }, '& .MuiDataGrid-row': { transition: 'all 0.2s', '&:hover': { bgcolor: 'action.hover' } }, '& .MuiDataGrid-cell': { borderBottom: 1, borderColor: 'divider', px: 1.5 } }}
            />
          </Box>
        </Box>
      </Paper>

      <DoctorForm
        open={formOpen}
        onClose={handleFormClose}
        onSave={handleFormSave}
        doctor={selectedDoctor}
      />

      <DoctorViewModal
        open={viewModalOpen}
        onClose={() => setViewModalOpen(false)}
        doctor={selectedDoctor}
        user={user}
      />

      <ConfirmDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="Delete Doctor"
        message={`Are you sure you want to delete Dr. ${doctorToDelete?.name}? This action cannot be undone.`}
        confirmText="Delete"
        type="danger"
      />
    </Box>
  );
};

export default DoctorList;

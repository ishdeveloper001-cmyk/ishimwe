import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Alert, Box, CircularProgress, Toolbar, Typography } from '@mui/material';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { NotificationProvider } from './context/NotificationContext.jsx';
import Header from './components/layout/Header.jsx';
import Sidebar from './components/layout/Sidebar.jsx';
import Login from './components/auth/Login.jsx';
import Dashboard from './components/dashboard/Dashboard.jsx';
import DoctorList from './components/doctors/DoctorList.jsx';
import PatientList from './components/patients/PatientList.jsx';
import AppointmentList from './components/appointments/AppointmentList.jsx';
import Analytics from './components/analytics/Analytics.jsx';
import Profile from './components/profile/Profile.jsx';
import Settings from './components/settings/Settings.jsx';
import SpecializationPage from './components/specializations/SpecializationPage.jsx';
import SchedulePage from './components/schedules/SchedulePage.jsx';
import ConsultationPage from './components/consultations/ConsultationPage.jsx';
import MedicalResultsPage from './components/medical-results/MedicalResultsPage.jsx';
import RatingPage from './components/ratings/RatingPage.jsx';
import { LocalHospital } from '@mui/icons-material';
import dataStore from './data/dataStore.jsx';

const drawerWidth = 260;
const collapsedWidth = 72;

function App() {
  const [, refreshData] = useState(0);
  useEffect(() => {
    const refresh = () => refreshData((value) => value + 1);
    const updateUser = (event) => setUser((current) => current ? { ...current, ...event.detail } : current);
    window.addEventListener('clinic-data-ready', refresh);
    window.addEventListener('clinic-user-updated', updateUser);
    return () => {
      window.removeEventListener('clinic-data-ready', refresh);
      window.removeEventListener('clinic-user-updated', updateUser);
    };
  }, []);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    let active = true;
    dataStore.getCurrentUser()
      .then((currentUser) => {
        if (active && currentUser) {
          setUser(currentUser);
        }
      })
      .catch((error) => {
        if (active) {
          console.error('Unable to restore the current session:', error.message);
          setSessionError('Your session could not be restored. Please sign in again.');
        }
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => { active = false; };
  }, []);

  const handleSidebarToggle = () => {
    setSidebarOpen(!sidebarOpen);
  };

  const handleSidebarCollapse = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  const handleSidebarClose = () => {
    setSidebarOpen(false);
  };

  const handleLogin = (userData) => {
    setSessionError('');
    setUser(userData);
  };

  const handleLogout = () => {
    dataStore.logout().catch(console.error);
    setUser(null);
    // Redirect to login implicitly via !user check
  };

  if (checkingSession) {
    return (
      <ThemeProvider>
        <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <CircularProgress />
        </Box>
      </ThemeProvider>
    );
  }

  if (!user) {
    return (
      <ThemeProvider>
        {sessionError && <Alert severity="warning" sx={{ position: 'fixed', top: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 1 }}>{sessionError}</Alert>}
        <Login onLogin={handleLogin} />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <NotificationProvider>
        <Router>
          <Box sx={{ display: 'flex', width: '100%', maxWidth: '100vw', minHeight: '100vh', boxSizing: 'border-box' }}>
            <Header onMenuClick={handleSidebarToggle} onLogout={handleLogout} user={user} />
            <Sidebar
              open={sidebarOpen}
              onClose={handleSidebarClose}
              collapsed={sidebarCollapsed}
              onToggleCollapse={handleSidebarCollapse}
              user={user}
            />
            <Box
              component="main"
              sx={{
                flex: '1 1 auto',
                minWidth: 0,
                width: 'auto',
                maxWidth: '100%',
                boxSizing: 'border-box',
                p: { xs: 2, sm: 2.5, md: 3 },
                pb: { xs: 14, md: 12 },
                bgcolor: 'background.default',
                minHeight: '100vh',
              }}
            >
              <Toolbar />
              <Routes>
                <Route path="/" element={<Dashboard />} />
                {['admin', 'patient'].includes(user.role) && <Route path="/doctors" element={<DoctorList user={user} />} />}
                {user.role === 'admin' && <Route path="/patients" element={<PatientList user={user} />} />}
                <Route path="/appointments" element={<AppointmentList user={user} />} />
                {user.role === 'admin' && <Route path="/specializations" element={<SpecializationPage />} />}
                {['admin', 'doctor'].includes(user.role) && <Route path="/schedules" element={<SchedulePage user={user} />} />}
                {['admin', 'doctor', 'patient'].includes(user.role) && <Route path="/consultations" element={<ConsultationPage user={user} />} />}
                {['admin', 'doctor', 'patient'].includes(user.role) && <Route path="/medical-results" element={<MedicalResultsPage user={user} />} />}
                <Route path="/ratings" element={<RatingPage user={user} />} />
                {user.role === 'admin' && <Route path="/analytics" element={<Analytics />} />}
                <Route path="/profile" element={<Profile user={user} />} />
                <Route path="/settings" element={<Settings user={user} onLogout={handleLogout} />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Box>

            {/* Fixed Footer - Mirroring Header style */}
            <Box
              component="footer"
              sx={{
                position: 'fixed',
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: (theme) => theme.zIndex.appBar - 1,
                bgcolor: 'background.paper',
                borderTop: 1,
                borderColor: 'divider',
                backdropFilter: 'blur(10px)',
                background: (theme) => theme.palette.mode === 'dark' 
                  ? 'rgba(18, 18, 18, 0.8)' 
                  : 'rgba(255, 255, 255, 0.8)',
                pb: 3,
              }}
            >
              <Box
                component="Toolbar"
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 2,
                  flexWrap: 'wrap',
                  px: 3,
                  py: 1.5,
                }}
              >
                {/* Icon matching Header */}
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    cursor: 'pointer',
                    px: 1,
                    py: 0.5,
                    borderRadius: 2,
                    transition: 'all 0.2s',
                    '&:hover': {
                      bgcolor: 'action.hover',
                    },
                  }}
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                >
                  <Box
                    sx={{
                      width: 40,
                      height: 40,
                      borderRadius: 2,
                      background: 'linear-gradient(135deg, #6366f1 0%, #ec4899 100%)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <LocalHospital sx={{ fontSize: 24, color: 'white' }} />
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.25 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
                    Designed by ISHIMWE Jean D'Amour © {new Date().getFullYear()}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Contact: <a href="https://wa.me/250792538516" target="_blank" rel="noopener noreferrer" style={{ color: 'primary.main', textDecoration: 'none', fontWeight: 500 }}>WhatsApp</a> |{' '}
                    <a href="http://ishimwe-profile.surge.sh" target="_blank" rel="noopener noreferrer" style={{ color: 'primary.main', textDecoration: 'none', fontWeight: 500 }}>Portfolio</a>
                  </Typography>
                </Box>
              </Box>
            </Box>
          </Box>
        </Router>
      </NotificationProvider>
    </ThemeProvider>
  );
}

export default App;

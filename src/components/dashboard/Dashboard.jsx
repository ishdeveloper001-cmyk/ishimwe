import React, { useState, useEffect, useCallback } from 'react';
import { Box, Grid, Card, CardContent, Typography, CircularProgress, Chip, Button } from '@mui/material';
import { LocalHospital, People, CalendarMonth, TrendingUp } from '@mui/icons-material';
import { Area, AreaChart, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar } from 'recharts';
import dataStore from '../../data/dataStore.jsx';

const APPOINTMENT_STATUSES = [
  { key: 'pending', name: 'Pending' },
  { key: 'confirmed', name: 'Confirmed' },
  { key: 'rejected', name: 'Rejected' },
  { key: 'approved', name: 'Approved' },
  { key: 'scheduled', name: 'Scheduled' },
  { key: 'completed', name: 'Completed' },
  { key: 'postponed', name: 'Postponed' },
  { key: 'overdue', name: 'Overdue' },
  { key: 'cancelled', name: 'Cancelled' },
];

const dateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const Dashboard = () => {
  const [stats, setStats] = useState({ totalDoctors: 0, totalPatients: 0, totalAppointments: 0, todayAppointments: 0 });
  const [chartsData, setChartsData] = useState({ dailyAppointments: [], doctorWorkload: [], specializationDistribution: [], appointmentStatus: [] });
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState('week');

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      await dataStore.ready;
      const doctors = dataStore.getDoctors();
      const patients = dataStore.getPatients();
      const appointments = dataStore.getAppointments();
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayKey = dateKey(today);
      const todayAppointments = appointments.filter((appointment) => String(appointment.date || '').slice(0, 10) === todayKey);

      setStats({
        totalDoctors: doctors.length,
        totalPatients: patients.length,
        totalAppointments: appointments.length,
        todayAppointments: todayAppointments.length,
      });

      const dayCount = timeRange === 'week' ? 7 : timeRange === 'month' ? 30 : 90;
      const startDate = new Date(today);
      if (timeRange === 'week') {
        startDate.setDate(today.getDate() - ((today.getDay() + 6) % 7));
      } else {
        startDate.setDate(today.getDate() - dayCount + 1);
      }
      const startDateKey = dateKey(startDate);
      const endDate = new Date(startDate);
      endDate.setDate(startDate.getDate() + dayCount - 1);
      const endDateKey = dateKey(endDate);
      const filteredAppointments = appointments.filter((appointment) => {
        const appointmentDate = String(appointment.date || '').slice(0, 10);
        return appointmentDate >= startDateKey && appointmentDate <= endDateKey;
      });
      const appointmentsByDate = new Map();
      filteredAppointments.forEach((appointment) => {
        const appointmentDate = String(appointment.date || '').slice(0, 10);
        appointmentsByDate.set(appointmentDate, (appointmentsByDate.get(appointmentDate) || 0) + 1);
      });
      const dailyAppointments = [];
      for (let i = 0; i < dayCount; i++) {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + i);
        const fullDate = dateKey(date);
        const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
        dailyAppointments.push({
          date: fullDate,
          day: timeRange === 'week' ? weekday : `${date.getMonth() + 1}/${date.getDate()}`,
          appointments: appointmentsByDate.get(fullDate) || 0,
        });
      }

      const doctorCounts = {};
      filteredAppointments.forEach((appointment) => {
        const doctor = dataStore.getDoctorById(appointment.doctorId);
        if (doctor) doctorCounts[doctor.name] = (doctorCounts[doctor.name] || 0) + 1;
      });
      const doctorWorkload = Object.entries(doctorCounts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      const specializationCounts = {};
      doctors.forEach((doctor) => {
        specializationCounts[doctor.specialization] = (specializationCounts[doctor.specialization] || 0) + 1;
      });
      const specializationDistribution = Object.entries(specializationCounts)
        .map(([name, value]) => ({ name, value }));

      const statusCounts = Object.fromEntries(APPOINTMENT_STATUSES.map(({ key }) => [key, 0]));
      appointments.forEach((appointment) => {
        const status = String(appointment.status || '').toLowerCase();
        if (statusCounts[status] !== undefined) statusCounts[status]++;
      });
      const appointmentStatus = APPOINTMENT_STATUSES.map(({ key, name }) => ({
        key,
        name,
        value: statusCounts[key],
      }));

      setChartsData({
        dailyAppointments,
        doctorWorkload,
        specializationDistribution,
        appointmentStatus,
      });
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }, [timeRange]);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (active) void loadDashboardData();
    };
    window.addEventListener('clinic-data-ready', refresh);
    refresh();
    return () => {
      active = false;
      window.removeEventListener('clinic-data-ready', refresh);
    };
  }, [loadDashboardData]);

  const COLORS = ['#6366f1', '#ec4899', '#14b8a6', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#84cc16', '#f97316'];
  const appointmentStatusTotal = chartsData.appointmentStatus.reduce((total, entry) => total + entry.value, 0);

  const statCards = [
    { 
      title: 'Total Doctors', 
      value: stats.totalDoctors, 
      icon: <LocalHospital />, 
      gradient: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
      trend: '+12%',
      trendUp: true
    },
    { 
      title: 'Total Patients', 
      value: stats.totalPatients, 
      icon: <People />, 
      gradient: 'linear-gradient(135deg, #ec4899 0%, #f43f5e 100%)',
      trend: '+8%',
      trendUp: true
    },
    { 
      title: 'Total Appointments', 
      value: stats.totalAppointments, 
      icon: <CalendarMonth />, 
      gradient: 'linear-gradient(135deg, #14b8a6 0%, #06b6d4 100%)',
      trend: '+15%',
      trendUp: true
    },
    { 
      title: "Today's Appointments", 
      value: stats.todayAppointments, 
      icon: <TrendingUp />, 
      gradient: 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)',
      trend: '+5%',
      trendUp: true
    },
  ];

  return (
    <Box sx={{ 
      background: 'transparent',
      minHeight: '100vh',
      pb: 4
    }}>
      {loading ? (
        <Box sx={{ 
          display: 'flex', 
          justifyContent: 'center', 
          alignItems: 'center', 
          height: '60vh',
          flexDirection: 'column',
          gap: 2
        }}>
          <CircularProgress size={60} sx={{ color: '#6366f1' }} />
          <Typography variant="h6" sx={{ color: 'text.secondary' }}>Loading dashboard...</Typography>
        </Box>
      ) : (
        <>
          <Box sx={{ mb: 4 }}>
            <Typography 
              variant="h4" 
              sx={{ 
                fontWeight: 700,
                mb: 1,
                background: 'linear-gradient(135deg, #6366f1 0%, #ec4899 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text'
              }}
            >
            </Typography>
          </Box>

          <Box sx={{ mb: 4, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            {['week', 'month', 'quarter'].map((range) => (
              <Button
                key={range}
                variant={timeRange === range ? 'contained' : 'outlined'}
                onClick={() => setTimeRange(range)}
                sx={{
                  borderRadius: 20,
                  textTransform: 'capitalize',
                  px: 3,
                  ...(timeRange === range && {
                    background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                    boxShadow: '0 4px 15px rgba(99, 102, 241, 0.4)',
                  }),
                }}
              >
                {range}
              </Button>
            ))}
          </Box>

          <Grid container spacing={3} sx={{ mb: 4 }}>
            {statCards.map((stat, index) => (
              <Grid item xs={12} sm={6} md={3} key={index}>
                <Card 
                  sx={{ 
                    height: '100%',
                    background: stat.gradient,
                    color: 'white',
                    position: 'relative',
                    overflow: 'hidden',
                    '&::before': {
                      content: '""',
                      position: 'absolute',
                      top: -50,
                      right: -50,
                      width: 150,
                      height: 150,
                      background: 'rgba(255, 255, 255, 0.1)',
                      borderRadius: '50%',
                    },
                  }}
                >
                  <CardContent sx={{ position: 'relative', zIndex: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                      <Box sx={{ 
                        width: 56, 
                        height: 56, 
                        borderRadius: '50%', 
                        bgcolor: 'rgba(255,255,255,0.2)', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        backdropFilter: 'blur(10px)'
                      }}>
                        {stat.icon}
                      </Box>
                      <Chip 
                        label={stat.trend}
                        size="small"
                        sx={{ 
                          bgcolor: 'rgba(255,255,255,0.2)',
                          color: 'white',
                          fontWeight: 600,
                          backdropFilter: 'blur(10px)'
                        }}
                      />
                    </Box>
                    <Typography variant="body2" sx={{ opacity: 0.9, mb: 1, fontWeight: 500 }}>
                      {stat.title}
                    </Typography>
                    <Typography variant="h3" sx={{ fontWeight: 700, fontSize: '2.5rem' }}>
                      {stat.value}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>

          <Grid container spacing={3}>
            <Grid item xs={12} lg={8}>
              <Card sx={{ height: '100%', minWidth: 0 }}>
                <CardContent sx={{ minWidth: 0, p: 2, '&:last-child': { pb: 2 } }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 600 }}>
                        Appointments Trend
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Daily appointment overview
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Chip
                        label={timeRange === 'week' ? 'This Week (Mon-Sun)' : timeRange === 'month' ? 'Last 30 Days' : 'Last 90 Days'}
                        size="small" 
                        sx={{ 
                          bgcolor: 'primary.main',
                          color: 'white',
                          fontWeight: 500
                        }} 
                      />
                    </Box>
                  </Box>
                  <Box sx={{ height: { xs: 230, sm: 250 }, minWidth: 0 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartsData.dailyAppointments}>
                        <defs>
                          <linearGradient id="colorAppointments" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="day" stroke="#64748b" interval={timeRange === 'week' ? 0 : 'preserveStartEnd'} tick={{ fontSize: 12 }} />
                        <YAxis stroke="#64748b" allowDecimals={false} />
                        <Tooltip 
                          labelFormatter={(label, payload) => payload?.[0]?.payload?.date || label}
                          contentStyle={{ 
                            borderRadius: 12, 
                            border: 'none',
                            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.1)'
                          }}
                        />
                        <Area 
                          type="monotone" 
                          dataKey="appointments" 
                          stroke="#6366f1" 
                          strokeWidth={3}
                          fillOpacity={1} 
                          fill="url(#colorAppointments)" 
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} lg={4}>
              <Card sx={{ height: '100%', minWidth: 0 }}>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', minWidth: 0, p: 2, '&:last-child': { pb: 2 } }}>
                  <Box sx={{ mb: 2 }}>
                    <Typography variant="h6" sx={{ fontWeight: 600 }}>
                      Appointment Status
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Current status distribution
                    </Typography>
                  </Box>
                  <Box sx={{ width: '100%', height: { xs: 220, sm: 200, lg: 180 }, minWidth: 0, position: 'relative' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart margin={{ top: 8, right: 12, bottom: 8, left: 12 }}>
                        <Pie
                          data={chartsData.appointmentStatus}
                          cx="50%"
                          cy="50%"
                          innerRadius="56%"
                          outerRadius="78%"
                          paddingAngle={2}
                          dataKey="value"
                          nameKey="name"
                          stroke="none"
                        >
                          {chartsData.appointmentStatus.map((entry, index) => (
                            <Cell key={entry.key} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip 
                          formatter={(value, name) => [value, name]}
                          contentStyle={{ 
                            borderRadius: 12, 
                            border: 'none',
                            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.1)'
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <Box sx={{
                      position: 'absolute',
                      top: '50%',
                      left: '50%',
                      transform: 'translate(-50%, -50%)',
                      textAlign: 'center',
                      pointerEvents: 'none',
                    }}>
                      <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1.1 }}>
                        {appointmentStatusTotal}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Appointments
                      </Typography>
                    </Box>
                  </Box>
                  <Box sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' },
                    gap: { xs: 0.5, sm: 0.75 },
                    width: '100%',
                    mt: 0.5,
                  }}>
                    {chartsData.appointmentStatus.map((entry, index) => (
                      <Box key={entry.key} sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
                        <Box sx={{ width: 10, height: 10, borderRadius: '50%', flexShrink: 0, bgcolor: COLORS[index % COLORS.length] }} />
                        <Typography variant="caption" color="text.secondary" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', lineHeight: 1.2 }}>
                          {entry.name}
                        </Typography>
                        <Typography variant="caption" sx={{ fontWeight: 700 }}>
                          {entry.value}
                        </Typography>
                      </Box>
                    ))}
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={6}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Box sx={{ mb: 3 }}>
                    <Typography variant="h6" sx={{ fontWeight: 600 }}>
                      Top Doctors
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Most active this period
                    </Typography>
                  </Box>
                  <Box sx={{ height: 300 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartsData.doctorWorkload} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis type="number" stroke="#64748b" />
                        <YAxis dataKey="name" type="category" width={100} stroke="#64748b" />
                        <Tooltip 
                          contentStyle={{ 
                            borderRadius: 12, 
                            border: 'none',
                            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.1)'
                          }}
                        />
                        <Bar 
                          dataKey="count" 
                          fill="url(#barGradient)" 
                          radius={[0, 8, 8, 0]}
                        />
                        <defs>
                          <linearGradient id="barGradient" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#ec4899" />
                            <stop offset="100%" stopColor="#f43f5e" />
                          </linearGradient>
                        </defs>
                      </BarChart>
                    </ResponsiveContainer>
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={6}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Box sx={{ mb: 3 }}>
                    <Typography variant="h6" sx={{ fontWeight: 600 }}>
                      Specializations
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Department distribution
                    </Typography>
                  </Box>
                  <Box sx={{ height: 300 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={chartsData.specializationDistribution}
                          cx="50%"
                          cy="50%"
                          outerRadius={100}
                          dataKey="value"
                          label={({ name, value }) => `${name}: ${value}`}
                          labelLine={false}
                        >
                          {chartsData.specializationDistribution.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{ 
                            borderRadius: 12, 
                            border: 'none',
                            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.1)'
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </>
      )}
    </Box>
  );
};

export default Dashboard;
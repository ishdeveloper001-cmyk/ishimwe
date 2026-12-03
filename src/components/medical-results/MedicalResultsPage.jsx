import React, { useEffect, useMemo, useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { ExpandMore, Print } from '@mui/icons-material';
import { apiRequest } from '../../data/dataStore.jsx';
import dataStore from '../../data/dataStore.jsx';
import { getLocalDateString } from '../../utils/validation.jsx';
import { useNotification } from '../../context/NotificationContext.jsx';

const emptyForm = () => ({
  appointmentId: '',
  examinationDate: getLocalDateString(),
  findings: '',
  diagnosis: '',
  laboratoryResults: '',
  treatment: '',
  prescription: '',
  recommendations: '',
});

const statusColor = {
  draft: 'default',
  pending_review: 'warning',
  rejected: 'error',
  approved: 'info',
  published: 'success',
};

const statusLabel = (status) => ({
  pending_review: 'Pending review',
  draft: 'Draft',
  rejected: 'Rejected',
  approved: 'Approved',
  published: 'Published',
}[status] || status);

function ReportDetails({ report }) {
  const sections = [
    ['Examination findings', report.findings],
    ['Diagnosis', report.diagnosis],
    ['Laboratory results', report.laboratoryResults],
    ['Treatment', report.treatment],
    ['Prescriptions', report.prescription],
    ["Doctor's recommendations", report.recommendations],
  ];

  return (
    <Grid container spacing={2} sx={{ mt: 0.5 }}>
      {sections.map(([label, value]) => (
        <Grid item xs={12} sm={6} key={label}>
          <Typography variant="subtitle2" color="text.secondary">{label}</Typography>
          <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{value || 'Not recorded'}</Typography>
        </Grid>
      ))}
    </Grid>
  );
}

export default function MedicalResultsPage({ user }) {
  const { showNotification } = useNotification();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [editingReport, setEditingReport] = useState(null);
  const [saving, setSaving] = useState(false);
  const [rejectingReport, setRejectingReport] = useState(null);
  const [rejectionFeedback, setRejectionFeedback] = useState('');
  const [rejectionError, setRejectionError] = useState('');

  const loadReports = async () => {
    try {
      const result = await apiRequest('medical-reports');
      setReports(Array.isArray(result) ? result : []);
    } catch (error) {
      showNotification(error.message || 'Unable to load medical reports.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
    const refresh = () => loadReports();
    window.addEventListener('clinic-data-ready', refresh);
    return () => window.removeEventListener('clinic-data-ready', refresh);
  }, [user?.id]);

  const eligibleAppointments = useMemo(() => dataStore.getAppointments().filter((appointment) => (
    appointment.doctorId === user?.id
    && ['confirmed', 'approved', 'scheduled', 'completed'].includes(appointment.status)
    && !reports.some((report) => report.appointmentId === appointment.id)
  )), [reports, user?.id]);

  const title = user?.role === 'admin'
    ? 'Medical Results Review'
    : user?.role === 'patient'
      ? 'My Medical Results'
      : 'Medical Results Submission';

  const openNewReport = () => {
    setEditingReport(null);
    setForm(emptyForm());
    setFormOpen(true);
  };

  const openEditReport = (report) => {
    setEditingReport(report);
    setForm({
      appointmentId: report.appointmentId,
      examinationDate: report.examinationDate,
      findings: report.findings || '',
      diagnosis: report.diagnosis || '',
      laboratoryResults: report.laboratoryResults || '',
      treatment: report.treatment || '',
      prescription: report.prescription || '',
      recommendations: report.recommendations || '',
    });
    setFormOpen(true);
  };

  const saveReport = async (submit) => {
    if (!form.appointmentId || !form.examinationDate || !form.findings.trim() || !form.diagnosis.trim()) {
      showNotification('Select an appointment and enter the examination date, findings, and diagnosis.', 'error');
      return;
    }
    setSaving(true);
    try {
      const saved = await apiRequest('medical-report', {
        method: 'POST',
        body: JSON.stringify({ ...form, id: editingReport?.id, operation: 'save' }),
      });
      if (submit) {
        await apiRequest('medical-report', {
          method: 'POST',
          body: JSON.stringify({ id: saved.id, operation: 'submit' }),
        });
      }
      showNotification(submit ? 'Report submitted for administrator review.' : 'Draft saved.', 'success');
      setFormOpen(false);
      await loadReports();
    } catch (error) {
      showNotification(error.message || 'Unable to save the medical report.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const reviewReport = async (report, operation) => {
    if (!window.confirm(`${operation === 'approve' ? 'Approve' : 'Publish'} this medical report?`)) return;
    try {
      await apiRequest('medical-report', {
        method: 'POST',
        body: JSON.stringify({ id: report.id, operation }),
      });
      showNotification(`Report ${operation === 'approve' ? 'approved' : 'published'} successfully.`, 'success');
      await loadReports();
    } catch (error) {
      showNotification(error.message || 'Unable to update the report.', 'error');
    }
  };

  const rejectReport = async () => {
    const feedback = rejectionFeedback.trim();
    if (!feedback) {
      setRejectionError('Enter an explanation before rejecting this report.');
      return;
    }
    try {
      await apiRequest('medical-report', {
        method: 'POST',
        body: JSON.stringify({ id: rejectingReport.id, operation: 'reject', feedback }),
      });
      showNotification('Report returned to the doctor with your feedback.', 'success');
      setRejectingReport(null);
      setRejectionFeedback('');
      setRejectionError('');
      await loadReports();
    } catch (error) {
      showNotification(error.message || 'Unable to reject the report.', 'error');
    }
  };

  const reportCards = reports.map((report) => (
    <Paper key={report.id} variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, mb: 2 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1} alignItems={{ sm: 'center' }}>
        <Box>
          <Typography variant="h6" fontWeight={700}>
            {user?.role === 'doctor' ? report.patientName : `Patient: ${report.patientName}`}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Dr. {report.doctorName} · Examined {report.examinationDate}
            {report.appointmentReason ? ` · Reason: ${report.appointmentReason}` : ''}
          </Typography>
        </Box>
        <Chip label={statusLabel(report.status)} color={statusColor[report.status] || 'default'} />
      </Stack>

      {report.status === 'rejected' && report.adminFeedback && (
        <Alert severity="error" sx={{ mt: 2 }}>
          <strong>Administrator feedback:</strong> {report.adminFeedback}
        </Alert>
      )}
      <ReportDetails report={report} />
      {report.approvedAt && (
        <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 2 }}>
          Approved by {report.approverName || 'administrator'} on {report.approvedAt}
        </Typography>
      )}
      {report.publishedAt && (
        <Typography variant="caption" display="block" color="text.secondary">
          Published by {report.publisherName || 'administrator'} on {report.publishedAt}
        </Typography>
      )}

      {user?.role === 'doctor' && ['draft', 'rejected'].includes(report.status) && (
        <Button sx={{ mt: 2 }} variant="contained" onClick={() => openEditReport(report)}>
          {report.status === 'rejected' ? 'Edit and resubmit' : 'Edit report'}
        </Button>
      )}
      {user?.role === 'admin' && report.status === 'pending_review' && (
        <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
          <Button variant="contained" color="success" onClick={() => reviewReport(report, 'approve')}>Approve</Button>
          <Button variant="outlined" color="error" onClick={() => {
            setRejectingReport(report);
            setRejectionFeedback('');
            setRejectionError('');
          }}>Reject</Button>
        </Stack>
      )}
      {user?.role === 'admin' && report.status === 'approved' && (
        <Button sx={{ mt: 2 }} variant="contained" onClick={() => reviewReport(report, 'publish')}>Publish to patient</Button>
      )}
      {user?.role === 'patient' && report.status === 'published' && (
        <Button sx={{ mt: 2 }} variant="outlined" startIcon={<Print />} onClick={() => window.print()}>Print / Save as PDF</Button>
      )}
      {user?.role !== 'patient' && (report.history?.length > 0 || report.revisions?.length > 0) && (
        <Accordion disableGutters elevation={0} sx={{ mt: 2, bgcolor: 'transparent', '&:before': { display: 'none' } }}>
          <AccordionSummary expandIcon={<ExpandMore />} sx={{ px: 0 }}>
            <Typography fontWeight={600}>Review history and revisions</Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ px: 0 }}>
            {report.history?.map((entry, index) => (
              <Typography key={`${entry.createdAt}-${index}`} variant="body2" sx={{ mb: 0.75 }}>
                {entry.createdAt} · {entry.performedBy} ({entry.performedRole}) · {entry.action.replaceAll('_', ' ')}
                {entry.previousStatus ? `: ${statusLabel(entry.previousStatus)} → ${statusLabel(entry.newStatus)}` : `: ${statusLabel(entry.newStatus)}`}
                {entry.feedback ? ` · ${entry.feedback}` : ''}
              </Typography>
            ))}
            {report.revisions?.map((revision) => (
              <Typography key={revision.revisionNumber} variant="body2" color="text.secondary">
                Revision {revision.revisionNumber} · saved by {revision.savedBy} on {revision.savedAt}
              </Typography>
            ))}
          </AccordionDetails>
        </Accordion>
      )}
    </Paper>
  ));

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={2} mb={3}>
        <Box>
          <Typography variant="h5" fontWeight={700}>{title}</Typography>
          {user?.role === 'doctor' && (
            <Typography variant="body2" color="text.secondary">Record examination results and submit reports for review.</Typography>
          )}
        </Box>
        {user?.role === 'doctor' && (
          <Button variant="contained" onClick={openNewReport} disabled={eligibleAppointments.length === 0}>
            Create examination report
          </Button>
        )}
      </Stack>

      {user?.role === 'doctor' && eligibleAppointments.length === 0 && (
        <Alert severity="info" sx={{ mb: 2 }}>There are no eligible appointments without a report.</Alert>
      )}
      {loading ? (
        <Typography color="text.secondary">Loading medical reports…</Typography>
      ) : reports.length ? reportCards : (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Typography color="text.secondary">
            {user?.role === 'patient' ? 'No published medical results are available.' : 'No medical reports to display.'}
          </Typography>
        </Paper>
      )}

      <Dialog open={formOpen} onClose={() => !saving && setFormOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>{editingReport ? 'Update examination report' : 'New examination report'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ pt: 1 }}>
            {!editingReport && (
              <Grid item xs={12}>
                <TextField
                  select fullWidth required label="Appointment"
                  value={form.appointmentId}
                  onChange={(event) => setForm({ ...form, appointmentId: event.target.value })}
                >
                  {eligibleAppointments.map((appointment) => (
                    <MenuItem key={appointment.id} value={appointment.id}>
                      {appointment.date} {appointment.time} · {dataStore.getPatientById(appointment.patientId)?.name || 'Patient'} · {appointment.reason || 'Appointment'}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            )}
            <Grid item xs={12} sm={6}>
              <TextField fullWidth required type="date" label="Examination date" value={form.examinationDate}
                onChange={(event) => setForm({ ...form, examinationDate: event.target.value })}
                InputLabelProps={{ shrink: true }} />
            </Grid>
            {[
              ['findings', 'Examination findings'],
              ['diagnosis', 'Diagnosis'],
              ['laboratoryResults', 'Laboratory results'],
              ['treatment', 'Treatment'],
              ['prescription', 'Prescriptions'],
              ['recommendations', "Doctor's recommendations"],
            ].map(([field, label]) => (
              <Grid item xs={12} key={field}>
                <TextField fullWidth multiline minRows={field === 'findings' || field === 'diagnosis' ? 3 : 2}
                  label={label} required={['findings', 'diagnosis'].includes(field)}
                  value={form[field]} inputProps={{ maxLength: 20000 }}
                  onChange={(event) => setForm({ ...form, [field]: event.target.value })} />
              </Grid>
            ))}
          </Grid>
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap', p: 2 }}>
          <Button onClick={() => setFormOpen(false)} disabled={saving}>Cancel</Button>
          <Button onClick={() => saveReport(false)} disabled={saving}>Save draft</Button>
          <Button variant="contained" onClick={() => saveReport(true)} disabled={saving}>
            {editingReport?.status === 'rejected' ? 'Resubmit for review' : 'Submit for review'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(rejectingReport)} onClose={() => setRejectingReport(null)} fullWidth maxWidth="sm">
        <DialogTitle>Reject medical report</DialogTitle>
        <DialogContent>
          <TextField autoFocus fullWidth required multiline minRows={3} sx={{ mt: 1 }}
            label="Reason for rejection" value={rejectionFeedback} error={Boolean(rejectionError)}
            helperText={rejectionError || 'The doctor will see this feedback and can edit and resubmit.'}
            inputProps={{ maxLength: 4000 }}
            onChange={(event) => { setRejectionFeedback(event.target.value); setRejectionError(''); }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRejectingReport(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={rejectReport}>Reject report</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

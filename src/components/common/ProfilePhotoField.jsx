import React, { useRef, useState } from 'react';
import { Box, Button, IconButton, Typography } from '@mui/material';
import { CameraAlt, Delete } from '@mui/icons-material';
import UserAvatar from './UserAvatar.jsx';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
};

const ProfilePhotoField = ({ value, name, onChange, disabled = false, error = '' }) => {
  const inputRef = useRef(null);
  const [readError, setReadError] = useState('');
  const imageError = error || readError;

  const handleChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!ALLOWED_TYPES[file.type]?.includes(extension)) {
      setReadError('Choose a JPG, JPEG, PNG, or WEBP image.');
      onChange(null, false, 'Choose a JPG, JPEG, PNG, or WEBP image.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setReadError('Profile images must be 5 MB or smaller.');
      onChange(null, false, 'Profile images must be 5 MB or smaller.');
      return;
    }

    setReadError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onChange({ file, preview: reader.result }, false, '');
      else {
        setReadError('Unable to preview this image.');
        onChange(null, false, 'Unable to preview this image.');
      }
    };
    reader.onerror = () => {
      setReadError('Unable to preview this image.');
      onChange(null, false, 'Unable to preview this image.');
    };
    reader.readAsDataURL(file);
  };

  const handleRemove = () => {
    setReadError('');
    onChange(null, true, '');
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
      <Box sx={{ position: 'relative' }}>
        <UserAvatar
          name={name}
          profileImage={value}
          size={120}
          sx={{ fontSize: '2.5rem', boxShadow: '0 4px 16px rgba(99, 102, 241, 0.25)' }}
        />
        {!disabled && value && (
          <IconButton
            aria-label="Remove profile photo"
            size="small"
            onClick={handleRemove}
            sx={{
              position: 'absolute',
              right: -4,
              bottom: -4,
              bgcolor: 'error.main',
              color: 'common.white',
              '&:hover': { bgcolor: 'error.dark' },
            }}
          >
            <Delete fontSize="small" />
          </IconButton>
        )}
      </Box>
      {!disabled && (
        <>
          <input
            ref={inputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={handleChange}
            hidden
          />
          <Button
            size="small"
            variant="outlined"
            startIcon={<CameraAlt />}
            onClick={() => inputRef.current?.click()}
            sx={{ borderRadius: 2 }}
          >
            {value ? 'Change photo' : 'Add photo'}
          </Button>
          <Typography variant="caption" color={imageError ? 'error' : 'text.secondary'} sx={{ textAlign: 'center' }}>
            {imageError || 'Optional · JPG/JPEG, PNG, or WEBP · max 5 MB'}
          </Typography>
        </>
      )}
    </Box>
  );
};

export default ProfilePhotoField;

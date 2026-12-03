import React from 'react';
import { Avatar } from '@mui/material';

const getInitials = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'U';
  return parts.length > 1
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : parts[0][0].toUpperCase();
};

const UserAvatar = ({ name, profileImage, size = 40, sx = {}, ...props }) => (
  <Avatar
    src={profileImage || undefined}
    alt={name ? `${name} profile photo` : 'User profile photo'}
    sx={{
      width: size,
      height: size,
      background: 'linear-gradient(135deg, #6366f1 0%, #ec4899 100%)',
      fontWeight: 600,
      ...sx,
    }}
    {...props}
  >
    {getInitials(name)}
  </Avatar>
);

export default UserAvatar;

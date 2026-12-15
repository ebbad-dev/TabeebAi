import React, { useState } from 'react';
import { getDoctorVisualByNameOrSlug } from '../lib/doctorAssets';

interface DoctorAvatarProps {
  doctorNameOrSlug: string;
  alt: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<DoctorAvatarProps['size']>, string> = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-12 w-12 text-sm',
  lg: 'h-14 w-14 text-base',
  xl: 'h-20 w-20 text-lg',
};

export const DoctorAvatar: React.FC<DoctorAvatarProps> = ({
  doctorNameOrSlug,
  alt,
  size = 'md',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const visual = getDoctorVisualByNameOrSlug(doctorNameOrSlug);

  if (imgFailed || !visual.portraitUrl) {
    return (
      <div
        aria-label={alt}
        className={`flex shrink-0 items-center justify-center rounded-2xl bg-[#E0F2FE] font-display font-bold text-[#073B6B] border border-[#DCE5F0] ${SIZE_CLASSES[size]} ${className}`}
      >
        {visual.initials}
      </div>
    );
  }

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-2xl border border-[#DCE5F0] bg-[#E7F2FD] ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src={visual.portraitUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="h-full w-full object-cover object-top"
      />
    </div>
  );
};

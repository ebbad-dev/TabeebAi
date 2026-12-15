import React from 'react';

interface BrandMarkProps {
  variant?: 'primary' | 'navy' | 'white';
  size?: 'sm' | 'md' | 'lg';
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  variant = 'primary',
  size = 'md',
}) => {
  const boxSize =
    size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const iconSize = size === 'sm' ? 17 : size === 'lg' ? 22 : 19;

  const palette =
    variant === 'navy'
      ? 'bg-[#0B0F17] text-white'
      : variant === 'white'
        ? 'bg-white text-[#0B0F17] border border-[#DCE5F0]'
        : 'bg-[#2FA5FF] text-white';

  return (
    <div
      className={`flex ${boxSize} shrink-0 items-center justify-center rounded-xl shadow-xs ${palette}`}
      aria-hidden="true"
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M12 3C7.02944 3 3 6.79812 3 11.4833C3 13.972 4.13694 16.2088 5.95222 17.758L5.2 21L8.68556 19.3492C9.72111 19.7448 10.8389 19.9667 12 19.9667C16.9706 19.9667 21 16.1685 21 11.4833C21 6.79812 16.9706 3 12 3Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M12 8V15M8.5 11.5H15.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};

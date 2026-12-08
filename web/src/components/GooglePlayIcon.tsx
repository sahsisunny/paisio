import React from 'react';

interface GooglePlayIconProps {
  size?: number;
}

export const GooglePlayIcon: React.FC<GooglePlayIconProps> = ({ size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M3.609 1.814L13.792 12 3.61 22.186a1.75 1.75 0 0 1-.61-1.34V3.154c0-.517.224-.994.609-1.34z"
      fill="#4285F4"
    />
    <path
      d="M17.206 8.586L13.792 12l3.414 3.414 3.854-2.192c.78-.443.78-1.572 0-2.015l-3.854-2.621z"
      fill="#FBBC04"
    />
    <path
      d="M17.206 15.414L13.792 12 3.609 22.186c.42.357 1.032.45 1.564.147l12.033-6.919z"
      fill="#EA4335"
    />
    <path
      d="M17.206 8.586L5.173 1.667c-.532-.303-1.144-.21-1.564.147L13.792 12l3.414-3.414z"
      fill="#34A853"
    />
  </svg>
);


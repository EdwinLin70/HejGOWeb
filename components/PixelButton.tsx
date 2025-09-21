
import React from 'react';

interface PixelButtonProps {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  className?: string;
}

const PixelButton: React.FC<PixelButtonProps> = ({ onClick, disabled = false, children, className = '' }) => {
  const baseClasses = 'p-4 border-2 border-black text-white text-sm uppercase transition-all duration-100 ease-in-out';
  const enabledClasses = 'bg-[#5b6ee1] hover:bg-[#7184f2] active:translate-y-1 active:translate-x-1 pixel-shadow';
  const disabledClasses = 'bg-gray-500 border-gray-700 cursor-not-allowed opacity-60';

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`${baseClasses} ${disabled ? disabledClasses : enabledClasses} ${className}`}
    >
      {children}
    </button>
  );
};

export default PixelButton;

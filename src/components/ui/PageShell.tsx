import { ReactNode } from 'react';
import { cn } from '@/utils/cn';

interface PageShellProps {
  children: ReactNode;
  className?: string;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  contentClassName?: string;
}

const maxWidthMap = {
  sm: 'max-w-3xl',
  md: 'max-w-4xl',
  lg: 'max-w-5xl',
  xl: 'max-w-6xl',
  '2xl': 'max-w-7xl',
};

export function PageShell({
  children,
  className,
  contentClassName,
  maxWidth = 'md',
}: PageShellProps) {
  return (
    <div className={cn('min-h-screen app-bg w-full', className)}>
      <div
        className={cn(
          'if-rise-in w-full py-8 px-4 sm:px-6 mx-auto',
          maxWidthMap[maxWidth],
          contentClassName
        )}
      >
        {children}
      </div>
    </div>
  );
}

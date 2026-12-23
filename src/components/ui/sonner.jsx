import { Toaster as Sonner } from 'sonner';

export function Toaster({ theme = 'dark', toastOptions, ...props }) {
  const isLight = theme === 'light';
  const defaultClasses = isLight
    ? {
        toast: 'border border-slate-200 bg-white text-slate-900 shadow-lg',
        description: 'text-slate-600',
      }
    : {
        toast: 'border border-[#2c3242] bg-[#1b1f2a] text-slate-100 shadow-xl',
        description: 'text-slate-400',
      };

  return (
    <Sonner
      theme={isLight ? 'light' : 'dark'}
      toastOptions={{
        ...toastOptions,
        classNames: {
          ...defaultClasses,
          ...(toastOptions?.classNames || {}),
        },
      }}
      {...props}
    />
  );
}

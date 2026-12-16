import { Toaster as Sonner } from 'sonner';

export function Toaster(props) {
  return (
    <Sonner
      theme="dark"
      toastOptions={{
        classNames: {
          toast: 'border border-zinc-800 bg-zinc-950 text-zinc-100 shadow-xl',
          description: 'text-zinc-400',
        },
      }}
      {...props}
    />
  );
}

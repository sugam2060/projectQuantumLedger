import { Toaster as Sonner, type ToasterProps } from 'sonner';

// Light-only app: no theme provider. Toasts are rendered with `toast.custom`
// (src/renderer/components/shared/AppToast.tsx), so Sonner only supplies placement and timing.
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      position="bottom-right"
      offset={24}
      {...props}
    />
  );
};

export { Toaster };

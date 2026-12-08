import { FortisLoader } from '@/components/shared/FortisLoader';

/** Boot screen: the universal loader on the app surface (designs/universal_loader.html). */
export function LoadingPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-light-surface">
      <FortisLoader size={72} label="Starting Fortis POS" />
    </div>
  );
}

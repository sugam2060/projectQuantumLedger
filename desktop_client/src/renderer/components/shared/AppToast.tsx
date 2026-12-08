import { MdCheckCircleOutline, MdClose } from 'react-icons/md';
import { toast } from 'sonner';

type AppToastProps = {
  id: string | number;
  title: string;
  message: string;
};

/** Toast card from designs/sign_in.html, rendered through Sonner. */
function AppToastCard({ id, title, message }: AppToastProps) {
  return (
    <div className="flex w-[380px] items-start gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md shadow-raised">
      <MdCheckCircleOutline
        aria-hidden="true"
        className="mt-0.5 size-5 shrink-0 text-light-secondary"
      />
      <div className="flex flex-1 flex-col gap-0.5">
        <span className="font-label text-label-lg text-light-on-surface">
          {title}
        </span>
        <p className="font-body text-body-sm text-pretty text-light-on-surface-variant">
          {message}
        </p>
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => toast.dismiss(id)}
        className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded text-light-on-surface-variant transition-colors duration-state-change hover:bg-light-surface-container-low hover:text-light-primary"
      >
        <MdClose aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

export function showSuccessToast(title: string, message: string): void {
  toast.custom(
    (id) => <AppToastCard id={id} title={title} message={message} />,
    {
      duration: 5000,
    },
  );
}

import { MdOutlineCloudDone } from "react-icons/md";

export function AuthFooter() {
  return (
    <footer className="flex w-full items-center justify-between border-t border-light-outline-variant bg-light-surface-container-low px-gutter-xl py-gutter-md">
      <span className="inline-flex items-center gap-1.5 text-light-on-surface-variant">
        <MdOutlineCloudDone aria-hidden="true" className="size-4 text-light-secondary" />
        <span className="font-mono text-mono-sm">Platform API: Healthy</span>
      </span>
      <span className="font-body text-body-sm text-light-on-surface-variant">
        Fortis Platform Console
      </span>
    </footer>
  );
}

"use client";

import { useState, type ComponentProps } from "react";
import { MdOutlineLock, MdOutlineVisibility, MdOutlineVisibilityOff } from "react-icons/md";
import { Input } from "@/components/ui/input";

type PasswordInputProps = Omit<ComponentProps<typeof Input>, "type"> & {
  /** Names the show/hide button for screen readers, e.g. "confirm password". */
  toggleLabel?: string;
};

export function PasswordInput({ toggleLabel = "password", ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const ToggleIcon = visible ? MdOutlineVisibilityOff : MdOutlineVisibility;

  return (
    <div className="relative flex items-center">
      <MdOutlineLock
        aria-hidden="true"
        className="pointer-events-none absolute left-3 size-5 text-light-on-surface-variant"
      />
      <Input {...props} type={visible ? "text" : "password"} className="pr-11 pl-10" />
      <button
        type="button"
        aria-label={`${visible ? "Hide" : "Show"} ${toggleLabel}`}
        aria-pressed={visible}
        onClick={() => setVisible((current) => !current)}
        className="absolute right-1.5 inline-flex size-9 cursor-pointer items-center justify-center rounded text-light-on-surface-variant transition-colors duration-state-change hover:bg-light-surface-container-low hover:text-light-primary focus-visible:outline-2 focus-visible:outline-light-primary"
      >
        <ToggleIcon aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}

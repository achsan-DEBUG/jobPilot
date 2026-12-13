"use client";

import { useFormStatus } from "react-dom";
import { Icon, faSpinner, type IconDefinition } from "./fa-icons";

export function SubmitButton({
  children,
  icon,
  pendingText,
  className = "",
  disabled = false,
}: {
  children: React.ReactNode;
  icon: IconDefinition;
  pendingText: string;
  className?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();

  return (
    <button type="submit" className={`button-primary ${className}`} disabled={disabled || pending}>
      <Icon icon={pending ? faSpinner : icon} spinPulse={pending} />
      {pending ? pendingText : children}
    </button>
  );
}

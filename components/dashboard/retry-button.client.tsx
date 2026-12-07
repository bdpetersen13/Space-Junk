"use client";

import { useFormStatus } from "react-dom";

export function RetryButton() {
  const { pending } = useFormStatus();
  return (
    <button className="retry-button" type="submit" disabled={pending}>
      {pending ? "Retrying…" : "Retry"}
    </button>
  );
}

"use client";

import { useFormStatus } from "react-dom";

const pendingLabel = "Retrying…";

export function RetryButton() {
  const { pending } = useFormStatus();
  return (
    <button className="retry-button" type="submit" disabled={pending}>
      <span>{pending ? pendingLabel : "Retry"}</span>
      <span aria-hidden="true">{pendingLabel}</span>
    </button>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PaymentDetails from "./PaymentDetails";

// Payment details, shown in a popup after a plan request is sent (the
// request actions redirect to /pricing?requested=<plan>). Closing it removes
// the query string so a refresh doesn't open it again.
export default function PaymentModal({ planName, whatsappNumber }) {
  const router = useRouter();
  const [open, setOpen] = useState(true);

  function close() {
    setOpen(false);
    router.replace("/pricing", { scroll: false });
  }

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
    // close() only uses stable setters / router
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return (
    <div className="payment-modal-backdrop" onClick={close}>
      <div
        className="payment-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="payment-modal-close" onClick={close} aria-label="Close">
          ×
        </button>

        <p className="payment-modal-success">
          {planName ? `Your ${planName} request has been sent!` : "Your request has been sent!"}
        </p>
        <h2 id="payment-modal-title">How to Pay</h2>
        <p className="payment-modal-intro">
          Scan a QR code or send the package amount to either account, then WhatsApp us your payment screenshot.
          We&apos;ll activate your package within 24 hours of confirming it.
        </p>

        <PaymentDetails whatsappNumber={whatsappNumber} />
      </div>
    </div>
  );
}

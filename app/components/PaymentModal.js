"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";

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

        <div className="payment-modal-methods">
          <div className="payment-method-card">
            <div className="payment-qr">
              <Image src="/images/payment-easypaisa-qr.png" alt="Easypaisa QR code to send payment" width={220} height={220} />
            </div>
            <h3>Easypaisa</h3>
            <p className="payment-account-name">Muhammad Ihsan</p>
            <p className="payment-account-number">03032672509</p>
          </div>

          <div className="payment-method-card">
            <div className="payment-qr">
              <Image src="/images/payment-ubl-qr.png" alt="UBL Bank QR code to send payment" width={220} height={220} />
            </div>
            <h3>UBL Bank</h3>
            <p className="payment-account-name">Muhammad Ahsan</p>
            <p className="payment-account-number">0297335554913</p>
          </div>
        </div>

        <a
          href={`https://wa.me/${whatsappNumber}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-whatsapp payment-modal-whatsapp"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M17.5 14.4c-.3-.1-1.6-.8-1.9-.9-.2-.1-.4-.1-.6.1-.2.3-.7.9-.8 1-.2.2-.3.2-.5.1-.3-.1-1.2-.4-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6.1-.1.3-.3.4-.5.1-.1.2-.3.2-.4.1-.2 0-.3 0-.5-.1-.1-.6-1.5-.9-2-.2-.6-.5-.5-.6-.5h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.1 0 1.2.9 2.4 1 2.6.1.2 1.8 2.8 4.4 3.9.6.3 1.1.4 1.5.5.6.2 1.2.2 1.6.1.5-.1 1.6-.6 1.8-1.3.2-.6.2-1.1.2-1.2-.1-.2-.3-.2-.5-.3Z"
            />
            <path
              fill="currentColor"
              d="M12 2.5A9.5 9.5 0 0 0 3.4 16.4L2.5 21.5l5.2-1.4A9.5 9.5 0 1 0 12 2.5Zm0 17.3a7.8 7.8 0 0 1-4-1.1l-.3-.2-3.1.8.8-3-.2-.3A7.8 7.8 0 1 1 12 19.8Z"
            />
          </svg>
          Send Payment Screenshot on WhatsApp
        </a>
      </div>
    </div>
  );
}

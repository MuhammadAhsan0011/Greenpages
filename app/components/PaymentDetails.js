import Image from "next/image";

// The accounts to pay into and the "send screenshot" WhatsApp button - shared
// by the /pricing popup and the new-listing wizard's Review & Submit step.
export default function PaymentDetails({ whatsappNumber = "923032672509", message = "" }) {
  const query = message ? `?text=${encodeURIComponent(message)}` : "";

  return (
    <>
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
        href={`https://wa.me/${whatsappNumber}${query}`}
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
    </>
  );
}

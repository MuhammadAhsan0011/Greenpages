import PaymentDetails from "./PaymentDetails";
import { PLAN_PRICING, PLAN_LABELS } from "../data/plans";

// Shown on the new-listing wizard Review & Submit step when a paid package was
// chosen: pay, send the screenshot, then submit. The .plan-show-* classes pick
// the chosen package's price (see globals.css).
export default function WizardPayment() {
  return (
    <div className="wizard-payment">
      <h4>Pay for your package</h4>
      <p className="wizard-payment-amount plan-show-verified">
        {PLAN_LABELS.verified}: <strong>{PLAN_PRICING.verified.price}</strong> ({PLAN_PRICING.verified.period})
      </p>
      <p className="wizard-payment-amount plan-show-featured">
        {PLAN_LABELS.featured}: <strong>{PLAN_PRICING.featured.price}</strong> ({PLAN_PRICING.featured.period})
      </p>
      <ol className="wizard-payment-steps">
        <li>Send the amount to either account below.</li>
        <li>Send us the payment screenshot on WhatsApp.</li>
        <li>Come back to this page and press &ldquo;Create Business Profile&rdquo;.</li>
      </ol>
      <PaymentDetails message="Assalam o Alaikum, here is the payment screenshot for my Green Pages business package." />
    </div>
  );
}

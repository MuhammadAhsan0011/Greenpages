"use client";

import { useState } from "react";

// Monthly / Yearly switch for the Publisher Plans. The cards inside are
// rendered on the server with both prices; CSS (data-billing) shows one.
export default function BillingToggle({ children }) {
  const [billing, setBilling] = useState("yearly");

  return (
    <div className="billing-wrap" data-billing={billing}>
      <div className="billing-toggle" role="group" aria-label="Billing period">
        <button
          type="button"
          className={billing === "monthly" ? "is-active" : ""}
          aria-pressed={billing === "monthly"}
          onClick={() => setBilling("monthly")}
        >
          Monthly
        </button>
        <button
          type="button"
          className={billing === "yearly" ? "is-active" : ""}
          aria-pressed={billing === "yearly"}
          onClick={() => setBilling("yearly")}
        >
          Yearly <span className="billing-save">Best value</span>
        </button>
      </div>
      {children}
    </div>
  );
}

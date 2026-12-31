import { RazorpayCheckoutTicket } from "../types/food.types";

/** Escapes a value for safe inlining inside a <script> block. */
function escapeJson(value: unknown): string {
  return JSON.stringify(value ?? null)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

export function buildRazorpayCheckoutHtml(checkout: RazorpayCheckoutTicket): string {
  const params = checkout.params;
  const key = String(params.key || "");
  const amount = Number(params.amount || 0);
  const orderId = String(params.order_id || "");
  const name = String(params.name || "Campus dining");
  const currency = String(params.currency || "INR");
  const description = String(params.description || "SuperCampus food order");
  const prefill =
    params.prefill && typeof params.prefill === "object"
      ? (params.prefill as Record<string, unknown>)
      : {};
  const contact = prefill.contact != null ? String(prefill.contact) : "";
  const email = prefill.email != null ? String(prefill.email) : "";
  const prefillName = prefill.name != null ? String(prefill.name) : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Pay with Razorpay</title>
  <style>
    body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#080B11;color:#F8FAFC;display:flex;min-height:100vh;align-items:center;justify-content:center}
    .card{max-width:420px;padding:28px 22px;border:1px solid #1E293B;border-radius:16px;background:#0F172A;text-align:center}
    h1{font-size:20px;margin:0 0 8px}
    p{color:#94A3B8;font-size:14px;line-height:1.5;margin:0 0 18px}
    button{background:#2563EB;color:#fff;border:0;border-radius:12px;padding:14px 18px;font-weight:700;font-size:15px;width:100%;cursor:pointer}
    .hint{margin-top:14px;font-size:12px;color:#64748B}
  </style>
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
</head>
<body>
  <div class="card">
    <h1>Complete payment</h1>
    <p>Secure Razorpay checkout for your campus food order. Do not close this window until payment finishes.</p>
    <button id="pay" type="button">Pay now</button>
    <p class="hint">You will return to SuperCampus after payment.</p>
  </div>
  <script>
    (function () {
      var options = {
        key: ${escapeJson(key)},
        amount: ${escapeJson(amount)},
        currency: ${escapeJson(currency)},
        name: ${escapeJson(name)},
        description: ${escapeJson(description)},
        order_id: ${escapeJson(orderId)},
        prefill: {
          contact: ${escapeJson(contact)},
          email: ${escapeJson(email)},
          name: ${escapeJson(prefillName)}
        },
        theme: { color: "#2563EB" },
        handler: function (response) {
          var q = new URLSearchParams({
            status: "success",
            payment_id: response.razorpay_payment_id || "",
            order_id: response.razorpay_order_id || "",
            signature: response.razorpay_signature || "",
            cp_order_id: ${escapeJson(checkout.orderId)}
          });
          window.location.href = "supercampus://food-payment?" + q.toString();
        },
        modal: {
          ondismiss: function () {
            window.location.href = "supercampus://food-payment?status=dismissed&cp_order_id=" + encodeURIComponent(${escapeJson(checkout.orderId)});
          }
        }
      };
      function openCheckout() {
        try {
          var rzp = new Razorpay(options);
          rzp.on("payment.failed", function (response) {
            var reason = (response && response.error && (response.error.description || response.error.reason)) || "Payment failed";
            var q = new URLSearchParams({
              status: "failed",
              error: String(reason),
              cp_order_id: ${escapeJson(checkout.orderId)}
            });
            window.location.href = "supercampus://food-payment?" + q.toString();
          });
          rzp.open();
        } catch (err) {
          document.body.innerHTML = "<div class='card'><h1>Checkout error</h1><p>" + String(err) + "</p></div>";
        }
      }
      document.getElementById("pay").addEventListener("click", openCheckout);
      openCheckout();
    })();
  </script>
</body>
</html>`;
}

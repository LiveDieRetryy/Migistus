import { useEffect, useState } from "react";
import Head from "next/head";
import MainNavbar from "@/components/nav/MainNavbar";
import { useRouter } from "next/router";
import { useAuth } from "@/context/AuthContext";
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';

const stripePromise = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  ? loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)
  : null;

function StripePaymentConfirm({ onError }: { onError: (message: string) => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);

  return (
    <button
      type="button"
      disabled={!stripe || !elements || submitting}
      onClick={async () => {
        if (!stripe || !elements) return;
        setSubmitting(true);
        const result = await stripe.confirmPayment({
          elements,
          confirmParams: {
            return_url: `${window.location.origin}/account/orders?payment=complete`,
          },
        });
        if (result.error) onError(result.error.message || 'Card payment failed');
        setSubmitting(false);
      }}
      className="mt-5 w-full rounded bg-yellow-400 py-3 font-bold text-black hover:bg-yellow-300 disabled:opacity-50"
    >
      {submitting ? 'Confirming Payment...' : 'Pay with Card'}
    </button>
  );
}

export default function PaymentPage() {
  const [pledge, setPledge] = useState<any>(null);
  const [shipping, setShipping] = useState({
    name: "",
    address: "",
    city: "",
    state: "",
    zip: "",
    country: "",
  });
  const [paymentMethod, setPaymentMethod] = useState("wallet");
  const [paypalProcessing, setPaypalProcessing] = useState(false);
  const { user } = useAuth();
  const [walletBalance, setWalletBalance] = useState(0);
  const [cardError, setCardError] = useState("");
  const [walletToUse, setWalletToUse] = useState<string>("");
  const [walletApplied, setWalletApplied] = useState(false);
  const [quantity, setQuantity] = useState<number>(1);
  const [serverTotal, setServerTotal] = useState<number>(0);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [stripeClientSecret, setStripeClientSecret] = useState('');
  const [startingStripe, setStartingStripe] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("pendingPledge");
      if (stored) {
        const pledgeObj = JSON.parse(stored);
        setPledge(pledgeObj);
        setQuantity(pledgeObj.quantity || 1);
      } else {
        router.replace('/account/orders');
      }
      if (user) {
        fetch('/api/wallet/balance', { credentials: 'include' })
          .then(res => res.ok ? res.json() : Promise.reject(new Error('Unable to load wallet')))
          .then(data => setWalletBalance(Number(data.balance || 0)))
          .catch(() => setWalletBalance(0));
      }
    }
  }, [router, user]);

  useEffect(() => {
    if (!pledge?.productId) return;
    let cancelled = false;
    const loadQuote = async () => {
      setQuoteLoading(true);
      try {
        const response = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            quote: true,
            items: [{ productId: pledge.productId, quantity }],
          }),
        });
        const data = await response.json();
        if (response.ok && !cancelled) setServerTotal(Number(data.totalAmount || 0));
        else if (!cancelled) setCardError(data.error || 'Unable to price this order');
      } catch {
        if (!cancelled) setCardError('Unable to verify the current group-buy price');
      } finally {
        if (!cancelled) setQuoteLoading(false);
      }
    };
    loadQuote();
    return () => {
      cancelled = true;
    };
  }, [pledge?.productId, quantity]);
  useEffect(() => {
    if (!pledge?.productId) return;
    fetch('/api/launch-funnel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: pledge.productId, eventType: 'checkout', metadata: { quantity } }),
    }).catch(() => undefined);
  }, [pledge?.productId]);

  if (!pledge) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black text-yellow-400">
        No pledge to pay for.
      </div>
    );
  }

  const fallbackTotal = (typeof pledge.price === "number" ? pledge.price : 0) * quantity;
  const total = serverTotal || fallbackTotal;
  const walletAvailable = walletBalance;
  const walletValue = walletApplied ? (parseFloat(walletToUse) || 0) : 0;
  const maxWallet = Math.min(walletAvailable, total);
  const totalDue = Math.max(0, total - walletValue);
  const remainingWallet = Math.max(0, walletAvailable - walletValue);

  const handleWalletChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value;
    if (val === "") {
      setWalletToUse("");
      setWalletApplied(false);
      return;
    }
    let num = parseFloat(val);
    if (isNaN(num) || num < 0) num = 0;
    if (num > maxWallet) num = maxWallet;
    num = Math.floor(num * 100) / 100;
    setWalletToUse(num.toString());
    setWalletApplied(false);
  };

  const handleAddWallet = () => {
    if (walletToUse === "") {
      setWalletToUse(maxWallet > 0 ? maxWallet.toFixed(2) : "");
      setWalletApplied(true);
    } else {
      setWalletApplied(true);
    }
  };

  const handleUseFullWallet = () => {
    const useAll = Math.min(walletAvailable, total);
    setWalletToUse(useAll > 0 ? useAll.toFixed(2) : "");
    setWalletApplied(true);
  };

  const handleShippingChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setShipping({ ...shipping, [e.target.name]: e.target.value });
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentMethod === 'card') return;
    
    try {
      if (paymentMethod !== "wallet" || walletValue < total) {
        setCardError("Your wallet must cover the full order total.");
        return;
      }

      const orderResponse = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          items: [{
            productId: pledge.productId,
            quantity,
          }],
          shippingAddress: shipping,
          useWallet: true,
          notes: 'Created from payment page',
        }),
      });

      if (!orderResponse.ok) {
        const errorData = await orderResponse.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to create order');
      }
      
      // Save pledge info for thank you page
      localStorage.setItem(
        "lastPledge",
        JSON.stringify({
          ...pledge,
          quantity,
          price: (typeof pledge.price === "number" ? pledge.price : 0),
          walletUsed: walletApplied ? (parseFloat(walletToUse) || 0) : 0,
        })
      );
      
      // Clear pending pledge
      localStorage.removeItem("pendingPledge");
      
      window.location.href = "/account/orders";
      
    } catch (error) {
      console.error("Payment error:", error);
      setCardError(error instanceof Error ? error.message : "Payment failed");
    }
  };

  const startStripePayment = async () => {
    if (!stripePromise) {
      setCardError('Card checkout is not configured.');
      return;
    }
    setStartingStripe(true);
    setCardError('');
    try {
      const response = await fetch('/api/orders/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          items: [{ productId: pledge.productId, quantity }],
          walletAmount: walletValue,
          shippingAddress: shipping,
          useWallet: walletValue > 0,
          notes: 'Created from guild payment page',
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to create card checkout');
      localStorage.setItem('lastPledge', JSON.stringify({
        ...pledge,
        quantity,
        walletUsed: walletValue,
        orderId: data.order?.id,
      }));
      setStripeClientSecret(data.clientSecret);
    } catch (error) {
      setCardError(error instanceof Error ? error.message : 'Unable to create card checkout');
    } finally {
      setStartingStripe(false);
    }
  };

  return (
    <>
      <Head>
        <title>Payment - MIGISTUS</title>
      </Head>
      <MainNavbar />
      <div className="min-h-screen bg-black text-white flex flex-col items-center py-12 px-2 sm:px-8">
        <div className="w-full max-w-lg bg-zinc-900 border border-yellow-500/20 rounded-2xl shadow-lg p-8">
          <h1 className="text-2xl font-bold text-yellow-400 mb-6 text-center">Complete Your Payment</h1>
          <div className="mb-6">
            <div className="flex items-center gap-4">
              {pledge.image && (
                <img src={pledge.image} alt={pledge.productName} className="w-20 h-20 object-cover rounded" />
              )}
              <div>
                <div className="text-lg font-bold text-yellow-300">{pledge.productName}</div>
                <div className="text-gray-400 text-sm">
                  <span className="text-white">Quantity: </span>
                  <input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={e => {
                      const val = Math.max(1, parseInt(e.target.value) || 1);
                      setQuantity(val);
                    }}
                    className="inline-block w-16 px-2 py-1 rounded bg-zinc-800 border border-yellow-400/40 text-yellow-300 font-bold text-center focus:outline-none focus:ring-2 focus:ring-yellow-400"
                    style={{ fontSize: "1rem", marginLeft: 4, marginRight: 4 }}
                  />
                </div>
                <div className="text-yellow-400 font-bold text-xl">
                  Total: ${total.toFixed(2)}
                </div>
              </div>
            </div>
          </div>
          <form onSubmit={handlePayment}>
            <h2 className="text-lg font-semibold text-yellow-300 mb-2">Payment Method</h2>
            <div className="mb-6">
                  <label className="flex items-center gap-2 mb-2">
                    <input
                      type="radio"
                      name="payment"
                      value="wallet"
                      checked={paymentMethod === "wallet"}
                      onChange={() => setPaymentMethod("wallet")}
                      className="w-5 h-5"
                    />
                    MIGISTUS Wallet
                    <span className="ml-2 text-yellow-400 text-xs font-bold bg-zinc-800 px-2 py-1 rounded">
                      ${walletAvailable.toFixed(2)} available
                    </span>
                  </label>
                  {paymentMethod === "wallet" && (
                    <div className="w-full mb-2">
                      <div className="flex gap-2 items-center">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          max={maxWallet}
                          value={walletToUse}
                          onChange={handleWalletChange}
                          className="w-full px-3 py-2 rounded bg-zinc-800 border border-yellow-400/20 text-white mb-1"
                          placeholder="Wallet amount to use"
                          disabled={walletApplied}
                        />
                        <button
                          type="button"
                          onClick={handleAddWallet}
                          className={`bg-yellow-400 text-black font-bold px-4 py-2 rounded hover:bg-yellow-300 transition ${walletApplied ? "opacity-60 cursor-not-allowed" : ""}`}
                          disabled={walletApplied || (!walletToUse && walletToUse !== "0")}
                        >
                          Add Wallet
                        </button>
                        <button
                          type="button"
                          onClick={handleUseFullWallet}
                          className="bg-yellow-500 text-black font-bold px-3 py-2 rounded hover:bg-yellow-400 transition"
                          disabled={walletApplied || walletAvailable <= 0}
                        >
                          Use Full
                        </button>
                      </div>
                    </div>
                  )}
                  <label className="flex items-center gap-2 mb-2 mt-3">
                    <input
                      type="radio"
                      name="payment"
                      value="card"
                      checked={paymentMethod === "card"}
                      onChange={() => setPaymentMethod("card")}
                      className="w-5 h-5"
                    />
                    Credit/Debit Card
                    <span className="text-xs text-zinc-400">Secure Stripe checkout</span>
                  </label>
                  {paymentMethod === 'card' && (
                    <div className="rounded-lg border border-zinc-700 bg-zinc-950/40 p-4">
                      <p className="text-sm text-zinc-400">
                        Any wallet amount selected below is applied first. The remaining guild price is charged securely by Stripe.
                      </p>
                      <div className="mt-3 flex gap-2">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          max={maxWallet}
                          value={walletToUse}
                          onChange={handleWalletChange}
                          className="w-full px-3 py-2 rounded bg-zinc-800 border border-yellow-400/20 text-white"
                          placeholder="Wallet amount for split payment"
                        />
                        <button type="button" onClick={handleAddWallet} className="rounded bg-yellow-500 px-3 font-semibold text-black">Apply</button>
                      </div>
                      {!stripeClientSecret ? (
                        <button
                          type="button"
                          onClick={startStripePayment}
                          disabled={startingStripe || quoteLoading}
                          className="mt-4 w-full rounded bg-yellow-500 py-3 font-bold text-black hover:bg-yellow-400 disabled:opacity-50"
                        >
                          {startingStripe ? 'Preparing Secure Payment...' : `Continue to Card Payment ($${totalDue.toFixed(2)})`}
                        </button>
                      ) : stripePromise && (
                        <Elements stripe={stripePromise} options={{ clientSecret: stripeClientSecret, appearance: { theme: 'night' } }}>
                          <div className="mt-4"><PaymentElement /></div>
                          <StripePaymentConfirm onError={setCardError} />
                        </Elements>
                      )}
                    </div>
                  )}
            </div>
            {cardError && (
              <div className="text-red-400 text-sm mt-1 mb-4">{cardError}</div>
            )}

            <h2 className="text-lg font-semibold text-yellow-300 mb-2">Shipping Information</h2>
            <div className="mb-4">
              <input
                name="name"
                autoComplete="shipping name"
                value={shipping.name}
                onChange={handleShippingChange}
                required
                placeholder="Full Name"
                className="w-full px-3 py-2 rounded bg-zinc-800 border border-yellow-400/20 text-white mb-2"
              />
              <input
                name="address"
                autoComplete="shipping street-address"
                value={shipping.address}
                onChange={handleShippingChange}
                required
                placeholder="Address"
                className="w-full px-3 py-2 rounded bg-zinc-800 border border-yellow-400/20 text-white mb-2"
              />
              <input
                name="city"
                autoComplete="shipping address-level2"
                value={shipping.city}
                onChange={handleShippingChange}
                required
                placeholder="City"
                className="w-full px-3 py-2 rounded bg-zinc-800 border border-yellow-400/20 text-white mb-2"
              />
              <input
                name="state"
                autoComplete="shipping address-level1"
                value={shipping.state}
                onChange={handleShippingChange}
                required
                placeholder="State"
                className="w-full px-3 py-2 rounded bg-zinc-800 border border-yellow-400/20 text-white mb-2"
              />
              <input
                name="zip"
                autoComplete="shipping postal-code"
                value={shipping.zip}
                onChange={handleShippingChange}
                required
                placeholder="ZIP Code"
                className="w-full px-3 py-2 rounded bg-zinc-800 border border-yellow-400/20 text-white mb-2"
              />
              <input
                name="country"
                autoComplete="shipping country-name"
                value={shipping.country}
                onChange={handleShippingChange}
                required
                placeholder="Country"
                className="w-full px-3 py-2 rounded bg-zinc-800 border border-yellow-400/20 text-white"
              />
            </div>

            <div className="mb-6">
              <div className="text-lg font-bold text-yellow-400">
                Total Due: ${totalDue.toFixed(2)}
              </div>
              {walletValue > 0 && (
                <div className="text-xs text-green-400">
                  You are using ${walletValue.toFixed(2)} from your MIGISTUS Wallet
                </div>
              )}
            </div>

            {paymentMethod === 'wallet' && <button
              type="submit"
              disabled={quoteLoading}
              className="w-full bg-yellow-400 hover:bg-yellow-300 disabled:opacity-50 text-black font-bold py-3 rounded transition"
            >
            {quoteLoading ? 'Verifying Guild Price...' : 'Pay & Complete Pledge'}
            </button>}
          </form>
        </div>
      </div>
    </>
  );
}

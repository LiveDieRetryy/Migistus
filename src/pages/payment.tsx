import { useEffect, useState } from "react";
import Head from "next/head";
import MainNavbar from "@/components/nav/MainNavbar";
import { useRouter } from "next/router";
import { useAuth } from "@/context/AuthContext";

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

  if (!pledge) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black text-yellow-400">
        No pledge to pay for.
      </div>
    );
  }

  const total = (typeof pledge.price === "number" ? pledge.price : 0) * quantity;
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
            </div>
            {cardError && (
              <div className="text-red-400 text-sm mt-1 mb-4">{cardError}</div>
            )}

            <h2 className="text-lg font-semibold text-yellow-300 mb-2">Shipping Information</h2>
            <div className="mb-4">
              <input
                name="name"
                value={shipping.name}
                onChange={handleShippingChange}
                required
                placeholder="Full Name"
                className="w-full px-3 py-2 rounded bg-zinc-800 border border-yellow-400/20 text-white mb-2"
              />
              <input
                name="address"
                value={shipping.address}
                onChange={handleShippingChange}
                required
                placeholder="Address"
                className="w-full px-3 py-2 rounded bg-zinc-800 border border-yellow-400/20 text-white mb-2"
              />
              <input
                name="city"
                value={shipping.city}
                onChange={handleShippingChange}
                required
                placeholder="City"
                className="w-full px-3 py-2 rounded bg-zinc-800 border border-yellow-400/20 text-white mb-2"
              />
              <input
                name="state"
                value={shipping.state}
                onChange={handleShippingChange}
                required
                placeholder="State"
                className="w-full px-3 py-2 rounded bg-zinc-800 border border-yellow-400/20 text-white mb-2"
              />
              <input
                name="zip"
                value={shipping.zip}
                onChange={handleShippingChange}
                required
                placeholder="ZIP Code"
                className="w-full px-3 py-2 rounded bg-zinc-800 border border-yellow-400/20 text-white mb-2"
              />
              <input
                name="country"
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

            <button
              type="submit"
              className="w-full bg-yellow-400 hover:bg-yellow-300 text-black font-bold py-3 rounded transition"
            >
              Pay & Complete Pledge
            </button>
          </form>
        </div>
      </div>
    </>
  );
}

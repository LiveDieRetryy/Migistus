import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import MainNavbar from '@/components/nav/MainNavbar';

interface CartItem {
  productId: number;
  productName: string;
  productImage?: string;
  productPrice: number;
  productSlug?: string;
  quantity: number;
}

export default function CartPage() {
  const router = useRouter();
  const [items, setItems] = useState<CartItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [pricing, setPricing] = useState(true);
  const [serverTotal, setServerTotal] = useState(0);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [shipping, setShipping] = useState({
    name: '',
    address: '',
    city: '',
    state: '',
    zip: '',
    country: 'United States',
  });

  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem('migistus_cart') || '[]');
    setItems(Array.isArray(stored) ? stored : []);
  }, []);

  useEffect(() => {
    if (items.length === 0) {
      setServerTotal(0);
      setPricing(false);
      return;
    }
    let active = true;
    setPricing(true);
    fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quote: true,
        items: items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
      }),
    }).then(async (response) => {
      const data = await response.json();
      if (!active) return;
      if (!response.ok) throw new Error(data.error || 'Unable to verify cart prices');
      setServerTotal(Number(data.totalAmount || 0));
      setPricing(false);
    }).catch((quoteError) => {
      if (!active) return;
      setError(quoteError instanceof Error ? quoteError.message : 'Unable to verify cart prices');
      setPricing(false);
    });
    return () => { active = false; };
  }, [items]);

  useEffect(() => {
    fetch('/api/wallet/balance', { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) return;
        const data = await response.json();
        setWalletBalance(Number(data.balance || 0));
      });
  }, []);

  const saveItems = (nextItems: CartItem[]) => {
    setItems(nextItems);
    localStorage.setItem('migistus_cart', JSON.stringify(nextItems));
  };

  const updateQuantity = (productId: number, quantity: number) => {
    saveItems(items.map(item => (
      item.productId === productId
        ? { ...item, quantity: Math.max(1, quantity) }
        : item
    )));
  };

  const catalogTotal = items.reduce((sum, item) => (
    sum + Number(item.productPrice || 0) * item.quantity
  ), 0);
  const total = serverTotal || catalogTotal;

  const checkout = async () => {
    setSubmitting(true);
    setError('');
    try {
      if (Object.values(shipping).some((value) => !value.trim())) {
        throw new Error('Complete the shipping address before checkout');
      }
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          items: items.map(item => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
          shippingAddress: shipping,
          useWallet: true,
          notes: 'Created from cart',
        }),
      });

      if (response.status === 401) {
        router.push('/login');
        return;
      }

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to create order');
      }

      saveItems([]);
      router.push('/account/orders');
    } catch (checkoutError) {
      setError(checkoutError instanceof Error ? checkoutError.message : 'Checkout failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Head><title>Cart - MIGISTUS</title></Head>
      <MainNavbar />
      <main className="min-h-screen bg-black px-4 py-10 text-white">
        <div className="mx-auto max-w-4xl">
          <h1 className="mb-6 text-3xl font-bold text-yellow-400">Your Cart</h1>
          {error && <p className="mb-4 rounded-lg bg-red-500/10 p-3 text-red-300">{error}</p>}

          {items.length === 0 ? (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-10 text-center">
              <p className="mb-5 text-zinc-400">Your cart is empty.</p>
              <Link href="/community-drops" className="rounded-lg bg-yellow-400 px-5 py-3 font-semibold text-black">
                Browse Products
              </Link>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                {items.map(item => (
                  <div key={item.productId} className="flex items-center gap-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
                    {item.productImage && (
                      <img src={item.productImage} alt={item.productName} className="h-20 w-20 rounded-lg object-cover" />
                    )}
                    <div className="flex-1">
                      <h2 className="font-semibold">{item.productName}</h2>
                      <p className="text-sm text-zinc-400">${Number(item.productPrice || 0).toFixed(2)} each</p>
                    </div>
                    <input
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={event => updateQuantity(item.productId, Number(event.target.value) || 1)}
                      className="w-20 rounded border border-zinc-700 bg-zinc-800 px-2 py-2 text-center"
                      aria-label={`Quantity for ${item.productName}`}
                    />
                    <button
                      onClick={() => saveItems(items.filter(current => current.productId !== item.productId))}
                      className="text-red-400 hover:text-red-300"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-6 grid gap-6 rounded-xl border border-yellow-500/20 bg-zinc-900 p-5 lg:grid-cols-2">
                <div>
                  <h2 className="text-lg font-bold text-yellow-300">Shipping address</h2>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {[
                      ['name', 'Full name', 'name'],
                      ['address', 'Street address', 'street-address'],
                      ['city', 'City', 'address-level2'],
                      ['state', 'State', 'address-level1'],
                      ['zip', 'Postal code', 'postal-code'],
                      ['country', 'Country', 'country-name'],
                    ].map(([key, label, autoComplete]) => (
                      <label key={key} className={key === 'name' || key === 'address' ? 'sm:col-span-2' : ''}>
                        <span className="sr-only">{label}</span>
                        <input
                          value={shipping[key as keyof typeof shipping]}
                          onChange={(event) => setShipping((current) => ({ ...current, [key]: event.target.value }))}
                          autoComplete={`shipping ${autoComplete}`}
                          placeholder={label}
                          required
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-3"
                        />
                      </label>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col justify-between">
                  <div className="rounded-lg bg-zinc-950/50 p-4">
                    <div className="flex justify-between text-sm text-zinc-400"><span>Current guild price</span><span>{pricing ? 'Verifying...' : `$${total.toFixed(2)}`}</span></div>
                    <div className="mt-2 flex justify-between text-sm text-zinc-400"><span>MIGISTUS Wallet</span><span>{walletBalance === null ? 'Sign in to view' : `$${walletBalance.toFixed(2)}`}</span></div>
                    <div className="mt-4 flex justify-between border-t border-zinc-800 pt-4 text-xl font-bold"><span>Total</span><span>${total.toFixed(2)}</span></div>
                    <p className="mt-3 text-xs text-zinc-500">Funds remain in MIGISTUS escrow. If the final guild price drops, the difference is returned to your wallet.</p>
                    {walletBalance !== null && walletBalance < total && <p className="mt-3 text-sm text-amber-300">Insufficient wallet balance. Add funds before checkout.</p>}
                  </div>
                  <button
                    onClick={checkout}
                    disabled={submitting || pricing || total <= 0 || (walletBalance !== null && walletBalance < total)}
                    className="mt-4 rounded-lg bg-yellow-400 px-6 py-3 font-bold text-black disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting ? 'Creating Order...' : 'Pay from Wallet'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </main>
    </>
  );
}

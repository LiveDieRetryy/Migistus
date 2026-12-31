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

  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem('migistus_cart') || '[]');
    setItems(Array.isArray(stored) ? stored : []);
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

  const total = items.reduce((sum, item) => (
    sum + Number(item.productPrice || 0) * item.quantity
  ), 0);

  const checkout = async () => {
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          items: items.map(item => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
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
              <div className="mt-6 flex items-center justify-between rounded-xl border border-yellow-500/20 bg-zinc-900 p-5">
                <span className="text-xl font-bold">Total: ${total.toFixed(2)}</span>
                <button
                  onClick={checkout}
                  disabled={submitting || total <= 0}
                  className="rounded-lg bg-yellow-400 px-6 py-3 font-bold text-black disabled:opacity-50"
                >
                  {submitting ? 'Creating Order...' : 'Checkout'}
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </>
  );
}

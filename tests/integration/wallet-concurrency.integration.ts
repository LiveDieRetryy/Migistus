import assert from 'node:assert/strict';
import test from 'node:test';
import dotenv from 'dotenv';
import path from 'path';
import { sql } from '@vercel/postgres';
import bcrypt from 'bcryptjs';
import { db } from '../../src/lib/db';

dotenv.config({ path: path.join(process.cwd(), '.env.local'), quiet: true });

test('wallet purchases and transfers remain atomic under concurrency', async () => {
  if (!process.env.POSTGRES_URL) {
    return;
  }

  const suffix = `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
  const passwordHash = await bcrypt.hash('IntegrationTestPassword!', 10);
  const userIds: number[] = [];
  let productId: number | null = null;
  let orderPrefix = '';

  try {
    for (const [index, wallet] of [10, 10, 0].entries()) {
      const result = await sql`
        INSERT INTO users (
          username, email, password_hash, tier, email_verified, wallet
        ) VALUES (
          ${`integration_wallet_${suffix}_${index}`},
          ${`integration-wallet-${suffix}-${index}@example.com`},
          ${passwordHash},
          'Initiate',
          true,
          ${wallet}
        )
        RETURNING id
      `;
      userIds.push(Number(result.rows[0].id));
    }

    const product = await sql`
      INSERT INTO products (
        name, slug, description, price, category, stage, status
      ) VALUES (
        'Integration wallet product',
        ${`integration-wallet-${suffix}`},
        'Temporary integration fixture',
        7,
        'Test',
        'community-drops',
        'active'
      )
      RETURNING id
    `;
    productId = Number(product.rows[0].id);
    orderPrefix = `INTEGRATION-${suffix}`;

    const purchaseAttempts = await Promise.allSettled(
      [0, 1, 2].map((attempt) => db.createWalletOrder(userIds[0], {
        orderNumber: `${orderPrefix}-P-${attempt}`,
        totalAmount: 7,
        items: [{
          productId: productId!,
          productName: 'Integration wallet product',
          quantity: 1,
          unitPrice: 7,
          totalPrice: 7,
        }],
      }))
    );

    assert.equal(
      purchaseAttempts.filter((result) => result.status === 'fulfilled').length,
      1
    );
    const rejectedPurchases = purchaseAttempts.filter(
      (result): result is PromiseRejectedResult => result.status === 'rejected'
    );
    assert.ok(rejectedPurchases.every(
      (result) => result.reason instanceof Error
        && result.reason.message === 'Insufficient funds'
    ));

    const purchaseBalance = await sql`
      SELECT wallet FROM users WHERE id = ${userIds[0]}
    `;
    assert.equal(Number(purchaseBalance.rows[0].wallet), 3);

    const transferAttempts = await Promise.allSettled([
      db.transferFunds(userIds[1], userIds[2], 6, 'Integration transfer 1'),
      db.transferFunds(userIds[1], userIds[2], 6, 'Integration transfer 2'),
    ]);
    assert.equal(
      transferAttempts.filter((result) => result.status === 'fulfilled').length,
      1
    );

    const balances = await sql`
      SELECT id, wallet
      FROM users
      WHERE id = ANY(${userIds})
      ORDER BY id
    `;
    const balanceById = new Map(
      balances.rows.map((row) => [Number(row.id), Number(row.wallet)])
    );
    assert.equal(balanceById.get(userIds[1]), 4);
    assert.equal(balanceById.get(userIds[2]), 6);

    const paymentIntentId = `pi_integration_${suffix}`;
    const depositAttempts = await Promise.allSettled([
      db.creditWalletFromStripe({
        userId: userIds[1],
        amount: 2,
        paymentIntentId,
      }),
      db.creditWalletFromStripe({
        userId: userIds[1],
        amount: 2,
        paymentIntentId,
      }),
    ]);
    assert.equal(
      depositAttempts.filter((result) => result.status === 'fulfilled' && result.value !== null).length,
      1
    );

    const refundAttempts = await Promise.allSettled([
      db.refundWalletFromStripe({
        paymentIntentId,
        refundId: `re_integration_${suffix}`,
        amount: 1,
      }),
      db.refundWalletFromStripe({
        paymentIntentId,
        refundId: `re_integration_${suffix}`,
        amount: 1,
      }),
    ]);
    assert.equal(
      refundAttempts.filter((result) => result.status === 'fulfilled' && result.value !== null).length,
      1
    );

    const depositTransactions = await sql`
      SELECT external_reference
      FROM wallet_transactions
      WHERE external_reference IN (
        ${paymentIntentId},
        ${`refund:re_integration_${suffix}`}
      )
    `;
    assert.equal(depositTransactions.rows.length, 2);

    const review = await sql`
      INSERT INTO product_reviews (
        product_id, user_id, rating, content, status
      ) VALUES (
        ${productId}, ${userIds[0]}, 5, 'Integration review', 'published'
      )
      RETURNING id
    `;
    await Promise.all(userIds.map((userId) => db.updateReviewHelpful(
      Number(review.rows[0].id),
      userId,
      true
    )));
    const helpfulReview = await sql`
      SELECT helpful_count, not_helpful_count
      FROM product_reviews
      WHERE id = ${Number(review.rows[0].id)}
    `;
    assert.equal(Number(helpfulReview.rows[0].helpful_count), 3);
    assert.equal(Number(helpfulReview.rows[0].not_helpful_count), 0);

    const orderCount = await sql`
      SELECT COUNT(*)::int AS count
      FROM orders
      WHERE order_number LIKE ${`${orderPrefix}%`}
    `;
    assert.equal(orderCount.rows[0].count, 1);
  } finally {
    if (orderPrefix) {
      await sql`
        DELETE FROM orders
        WHERE order_number LIKE ${`${orderPrefix}%`}
      `;
    }
    await sql`
      DELETE FROM stripe_events
      WHERE id LIKE ${`pi_integration_${suffix}`}
    `;
    if (productId) {
      await sql`DELETE FROM products WHERE id = ${productId}`;
    }
    for (const userId of userIds.reverse()) {
      await sql`DELETE FROM users WHERE id = ${userId}`;
    }
  }
});

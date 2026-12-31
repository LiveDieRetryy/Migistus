import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { sql } from '@vercel/postgres';

dotenv.config({ path: path.join(process.cwd(), '.env.local'), quiet: true });

interface CatalogProduct {
  name: string;
  slug: string;
  description: string;
  image?: string;
  category?: string;
  price?: number;
  goal?: number;
}

async function main() {
  const catalogPath = path.join(process.cwd(), 'public', 'data', 'products.json');
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8')) as CatalogProduct[];
  const candidate = catalog[0];
  if (!candidate) throw new Error('The product catalog is empty');

  const existing = await sql`
    SELECT id, slug FROM products WHERE slug = ${candidate.slug} LIMIT 1
  `;
  if (existing.rows[0]) {
    await sql`
      UPDATE products
      SET details = ${JSON.stringify({
        supplier: {
          name: 'MIGISTUS Partners',
          rating: 5,
          verified: true,
          location: 'MIGISTUS Verified'
        },
        warranty: 'Covered by the MIGISTUS 1-year hardware support guarantee.',
        returnPolicy: '30-day returns for unused products in original packaging.',
        shipping: {
          free: true,
          estimatedDays: 7,
          regions: ['United States']
        },
        faqs: [
          {
            question: 'When will this product ship?',
            answer: 'If the drop reaches its goal, fulfillment begins after the drop closes. Estimated delivery is 7 days.'
          },
          {
            question: 'What happens if the voting target is not reached?',
            answer: 'The product remains in voting until the next lifecycle review.'
          }
        ]
      })}::jsonb
      WHERE id = ${existing.rows[0].id}
    `;
    process.stdout.write(`Existing product ${existing.rows[0].id} (${candidate.slug})`);
    return;
  }

  const created = await sql`
    INSERT INTO products (
      name, slug, description, price, image, category, stage,
      stage_entered_at, goal, votes, pledges, featured, status,
      timeframe, details, created_at, updated_at
    ) VALUES (
      ${candidate.name},
      ${candidate.slug},
      ${candidate.description},
      ${candidate.price || 0},
      ${candidate.image || null},
      ${candidate.category || 'General'},
      'voting',
      CURRENT_TIMESTAMP,
      ${candidate.goal || 100},
      0,
      0,
      false,
      'active',
      '30 days',
      ${JSON.stringify({
        supplier: {
          name: 'MIGISTUS Partners',
          rating: 5,
          verified: true,
          location: 'MIGISTUS Verified'
        },
        warranty: 'Covered by the MIGISTUS 1-year hardware support guarantee.',
        returnPolicy: '30-day returns for unused products in original packaging.',
        shipping: {
          free: true,
          estimatedDays: 7,
          regions: ['United States']
        },
        faqs: [
          {
            question: 'When will this product ship?',
            answer: 'If the drop reaches its goal, fulfillment begins after the drop closes. Estimated delivery is 7 days.'
          },
          {
            question: 'What happens if the voting target is not reached?',
            answer: 'The product remains in voting until the next lifecycle review.'
          }
        ]
      })}::jsonb,
      CURRENT_TIMESTAMP,
      CURRENT_TIMESTAMP
    )
    RETURNING *
  `;

  await sql`
    INSERT INTO product_stage_history (
      product_id, from_stage, to_stage, reason, actor
    ) VALUES (
      ${created.rows[0].id},
      NULL,
      'voting',
      'Initial product seeded into the voting lifecycle',
      'system:seed'
    )
  `;

  process.stdout.write(`Created product ${created.rows[0].id} (${candidate.slug})`);
}

main().catch((error) => {
  console.error('Failed to seed first product:', error);
  process.exitCode = 1;
});

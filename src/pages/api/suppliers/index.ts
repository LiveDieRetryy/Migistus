import { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      // Get all supplier profiles
      const result = await sql`
        SELECT
          sp.id, sp.user_id, sp.company_name, sp.slug, sp.logo, sp.banner,
          sp.description, sp.website, sp.email, sp.phone, sp.address, sp.country,
          sp.certifications, sp.product_categories, sp.social_links, sp.rating,
          sp.total_reviews, sp.total_products, sp.is_verified, sp.is_active,
          sp.created_at, sp.updated_at,
          u.username
        FROM supplier_profiles sp
        JOIN users u ON sp.user_id = u.id
        WHERE sp.is_active = true
        ORDER BY sp.created_at DESC
      `;
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      res.status(200).json(result.rows.map((supplier) => ({
        id: String(supplier.id),
        userId: Number(supplier.user_id),
        name: supplier.company_name,
        companyName: supplier.company_name,
        username: supplier.username,
        slug: supplier.slug,
        email: supplier.email,
        phone: supplier.phone,
        address: supplier.address,
        country: supplier.country,
        avatar: supplier.logo,
        banner: supplier.banner,
        description: supplier.description,
        website: supplier.website,
        productCategories: supplier.product_categories || [],
        certifications: supplier.certifications || [],
        joinedDate: supplier.created_at,
        rating: Number(supplier.rating || 0),
        totalProducts: Number(supplier.total_products || 0),
        status: supplier.is_active ? 'active' : 'suspended',
        verified: Boolean(supplier.is_verified),
      })));
    } catch (error) {
      console.error('Error reading suppliers:', error);
      res.status(500).json({ error: 'Failed to load suppliers' });
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}

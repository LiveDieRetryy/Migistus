// pages/api/products/index.ts
import type { NextApiRequest, NextApiResponse } from "next";
import { db } from '@/lib/db';
import { appCache as cache } from '@/lib/cache';
import { requireAdmin } from '@/lib/session';
import { sanitizeRichText } from '@/lib/htmlSanitizer';
import { normalizeProductNumbers } from '@/lib/products';
import { getSessionFromRequest } from '@/lib/session';
import { requireStaffApproval } from '@/lib/staffApprovals';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') {
      const { stage, category, featured } = req.query;
      
      // Create cache key based on query params
      const cacheKey = `products:${stage || 'all'}:${category || 'all'}:${featured || 'all'}`;
      
      // Try to get from cache first
      const cached = cache.get(cacheKey);
      if (cached) {
        console.log('API: Returning cached products');
        return res.status(200).json(cached);
      }
      
      let products = await db.getProducts();
      const session = await getSessionFromRequest(req);
      if (session?.tier !== 'Admin') {
        products = products.filter((product) =>
          !['pending', 'pending-review', 'rejected', 'draft'].includes(String(product.status))
          && !['pending', 'pending-review', 'rejected', 'draft'].includes(String(product.stage))
        );
      }
      if (stage) products = products.filter((product) => product.stage === stage);
      if (category) products = products.filter((product) => product.category === category);
      if (featured !== undefined) {
        products = products.filter((product) => product.featured === (featured === 'true'));
      }

      const sanitizedProducts = products.map((product: any) => normalizeProductNumbers({
        ...product,
        description: sanitizeRichText(product.description),
        fullDescription: product.fullDescription
          ? sanitizeRichText(product.fullDescription)
          : product.fullDescription,
      }));
      
      console.log('API: Returning products:', sanitizedProducts.length);
      console.log('API: Pending review products:', 0);
      
      const stages = {
        voting: sanitizedProducts.filter((p: Record<string, unknown>) => p.stage === 'voting').length,
        comingSoon: sanitizedProducts.filter((p: Record<string, unknown>) => p.stage === 'coming-soon').length,
        communityDrops: sanitizedProducts.filter((p: Record<string, unknown>) => p.stage === 'community-drops').length,
        recentlyCompleted: sanitizedProducts.filter((p: Record<string, unknown>) => p.stage === 'recently-completed').length
      };
      console.log('API: Stage breakdown:', stages);
      
      const response = { products: sanitizedProducts, totalProducts: sanitizedProducts.length };
      
      // Cache for 60 seconds
      cache.set(cacheKey, response, 60 * 1000);
      
      return res.status(200).json(response);
    }

    if (req.method === 'POST') {
      const session = await requireAdmin(req, res);
      if (!session) return;
      const newProduct = await db.createProduct(req.body);
      // Invalidate all product list caches
      cache.invalidatePattern('products:.*');
      return res.status(201).json({ success: true, product: newProduct });
    }

    if (req.method === 'PUT') {
      const session = await requireAdmin(req, res);
      if (!session) return;
      const { id, ...updateData } = req.body;
      if (!id) return res.status(400).json({ error: 'Product ID required' });
      
      const updated = await db.updateProduct(id, updateData);
      // Invalidate all product list caches
      cache.invalidatePattern('products:.*');
      return res.status(200).json({ success: true, product: updated });
    }

    if (req.method === 'DELETE') {
      const session = await requireAdmin(req, res);
      if (!session) return;
      const { id } = req.query;
      if (!id) return res.status(400).json({ error: 'Missing ID to delete' });
      if (!await requireStaffApproval(
        req, res, session, 'product_delete', 'product', String(id), {}
      )) return;
      
      await db.deleteProduct(parseInt(id as string));
      // Invalidate all product list caches
      cache.invalidatePattern('products:.*');
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error: unknown) {
    console.error('Products API error:', error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Internal server error'
    });
  }
}

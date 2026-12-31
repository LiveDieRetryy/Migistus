import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

interface Supplier {
  id: string;
  name: string;
  email: string;
  password: string;
  supplierCode: string;
  companyName: string;
  status: 'active' | 'pending' | 'suspended';
  joinedDate: string;
  contactPerson: string;
  phone: string;
  address: string;
  productCategories: string[];
  totalProducts: number;
  totalSales: number;
  rating: number;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session) return;

  if (req.method === 'GET') {
    try {
      const suppliers = await db.getAllSuppliers();
      
      // Return suppliers without passwords for security
      const safeSuppliers = suppliers.map((supplier: any) => ({
        id: supplier.id,
        name: supplier.name,
        email: supplier.email,
        supplierCode: supplier.supplier_code,
        companyName: supplier.company_name,
        status: supplier.is_active ? 'active' : 'suspended',
        joinedDate: supplier.created_at,
        contactPerson: supplier.contact_person,
        phone: supplier.phone,
        address: supplier.address,
        productCategories: supplier.product_categories || [],
        totalProducts: supplier.total_products || 0,
        totalSales: supplier.total_sales || 0,
        rating: supplier.rating || 0,
        userId: supplier.user_id,
        suspensionReason: supplier.suspension_reason,
        suspendedAt: supplier.suspended_at,
      }));

      return res.status(200).json({ suppliers: safeSuppliers });
    } catch (error) {
      console.error('Error fetching suppliers:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  } else if (req.method === 'PUT') {
    const userId = Number(req.body.userId);
    const suspended = req.body.suspended === true;
    const reason = String(req.body.reason || '').trim();
    if (!Number.isInteger(userId) || (suspended && !reason)) {
      return res.status(400).json({ error: 'Supplier and suspension reason are required' });
    }
    const profile = await db.setSupplierSuspended(userId, suspended, reason);
    if (!profile) return res.status(404).json({ error: 'Verified supplier profile not found' });
    await db.createNotification({
      userId,
      type: 'system_update',
      title: suspended ? 'Supplier account suspended' : 'Supplier account restored',
      message: suspended
        ? `Your supplier profile and product submission access are suspended. Reason: ${reason}`
        : 'MIGISTUS restored your supplier profile and product submission access.',
      actionUrl: '/supplier-dashboard',
      actionText: 'View status',
      metadata: { suspended, reason },
      priority: 'high',
    });
    return res.status(200).json({ profile });
  } else {
    res.setHeader('Allow', ['GET', 'PUT']);
    res.status(405).json({ error: 'Method not allowed' });
  }
}

// pages/api/refunds/index.ts
import type { NextApiRequest, NextApiResponse } from "next";
import { db } from "@/lib/db";
import { getSessionFromRequest, requireAdmin } from "@/lib/session";
import { RefundValidationError } from "@/lib/refunds";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (req.method === "GET") {
      const session = await requireAdmin(req, res);
      if (!session) return;

      const refunds = await db.getAllRefunds();
      return res.status(200).json(refunds);
    } else if (req.method === "POST") {
      const session = await getSessionFromRequest(req);
      if (!session) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Create new refund request
      const { orderId, orderItemId, amount, reason, description } = req.body;
      
      const numericOrderId = Number(orderId);
      const numericAmount = Number(amount);
      if (!Number.isInteger(numericOrderId) || !reason || !Number.isFinite(numericAmount)) {
        return res.status(400).json({ error: "Invalid or missing orderId, amount, or reason" });
      }

      const refund = await db.createRefund({
        orderId: numericOrderId,
        userId: session.userId,
        amount: numericAmount,
        reason,
        description,
        orderItemId: Number.isInteger(Number(orderItemId)) ? Number(orderItemId) : undefined,
      });
      return res.status(201).json({ success: true, refund });
    } else if (req.method === "PUT") {
      const session = await requireAdmin(req, res);
      if (!session) return;

      // Update refund status
      const { id, status } = req.body;
      
      if (!id || !status) {
        return res.status(400).json({ error: "Missing id or status" });
      }

      const refund = await db.updateRefund(id, { status });
      return res.status(200).json({ success: true, refund });
    } else {
      res.setHeader("Allow", ["GET", "POST", "PUT"]);
      res.status(405).end(`Method ${req.method} Not Allowed`);
    }
  } catch (err) {
    console.error('Error handling refund request:', err);
    if (err instanceof RefundValidationError) {
      return res.status(err.status).json({ error: err.message });
    }
    res.status(500).json({ error: "Failed to process refund request" });
  }
}


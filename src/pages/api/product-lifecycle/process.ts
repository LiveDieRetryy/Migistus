import { NextApiRequest, NextApiResponse } from "next";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { safeSecretEqual } from "@/lib/security";

interface Product {
  id: number;
  name: string;
  votes: number;
  stage?: string;
  stage_entered_at?: string;
  promoted_at?: string;
  completed_at?: string;
}

interface LifecycleConfig {
  voting_to_coming_soon_threshold: number;
  coming_soon_duration: number;
  community_drops_duration: number;
  auto_promotion_enabled: boolean;
}

const processProductLifecycle = async (products: any[], config: any) => {
  const now = new Date();
  const promotions: Array<{ productId: number; fromStage: string; toStage: string; reason: string }> = [];

  for (const product of products) {
    const currentStage = product.stage || "voting";
    const stageEnteredAt = product.stage_entered_at ? new Date(product.stage_entered_at) : now;
    const daysSinceStageEntered = Math.floor((now.getTime() - stageEnteredAt.getTime()) / (1000 * 60 * 60 * 24));

    switch (currentStage) {
      case "voting":
        if (
          product.votes >= config.voting_to_coming_soon_threshold &&
          daysSinceStageEntered >= 7 &&
          now.getDay() === 5
        ) {
          await db.selectProductionColors(product.id);
          await db.updateProductStage(product.id, "coming-soon", now.toISOString());
          promotions.push({
            productId: product.id,
            fromStage: "voting",
            toStage: "coming-soon",
            reason: `Reached ${config.voting_to_coming_soon_threshold} votes threshold`
          });
        }
        break;

      case "coming-soon":
        if (daysSinceStageEntered >= config.coming_soon_duration && now.getDay() === 5) {
          await db.updateProductStage(product.id, "community-drops", now.toISOString());
          promotions.push({
            productId: product.id,
            fromStage: "coming-soon",
            toStage: "community-drops",
            reason: `Completed ${config.coming_soon_duration} days in coming-soon stage`
          });
        }
        break;

      case "community-drops":
        if (daysSinceStageEntered >= config.community_drops_duration) {
          await db.updateProductStage(product.id, "recently-completed", now.toISOString());
          await db.settleProductEscrows(product.id);
          promotions.push({
            productId: product.id,
            fromStage: "community-drops",
            toStage: "recently-completed",
            reason: `Completed ${config.community_drops_duration} days in community-drops stage`
          });
        }
        break;
    }
  }

  return promotions;
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === "POST") {
    const cronSecret = req.headers['x-cron-secret'];
    const validCronSecret = safeSecretEqual(
      Array.isArray(cronSecret) ? cronSecret[0] : cronSecret,
      process.env.CRON_SECRET
    );

    if (!validCronSecret) {
      const session = await requireAdmin(req, res);
      if (!session) return;
    }

    try {
      const config = await db.getProductLifecycleConfig();

      if (!config.auto_promotion_enabled) {
        return res.status(200).json({ 
          message: "Auto-promotion is disabled",
          promotions: [],
          processedCount: 0
        });
      }

      const products = await db.getProductsForLifecycleProcessing();
      const promotions = await processProductLifecycle(products, config);

      // Log promotions for tracking
      if (promotions.length > 0) {
        console.log("Product lifecycle promotions:", promotions);
      }

      res.status(200).json({
        message: "Product lifecycle processed successfully",
        promotions,
        processedCount: products.length,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error("Error processing product lifecycle:", error);
      res.status(500).json({ error: "Failed to process product lifecycle" });
    }
  }

  else if (req.method === "GET") {
    const session = await requireAdmin(req, res);
    if (!session) return;

    // Get status of all products and their stages
    try {
      const config = await db.getProductLifecycleConfig();
      const stageStats = await db.getProductStageStats();
      
      const totalProducts = Object.values(stageStats).reduce((sum: number, count) => sum + (count as number), 0);

      res.status(200).json({
        config: {
          votingToComingSoonThreshold: config.voting_to_coming_soon_threshold,
          comingSoonDuration: config.coming_soon_duration,
          communityDropsDuration: config.community_drops_duration,
          autoPromotionEnabled: config.auto_promotion_enabled
        },
        stageStats,
        totalProducts,
        autoPromotionEnabled: config.auto_promotion_enabled
      });

    } catch (error) {
      console.error("Error getting lifecycle status:", error);
      res.status(500).json({ error: "Failed to get lifecycle status" });
    }
  }

  else {
    res.setHeader("Allow", ["GET", "POST"]);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}

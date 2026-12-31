import type { NextApiRequest, NextApiResponse } from "next";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { requireStaffApproval } from '@/lib/staffApprovals';
import { createHash } from 'crypto';

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  })[character] || character);
}

function selectRecipients(
  users: any[],
  targetType: string,
  tiers: string[],
  senderId: number
) {
  return users.filter((user) => {
    if (user.banned || Number(user.id) === senderId || !user.email) return false;
    if (targetType === 'all') return true;
    if (targetType === 'marketing_optin') return user.agree_to_marketing === true;
    if (targetType === 'specific_tiers') return tiers.includes(user.tier);
    return false;
  });
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session) return;

  if (req.method === "GET") {
    try {
      const campaigns = await db.getEmailCampaigns();
      return res.status(200).json({ campaigns });
    } catch (error) {
      console.error('Error in email campaigns GET:', error);
      return res.status(500).json({ error: "Failed to fetch email campaigns" });
    }
  }
  
  if (req.method === "POST") {
    try {
      const { 
        name,
        subject, 
        content,
        targetAudience,
        sendImmediately,
        scheduledFor,
        channel = 'inbox',
      } = req.body;
      
      if (!subject || !content || !name) {
        return res.status(400).json({ error: "Name, subject, and content are required" });
      }
      
      if (!['inbox', 'email', 'both'].includes(channel)) {
        return res.status(400).json({ error: 'Invalid campaign channel' });
      }
      const users = await db.getAllUsers();
      const targetUsers = selectRecipients(
        users,
        targetAudience?.type || 'all',
        targetAudience?.tiers || [],
        session.userId
      );
      
      if (targetUsers.length === 0) {
        return res.status(400).json({ error: "No users match the target criteria" });
      }
      const requestKey = createHash('sha256')
        .update([
          session.userId,
          name,
          subject,
          content,
          channel,
          JSON.stringify(targetAudience || {}),
        ].join('|'))
        .digest('hex');

      if (req.body.previewOnly === true) {
        return res.status(200).json({
          preview: {
            recipientCount: targetUsers.length,
            inboxRecipients: channel === 'inbox' || channel === 'both' ? targetUsers.length : 0,
            emailRecipients: channel === 'email' || channel === 'both'
              ? targetUsers.filter((user) => user.agree_to_marketing === true).length
              : 0,
            sample: targetUsers.slice(0, 5).map((user) => ({
              id: user.id,
              username: user.username,
              email: user.email,
              tier: user.tier,
            })),
          },
          requestKey,
        });
      }
      if (!await requireStaffApproval(
        req,
        res,
        session,
        sendImmediately ? 'campaign_send' : 'campaign_schedule',
        'campaign',
        requestKey,
        { name, subject, channel, targetAudience, recipientCount: targetUsers.length }
      )) return;

      const duplicate = await db.getCampaignByRequestKey(requestKey);
      if (duplicate) {
        return res.status(409).json({
          error: 'This exact campaign was already created by you.',
          campaign: duplicate,
        });
      }
      
      const campaign = await db.createEmailCampaign({
        name,
        subject,
        content,
        targetTier: targetAudience.tiers?.[0] || null,
        status: sendImmediately ? 'sending' : 'scheduled',
        scheduledFor,
        senderId: session.userId,
        channel,
        targetAudience,
        requestKey,
        targetedCount: targetUsers.length,
      });
      
      if (sendImmediately) {
        let inboxCount = 0;
        let emailCount = 0;
        let failedCount = 0;
        
        for (const user of targetUsers) {
          try {
            const personalizedContent = content
              .replace(/{{firstName}}/g, user.first_name || user.username)
              .replace(/{{username}}/g, user.username)
              .replace(/{{tier}}/g, user.tier || 'Member');
            const personalizedSubject = subject
              .replace(/{{firstName}}/g, user.first_name || user.username)
              .replace(/{{username}}/g, user.username);

            if (channel === 'inbox' || channel === 'both') {
              await db.sendStaffDirectMessage({
                senderId: session.userId,
                recipientId: Number(user.id),
                content: `${personalizedSubject}\n\n${personalizedContent}`,
              });
              inboxCount++;
            }

            if ((channel === 'email' || channel === 'both') && user.agree_to_marketing === true) {
              await db.queueEmail({
                recipientEmail: user.email,
                recipientName: user.first_name || user.username,
                subject: personalizedSubject,
                textContent: personalizedContent,
                htmlContent: `<div style="white-space:pre-wrap">${escapeHtml(personalizedContent)}</div>`,
                priority: 'normal',
              });
              emailCount++;
            }
          } catch (error) {
            console.error(`Failed to send email to ${user.email}:`, error);
            failedCount++;
          }
        }
        
        await db.updateEmailCampaign(campaign.id, {
          status: 'completed',
          sentAt: new Date().toISOString(),
          inboxCount,
          emailCount,
          failedCount,
        });
        
        return res.status(201).json({
          success: true,
          message: 'Campaign delivered',
          campaign,
          delivery: {
            targeted: targetUsers.length,
            inbox: inboxCount,
            emailQueued: emailCount,
            failed: failedCount,
            emailOptInRequired: true,
          },
        });
      }
      
      return res.status(201).json({ 
        success: true, 
        message: "Campaign scheduled successfully",
        campaign
      });
    } catch (error) {
      console.error('Error in email campaign POST:', error);
      return res.status(500).json({ error: "Failed to create email campaign" });
    }
  }
  
  res.setHeader("Allow", ["GET", "POST"]);
  return res.status(405).end(`Method ${req.method} Not Allowed`);
}

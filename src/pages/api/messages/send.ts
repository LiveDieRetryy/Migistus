// pages/api/messages/send.ts
import { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { emitChatMessage } from '@/utils/socketEmitter';
import { getSessionFromRequest } from '@/lib/session';
import { db } from '@/lib/db';
import { sendEmail, emailTemplates } from '@/lib/email';
import { APP_URL } from '@/lib/email';
import { getClientIp, isRateLimited } from '@/lib/rateLimit';

// Helper function to check if user1 follows user2
async function checkIfFollowing(userId1: number, userId2: number): Promise<boolean> {
  try {
    return await db.isFollowing(userId1, userId2);
  } catch (error) {
    console.error('Error checking follow status:', error);
    return false;
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Get user from session
    const session = await getSessionFromRequest(req);
    
    if (!session) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    const userId = session.userId;

    const { conversationId, recipientId, content, replyToId } = req.body;

    if (isRateLimited(`message-send:${userId}:${getClientIp(req)}`, 30, 60 * 1000)) {
      return res.status(429).json({ error: 'You are sending messages too quickly. Please wait a moment.' });
    }
    if (typeof content !== 'string' || content.trim().length === 0) {
      return res.status(400).json({ error: 'Message content is required' });
    }
    if (content.length > 5000) {
      return res.status(400).json({ error: 'Message is too long' });
    }
    if (!conversationId && (!Number.isInteger(Number(recipientId)) || Number(recipientId) === userId)) {
      return res.status(400).json({ error: 'A different valid recipient is required' });
    }

    let finalConversationId = conversationId;
    let conversationStatus = 'accepted'; // Default status

    // If no conversationId (or empty string), create or find one
    if ((!conversationId || conversationId === '') && recipientId) {
      const existingConversation = await sql`
        SELECT id, status FROM conversations 
        WHERE (user1_id = ${userId} AND user2_id = ${recipientId}) 
        OR (user1_id = ${recipientId} AND user2_id = ${userId})
      `;

      if (existingConversation.rows.length > 0) {
        finalConversationId = existingConversation.rows[0].id;
        conversationStatus = existingConversation.rows[0].status || 'accepted';
      } else {
        // Check if recipient follows sender back
        const recipientFollowsSender = await checkIfFollowing(recipientId, userId);
        const recipient = await db.getUserById(Number(recipientId));
        if (!recipient) {
          return res.status(404).json({ error: 'Recipient not found' });
        }
        const recipientProfile = await db.getUserProfile(Number(recipientId));
        const recipientPrivacy = recipientProfile?.privacy || {};
        const senderFollowsRecipient = await checkIfFollowing(userId, Number(recipientId));
        const messagePermission = recipientPrivacy.messages || 'members';
        if (
          messagePermission === 'none'
          || (messagePermission === 'following' && !senderFollowsRecipient)
        ) {
          return res.status(403).json({ error: 'This member is not accepting new messages.' });
        }
        
        const isMIGISTUSStaff = session.tier === 'Admin';
        const isApprovedSupplier = recipient.tier === 'Supplier'
          && Boolean((await db.getSupplierProfileByUserId(Number(recipientId)))?.is_active);
        conversationStatus = recipientFollowsSender || isMIGISTUSStaff || isApprovedSupplier
          ? 'accepted'
          : 'pending';
        
        console.log(`[send] Creating NEW conversation:`);
        console.log(`  - Sender: ${userId}`);
        console.log(`  - Recipient: ${recipientId}`);
        console.log(`  - Recipient follows sender back: ${recipientFollowsSender}`);
        console.log(`  - Conversation status: ${conversationStatus}`);
        
        // Create new conversation with status (or without if column doesn't exist)
        try {
          const newConversation = await sql`
            INSERT INTO conversations (user1_id, user2_id, created_at, status, initiated_by) 
            VALUES (${userId}, ${recipientId}, NOW(), ${conversationStatus}, ${userId}) 
            RETURNING id
          `;
          finalConversationId = newConversation.rows[0].id;
        } catch (statusError: any) {
          // If status column doesn't exist, create without it
          if (statusError.message?.includes('column "status"') || statusError.message?.includes('column "initiated_by"')) {
            console.log('[send] Status column not found, creating conversation without status');
            const newConversation = await sql`
              INSERT INTO conversations (user1_id, user2_id, created_at) 
              VALUES (${userId}, ${recipientId}, NOW()) 
              RETURNING id
            `;
            finalConversationId = newConversation.rows[0].id;
          } else {
            throw statusError;
          }
        }
      }
    }

    // Verify user is part of this conversation
    if (!finalConversationId) {
      console.error('[send] No conversation ID available');
      return res.status(400).json({ error: 'No conversation ID' });
    }

    const conversation = await sql`
      SELECT * FROM conversations 
      WHERE id = ${finalConversationId} AND (user1_id = ${userId} OR user2_id = ${userId})
    `;

    console.log('[send] Conversation verification:', {
      conversationId: finalConversationId,
      userId,
      found: conversation.rows.length
    });

    if (conversation.rows.length === 0) {
      return res.status(403).json({ error: 'Access denied - not part of conversation' });
    }
    const recipientIdForConversation = Number(
      Number(conversation.rows[0].user1_id) === userId
        ? conversation.rows[0].user2_id
        : conversation.rows[0].user1_id
    );
    const recipientProfile = await db.getUserProfile(recipientIdForConversation);
    const messagePermission = recipientProfile?.privacy?.messages || 'members';
    const followsRecipient = await checkIfFollowing(userId, recipientIdForConversation);
    if (
      messagePermission === 'none'
      || (messagePermission === 'following' && !followsRecipient)
    ) {
      return res.status(403).json({ error: 'This member is not accepting new messages.' });
    }
    if (
      conversation.rows[0].status === 'pending'
      && Number(conversation.rows[0].initiated_by) !== userId
    ) {
      return res.status(403).json({ error: 'Accept the message request before replying.' });
    }
    if (replyToId) {
      const replyTarget = await sql`
        SELECT id
        FROM direct_messages
        WHERE id = ${Number(replyToId)}
          AND conversation_id = ${finalConversationId}
        LIMIT 1
      `;
      if (replyTarget.rows.length === 0) {
        return res.status(400).json({ error: 'The message being replied to is not in this conversation.' });
      }
    }

    // Insert message with optional reply
    const message = replyToId 
      ? await sql`
          INSERT INTO direct_messages (conversation_id, sender_id, content, created_at, read, reply_to_id) 
          VALUES (${finalConversationId}, ${userId}, ${content.trim()}, NOW(), false, ${replyToId}) 
          RETURNING id, sender_id, content, created_at, read, reply_to_id
        `
      : await sql`
          INSERT INTO direct_messages (conversation_id, sender_id, content, created_at, read) 
          VALUES (${finalConversationId}, ${userId}, ${content.trim()}, NOW(), false) 
          RETURNING id, sender_id, content, created_at, read
        `;

    // Update conversation last_message
    await sql`
      UPDATE conversations 
      SET last_message = ${content.trim().substring(0, 100)}, last_message_at = NOW() 
      WHERE id = ${finalConversationId}
    `;

    // Fetch reply message details if this is a reply
    let replyTo = null;
    if (replyToId) {
      const replyMessage = await sql`
        SELECT dm.id, dm.content, dm.sender_id, u.username 
        FROM direct_messages dm
        LEFT JOIN users u ON dm.sender_id = u.id
        WHERE dm.id = ${replyToId}
          AND dm.conversation_id = ${finalConversationId}
      `;
      
      if (replyMessage.rows.length > 0) {
        const reply = replyMessage.rows[0];
        replyTo = {
          id: reply.id,
          senderName: reply.username || 'Unknown',
          content: reply.content
        };
      }
    }

    const messageData = {
      id: message.rows[0].id,
      conversationId: finalConversationId.toString(),
      senderId: userId,
      senderName: session.tier === 'Admin' ? 'MIGISTUS' : session.username || 'Unknown',
      senderAvatar: session.tier === 'Admin' ? '/Icons/support.png' : null,
      isStaff: session.tier === 'Admin',
      content: message.rows[0].content,
      createdAt: message.rows[0].created_at,
      read: false,
      replyTo: replyTo
    };

    // Emit via Socket.IO
    try {
      emitChatMessage(messageData);
    } catch (socketError) {
      console.error('Socket.IO emit error:', socketError);
      // Continue anyway - message is saved
    }

    // Send email notification to recipient (only if conditions are met)
    try {
      const recipientUser = await sql`
        SELECT email, username, id FROM users
        WHERE id = ${conversation.rows[0].user1_id === userId ? conversation.rows[0].user2_id : conversation.rows[0].user1_id}
      `;

      if (recipientUser.rows.length > 0) {
        const recipient = recipientUser.rows[0];

        // Check if recipient has message notifications enabled
        const recipientSettings = await sql`
          SELECT preferences FROM user_settings WHERE user_id = ${recipient.id}
        `;
        const preferences = recipientSettings.rows[0]?.preferences || {};
        const messageNotificationsEnabled = preferences.messageNotifications !== false; // Default to true if not set

        if (messageNotificationsEnabled) {
          // Check if recipient has been inactive for 3+ days
          const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
          const lastActiveResult = await sql`
            SELECT last_active FROM sessions
            WHERE user_id = ${recipient.id}
            ORDER BY last_active DESC
            LIMIT 1
          `;

          const lastActive = lastActiveResult.rows[0]?.last_active ? new Date(lastActiveResult.rows[0].last_active) : null;
          const isInactive = !lastActive || lastActive < threeDaysAgo;

          if (isInactive) {
            // Check if there are unread messages in this conversation from the sender
            const unreadMessages = await sql`
              SELECT content FROM direct_messages
              WHERE conversation_id = ${finalConversationId}
              AND sender_id = ${userId}
              AND read = false
              ORDER BY created_at DESC
              LIMIT 1
            `;

            if (unreadMessages.rows.length > 0) {
              const lastUnreadMessage = unreadMessages.rows[0];
              const messagePreview = lastUnreadMessage.content.substring(0, 150);
              const messagesUrl = `${APP_URL}/account/messages/${finalConversationId}`;

              const emailTemplate = emailTemplates.messageNotification(
                recipient.username,
                session.username || 'A User',
                messagePreview,
                messagesUrl
              );

              await sendEmail({
                to: recipient.email,
                subject: emailTemplate.subject,
                text: emailTemplate.text,
                html: emailTemplate.html
              });
            }
          }
        }
      }
    } catch (emailError) {
      console.error('Failed to send message notification email:', emailError);
      // Don't fail the request - message was already sent
    }

    return res.status(201).json({ 
      message: messageData,
      conversationId: finalConversationId
    });
  } catch (error) {
    console.error('Error sending message:', error);
    return res.status(500).json({ error: 'Failed to send message' });
  }
}

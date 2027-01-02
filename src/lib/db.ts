import { createClient, sql } from '@vercel/postgres';
import bcrypt from 'bcryptjs';
import { RefundValidationError, validateRefundAmount } from '@/lib/refunds';
import { BCRYPT_COST } from '@/lib/passwords';
import { calculateEscrowRefund, PricedOrderItem, resolveDemandPrice, resolveProductCapacity } from '@/lib/orders';

export class CapacityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CapacityError';
  }
}

// Database helper functions for production
export const db = {
  // Users
  async getUser(email: string) {
    const result = await sql`
      SELECT * FROM users WHERE email = ${email} LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async getUserById(id: number) {
    const result = await sql`
      SELECT * FROM users WHERE id = ${id} LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async getUsersByIds(ids: number[]) {
    if (!ids || ids.length === 0) return [];
    // Use IN clause instead of ANY for compatibility with Vercel Postgres
    const placeholders = ids.map((_, i) => `$${i + 1}`).join(',');
    const result = await sql.query(
      `SELECT * FROM users WHERE id IN (${placeholders})`,
      ids
    );
    return result.rows;
  },

  async getUserByUsername(username: string) {
    const result = await sql`
      SELECT * FROM users WHERE username = ${username} LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async getUserByEmailOrUsername(identifier: string) {
    const result = await sql`
      SELECT * FROM users 
      WHERE LOWER(email) = LOWER(${identifier}) OR LOWER(username) = LOWER(${identifier})
      LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async getAllUsers() {
    const result = await sql`
      SELECT * FROM users ORDER BY created_at DESC
    `;
    return result.rows;
  },

  async getStaffRole(userId: number) {
    const result = await sql`
      SELECT role, active, provisional, supervisor_id, title
      FROM staff_profiles
      WHERE user_id = ${userId}
      LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async createUser(data: {
    username: string;
    email: string;
    password: string;
    tier?: string;
    firstName?: string;
    lastName?: string;
    dateOfBirth?: string;
    country?: string;
    state?: string;
    city?: string;
    phoneNumber?: string;
    referralSource?: string;
    agreeToMarketing?: boolean;
    termsVersion?: string;
    termsAcceptedAt?: string;
    termsAcceptedIp?: string;
    avatar?: string | null;
  }) {
    const passwordHash = await bcrypt.hash(data.password, BCRYPT_COST);
    
    const result = await sql`
      INSERT INTO users (
        username, email, password_hash, tier,
        first_name, last_name, date_of_birth, country, state, city,
        phone_number, referral_source, agree_to_marketing, avatar,
        terms_version, terms_accepted_at, terms_accepted_ip
      )
      VALUES (
        ${data.username}, ${data.email}, ${passwordHash}, ${data.tier || 'Initiate'},
        ${data.firstName || null}, ${data.lastName || null}, ${data.dateOfBirth || null},
        ${data.country || null}, ${data.state || null}, ${data.city || null},
        ${data.phoneNumber || null}, ${data.referralSource || null}, ${data.agreeToMarketing || false},
        ${data.avatar || null},
        ${data.termsVersion || null},
        ${data.termsAcceptedAt || null},
        ${data.termsAcceptedIp || null}
      )
      RETURNING *
    `;
    
    return result.rows[0];
  },

  async updateUser(id: number, data: any) {
    // Build update object with only defined fields
    const updateFields: any = {};
    
    if (data.username !== undefined) updateFields.username = data.username;
    if (data.email !== undefined) updateFields.email = data.email;
    if (data.tier !== undefined) updateFields.tier = data.tier;
    if (data.firstName !== undefined) updateFields.first_name = data.firstName;
    if (data.lastName !== undefined) updateFields.last_name = data.lastName;
    if (data.country !== undefined) updateFields.country = data.country;
    if (data.state !== undefined) updateFields.state = data.state;
    if (data.city !== undefined) updateFields.city = data.city;
    if (data.phoneNumber !== undefined) updateFields.phone_number = data.phoneNumber;
    if (data.banned !== undefined) updateFields.banned = data.banned;
    if (data.mutedUntil !== undefined) updateFields.muted_until = data.mutedUntil;
    if (data.isActive !== undefined) updateFields.is_active = data.isActive;
    if (data.emailVerified !== undefined) updateFields.email_verified = data.emailVerified;
    if (data.passwordResetRequired !== undefined) updateFields.password_reset_required = data.passwordResetRequired;
    if (data.wallet !== undefined) updateFields.wallet = data.wallet;
    if (data.guildCoins !== undefined) updateFields.guild_coins = data.guildCoins;
    if (data.stripeCustomerId !== undefined) updateFields.stripe_customer_id = data.stripeCustomerId;
    if (data.stripeSubscriptionId !== undefined) updateFields.stripe_subscription_id = data.stripeSubscriptionId;
    if (data.stripeSubscriptionStatus !== undefined) updateFields.stripe_subscription_status = data.stripeSubscriptionStatus;
    if (data.subscriptionCurrentPeriodEnd !== undefined) updateFields.subscription_current_period_end = data.subscriptionCurrentPeriodEnd;
    if (data.passwordHash !== undefined) updateFields.password_hash = data.passwordHash;
    
    // If no fields to update, just return the existing user
    if (Object.keys(updateFields).length === 0) {
      const result = await sql`SELECT * FROM users WHERE id = ${id}`;
      return result.rows[0];
    }
    
    // Use COALESCE to only update fields that are provided
    const result = await sql`
      UPDATE users 
      SET 
        username = COALESCE(${updateFields.username || null}, username),
        email = COALESCE(${updateFields.email || null}, email),
        tier = COALESCE(${updateFields.tier || null}, tier),
        first_name = COALESCE(${updateFields.first_name || null}, first_name),
        last_name = COALESCE(${updateFields.last_name || null}, last_name),
        country = COALESCE(${updateFields.country || null}, country),
        state = COALESCE(${updateFields.state || null}, state),
        city = COALESCE(${updateFields.city || null}, city),
        phone_number = COALESCE(${updateFields.phone_number || null}, phone_number),
        banned = COALESCE(${updateFields.banned !== undefined ? updateFields.banned : null}, banned),
        muted_until = COALESCE(${updateFields.muted_until || null}, muted_until),
        is_active = COALESCE(${updateFields.is_active !== undefined ? updateFields.is_active : null}, is_active),
        email_verified = COALESCE(${updateFields.email_verified !== undefined ? updateFields.email_verified : null}, email_verified),
        password_reset_required = COALESCE(${updateFields.password_reset_required !== undefined ? updateFields.password_reset_required : null}, password_reset_required),
        wallet = COALESCE(${updateFields.wallet !== undefined ? updateFields.wallet : null}, wallet),
        guild_coins = COALESCE(${updateFields.guild_coins !== undefined ? updateFields.guild_coins : null}, guild_coins),
        stripe_customer_id = COALESCE(${updateFields.stripe_customer_id !== undefined ? updateFields.stripe_customer_id : null}, stripe_customer_id),
        stripe_subscription_id = COALESCE(${updateFields.stripe_subscription_id !== undefined ? updateFields.stripe_subscription_id : null}, stripe_subscription_id),
        stripe_subscription_status = COALESCE(${updateFields.stripe_subscription_status !== undefined ? updateFields.stripe_subscription_status : null}, stripe_subscription_status),
        subscription_current_period_end = COALESCE(${updateFields.subscription_current_period_end !== undefined ? updateFields.subscription_current_period_end : null}, subscription_current_period_end),
        password_hash = COALESCE(${updateFields.password_hash || null}, password_hash),
        auth_version = auth_version + ${data.authVersionIncrement === true ? 1 : 0},
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ${id}
      RETURNING *
    `;
    return result.rows[0];
  },

  async updateLastLogin(id: number) {
    await sql`
      UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ${id}
    `;
  },

  async deleteUser(id: number) {
    const result = await sql`
      DELETE FROM users WHERE id = ${id}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async markUserAsVerified(email: string) {
    const result = await sql`
      UPDATE users 
      SET email_verified = true, updated_at = CURRENT_TIMESTAMP
      WHERE LOWER(email) = LOWER(${email})
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  // Sessions
  async createSession(
    userId: number,
    sessionId: string,
    expiresAt: Date,
    metadata?: { ipAddress?: string; userAgent?: string; expectedAuthVersion?: number }
  ) {
    const result = await sql`
      INSERT INTO sessions (session_id, user_id, expires_at, ip_address, user_agent, last_seen_at)
      SELECT
        ${sessionId}, ${userId}, ${expiresAt.toISOString()},
        ${metadata?.ipAddress || null}, ${metadata?.userAgent || null}, CURRENT_TIMESTAMP
      FROM users
      WHERE id = ${userId}
        AND (
          ${metadata?.expectedAuthVersion ?? null}::int IS NULL
          OR auth_version = ${metadata?.expectedAuthVersion ?? null}
        )
      RETURNING *
    `;
    return result.rows[0];
  },

  async extendSession(sessionId: string, expiresAt: Date) {
    const result = await sql`
      UPDATE sessions
      SET expires_at = ${expiresAt.toISOString()}, last_active = CURRENT_TIMESTAMP
      WHERE session_id = ${sessionId}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async getSession(sessionId: string) {
    const result = await sql`
      SELECT s.*, u.*,
        sp.role AS staff_role,
        sp.active AS staff_active,
        sp.provisional AS staff_provisional,
        ARRAY(
          SELECT permission
          FROM staff_permission_overrides
          WHERE user_id = u.id AND allowed = true
        ) AS staff_allowed_permissions,
        ARRAY(
          SELECT permission
          FROM staff_permission_overrides
          WHERE user_id = u.id AND allowed = false
        ) AS staff_denied_permissions,
        ARRAY(
          SELECT permission
          FROM staff_role_permissions
          WHERE role = sp.role AND allowed = true
        ) AS role_allowed_permissions,
        ARRAY(
          SELECT permission
          FROM staff_role_permissions
          WHERE role = sp.role AND allowed = false
        ) AS role_denied_permissions
      FROM sessions s
      JOIN users u ON s.user_id = u.id
      LEFT JOIN staff_profiles sp ON sp.user_id = u.id
      WHERE s.session_id = ${sessionId}
        AND s.expires_at > CURRENT_TIMESTAMP
        AND s.revoked_at IS NULL
        AND COALESCE(u.is_active, true) = true
        AND (u.tier <> 'Admin' OR sp.user_id IS NULL OR sp.active = true)
        AND (
          u.password_reset_required IS NOT TRUE
          OR sp.provisional = true
        )
      LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async deleteSession(sessionId: string) {
    await sql`DELETE FROM sessions WHERE session_id = ${sessionId}`;
  },

  async deleteUserSessions(userId: number) {
    const result = await sql`
      DELETE FROM sessions WHERE user_id = ${userId}
      RETURNING session_id
    `;
    return result.rows.length;
  },

  async getUserActiveSessions(userId: number) {
    const result = await sql`
      SELECT id, created_at, expires_at, last_seen_at, ip_address, user_agent
      FROM sessions
      WHERE user_id = ${userId}
        AND expires_at > CURRENT_TIMESTAMP
        AND revoked_at IS NULL
      ORDER BY last_seen_at DESC
    `;
    return result.rows;
  },

  async revokeSessionForUser(userId: number, sessionId: number) {
    const result = await sql`
      UPDATE sessions
      SET revoked_at = CURRENT_TIMESTAMP
      WHERE id = ${sessionId} AND user_id = ${userId}
      RETURNING id
    `;
    return result.rows[0] || null;
  },

  async revokeOtherUserSessions(userId: number, currentToken?: string) {
    const result = await sql`
      UPDATE sessions
      SET revoked_at = CURRENT_TIMESTAMP
      WHERE user_id = ${userId}
        AND (${currentToken || null}::text IS NULL OR session_id != ${currentToken || null})
        AND revoked_at IS NULL
      RETURNING id
    `;
    return result.rows.length;
  },

  async updateSessionTier(sessionId: string, tier: string) {
    // Note: In production, user tier is stored in users table, not sessions
    // Sessions join with users to get current tier, so we don't need to update sessions
    // This is a no-op in database mode but kept for API compatibility
    console.log(`Note: updateSessionTier called but tier is stored in users table, not sessions`);
  },

  // Email Verification Tokens
  async createVerificationToken(email: string, code: string, expiresAt: Date) {
    await sql`
      DELETE FROM verification_tokens
      WHERE email = ${email.toLowerCase()}
    `;
    const result = await sql`
      INSERT INTO verification_tokens (email, code, expires_at, used)
      VALUES (${email.toLowerCase()}, ${code}, ${expiresAt.toISOString()}, false)
      RETURNING *
    `;
    return result.rows[0];
  },

  async getVerificationToken(code: string, email?: string) {
    const result = await sql`
      SELECT * FROM verification_tokens 
      WHERE code = ${code}
        AND used = false
        AND expires_at > CURRENT_TIMESTAMP
        AND (${email ? email.toLowerCase() : null}::text IS NULL OR email = ${email ? email.toLowerCase() : null})
      ORDER BY created_at DESC
      LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async hasActiveVerificationToken(email: string) {
    const result = await sql`
      SELECT id
      FROM verification_tokens
      WHERE email = ${email.toLowerCase()}
        AND used = false
        AND expires_at > CURRENT_TIMESTAMP
      LIMIT 1
    `;
    return result.rows.length > 0;
  },

  async markTokenAsUsed(code: string, email?: string) {
    await sql`
      UPDATE verification_tokens 
      SET used = true, updated_at = CURRENT_TIMESTAMP
      WHERE code = ${code}
        AND (${email ? email.toLowerCase() : null}::text IS NULL OR email = ${email ? email.toLowerCase() : null})
    `;
  },

  async cleanupExpiredTokens() {
    await sql`
      DELETE FROM verification_tokens 
      WHERE expires_at < CURRENT_TIMESTAMP OR used = true
    `;
  },

  async deleteVerificationTokensForEmail(email: string) {
    await sql`DELETE FROM verification_tokens WHERE email = ${email.toLowerCase()}`;
  },

  async cleanupExpiredSessions() {
    await sql`DELETE FROM sessions WHERE expires_at < CURRENT_TIMESTAMP`;
  },

  async updateSessionActivity(userId: number, currentPage?: string) {
    const result = await sql`
      UPDATE sessions 
      SET last_active = CURRENT_TIMESTAMP,
          current_page = ${currentPage || null}
      WHERE user_id = ${userId} AND expires_at > CURRENT_TIMESTAMP
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async getOnlineUsers() {
    // Consider users online if they had activity in the last 5 minutes
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    
    const result = await sql`
      SELECT DISTINCT u.id, u.username, u.avatar, u.tier, s.last_active, s.current_page
      FROM users u
      JOIN sessions s ON s.user_id = u.id
      WHERE s.expires_at > CURRENT_TIMESTAMP
        AND s.last_active > ${fiveMinutesAgo}
        AND (s.is_invisible = false OR s.is_invisible IS NULL)
      ORDER BY s.last_active DESC
    `;
    
    return result.rows;
  },

  async isUserOnline(userId: number, ignoreInvisible: boolean = false) {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    
    const result = ignoreInvisible 
      ? await sql`
          SELECT COUNT(*) as count
          FROM sessions s
          WHERE s.user_id = ${userId}
            AND s.expires_at > CURRENT_TIMESTAMP
            AND s.last_active > ${fiveMinutesAgo}
        `
      : await sql`
          SELECT COUNT(*) as count
          FROM sessions s
          WHERE s.user_id = ${userId}
            AND s.expires_at > CURRENT_TIMESTAMP
            AND s.last_active > ${fiveMinutesAgo}
            AND (s.is_invisible = false OR s.is_invisible IS NULL)
        `;
    
    return result.rows[0].count > 0;
  },

  async updateSessionVisibility(userId: number, isInvisible: boolean) {
    await sql`
      UPDATE sessions 
      SET is_invisible = ${isInvisible}
      WHERE user_id = ${userId}
    `;
  },

  async getAllActiveSessions(userId?: number) {
    if (userId) {
      const result = await sql`
        SELECT * FROM sessions 
        WHERE user_id = ${userId} 
          AND expires_at > CURRENT_TIMESTAMP
          AND is_active = true
        ORDER BY last_active DESC
      `;
      return result.rows;
    } else {
      const result = await sql`
        SELECT s.*, u.username, u.email, u.tier
        FROM sessions s
        JOIN users u ON s.user_id = u.id
        WHERE s.expires_at > CURRENT_TIMESTAMP
          AND s.is_active = true
        ORDER BY s.last_active DESC
      `;
      return result.rows;
    }
  },

  async endSession(sessionId: string) {
    const result = await sql`
      UPDATE sessions
      SET is_active = false, updated_at = CURRENT_TIMESTAMP
      WHERE session_id = ${sessionId}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async updateSessionPage(sessionId: string, currentPage: string, ipAddress?: string, userAgent?: string) {
    const result = await sql`
      UPDATE sessions
      SET current_page = ${currentPage},
          last_active = CURRENT_TIMESTAMP,
          ip_address = COALESCE(${ipAddress || null}, ip_address),
          user_agent = COALESCE(${userAgent || null}, user_agent)
      WHERE session_id = ${sessionId}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  // Votes
  async hasUserVotedToday(userId: number, productId: number) {
    const result = await sql`
      SELECT COUNT(*) as count FROM votes
      WHERE user_id = ${userId} 
      AND product_id = ${productId}
      AND DATE(timestamp) = CURRENT_DATE
    `;
    return result.rows[0].count > 0;
  },

  async getUserVotesToday(userId: number) {
    const result = await sql`
      SELECT COUNT(*) as count FROM votes
      WHERE user_id = ${userId}
      AND DATE(timestamp) = CURRENT_DATE
    `;
    return parseInt(result.rows[0].count);
  },

  async createVote(data: {
    productId: number;
    userId: number;
    tier: string;
    value: number;
  }) {
    const result = await sql`
      INSERT INTO votes (product_id, user_id, tier, value)
      VALUES (${data.productId}, ${data.userId}, ${data.tier}, ${data.value})
      RETURNING *
    `;
    return result.rows[0];
  },

  async getVotes() {
    const result = await sql`SELECT * FROM votes ORDER BY timestamp DESC`;
    return result.rows;
  },

  async getProductVotes(productId: number) {
    const result = await sql`
      SELECT * FROM votes WHERE product_id = ${productId} ORDER BY timestamp DESC
    `;
    return result.rows;
  },

  // Products
  async getProducts() {
    const result = await sql`SELECT * FROM products ORDER BY created_at DESC`;
    return result.rows;
  },

  async getProduct(id: number) {
    const result = await sql`SELECT * FROM products WHERE id = ${id} LIMIT 1`;
    return result.rows[0] || null;
  },

  async getProductBySlug(slug: string) {
    const result = await sql`SELECT * FROM products WHERE slug = ${slug} LIMIT 1`;
    return result.rows[0] || null;
  },

  async createProduct(data: any) {
    const result = await sql`
      INSERT INTO products (
        name, description, image, goal, link, timeframe, category, 
        votes, featured, pledges, pricing_tiers, slug, stage, status,
        vote_end_date, details, supplier_id, supplier_name,
        color_production_mode, max_colors, capacity, created_at
      ) VALUES (
        ${data.name}, ${data.description}, ${data.image}, ${data.goal || 0}, 
        ${data.link || ''}, ${data.timeframe || '30 days'}, ${data.category || 'General'},
        ${data.votes || 0}, ${data.featured || false}, ${data.pledges || 0},
        ${JSON.stringify(data.pricingTiers || data.pricing_tiers || [])},
        ${data.slug}, ${data.stage || 'voting'}, ${data.status || 'active'},
        ${data.vote_end_date || data.voteEndDate || null},
        ${JSON.stringify(data.details || {})},
        ${data.supplierId || null},
        ${data.supplierName || null},
        ${data.colorProductionMode || 'single'},
        ${data.maxColors || 1},
        ${resolveProductCapacity({ details: { ...data.details, monthlyCapacity: data.monthlyCapacity, stock: data.stockAvailable ?? data.stock } })},
        ${data.created_at || data.createdAt || new Date().toISOString()}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async updateProduct(id: number, data: any) {
    const updates = [];
    const values = [];
    
    if (data.name !== undefined) { updates.push(`name = $${updates.length + 1}`); values.push(data.name); }
    if (data.description !== undefined) { updates.push(`description = $${updates.length + 1}`); values.push(data.description); }
    if (data.image !== undefined) { updates.push(`image = $${updates.length + 1}`); values.push(data.image); }
    if (data.goal !== undefined) { updates.push(`goal = $${updates.length + 1}`); values.push(data.goal); }
    if (data.link !== undefined) { updates.push(`link = $${updates.length + 1}`); values.push(data.link); }
    if (data.timeframe !== undefined) { updates.push(`timeframe = $${updates.length + 1}`); values.push(data.timeframe); }
    if (data.category !== undefined) { updates.push(`category = $${updates.length + 1}`); values.push(data.category); }
    if (data.votes !== undefined) { updates.push(`votes = $${updates.length + 1}`); values.push(data.votes); }
    if (data.featured !== undefined) { updates.push(`featured = $${updates.length + 1}`); values.push(data.featured); }
    if (data.pledges !== undefined) { updates.push(`pledges = $${updates.length + 1}`); values.push(data.pledges); }
    if (data.pricingTiers !== undefined) { updates.push(`pricing_tiers = $${updates.length + 1}`); values.push(JSON.stringify(data.pricingTiers)); }
    if (data.pricing_tiers !== undefined) { updates.push(`pricing_tiers = $${updates.length + 1}`); values.push(JSON.stringify(data.pricing_tiers)); }
    if (data.slug !== undefined) { updates.push(`slug = $${updates.length + 1}`); values.push(data.slug); }
    if (data.stage !== undefined) { updates.push(`stage = $${updates.length + 1}`); values.push(data.stage); }
    if (data.status !== undefined) { updates.push(`status = $${updates.length + 1}`); values.push(data.status); }
    if (data.vote_end_date !== undefined) { updates.push(`vote_end_date = $${updates.length + 1}`); values.push(data.vote_end_date); }
    if (data.voteEndDate !== undefined) { updates.push(`vote_end_date = $${updates.length + 1}`); values.push(data.voteEndDate); }
    if (data.details !== undefined) { updates.push(`details = $${updates.length + 1}`); values.push(JSON.stringify(data.details)); }
    if (data.approvedAt !== undefined) { updates.push(`promoted_at = $${updates.length + 1}`); values.push(data.approvedAt); }
    if (data.stage_entered_at !== undefined) { updates.push(`stage_entered_at = $${updates.length + 1}`); values.push(data.stage_entered_at); }
    if (data.reviewNotes !== undefined) { updates.push(`review_notes = $${updates.length + 1}`); values.push(data.reviewNotes); }
    if (data.reviewedBy !== undefined) { updates.push(`reviewed_by = $${updates.length + 1}`); values.push(data.reviewedBy); }
    if (data.reviewedAt !== undefined) { updates.push(`reviewed_at = $${updates.length + 1}`); values.push(data.reviewedAt); }
    if (data.colorProductionMode !== undefined) { updates.push(`color_production_mode = $${updates.length + 1}`); values.push(data.colorProductionMode); }
    if (data.maxColors !== undefined) { updates.push(`max_colors = $${updates.length + 1}`); values.push(data.maxColors); }
    if (data.capacity !== undefined) { updates.push(`capacity = $${updates.length + 1}`); values.push(data.capacity); }

    if (updates.length === 0) return null;

    const query = `UPDATE products SET ${updates.join(', ')} WHERE id = $${updates.length + 1} RETURNING *`;
    values.push(id);
    
    const result = await sql.query(query, values);
    return result.rows[0];
  },

  async deleteProduct(id: number) {
    await sql`DELETE FROM products WHERE id = ${id}`;
  },

  async setProductColors(productId: number, colors: Array<{
    name: string;
    hexColor: string;
    imageUrl?: string;
    sortOrder?: number;
  }>) {
    const client = createClient();
    await client.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM product_color_options WHERE product_id = $1', [productId]);
      for (const color of colors) {
        await client.query(
          `INSERT INTO product_color_options (
            product_id, name, hex_color, image_url, sort_order
          ) VALUES ($1, $2, $3, $4, $5)`,
          [productId, color.name, color.hexColor, color.imageUrl || null, color.sortOrder || 0]
        );
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async getProductColors(productId: number) {
    const result = await sql`
      SELECT
        pco.*,
        COALESCE(SUM(pcv.vote_weight), 0)::int AS vote_weight,
        COUNT(pcv.id)::int AS vote_count
      FROM product_color_options pco
      LEFT JOIN product_color_votes pcv ON pcv.color_option_id = pco.id
      WHERE pco.product_id = ${productId} AND pco.is_active = true
      GROUP BY pco.id
      ORDER BY pco.sort_order, pco.id
    `;
    return result.rows;
  },

  async castProductColorVote(data: {
    productId: number;
    userId: number;
    colorOptionId: number;
    voteWeight: number;
  }) {
    const result = await sql`
      INSERT INTO product_color_votes (
        product_id, user_id, color_option_id, vote_weight
      )
      VALUES (
        ${data.productId}, ${data.userId}, ${data.colorOptionId}, ${data.voteWeight}
      )
      ON CONFLICT (product_id, user_id)
      DO UPDATE SET
        color_option_id = EXCLUDED.color_option_id,
        vote_weight = EXCLUDED.vote_weight,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;
    return result.rows[0];
  },

  async selectProductionColors(productId: number) {
    const product = await this.getProduct(productId);
    const colors = await this.getProductColors(productId);
    const limit = product?.color_production_mode === 'multiple'
      ? Math.min(Math.max(Number(product.max_colors || 1), 1), colors.length)
      : 1;
    const selected = colors
      .sort((a, b) => Number(b.vote_weight) - Number(a.vote_weight))
      .slice(0, limit)
      .map((color) => ({
        id: Number(color.id),
        name: color.name,
        hexColor: color.hex_color,
        voteWeight: Number(color.vote_weight || 0),
      }));

    await sql`
      UPDATE products
      SET details = COALESCE(details, '{}'::jsonb) || jsonb_build_object(
        'selectedProductionColors', ${JSON.stringify(selected)}::jsonb
      )
      WHERE id = ${productId}
    `;
    return selected;
  },

  async getUserColorVote(productId: number, userId: number) {
    const result = await sql`
      SELECT * FROM product_color_votes
      WHERE product_id = ${productId} AND user_id = ${userId}
      LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async getSupplierProductSummary(userId: number) {
    const products = await sql`
      SELECT *
      FROM products
      WHERE supplier_id = ${userId}
      ORDER BY created_at DESC
    `;

    for (const product of products.rows) {
      product.colors = await this.getProductColors(Number(product.id));
      product.timeline = await this.getProductStageHistory(Number(product.id));
      const metrics = await sql`
        SELECT
          (SELECT COALESCE(SUM(value), 0)::int
           FROM votes WHERE product_id = ${product.id}) AS weighted_votes,
          (SELECT COALESCE(SUM(quantity), 0)::int
           FROM pledges WHERE product_id = ${product.id}) AS total_pledges,
          (SELECT COUNT(*)::int
           FROM orders o
           JOIN order_items oi ON oi.order_id = o.id
           WHERE oi.product_id = ${product.id}
             AND o.payment_status = 'paid') AS paid_orders
      `;
      product.metrics = {
        weightedVotes: Number(metrics.rows[0].weighted_votes || 0),
        totalPledges: Number(metrics.rows[0].total_pledges || 0),
        paidOrders: Number(metrics.rows[0].paid_orders || 0),
        estimatedRevenue: Number(product.price || 0) * Number(metrics.rows[0].total_pledges || 0),
        currentUnitPrice: resolveDemandPrice({
          id: Number(product.id),
          name: String(product.name),
          price: product.price,
          pledges: product.pledges,
          pricingTiers: product.pricing_tiers,
          stage: product.stage,
          status: product.status,
        }),
      };
    }

    return products.rows;
  },

  async getSupplierOrders(supplierUserId: number) {
    const result = await sql`
      SELECT
        o.id,
        o.order_number,
        o.status,
        o.payment_status,
        o.tracking_number,
        o.created_at,
        o.total_amount,
        o.charged_amount,
        o.final_amount,
        o.price_adjustment,
        o.escrow_status,
        o.shipping_address,
        o.shipping_address AS customer_shipping,
        COALESCE(json_agg(
          json_build_object(
            'productId', oi.product_id,
            'productName', oi.product_name,
            'quantity', oi.quantity,
            'unitPrice', oi.unit_price,
            'totalPrice', oi.total_price,
            'finalUnitPrice', oi.final_unit_price,
            'finalTotalPrice', oi.final_total_price,
            'priceAdjustment', oi.price_adjustment
          )
        ) FILTER (WHERE oi.id IS NOT NULL), '[]'::json) AS items
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id
      JOIN products p ON p.id = oi.product_id
      WHERE p.supplier_id = ${supplierUserId}
      GROUP BY o.id
      ORDER BY o.created_at DESC
      LIMIT 100
    `;
    return result.rows;
  },

  async getSupplierShipmentManifest(supplierUserId: number) {
    const result = await sql`
      SELECT
        o.id AS order_id,
        o.order_number,
        o.status,
        o.tracking_number,
        o.shipping_address,
        oi.product_id,
        oi.product_name,
        oi.quantity,
        oi.final_unit_price,
        oi.final_total_price,
        p.supplier_name
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id
      JOIN products p ON p.id = oi.product_id
      WHERE p.supplier_id = ${supplierUserId}
        AND o.payment_status = 'paid'
        AND o.status NOT IN ('cancelled', 'delivered')
      ORDER BY p.name, o.created_at, o.id
    `;
    return result.rows;
  },

  async updateSupplierOrder(
    supplierUserId: number,
    orderId: number,
    data: { status: string; trackingNumber?: string }
  ) {
    const allowedStatuses = new Set(['processing', 'shipped', 'delivered']);
    if (!allowedStatuses.has(data.status)) {
      throw new Error('Invalid fulfillment status');
    }
    const result = await sql`
      UPDATE orders o
      SET
        status = ${data.status},
        tracking_number = ${data.trackingNumber || null},
        updated_at = CURRENT_TIMESTAMP
      WHERE o.id = ${orderId}
        AND EXISTS (
          SELECT 1
          FROM order_items oi
          JOIN products p ON p.id = oi.product_id
          WHERE oi.order_id = o.id
            AND p.supplier_id = ${supplierUserId}
        )
        AND NOT EXISTS (
          SELECT 1
          FROM order_items oi
          JOIN products p ON p.id = oi.product_id
          WHERE oi.order_id = o.id
            AND p.supplier_id IS DISTINCT FROM ${supplierUserId}
        )
      RETURNING o.*
    `;
    return result.rows[0] || null;
  },

  async createSupplierDocument(data: {
    productId: number;
    supplierId: number;
    name: string;
    url: string;
    documentType?: string;
  }) {
    const result = await sql`
      INSERT INTO product_supplier_documents (
        product_id, supplier_id, name, url, document_type
      ) VALUES (
        ${data.productId}, ${data.supplierId}, ${data.name},
        ${data.url}, ${data.documentType || 'general'}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  // Vote operations (extended)
  async getVote(productId: number, userId: number) {
    const result = await sql`
      SELECT * FROM votes 
      WHERE product_id = ${productId} AND user_id = ${userId}
      LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async getUserVotes(userId: number) {
    const result = await sql`
      SELECT * FROM votes WHERE user_id = ${userId} ORDER BY timestamp DESC
    `;
    return result.rows;
  },

  async getProductVoteCount(productId: number) {
    const result = await sql`
      SELECT COUNT(*) as count FROM votes WHERE product_id = ${productId}
    `;
    return parseInt(result.rows[0].count);
  },

  async deleteVote(productId: number, userId: number) {
    await sql`
      DELETE FROM votes 
      WHERE product_id = ${productId} AND user_id = ${userId}
    `;
  },

  // Pledges
  async createPledge(data: {
    productId: number;
    userId: number;
    tierId: number;
    quantity: number;
  }) {
    const client = createClient();
    await client.connect();
    try {
      await client.query('BEGIN');
      const product = await client.query('SELECT capacity FROM products WHERE id = $1 FOR UPDATE', [data.productId]);
      if (!product.rows[0]) throw new Error('Product not found');
      await this.assertCapacityAvailable(
        client,
        data.productId,
        data.userId,
        data.quantity,
        Number(product.rows[0].capacity || 0)
      );
      const result = await client.query(
        `INSERT INTO pledges (product_id, user_id, tier_id, quantity)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [data.productId, data.userId, data.tierId, data.quantity]
      );
      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async getPledge(productId: number, userId: number) {
    const result = await sql`
      SELECT * FROM pledges 
      WHERE product_id = ${productId} AND user_id = ${userId}
      LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async getProductPledges(productId: number) {
    const result = await sql`
      SELECT * FROM pledges WHERE product_id = ${productId} ORDER BY created_at DESC
    `;
    return result.rows;
  },

  async getUserPledges(userId: number) {
    const result = await sql`
      SELECT * FROM pledges WHERE user_id = ${userId} ORDER BY timestamp DESC
    `;
    return result.rows;
  },

  async getProductPledgeCount(productId: number) {
    const result = await sql`
      SELECT SUM(quantity) as total FROM pledges WHERE product_id = ${productId}
    `;
    return parseInt(result.rows[0].total || 0);
  },

  async updatePledge(productId: number, userId: number, quantity: number) {
    const client = createClient();
    await client.connect();
    try {
      await client.query('BEGIN');
      const product = await client.query('SELECT capacity FROM products WHERE id = $1 FOR UPDATE', [productId]);
      await this.assertCapacityAvailable(
        client,
        productId,
        userId,
        quantity,
        Number(product.rows[0]?.capacity || 0)
      );
      const result = await client.query(
        `UPDATE pledges
         SET quantity = $3, updated_at = CURRENT_TIMESTAMP
         WHERE product_id = $1 AND user_id = $2
         RETURNING *`,
        [productId, userId, quantity]
      );
      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async assertCapacityAvailable(
    client: ReturnType<typeof createClient>,
    productId: number,
    userId: number,
    requestedQuantity: number,
    capacity: number
  ) {
    if (!Number.isInteger(capacity) || capacity <= 0) return;
    const commitments = await client.query(
      `WITH user_commitments AS (
         SELECT user_id, quantity
         FROM pledges
         WHERE product_id = $1
         UNION ALL
         SELECT r.user_id, r.quantity
         FROM inventory_reservations r
         WHERE r.product_id = $1 AND r.status IN ('reserved', 'committed')
         UNION ALL
         SELECT o.user_id, oi.quantity
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         WHERE oi.product_id = $1
           AND o.payment_status = 'paid'
           AND o.status != 'cancelled'
       ),
       per_user AS (
         SELECT user_id, MAX(quantity)::int AS quantity
         FROM user_commitments
         GROUP BY user_id
       )
       SELECT
         COALESCE(SUM(quantity) FILTER (WHERE user_id != $2), 0)::int AS other_quantity,
         COALESCE(MAX(quantity) FILTER (WHERE user_id = $2), 0)::int AS user_quantity
       FROM per_user`,
      [productId, userId]
    );
    const currentUser = Number(commitments.rows[0]?.user_quantity || 0);
    const other = Number(commitments.rows[0]?.other_quantity || 0);
    const userCommitment = Math.max(currentUser, requestedQuantity);
    if (other + userCommitment > capacity) {
      const remaining = Math.max(0, capacity - other - currentUser);
      throw new CapacityError(
        remaining > 0
          ? `Only ${remaining} additional units remain in this guild launch`
          : 'This guild launch has reached supplier capacity'
      );
    }
  },

  async deletePledge(productId: number, userId: number) {
    await sql`
      DELETE FROM pledges 
      WHERE product_id = ${productId} AND user_id = ${userId}
    `;
  },

  // Staff Picks
  async createStaffPick(data: {
    productId: number;
    reason?: string;
    featuredUntil?: string;
  }) {
    const result = await sql`
      INSERT INTO staff_picks (product_id, reason, featured_until)
      VALUES (${data.productId}, ${data.reason || ''}, ${data.featuredUntil || null})
      RETURNING *
    `;
    return result.rows[0];
  },

  async getStaffPick(productId: number) {
    const result = await sql`
      SELECT * FROM staff_picks WHERE product_id = ${productId} LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async getAllStaffPicks() {
    const result = await sql`
      SELECT sp.*, p.name, p.image, p.description 
      FROM staff_picks sp
      JOIN products p ON sp.product_id = p.id
      WHERE sp.featured_until IS NULL OR sp.featured_until > CURRENT_TIMESTAMP
      ORDER BY sp.created_at DESC
    `;
    return result.rows;
  },

  async removeStaffPick(productId: number) {
    await sql`DELETE FROM staff_picks WHERE product_id = ${productId}`;
  },

  async updateStaffPick(productId: number, data: { reason?: string; featuredUntil?: string }) {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.reason !== undefined) {
      updates.push(`reason = $${paramIndex++}`);
      values.push(data.reason);
    }
    if (data.featuredUntil !== undefined) {
      updates.push(`featured_until = $${paramIndex++}`);
      values.push(data.featuredUntil);
    }

    if (updates.length === 0) return null;

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(productId);

    const query = `UPDATE staff_picks SET ${updates.join(', ')} WHERE product_id = $${paramIndex} RETURNING *`;
    const result = await sql.query(query, values);
    return result.rows[0];
  },

  // ============ PHASE 5: ADMIN FEATURES, ANALYTICS & MODERATION ============
  
  // Admin Audit Logs
  async logAdminAction(data: {
    adminId: number;
    action: string;
    targetType?: string;
    targetId?: number | string;
    details?: any;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const result = await sql`
      INSERT INTO admin_audit_logs (
        admin_id, action, target_type, target_id, details, ip_address, user_agent
      )
      VALUES (
        ${data.adminId},
        ${data.action},
        ${data.targetType || null},
        ${data.targetId || null},
        ${JSON.stringify(data.details || {})},
        ${data.ipAddress || null},
        ${data.userAgent || null}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async createSupportTicket(data: {
    ticketNumber: string;
    userId?: number;
    requesterName: string;
    requesterEmail: string;
    accountType: string;
    category: string;
    subject: string;
    description: string;
    relatedOrderId?: number;
    priority?: string;
  }) {
    const result = await sql`
      INSERT INTO support_tickets (
        ticket_number, user_id, requester_name, requester_email, account_type,
        category, subject, description, related_order_id, priority, sla_due_at
      ) VALUES (
        ${data.ticketNumber}, ${data.userId || null}, ${data.requesterName},
        ${data.requesterEmail}, ${data.accountType}, ${data.category},
        ${data.subject}, ${data.description}, ${data.relatedOrderId || null},
        ${data.priority || 'normal'},
        CURRENT_TIMESTAMP + CASE ${data.priority || 'normal'}
          WHEN 'urgent' THEN INTERVAL '2 hours'
          WHEN 'high' THEN INTERVAL '12 hours'
          ELSE INTERVAL '24 hours'
        END
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getSupportTicket(id: number, options?: { includeInternal?: boolean }) {
    const ticket = await sql`
      SELECT t.*, au.username AS assigned_name
      FROM support_tickets t
      LEFT JOIN users au ON au.id = t.assigned_to
      WHERE t.id = ${id}
      LIMIT 1
    `;
    if (!ticket.rows[0]) return null;
    const messages = options?.includeInternal
      ? await sql`
          SELECT m.*, u.username
          FROM support_messages m
          LEFT JOIN users u ON u.id = m.author_id
          WHERE m.ticket_id = ${id}
          ORDER BY m.created_at ASC
        `
      : await sql`
          SELECT m.*, u.username
          FROM support_messages m
          LEFT JOIN users u ON u.id = m.author_id
          WHERE m.ticket_id = ${id}
            AND m.is_internal = false
          ORDER BY m.created_at ASC
        `;
    return { ...(ticket.rows[0] as Record<string, unknown>), messages: messages.rows } as any;
  },

  async getUserSupportTickets(userId: number) {
    const result = await sql`
      SELECT * FROM support_tickets
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
      LIMIT 100
    `;
    return result.rows;
  },

  async getAdminSupportQueue(filters?: { status?: string; assignedTo?: number }) {
    let query = `
      SELECT t.*, u.username AS assigned_name,
        CASE
          WHEN t.sla_due_at IS NOT NULL AND t.sla_due_at < CURRENT_TIMESTAMP
            AND t.status NOT IN ('resolved', 'closed')
          THEN true ELSE false
        END AS sla_breached
      FROM support_tickets t
      LEFT JOIN users u ON u.id = t.assigned_to
      WHERE 1=1
    `;
    const values: unknown[] = [];
    if (filters?.status) {
      values.push(filters.status);
      query += ` AND t.status = $${values.length}`;
    }
    if (filters?.assignedTo) {
      values.push(filters.assignedTo);
      query += ` AND t.assigned_to = $${values.length}`;
    }
    query += ` ORDER BY CASE t.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 ELSE 2 END, t.created_at ASC LIMIT 300`;
    const result = await sql.query(query, values);
    return result.rows;
  },

  async addSupportMessage(data: {
    ticketId: number;
    authorId?: number;
    authorType: string;
    body: string;
    isInternal?: boolean;
  }) {
    const result = await sql`
      INSERT INTO support_messages (ticket_id, author_id, author_type, body, is_internal)
      VALUES (${data.ticketId}, ${data.authorId || null}, ${data.authorType},
        ${data.body}, ${data.isInternal || false})
      RETURNING *
    `;
    await sql`
      UPDATE support_tickets
      SET first_response_at = COALESCE(first_response_at, CASE WHEN ${data.authorType} = 'staff' THEN CURRENT_TIMESTAMP END),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${data.ticketId}
    `;
    return result.rows[0];
  },

  async updateSupportTicket(ticketId: number, data: {
    status?: string;
    priority?: string;
    assignedTo?: number | null;
    actorId?: number;
    handoffNote?: string;
  }) {
    const updates: string[] = [];
    const values: unknown[] = [];
    if (data.status) { updates.push(`status = $${updates.length + 1}`); values.push(data.status); }
    if (data.priority) { updates.push(`priority = $${updates.length + 1}`); values.push(data.priority); }
    if (data.assignedTo !== undefined) { updates.push(`assigned_to = $${updates.length + 1}`); values.push(data.assignedTo); }
    if (data.assignedTo !== undefined) updates.push(`handed_off_at = CURRENT_TIMESTAMP`);
    if (data.handoffNote !== undefined) { updates.push(`handoff_note = $${updates.length + 1}`); values.push(data.handoffNote); }
    if (data.status === 'resolved') updates.push(`resolved_at = CURRENT_TIMESTAMP`);
    if (data.status === 'closed') updates.push(`closed_at = CURRENT_TIMESTAMP`);
    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(ticketId);
    const result = await sql.query(
      `UPDATE support_tickets SET ${updates.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values
    );
    if (result.rows[0]) {
      await sql`
        INSERT INTO support_events (ticket_id, actor_id, event_type, details)
        VALUES (${ticketId}, ${data.actorId || null}, 'ticket_updated',
          ${JSON.stringify({ status: data.status, priority: data.priority, assignedTo: data.assignedTo })})
      `;
    }
    return result.rows[0] || null;
  },

  async getAdminAuditLogs(limit: number = 100, offset: number = 0) {
    const result = await sql`
      SELECT aal.*, u.username as admin_username, u.email as admin_email
      FROM admin_audit_logs aal
      LEFT JOIN users u ON aal.admin_id = u.id
      ORDER BY aal.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    return result.rows;
  },

  async getAuditLogsByUser(userId: number, limit: number = 50) {
    const result = await sql`
      SELECT * FROM admin_audit_logs
      WHERE admin_id = ${userId}
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  async getAuditLogsByAction(action: string, limit: number = 50) {
    const result = await sql`
      SELECT aal.*, u.username as admin_username
      FROM admin_audit_logs aal
      LEFT JOIN users u ON aal.admin_id = u.id
      WHERE aal.action = ${action}
      ORDER BY aal.created_at DESC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  async getAuditLogsByDateRange(startDate: string, endDate: string) {
    const result = await sql`
      SELECT aal.*, u.username as admin_username
      FROM admin_audit_logs aal
      LEFT JOIN users u ON aal.admin_id = u.id
      WHERE aal.created_at >= ${startDate} AND aal.created_at <= ${endDate}
      ORDER BY aal.created_at DESC
    `;
    return result.rows;
  },

  // Moderation Actions
  async createModerationAction(data: {
    moderatorId: number;
    targetUserId: number;
    actionType: string;
    reason?: string;
    duration?: number;
    details?: any;
  }) {
    const result = await sql`
      INSERT INTO moderation_actions (moderator_id, target_user_id, action_type, reason, duration, details)
      VALUES (
        ${data.moderatorId},
        ${data.targetUserId},
        ${data.actionType},
        ${data.reason || null},
        ${data.duration || null},
        ${JSON.stringify(data.details || {})}
      )
      RETURNING *
    `;
    
    // Log the action in audit logs
    await this.logAdminAction({
      adminId: data.moderatorId,
      action: `moderation_${data.actionType}`,
      targetType: 'user',
      targetId: data.targetUserId,
      details: { reason: data.reason, duration: data.duration }
    });
    
    return result.rows[0];
  },

  async getModerationActions(limit: number = 100, offset: number = 0) {
    const result = await sql`
      SELECT ma.*, 
        u1.username as moderator_username,
        u2.username as target_username
      FROM moderation_actions ma
      LEFT JOIN users u1 ON ma.moderator_id = u1.id
      LEFT JOIN users u2 ON ma.target_user_id = u2.id
      ORDER BY ma.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    return result.rows;
  },

  async updateModerationStatus(actionId: number, status: string, resolvedBy?: number) {
    const result = await sql`
      UPDATE moderation_actions
      SET status = ${status},
          resolved_by = ${resolvedBy || null},
          resolved_at = CURRENT_TIMESTAMP
      WHERE id = ${actionId}
      RETURNING *
    `;
    return result.rows[0];
  },

  async banUser(userId: number, moderatorId: number, reason: string, duration?: number) {
    // Update user ban status with new schema fields
    const result = await sql`
      UPDATE users
      SET banned = true,
          banned_reason = ${reason},
          banned_at = CURRENT_TIMESTAMP,
          banned_by = ${moderatorId}
      WHERE id = ${userId}
      RETURNING *
    `;

    // Log the enforcement action
    await sql`
      INSERT INTO enforcement_log (user_id, admin_id, action_type, reason)
      VALUES (${userId}, ${moderatorId}, 'ban', ${reason})
    `;
    
    return result.rows[0];
  },

  async unbanUser(userId: number, moderatorId: number) {
    // Update user ban status
    const result = await sql`
      UPDATE users
      SET banned = false,
          banned_reason = NULL,
          banned_at = NULL,
          banned_by = NULL
      WHERE id = ${userId}
      RETURNING *
    `;

    // Log the enforcement action
    await sql`
      INSERT INTO enforcement_log (user_id, admin_id, action_type)
      VALUES (${userId}, ${moderatorId}, 'unban')
    `;
    
    return result.rows[0];
  },

  async muteUser(userId: number, moderatorId: number, durationMinutes: number, reason?: string) {
    const mutedUntil = new Date(Date.now() + durationMinutes * 60 * 1000);
    
    // Update user mute status
    const result = await sql`
      UPDATE users 
      SET muted_until = ${mutedUntil.toISOString()}, 
          muted_reason = ${reason || null},
          muted_at = CURRENT_TIMESTAMP, 
          muted_by = ${moderatorId}
      WHERE id = ${userId}
      RETURNING *
    `;

    // Log the enforcement action
    await sql`
      INSERT INTO enforcement_log (user_id, admin_id, action_type, reason, duration_minutes, expires_at)
      VALUES (${userId}, ${moderatorId}, 'mute', ${reason || null}, ${durationMinutes}, ${mutedUntil.toISOString()})
    `;

    return result.rows[0] || null;
  },

  async unmuteUser(userId: number, moderatorId: number) {
    // Update user mute status
    const result = await sql`
      UPDATE users 
      SET muted_until = NULL, 
          muted_reason = NULL,
          muted_at = NULL, 
          muted_by = NULL
      WHERE id = ${userId}
      RETURNING *
    `;

    // Log the enforcement action
    await sql`
      INSERT INTO enforcement_log (user_id, admin_id, action_type)
      VALUES (${userId}, ${moderatorId}, 'unmute')
    `;

    return result.rows[0] || null;
  },

  async getEnforcementLog(userId?: number, limit: number = 50) {
    let result;
    if (userId) {
      result = await sql`
        SELECT el.*, 
               u.username as user_username,
               a.username as admin_username
        FROM enforcement_log el
        LEFT JOIN users u ON el.user_id = u.id
        LEFT JOIN users a ON el.admin_id = a.id
        WHERE el.user_id = ${userId}
        ORDER BY el.created_at DESC
        LIMIT ${limit}
      `;
    } else {
      result = await sql`
        SELECT el.*, 
               u.username as user_username,
               a.username as admin_username
        FROM enforcement_log el
        LEFT JOIN users u ON el.user_id = u.id
        LEFT JOIN users a ON el.admin_id = a.id
        ORDER BY el.created_at DESC
        LIMIT ${limit}
      `;
    }
    return result.rows;
  },

  async getBannedUsers() {
    const result = await sql`
      SELECT id, username, email, banned, banned_reason, banned_at, banned_by
      FROM users
      WHERE banned = true
      ORDER BY banned_at DESC
    `;
    return result.rows;
  },

  async getMutedUsers() {
    const result = await sql`
      SELECT id, username, email, muted_until, muted_reason, muted_at, muted_by
      FROM users
      WHERE muted_until IS NOT NULL AND muted_until > CURRENT_TIMESTAMP
      ORDER BY muted_at DESC
    `;
    return result.rows;
  },

  // Push Subscriptions
  async savePushSubscription(data: {
    userId: number;
    endpoint: string;
    p256dh: string;
    auth: string;
    userAgent?: string;
  }) {
    const result = await sql`
      INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
      VALUES (${data.userId}, ${data.endpoint}, ${data.p256dh}, ${data.auth}, ${data.userAgent || null})
      ON CONFLICT (endpoint) 
      DO UPDATE SET 
        user_id = ${data.userId},
        p256dh = ${data.p256dh},
        auth = ${data.auth},
        is_active = true,
        last_used = CURRENT_TIMESTAMP
      RETURNING *
    `;
    return result.rows[0];
  },

  async getUserPushSubscriptions(userId: number) {
    const result = await sql`
      SELECT * FROM push_subscriptions 
      WHERE user_id = ${userId} AND is_active = true
      ORDER BY created_at DESC
    `;
    return result.rows;
  },

  async getAllActivePushSubscriptions() {
    const result = await sql`
      SELECT * FROM push_subscriptions 
      WHERE is_active = true
      ORDER BY last_used DESC
    `;
    return result.rows;
  },

  async deactivatePushSubscription(endpoint: string) {
    const result = await sql`
      UPDATE push_subscriptions 
      SET is_active = false 
      WHERE endpoint = ${endpoint}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async deletePushSubscription(endpoint: string) {
    const result = await sql`
      DELETE FROM push_subscriptions 
      WHERE endpoint = ${endpoint}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async getUserModerationHistory(userId: number) {
    const result = await sql`
      SELECT ma.*, u.username as moderator_username
      FROM moderation_actions ma
      LEFT JOIN users u ON ma.moderator_id = u.id
      WHERE ma.target_user_id = ${userId}
      ORDER BY ma.created_at DESC
    `;
    return result.rows;
  },

  // System Settings
  async getSystemSettings() {
    const result = await sql`SELECT * FROM system_settings ORDER BY key`;
    const settings: any = {};
    result.rows.forEach((row: any) => {
      settings[row.key] = {
        value: row.value,
        type: row.value_type,
        description: row.description,
        updatedAt: row.updated_at
      };
    });
    return settings;
  },

  async getSystemSetting(key: string) {
    const result = await sql`
      SELECT * FROM system_settings WHERE key = ${key} LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async updateSystemSetting(key: string, value: any, adminId: number, description?: string) {
    const valueType = typeof value;
    const valueStr = typeof value === 'object' ? JSON.stringify(value) : String(value);
    
    const result = await sql`
      INSERT INTO system_settings (key, value, value_type, description)
      VALUES (${key}, ${valueStr}, ${valueType}, ${description || null})
      ON CONFLICT (key) 
      DO UPDATE SET 
        value = ${valueStr},
        value_type = ${valueType},
        description = COALESCE(${description}, system_settings.description),
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;

    // Log the setting change
    await this.logAdminAction({
      adminId,
      action: 'update_system_setting',
      targetType: 'setting',
      details: { key, oldValue: result.rows[0].value, newValue: valueStr }
    });

    return result.rows[0];
  },

  async deleteSystemSetting(key: string, adminId: number) {
    const setting = await this.getSystemSetting(key);
    
    await sql`DELETE FROM system_settings WHERE key = ${key}`;
    
    // Log the deletion
    await this.logAdminAction({
      adminId,
      action: 'delete_system_setting',
      targetType: 'setting',
      details: { key, value: setting?.value }
    });
  },

  // Feature Flags
  async getFeatureFlags() {
    const result = await sql`SELECT * FROM feature_flags ORDER BY name`;
    const flags: any = {};
    result.rows.forEach((row: any) => {
      flags[row.name] = {
        enabled: row.enabled,
        description: row.description,
        rolloutPercentage: row.rollout_percentage,
        updatedAt: row.updated_at
      };
    });
    return flags;
  },

  async getFeatureFlag(name: string) {
    const result = await sql`
      SELECT * FROM feature_flags WHERE name = ${name} LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async updateFeatureFlag(name: string, enabled: boolean, adminId: number, rolloutPercentage?: number) {
    let result;
    if (rolloutPercentage !== undefined) {
      result = await sql`
        UPDATE feature_flags
        SET enabled = ${enabled},
            rollout_percentage = ${rolloutPercentage},
            updated_at = CURRENT_TIMESTAMP
        WHERE name = ${name}
        RETURNING *
      `;
    } else {
      result = await sql`
        UPDATE feature_flags
        SET enabled = ${enabled},
            updated_at = CURRENT_TIMESTAMP
        WHERE name = ${name}
        RETURNING *
      `;
    }

    // Log the flag change
    await this.logAdminAction({
      adminId,
      action: 'update_feature_flag',
      targetType: 'feature_flag',
      details: { name, enabled, rolloutPercentage }
    });

    return result.rows[0];
  },

  async createFeatureFlag(name: string, enabled: boolean, description: string, adminId: number) {
    const result = await sql`
      INSERT INTO feature_flags (name, enabled, description)
      VALUES (${name}, ${enabled}, ${description})
      RETURNING *
    `;

    await this.logAdminAction({
      adminId,
      action: 'create_feature_flag',
      targetType: 'feature_flag',
      details: { name, enabled, description }
    });

    return result.rows[0];
  },

  async toggleMaintenanceMode(enabled: boolean, adminId: number, message?: string) {
    await this.updateSystemSetting('maintenance_mode', enabled, adminId, 'Maintenance mode status');
    
    if (message) {
      await this.updateSystemSetting('maintenance_message', message, adminId, 'Maintenance mode message');
    }

    await this.logAdminAction({
      adminId,
      action: enabled ? 'enable_maintenance_mode' : 'disable_maintenance_mode',
      details: { message }
    });
  },

  // Analytics Events
  async logAnalyticsEvent(data: {
    eventType: string;
    userId?: number;
    sessionId?: string;
    eventData?: any;
    pageUrl?: string;
    referrer?: string;
    userAgent?: string;
    ipAddress?: string;
  }) {
    const result = await sql`
      INSERT INTO analytics_events (
        event_type, user_id, session_id, event_data,
        page_url, referrer, user_agent, ip_address
      ) VALUES (
        ${data.eventType},
        ${data.userId || null},
        ${data.sessionId || null},
        ${JSON.stringify(data.eventData || {})},
        ${data.pageUrl || null},
        ${data.referrer || null},
        ${data.userAgent || null},
        ${data.ipAddress || null}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getAnalyticsEventsSimple(limit: number = 1000, offset: number = 0) {
    const result = await sql`
      SELECT * FROM analytics_events
      ORDER BY created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    return result.rows;
  },

  async getEventsByType(eventType: string, limit: number = 500) {
    const result = await sql`
      SELECT * FROM analytics_events
      WHERE event_type = ${eventType}
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  async getEventsByDateRange(startDate: string, endDate: string, eventType?: string) {
    const query = eventType
      ? sql`
          SELECT * FROM analytics_events
          WHERE created_at >= ${startDate} 
            AND created_at <= ${endDate}
            AND event_type = ${eventType}
          ORDER BY created_at DESC
        `
      : sql`
          SELECT * FROM analytics_events
          WHERE created_at >= ${startDate} AND created_at <= ${endDate}
          ORDER BY created_at DESC
        `;
    
    const result = await query;
    return result.rows;
  },

  async getAnalyticsSummary(startDate: string, endDate: string) {
    const result = await sql`
      SELECT 
        event_type,
        COUNT(*) as event_count,
        COUNT(DISTINCT user_id) as unique_users,
        COUNT(DISTINCT session_id) as unique_sessions
      FROM analytics_events
      WHERE created_at >= ${startDate} AND created_at <= ${endDate}
      GROUP BY event_type
      ORDER BY event_count DESC
    `;
    return result.rows;
  },

  async getUserAnalytics(userId: number, startDate?: string, endDate?: string) {
    const query = startDate && endDate
      ? sql`
          SELECT * FROM analytics_events
          WHERE user_id = ${userId}
            AND created_at >= ${startDate}
            AND created_at <= ${endDate}
          ORDER BY created_at DESC
        `
      : sql`
          SELECT * FROM analytics_events
          WHERE user_id = ${userId}
          ORDER BY created_at DESC
          LIMIT 1000
        `;
    
    const result = await query;
    return result.rows;
  },

  // ============ PHASE 6: NOTIFICATIONS & REAL-TIME ============
  
  // Notifications
  async createNotification(data: {
    userId: number;
    type: string;
    title: string;
    message: string;
    actionUrl?: string;
    actionText?: string;
    metadata?: any;
    priority?: string;
  }) {
    const result = await sql`
      INSERT INTO notifications (
        user_id, type, title, message, action_url, action_text, metadata, priority
      ) VALUES (
        ${data.userId},
        ${data.type},
        ${data.title},
        ${data.message},
        ${data.actionUrl || null},
        ${data.actionText || null},
        ${JSON.stringify(data.metadata || {})},
        ${data.priority || 'normal'}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getNotifications(userId: number, limit: number = 50, offset: number = 0) {
    const result = await sql`
      SELECT * FROM notifications
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    return result.rows;
  },

  async getUnreadNotifications(userId: number) {
    const result = await sql`
      SELECT * FROM notifications
      WHERE user_id = ${userId} AND is_read = false
      ORDER BY created_at DESC
    `;
    return result.rows;
  },

  async getUnreadCount(userId: number) {
    const result = await sql`
      SELECT COUNT(*) as count FROM notifications
      WHERE user_id = ${userId} AND is_read = false
    `;
    return parseInt(result.rows[0].count);
  },

  async markAsRead(notificationId: number) {
    const result = await sql`
      UPDATE notifications
      SET is_read = true, read_at = CURRENT_TIMESTAMP
      WHERE id = ${notificationId}
      RETURNING *
    `;
    return result.rows[0];
  },

  async markAllAsRead(userId: number) {
    const result = await sql`
      UPDATE notifications
      SET is_read = true, read_at = CURRENT_TIMESTAMP
      WHERE user_id = ${userId} AND is_read = false
      RETURNING *
    `;
    return result.rows;
  },

  async deleteNotification(notificationId: number) {
    await sql`DELETE FROM notifications WHERE id = ${notificationId}`;
  },

  async deleteAllNotifications(userId: number) {
    await sql`DELETE FROM notifications WHERE user_id = ${userId}`;
  },

  async getNotificationsByType(userId: number, type: string, limit: number = 20) {
    const result = await sql`
      SELECT * FROM notifications
      WHERE user_id = ${userId} AND type = ${type}
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  // Notification Preferences
  async getNotificationPreferences(userId: number) {
    const result = await sql`
      SELECT * FROM notification_preferences
      WHERE user_id = ${userId} LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async updateNotificationPreferences(userId: number, preferences: {
    emailEnabled?: boolean;
    pushEnabled?: boolean;
    smsEnabled?: boolean;
    notifyOnVotes?: boolean;
    notifyOnComments?: boolean;
    notifyOnFollows?: boolean;
    notifyOnMessages?: boolean;
    notifyOnProductUpdates?: boolean;
    notifyOnOrders?: boolean;
    quietHoursStart?: string;
    quietHoursEnd?: string;
    digestFrequency?: string;
  }) {
    const existing = await this.getNotificationPreferences(userId);
    
    if (existing) {
      const updates: string[] = [];
      const values: any[] = [];
      const allowedFields = [
        'email_enabled', 'push_enabled', 'sms_enabled', 'notify_on_votes',
        'notify_on_comments', 'notify_on_follows', 'notify_on_messages',
        'notify_on_product_updates', 'notify_on_orders', 'quiet_hours_start', 'quiet_hours_end',
        'digest_frequency'
      ];

      Object.entries(preferences).forEach(([key, value]) => {
        if (value !== undefined) {
          const dbField = key.replace(/([A-Z])/g, '_$1').toLowerCase();
          if (!allowedFields.includes(dbField)) return;
          updates.push(`${dbField} = $${updates.length + 1}`);
          values.push(value);
        }
      });

      if (updates.length === 0) return existing;

      const query = `UPDATE notification_preferences SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE user_id = $${updates.length + 1} RETURNING *`;
      values.push(userId);

      const result = await sql.query(query, values);
      return result.rows[0];
    } else {
      const result = await sql`
        INSERT INTO notification_preferences (
          user_id, email_enabled, push_enabled, sms_enabled,
          notify_on_votes, notify_on_comments, notify_on_follows,
          notify_on_messages, notify_on_product_updates, notify_on_orders,
          quiet_hours_start, quiet_hours_end, digest_frequency
        ) VALUES (
          ${userId},
          ${preferences.emailEnabled !== undefined ? preferences.emailEnabled : true},
          ${preferences.pushEnabled !== undefined ? preferences.pushEnabled : true},
          ${preferences.smsEnabled !== undefined ? preferences.smsEnabled : false},
          ${preferences.notifyOnVotes !== undefined ? preferences.notifyOnVotes : true},
          ${preferences.notifyOnComments !== undefined ? preferences.notifyOnComments : true},
          ${preferences.notifyOnFollows !== undefined ? preferences.notifyOnFollows : true},
          ${preferences.notifyOnMessages !== undefined ? preferences.notifyOnMessages : true},
          ${preferences.notifyOnProductUpdates !== undefined ? preferences.notifyOnProductUpdates : true},
          ${preferences.notifyOnOrders !== undefined ? preferences.notifyOnOrders : true},
          ${preferences.quietHoursStart || null},
          ${preferences.quietHoursEnd || null},
          ${preferences.digestFrequency || 'realtime'}
        )
        RETURNING *
      `;
      return result.rows[0];
    }
  },

  // Email Queue
  async queueEmail(data: {
    recipientEmail: string;
    recipientName?: string;
    subject: string;
    htmlContent: string;
    textContent?: string;
    templateId?: string;
    templateData?: any;
    priority?: string;
    scheduledFor?: string;
  }) {
    const result = await sql`
      INSERT INTO email_queue (
        recipient_email, recipient_name, subject, html_content, text_content,
        template_id, template_data, priority, scheduled_for, status
      ) VALUES (
        ${data.recipientEmail},
        ${data.recipientName || null},
        ${data.subject},
        ${data.htmlContent},
        ${data.textContent || null},
        ${data.templateId || null},
        ${JSON.stringify(data.templateData || {})},
        ${data.priority || 'normal'},
        ${data.scheduledFor || null},
        'pending'
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getQueuedEmails(status: string = 'pending', limit: number = 100) {
    const result = await sql`
      SELECT * FROM email_queue
      WHERE status = ${status}
        AND (scheduled_for IS NULL OR scheduled_for <= CURRENT_TIMESTAMP)
      ORDER BY priority DESC, created_at ASC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  async markEmailSent(emailId: number) {
    const result = await sql`
      UPDATE email_queue
      SET status = 'sent', sent_at = CURRENT_TIMESTAMP, attempts = attempts + 1
      WHERE id = ${emailId}
      RETURNING *
    `;
    return result.rows[0];
  },

  async markEmailFailed(emailId: number, error: string) {
    const result = await sql`
      UPDATE email_queue
      SET status = 'failed', 
          last_error = ${error},
          attempts = attempts + 1,
          last_attempt_at = CURRENT_TIMESTAMP
      WHERE id = ${emailId}
      RETURNING *
    `;
    return result.rows[0];
  },

  async retryFailedEmail(emailId: number) {
    const result = await sql`
      UPDATE email_queue
      SET status = 'pending', last_error = NULL
      WHERE id = ${emailId}
      RETURNING *
    `;
    return result.rows[0];
  },

  async getEmailStatus(emailId: number) {
    const result = await sql`
      SELECT * FROM email_queue WHERE id = ${emailId} LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async cleanupOldEmails(daysOld: number = 30) {
    const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000).toISOString();
    await sql`
      DELETE FROM email_queue
      WHERE status = 'sent' AND sent_at < ${cutoffDate}
    `;
  },

  // Real-time Sessions (WebSocket tracking)
  async createRealtimeSession(data: {
    userId: number;
    sessionId: string;
    socketId: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const result = await sql`
      INSERT INTO realtime_sessions (
        user_id, session_id, socket_id, ip_address, user_agent
      ) VALUES (
        ${data.userId},
        ${data.sessionId},
        ${data.socketId},
        ${data.ipAddress || null},
        ${data.userAgent || null}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async updateRealtimeSession(socketId: string, lastActivity?: string) {
    const result = await sql`
      UPDATE realtime_sessions
      SET last_activity = ${lastActivity || new Date().toISOString()}
      WHERE socket_id = ${socketId}
      RETURNING *
    `;
    return result.rows[0];
  },

  async removeRealtimeSession(socketId: string) {
    await sql`DELETE FROM realtime_sessions WHERE socket_id = ${socketId}`;
  },

  async getActiveRealtimeSessions(userId?: number) {
    const cutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString(); // 5 minutes
    
    if (userId) {
      const result = await sql`
        SELECT * FROM realtime_sessions
        WHERE user_id = ${userId} AND last_activity > ${cutoff}
        ORDER BY last_activity DESC
      `;
      return result.rows;
    } else {
      const result = await sql`
        SELECT * FROM realtime_sessions
        WHERE last_activity > ${cutoff}
        ORDER BY last_activity DESC
      `;
      return result.rows;
    }
  },

  async getUserSessionCount(userId: number) {
    const cutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const result = await sql`
      SELECT COUNT(*) as count FROM realtime_sessions
      WHERE user_id = ${userId} AND last_activity > ${cutoff}
    `;
    return parseInt(result.rows[0].count);
  },

  async cleanupStaleRealtimeSessions(minutesOld: number = 30) {
    const cutoff = new Date(Date.now() - minutesOld * 60 * 1000).toISOString();
    await sql`
      DELETE FROM realtime_sessions WHERE last_activity < ${cutoff}
    `;
  },

  // Activity tracking
  async logActivity(data: {
    userId: number;
    activityType: string;
    page?: string;
    details?: any;
  }) {
    await sql`
      INSERT INTO user_activity (user_id, activity_type, page, details)
      VALUES (
        ${data.userId}, 
        ${data.activityType}, 
        ${data.page || null}, 
        ${JSON.stringify(data.details || {})}
      )
    `;
  },

  // User Profiles
  async getUserProfile(userId: number) {
    const result = await sql`
      SELECT * FROM user_profiles WHERE user_id = ${userId} LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async createUserProfile(userId: number, data: {
    bio?: string;
    avatar?: string;
    banner?: string;
    badges?: any[];
    titles?: any[];
    links?: any[];
    guildTokens?: number;
    votingPower?: number;
  }) {
    const result = await sql`
      INSERT INTO user_profiles (
        user_id, bio, avatar, banner, badges, titles, links, guild_tokens, voting_power
      )
      VALUES (
        ${userId},
        ${data.bio || null},
        ${data.avatar || null},
        ${data.banner || null},
        ${JSON.stringify(data.badges || [])},
        ${JSON.stringify(data.titles || [])},
        ${JSON.stringify(data.links || [])},
        ${data.guildTokens || 100},
        ${data.votingPower || 1}
      )
      ON CONFLICT (user_id) DO UPDATE SET
        bio = EXCLUDED.bio,
        avatar = EXCLUDED.avatar,
        banner = EXCLUDED.banner,
        badges = EXCLUDED.badges,
        titles = EXCLUDED.titles,
        links = EXCLUDED.links,
        guild_tokens = EXCLUDED.guild_tokens,
        voting_power = EXCLUDED.voting_power,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;
    return result.rows[0];
  },

  async updateUserProfile(userId: number, data: Partial<{
    bio: string;
    avatar: string;
    banner: string;
    badges: any[];
    titles: any[];
    links: any[];
    isInvisible: boolean;
    avatarEffect: string;
    profileEffect: string;
    displayNameFont: string;
    displayNameEffect: string;
    displayNameColor: string;
    displayNameColorSecondary: string;
    interests: string[];
    privacy: Record<string, unknown>;
    featuredPostId: number | null;
    featuredProductId: number | null;
    featuredPartyId: number | null;
    featuredReviewId: number | null;
    sectionOrder: string[];
    hiddenSections: string[];
  }>) {
    const updates: string[] = [];
    const values: any[] = [userId];
    let paramIndex = 2;

    if (data.bio !== undefined) {
      updates.push(`bio = $${paramIndex++}`);
      values.push(data.bio);
    }
    if (data.avatar !== undefined) {
      updates.push(`avatar = $${paramIndex++}`);
      values.push(data.avatar);
    }
    if (data.banner !== undefined) {
      updates.push(`banner = $${paramIndex++}`);
      values.push(data.banner);
    }
    if (data.badges !== undefined) {
      updates.push(`badges = $${paramIndex++}`);
      values.push(JSON.stringify(data.badges));
    }
    if (data.titles !== undefined) {
      updates.push(`titles = $${paramIndex++}`);
      values.push(JSON.stringify(data.titles));
    }
    if (data.links !== undefined) {
      updates.push(`links = $${paramIndex++}`);
      values.push(JSON.stringify(data.links));
    }
    if (data.isInvisible !== undefined) {
      updates.push(`is_invisible = $${paramIndex++}`);
      values.push(data.isInvisible);
    }
    if (data.avatarEffect !== undefined) {
      updates.push(`avatar_effect = $${paramIndex++}`);
      values.push(data.avatarEffect);
    }
    if (data.profileEffect !== undefined) {
      updates.push(`profile_effect = $${paramIndex++}`);
      values.push(data.profileEffect);
    }
    if (data.displayNameFont !== undefined) {
      updates.push(`display_name_font = $${paramIndex++}`);
      values.push(data.displayNameFont);
    }
    if (data.displayNameEffect !== undefined) {
      updates.push(`display_name_effect = $${paramIndex++}`);
      values.push(data.displayNameEffect);
    }
    if (data.displayNameColor !== undefined) {
      updates.push(`display_name_color = $${paramIndex++}`);
      values.push(data.displayNameColor);
    }
    if (data.displayNameColorSecondary !== undefined) {
      updates.push(`display_name_color_secondary = $${paramIndex++}`);
      values.push(data.displayNameColorSecondary);
    }
    if (data.interests !== undefined) {
      updates.push(`interests = $${paramIndex++}::jsonb`);
      values.push(JSON.stringify(data.interests));
    }
    if (data.privacy !== undefined) {
      updates.push(`privacy = $${paramIndex++}::jsonb`);
      values.push(JSON.stringify(data.privacy));
    }
    if (data.featuredPostId !== undefined) {
      updates.push(`featured_post_id = $${paramIndex++}`);
      values.push(data.featuredPostId);
    }
    if (data.featuredProductId !== undefined) {
      updates.push(`featured_product_id = $${paramIndex++}`);
      values.push(data.featuredProductId);
    }
    if (data.featuredPartyId !== undefined) {
      updates.push(`featured_party_id = $${paramIndex++}`);
      values.push(data.featuredPartyId);
    }
    if (data.featuredReviewId !== undefined) {
      updates.push(`featured_review_id = $${paramIndex++}`);
      values.push(data.featuredReviewId);
    }
    if (data.sectionOrder !== undefined) {
      updates.push(`section_order = $${paramIndex++}::jsonb`);
      values.push(JSON.stringify(data.sectionOrder));
    }
    if (data.hiddenSections !== undefined) {
      updates.push(`hidden_sections = $${paramIndex++}::jsonb`);
      values.push(JSON.stringify(data.hiddenSections));
    }

    if (updates.length === 0) return null;

    updates.push('updated_at = CURRENT_TIMESTAMP');

    const query = `
      UPDATE user_profiles 
      SET ${updates.join(', ')}
      WHERE user_id = $1
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  // User Stats
  async getUserStats(userId: number) {
    const result = await sql`
      SELECT * FROM user_stats WHERE user_id = ${userId} LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async createUserStats(userId: number) {
    const result = await sql`
      INSERT INTO user_stats (user_id)
      VALUES (${userId})
      ON CONFLICT (user_id) DO NOTHING
      RETURNING *
    `;
    return result.rows[0];
  },

  async updateUserStats(userId: number, stats: Partial<{
    followers: number;
    following: number;
    totalPledges: number;
    totalVotes: number;
    dropsJoined: number;
    profileViews: number;
    postsCount: number;
  }>) {
    const updates: string[] = [];
    const values: any[] = [userId];
    let paramIndex = 2;

    if (stats.followers !== undefined) {
      updates.push(`followers = $${paramIndex++}`);
      values.push(stats.followers);
    }
    if (stats.following !== undefined) {
      updates.push(`following = $${paramIndex++}`);
      values.push(stats.following);
    }
    if (stats.totalPledges !== undefined) {
      updates.push(`total_pledges = $${paramIndex++}`);
      values.push(stats.totalPledges);
    }
    if (stats.totalVotes !== undefined) {
      updates.push(`total_votes = $${paramIndex++}`);
      values.push(stats.totalVotes);
    }
    if (stats.dropsJoined !== undefined) {
      updates.push(`drops_joined = $${paramIndex++}`);
      values.push(stats.dropsJoined);
    }
    if (stats.profileViews !== undefined) {
      updates.push(`profile_views = $${paramIndex++}`);
      values.push(stats.profileViews);
    }
    if (stats.postsCount !== undefined) {
      updates.push(`posts_count = $${paramIndex++}`);
      values.push(stats.postsCount);
    }

    if (updates.length === 0) return null;

    updates.push('updated_at = CURRENT_TIMESTAMP');

    const query = `
      UPDATE user_stats 
      SET ${updates.join(', ')}
      WHERE user_id = $1
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async incrementUserStat(userId: number, stat: 'followers' | 'following' | 'total_pledges' | 'total_votes' | 'drops_joined' | 'profile_views' | 'posts_count', amount: number = 1) {
    const query = `
      UPDATE user_stats 
      SET ${stat} = COALESCE(${stat}, 0) + $2, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $1
      RETURNING *
    `;
    const result = await sql.query(query, [userId, amount]);
    return result.rows[0] || null;
  },

  // User Settings
  async getUserSettings(userId: number) {
    const result = await sql`
      SELECT * FROM user_settings WHERE user_id = ${userId} LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async createUserSettings(userId: number, settings?: Partial<{
    showOnlineStatus: boolean;
    allowMessages: boolean;
    emailNotifications: boolean;
    marketingEmails: boolean;
    preferences: any;
  }>) {
    const result = await sql`
      INSERT INTO user_settings (
        user_id, show_online_status, allow_messages, email_notifications, marketing_emails, preferences
      )
      VALUES (
        ${userId},
        ${settings?.showOnlineStatus ?? true},
        ${settings?.allowMessages ?? true},
        ${settings?.emailNotifications ?? true},
        ${settings?.marketingEmails ?? false},
        ${JSON.stringify(settings?.preferences || {})}
      )
      ON CONFLICT (user_id) DO NOTHING
      RETURNING *
    `;
    return result.rows[0];
  },

  async updateUserSettings(userId: number, settings: Partial<{
    showOnlineStatus: boolean;
    allowMessages: boolean;
    emailNotifications: boolean;
    marketingEmails: boolean;
    preferences: any;
  }>) {
    const updates: string[] = [];
    const values: any[] = [userId];
    let paramIndex = 2;

    if (settings.showOnlineStatus !== undefined) {
      updates.push(`show_online_status = $${paramIndex++}`);
      values.push(settings.showOnlineStatus);
    }
    if (settings.allowMessages !== undefined) {
      updates.push(`allow_messages = $${paramIndex++}`);
      values.push(settings.allowMessages);
    }
    if (settings.emailNotifications !== undefined) {
      updates.push(`email_notifications = $${paramIndex++}`);
      values.push(settings.emailNotifications);
    }
    if (settings.marketingEmails !== undefined) {
      updates.push(`marketing_emails = $${paramIndex++}`);
      values.push(settings.marketingEmails);
    }
    if (settings.preferences !== undefined) {
      updates.push(`preferences = $${paramIndex++}`);
      values.push(JSON.stringify(settings.preferences));
    }

    if (updates.length === 0) return null;

    updates.push('updated_at = CURRENT_TIMESTAMP');

    const query = `
      UPDATE user_settings 
      SET ${updates.join(', ')}
      WHERE user_id = $1
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async getUsersWithMarketingOptIn() {
    // Get total users count
    const totalResult = await sql`SELECT COUNT(*)::int as count FROM users`;
    const totalUsers = totalResult.rows[0].count;
    
    // Get users with marketing opt-in
    const result = await sql`
      SELECT 
        u.id, u.username, u.email, u.first_name, u.last_name, u.tier, u.created_at,
        s.email_notifications, s.marketing_emails
      FROM users u
      LEFT JOIN user_settings s ON u.id = s.user_id
      WHERE s.marketing_emails = true
      ORDER BY u.created_at DESC
    `;
    
    return {
      totalUsers,
      optInUsers: result.rows.length,
      users: result.rows
    };
  },

  // Follows/Followers
  async followUser(followerId: number, followingId: number) {
    try {
      const result = await sql`
        INSERT INTO follows (follower_id, following_id)
        VALUES (${followerId}, ${followingId})
        ON CONFLICT (follower_id, following_id) DO NOTHING
        RETURNING *
      `;
      
      if (result.rows[0]) {
        // Update stats
        await this.incrementUserStat(followerId, 'following', 1);
        await this.incrementUserStat(followingId, 'followers', 1);
      }
      
      return result.rows[0];
    } catch (error) {
      console.error('Error following user:', error);
      throw error;
    }
  },

  async unfollowUser(followerId: number, followingId: number) {
    const result = await sql`
      DELETE FROM follows 
      WHERE follower_id = ${followerId} AND following_id = ${followingId}
      RETURNING *
    `;
    
    if (result.rows[0]) {
      // Update stats
      await this.incrementUserStat(followerId, 'following', -1);
      await this.incrementUserStat(followingId, 'followers', -1);
    }
    
    return result.rows[0];
  },

  async isFollowing(followerId: number, followingId: number) {
    const result = await sql`
      SELECT COUNT(*) as count FROM follows
      WHERE follower_id = ${followerId} AND following_id = ${followingId}
    `;
    return result.rows[0].count > 0;
  },

  async getFollowers(userId: number, limit: number = 50) {
    const result = await sql`
      SELECT u.id, u.username, u.email, u.tier, up.avatar
      FROM follows f
      JOIN users u ON f.follower_id = u.id
      LEFT JOIN user_profiles up ON u.id = up.user_id
      WHERE f.following_id = ${userId}
      ORDER BY f.created_at DESC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  async getFollowing(userId: number, limit: number = 50) {
    const result = await sql`
      SELECT u.id, u.username, u.email, u.tier, up.avatar
      FROM follows f
      JOIN users u ON f.following_id = u.id
      LEFT JOIN user_profiles up ON u.id = up.user_id
      WHERE f.follower_id = ${userId}
      ORDER BY f.created_at DESC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  async getFollowersCount(userId: number) {
    const result = await sql`
      SELECT COUNT(*) as count FROM follows WHERE following_id = ${userId}
    `;
    return parseInt(result.rows[0].count);
  },

  async getFollowingCount(userId: number) {
    const result = await sql`
      SELECT COUNT(*) as count FROM follows WHERE follower_id = ${userId}
    `;
    return parseInt(result.rows[0].count);
  },

  // Wishlist
  async addToWishlist(userId: number, productId: number) {
    const result = await sql`
      INSERT INTO wishlist (user_id, product_id)
      VALUES (${userId}, ${productId})
      ON CONFLICT (user_id, product_id) DO NOTHING
      RETURNING *
    `;
    return result.rows[0];
  },

  async removeFromWishlist(userId: number, productId: number) {
    const result = await sql`
      DELETE FROM wishlist 
      WHERE user_id = ${userId} AND product_id = ${productId}
      RETURNING *
    `;
    return result.rows[0];
  },

  async getWishlist(userId: number) {
    const result = await sql`
      SELECT p.* FROM wishlist w
      JOIN products p ON w.product_id = p.id
      WHERE w.user_id = ${userId}
      ORDER BY w.created_at DESC
    `;
    return result.rows;
  },

  async isInWishlist(userId: number, productId: number) {
    const result = await sql`
      SELECT COUNT(*) as count FROM wishlist
      WHERE user_id = ${userId} AND product_id = ${productId}
    `;
    return result.rows[0].count > 0;
  },

  // Social Posts
  async createPost(userId: number, data: {
    content: string;
    imageUrl?: string;
    type?: string;
    visibility?: string;
  }) {
    const result = await sql`
      INSERT INTO posts (user_id, content, image_url, type, visibility)
      VALUES (
        ${userId},
        ${data.content},
        ${data.imageUrl || null},
        ${data.type || 'post'},
        ${data.visibility || 'public'}
      )
      RETURNING *
    `;
    
    // Update user stats
    await this.incrementUserStat(userId, 'posts_count', 1);
    
    return result.rows[0];
  },

  async getPost(postId: number) {
    const result = await sql`
      SELECT p.*, u.username, u.tier, up.avatar
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN user_profiles up ON u.id = up.user_id
      WHERE p.id = ${postId}
      LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async getPosts(options: {
    userId?: number;
    limit?: number;
    offset?: number;
    type?: string;
    visibility?: string;
  } = {}) {
    const { userId, limit = 50, offset = 0, type, visibility = 'public' } = options;

    let query = `
      SELECT p.*, u.username, u.tier, up.avatar
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN user_profiles up ON u.id = up.user_id
      WHERE p.visibility = $1
    `;
    const values: any[] = [visibility];
    let paramIndex = 2;

    if (userId) {
      query += ` AND p.user_id = $${paramIndex++}`;
      values.push(userId);
    }

    if (type) {
      query += ` AND p.type = $${paramIndex++}`;
      values.push(type);
    }

    query += ` ORDER BY p.created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex}`;
    values.push(limit, offset);

    const result = await sql.query(query, values);
    return result.rows;
  },

  async getFeedPosts(userId: number, limit: number = 50, offset: number = 0) {
    // Get posts from users the current user follows + their own posts
    const result = await sql`
      SELECT p.*, u.username, u.tier, up.avatar
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN user_profiles up ON u.id = up.user_id
      WHERE (
        p.user_id = ${userId}
        OR p.user_id IN (
          SELECT following_id FROM follows WHERE follower_id = ${userId}
        )
      )
      AND p.visibility IN ('public', 'followers')
      ORDER BY p.created_at DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `;
    return result.rows;
  },

  async updatePost(postId: number, userId: number, data: {
    content?: string;
    imageUrl?: string;
    visibility?: string;
  }) {
    const updates: string[] = [];
    const values: any[] = [postId, userId];
    let paramIndex = 3;

    if (data.content !== undefined) {
      updates.push(`content = $${paramIndex++}`);
      values.push(data.content);
    }
    if (data.imageUrl !== undefined) {
      updates.push(`image_url = $${paramIndex++}`);
      values.push(data.imageUrl);
    }
    if (data.visibility !== undefined) {
      updates.push(`visibility = $${paramIndex++}`);
      values.push(data.visibility);
    }

    if (updates.length === 0) return null;

    updates.push('updated_at = CURRENT_TIMESTAMP');

    const query = `
      UPDATE posts 
      SET ${updates.join(', ')}
      WHERE id = $1 AND user_id = $2
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async deletePost(postId: number, userId: number) {
    const result = await sql`
      DELETE FROM posts 
      WHERE id = ${postId} AND user_id = ${userId}
      RETURNING *
    `;
    
    if (result.rows[0]) {
      // Update user stats
      await this.incrementUserStat(userId, 'posts_count', -1);
    }
    
    return result.rows[0];
  },

  // Post Likes
  async likePost(postId: number, userId: number) {
    try {
      const result = await sql`
        INSERT INTO post_likes (post_id, user_id)
        VALUES (${postId}, ${userId})
        ON CONFLICT (post_id, user_id) DO NOTHING
        RETURNING *
      `;
      
      if (result.rows[0]) {
        // Increment likes count
        await sql`
          UPDATE posts 
          SET likes_count = likes_count + 1
          WHERE id = ${postId}
        `;
      }
      
      return result.rows[0];
    } catch (error) {
      console.error('Error liking post:', error);
      throw error;
    }
  },

  async unlikePost(postId: number, userId: number) {
    const result = await sql`
      DELETE FROM post_likes 
      WHERE post_id = ${postId} AND user_id = ${userId}
      RETURNING *
    `;
    
    if (result.rows[0]) {
      // Decrement likes count
      await sql`
        UPDATE posts 
        SET likes_count = GREATEST(likes_count - 1, 0)
        WHERE id = ${postId}
      `;
    }
    
    return result.rows[0];
  },

  async isPostLiked(postId: number, userId: number) {
    const result = await sql`
      SELECT COUNT(*) as count FROM post_likes
      WHERE post_id = ${postId} AND user_id = ${userId}
    `;
    return result.rows[0].count > 0;
  },

  async getPostLikes(postId: number, limit: number = 50) {
    const result = await sql`
      SELECT u.id, u.username, u.tier, up.avatar
      FROM post_likes pl
      JOIN users u ON pl.user_id = u.id
      LEFT JOIN user_profiles up ON u.id = up.user_id
      WHERE pl.post_id = ${postId}
      ORDER BY pl.created_at DESC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  // Post Comments
  async createComment(postId: number, userId: number, content: string) {
    const result = await sql`
      INSERT INTO post_comments (post_id, user_id, content)
      VALUES (${postId}, ${userId}, ${content})
      RETURNING *
    `;
    
    if (result.rows[0]) {
      // Increment comments count
      await sql`
        UPDATE posts 
        SET comments_count = comments_count + 1
        WHERE id = ${postId}
      `;
    }
    
    return result.rows[0];
  },

  async getComments(postId: number, limit: number = 100) {
    const result = await sql`
      SELECT c.*, u.username, u.tier, up.avatar
      FROM post_comments c
      JOIN users u ON c.user_id = u.id
      LEFT JOIN user_profiles up ON u.id = up.user_id
      WHERE c.post_id = ${postId}
      ORDER BY c.created_at ASC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  async updateComment(commentId: number, userId: number, content: string) {
    const result = await sql`
      UPDATE post_comments 
      SET content = ${content}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ${commentId} AND user_id = ${userId}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async deleteComment(commentId: number, userId: number) {
    const result = await sql`
      DELETE FROM post_comments 
      WHERE id = ${commentId} AND user_id = ${userId}
      RETURNING post_id
    `;
    
    if (result.rows[0]) {
      // Decrement comments count
      await sql`
        UPDATE posts 
        SET comments_count = GREATEST(comments_count - 1, 0)
        WHERE id = ${result.rows[0].post_id}
      `;
    }
    
    return result.rows[0];
  },

  // Supplier Applications
  async createSupplierApplication(userId: number | null, data: {
    companyName: string;
    contactPerson?: string;
    contactTitle?: string;
    email: string;
    phone?: string;
    website?: string;
    description?: string;
    productCategories?: string[];
    certifications?: any[];
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
    yearsInBusiness?: string;
    expectedVolume?: string;
    applicationDetails?: Record<string, unknown>;
    termsVersion?: string;
    termsAcceptedAt?: string;
    termsAcceptedIp?: string;
  }) {
    const result = await sql`
      INSERT INTO supplier_applications (
        user_id, company_name, contact_person, contact_title, email, phone,
        website, description, product_categories, certifications,
        address_line_1, address_line_2, city, state, postal_code, country,
        years_in_business, expected_volume, application_details,
        terms_version, terms_accepted_at, terms_accepted_ip
      )
      VALUES (
        ${userId},
        ${data.companyName},
        ${data.contactPerson || null},
        ${data.contactTitle || null},
        ${data.email},
        ${data.phone || null},
        ${data.website || null},
        ${data.description || null},
        ${JSON.stringify(data.productCategories || [])},
        ${JSON.stringify(data.certifications || [])},
        ${data.addressLine1 || null},
        ${data.addressLine2 || null},
        ${data.city || null},
        ${data.state || null},
        ${data.postalCode || null},
        ${data.country || null},
        ${data.yearsInBusiness || null},
        ${data.expectedVolume || null},
        ${JSON.stringify(data.applicationDetails || {})},
        ${data.termsVersion || null},
        ${data.termsAcceptedAt || null},
        ${data.termsAcceptedIp || null}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getSupplierApplications(status?: string, limit: number = 50) {
    let query = 'SELECT * FROM supplier_applications';
    const values: any[] = [];
    
    if (status) {
      query += ' WHERE status = $1';
      values.push(status);
    }
    
    query += ' ORDER BY submitted_at DESC LIMIT $' + (values.length + 1);
    values.push(limit);
    
    const result = await sql.query(query, values);
    return result.rows;
  },

  async getSupplierApplication(id: number) {
    const result = await sql`
      SELECT * FROM supplier_applications WHERE id = ${id} LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async getSupplierApplicationByUserId(userId: number) {
    const result = await sql`
      SELECT * FROM supplier_applications WHERE user_id = ${userId} LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async getConversationBetweenUsers(user1Id: number, user2Id: number) {
    const result = await sql`
      SELECT id FROM conversations
      WHERE (user1_id = ${user1Id} AND user2_id = ${user2Id})
         OR (user1_id = ${user2Id} AND user2_id = ${user1Id})
      ORDER BY last_message_at DESC
      LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async getSupplierStaffConversation(supplierUserId: number) {
    const result = await sql`
      SELECT c.id
      FROM conversations c
      JOIN users u ON u.id = CASE
        WHEN c.user1_id = ${supplierUserId} THEN c.user2_id
        ELSE c.user1_id
      END
      WHERE (c.user1_id = ${supplierUserId} OR c.user2_id = ${supplierUserId})
        AND u.tier = 'Admin'
      ORDER BY c.last_message_at DESC
      LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async activateSupplierProfile(userId: number) {
    const result = await sql`
      UPDATE supplier_profiles
      SET is_active = true, is_verified = true, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${userId}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async acceptSupplierTerms(data: {
    userId: number;
    termsVersion: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const client = createClient();
    await client.connect();
    try {
      await client.query('BEGIN');
      const profileResult = await client.query(
        `SELECT * FROM supplier_profiles
         WHERE user_id = $1 AND is_active = true AND is_verified = true
         FOR UPDATE`,
        [data.userId]
      );
      const profile = profileResult.rows[0];
      if (!profile) throw new Error('Approved supplier profile not found');

      await client.query(
        `INSERT INTO supplier_terms_acceptances (
           supplier_profile_id, user_id, terms_version, ip_address, user_agent
         ) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (supplier_profile_id, terms_version) DO NOTHING`,
        [profile.id, data.userId, data.termsVersion, data.ipAddress || null, data.userAgent || null]
      );
      const updated = await client.query(
        `UPDATE supplier_profiles
         SET terms_version = $2,
             terms_accepted_at = CURRENT_TIMESTAMP,
             terms_accepted_ip = $3,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [profile.id, data.termsVersion, data.ipAddress || null]
      );
      await client.query('COMMIT');
      return updated.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async createSupplierDocumentRequest(data: {
    applicationId: number;
    supplierUserId: number;
    requestedBy: number;
    title: string;
    description?: string;
    dueAt?: string;
  }) {
    const result = await sql`
      INSERT INTO supplier_document_requests (
        application_id, supplier_user_id, requested_by, title, description, due_at
      ) VALUES (
        ${data.applicationId}, ${data.supplierUserId}, ${data.requestedBy},
        ${data.title}, ${data.description || null}, ${data.dueAt || null}
      ) RETURNING *
    `;
    return result.rows[0];
  },

  async getSupplierDocumentRequests(userId: number) {
    const result = await sql`
      SELECT
        r.*,
        (
          SELECT json_agg(json_build_object(
            'id', s.id,
            'originalName', s.original_name,
            'mimeType', s.mime_type,
            'fileSize', s.file_size,
            'uploadedAt', s.uploaded_at
          ) ORDER BY s.uploaded_at DESC)
          FROM supplier_document_submissions s
          WHERE s.request_id = r.id
        ) AS submissions
      FROM supplier_document_requests r
      WHERE r.supplier_user_id = ${userId}
      ORDER BY r.created_at DESC
    `;
    return result.rows;
  },

  async submitSupplierDocument(data: {
    requestId: number;
    supplierUserId: number;
    originalName: string;
    mimeType: string;
    fileData: Buffer;
  }) {
    const request = await sql`
      SELECT * FROM supplier_document_requests
      WHERE id = ${data.requestId} AND supplier_user_id = ${data.supplierUserId}
      LIMIT 1
    `;
    if (!request.rows[0]) return null;
    const result = await sql`
      INSERT INTO supplier_document_submissions (
        request_id, supplier_user_id, original_name, mime_type, file_data, file_size
      ) VALUES (
        ${data.requestId}, ${data.supplierUserId}, ${data.originalName},
        ${data.mimeType}, decode(${data.fileData.toString('base64')}, 'base64'),
        ${data.fileData.length}
      ) RETURNING id, request_id, supplier_user_id, original_name, mime_type, file_size, uploaded_at
    `;
    await sql`
      UPDATE supplier_document_requests
      SET status = 'submitted', updated_at = CURRENT_TIMESTAMP
      WHERE id = ${data.requestId}
    `;
    return result.rows[0];
  },

  async getSupplierDocumentSubmission(id: number) {
    const result = await sql`
      SELECT * FROM supplier_document_submissions WHERE id = ${id} LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async updateSupplierApplication(id: number, reviewerId: number, data: {
    status: 'pending' | 'approved' | 'rejected' | 'revision-requested';
    reviewNotes?: string;
  }) {
    const result = await sql`
      UPDATE supplier_applications
      SET status = ${data.status},
          reviewed_by = ${reviewerId},
          review_notes = ${data.reviewNotes || null},
          reviewed_at = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${id}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async resubmitSupplierApplication(userId: number) {
    const result = await sql`
      UPDATE supplier_applications
      SET status = 'pending',
          reviewed_at = NULL,
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${userId}
        AND status = 'revision-requested'
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async sendStaffDirectMessage(data: {
    senderId: number;
    recipientId: number;
    content: string;
  }) {
    const client = createClient();
    await client.connect();
    try {
      await client.query('BEGIN');
      const conversationResult = await client.query(
        `SELECT id
         FROM conversations
         WHERE (user1_id = $1 AND user2_id = $2)
            OR (user1_id = $2 AND user2_id = $1)
         LIMIT 1`,
        [data.senderId, data.recipientId]
      );

      let conversationId: number;
      if (conversationResult.rows[0]) {
        conversationId = Number(conversationResult.rows[0].id);
        await client.query(
          `UPDATE conversations
           SET status = 'accepted', last_message = $2, last_message_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [conversationId, data.content.slice(0, 100)]
        );
      } else {
        const created = await client.query(
          `INSERT INTO conversations (
             user1_id, user2_id, status, initiated_by, last_message, last_message_at
           ) VALUES ($1, $2, 'accepted', $1, $3, CURRENT_TIMESTAMP)
           RETURNING id`,
          [data.senderId, data.recipientId, data.content.slice(0, 100)]
        );
        conversationId = Number(created.rows[0].id);
      }

      const messageResult = await client.query(
        `INSERT INTO direct_messages (
           conversation_id, sender_id, content, created_at, read
         ) VALUES ($1, $2, $3, CURRENT_TIMESTAMP, false)
         RETURNING *`,
        [conversationId, data.senderId, data.content]
      );
      await client.query('COMMIT');
      return {
        conversationId,
        message: messageResult.rows[0],
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  // Supplier Profiles
  async createSupplierProfile(userId: number, data: {
    companyName: string;
    slug: string;
    email: string;
    description?: string;
    website?: string;
    phone?: string;
    logo?: string;
    banner?: string;
    productCategories?: string[];
    certifications?: any[];
    address?: string;
    country?: string;
    isActive?: boolean;
  }) {
    const result = await sql`
      INSERT INTO supplier_profiles (
        user_id, company_name, slug, email, description, website, phone,
        logo, banner, address, country, product_categories, certifications, is_active
      )
      VALUES (
        ${userId},
        ${data.companyName},
        ${data.slug},
        ${data.email},
        ${data.description || null},
        ${data.website || null},
        ${data.phone || null},
        ${data.logo || null},
        ${data.banner || null},
        ${data.address || null},
        ${data.country || null},
        ${JSON.stringify(data.productCategories || [])},
        ${JSON.stringify(data.certifications || [])},
        ${data.isActive ?? true}
      )
      ON CONFLICT (user_id) DO UPDATE SET
        company_name = EXCLUDED.company_name,
        email = EXCLUDED.email,
        description = EXCLUDED.description,
        website = EXCLUDED.website,
        phone = EXCLUDED.phone,
        logo = EXCLUDED.logo,
        banner = EXCLUDED.banner,
        address = EXCLUDED.address,
        country = EXCLUDED.country,
        product_categories = EXCLUDED.product_categories,
        certifications = EXCLUDED.certifications,
        is_active = EXCLUDED.is_active,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;
    return result.rows[0];
  },

  async getSupplierProfile(slug: string) {
    const result = await sql`
      SELECT sp.*, u.username, u.email as user_email
      FROM supplier_profiles sp
      JOIN users u ON sp.user_id = u.id
      WHERE sp.slug = ${slug} AND sp.is_active = true
      LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async getSupplierProfileByUserId(userId: number) {
    const result = await sql`
      SELECT * FROM supplier_profiles WHERE user_id = ${userId} LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async updateSupplierProfileDraft(userId: number, data: {
    companyName?: string;
    description?: string;
    website?: string;
    email?: string;
    phone?: string;
    address?: string;
    country?: string;
    productCategories?: string[];
    certifications?: string[];
    profileDetails: Record<string, unknown>;
    publicProfile?: Record<string, unknown>;
    restrictedMetadata?: Record<string, unknown>;
    completeness?: number;
  }) {
    const result = await sql`
      UPDATE supplier_profiles
      SET
        company_name = COALESCE(${data.companyName || null}, company_name),
        description = COALESCE(${data.description || null}, description),
        website = COALESCE(${data.website || null}, website),
        email = COALESCE(${data.email || null}, email),
        phone = COALESCE(${data.phone || null}, phone),
        address = COALESCE(${data.address || null}, address),
        country = COALESCE(${data.country || null}, country),
        product_categories = COALESCE(
          ${data.productCategories ? JSON.stringify(data.productCategories) : null}::jsonb,
          product_categories
        ),
        certifications = COALESCE(
          ${data.certifications ? JSON.stringify(data.certifications) : null}::jsonb,
          certifications
        ),
        profile_details = ${JSON.stringify(data.profileDetails)},
        public_profile = ${JSON.stringify(data.publicProfile || {})}::jsonb,
        restricted_metadata = ${JSON.stringify(data.restrictedMetadata || {})}::jsonb,
        profile_completeness = ${Math.max(0, Math.min(100, Number(data.completeness) || 0))},
        updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${userId}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async recordSupplierOnboardingSeen(userId: number) {
    const result = await sql`
      UPDATE supplier_profiles
      SET profile_details = COALESCE(profile_details, '{}'::jsonb) || jsonb_build_object(
        'onboardingSeenAt', CURRENT_TIMESTAMP
      ),
      updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${userId}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async getAllSuppliers(limit: number = 100) {
    const result = await sql`
      SELECT sp.*, u.username, u.email, u.tier,
        (SELECT COUNT(*) FROM products WHERE supplier_id = sp.user_id) as total_products
      FROM supplier_profiles sp
      JOIN users u ON sp.user_id = u.id
      WHERE sp.is_verified = true
      ORDER BY sp.created_at DESC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  async setSupplierSuspended(userId: number, suspended: boolean, reason: string) {
    const result = await sql`
      UPDATE supplier_profiles
      SET is_active = ${!suspended},
          suspension_reason = ${suspended ? reason : null},
          suspended_at = ${suspended ? new Date().toISOString() : null},
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${userId} AND is_verified = true
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async getSupplierByEmailAndCode(email: string, supplierCode: string) {
    const result = await sql`
      SELECT sp.*, u.email
      FROM supplier_profiles sp
      JOIN users u ON sp.user_id = u.id
      WHERE u.email = ${email} AND sp.supplier_code = ${supplierCode}
    `;
    return result.rows[0] || null;
  },

  async updateSupplierProfile(userId: number, data: any) {
    const updates: string[] = [];
    const values: any[] = [userId];
    let paramIndex = 2;

    const allowedFields = [
      'company_name', 'description', 'website', 'phone', 'logo', 'banner',
      'address', 'country', 'product_categories', 'certifications', 'social_links'
    ];

    for (const field of allowedFields) {
      if (data[field] !== undefined) {
        const dbField = field;
        updates.push(`${dbField} = $${paramIndex++}`);
        
        if (typeof data[field] === 'object') {
          values.push(JSON.stringify(data[field]));
        } else {
          values.push(data[field]);
        }
      }
    }

    if (updates.length === 0) return null;

    updates.push('updated_at = CURRENT_TIMESTAMP');

    const query = `
      UPDATE supplier_profiles 
      SET ${updates.join(', ')}
      WHERE user_id = $1
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  // Supplier Testimonials
  async createSupplierTestimonial(data: {
    supplierId: number;
    customerName: string;
    customerCompany?: string;
    rating: number;
    testimonialText: string;
    isFeatured?: boolean;
    isApproved?: boolean;
  }) {
    const result = await sql`
      INSERT INTO supplier_testimonials (
        supplier_id, customer_name, customer_company, rating, 
        testimonial_text, is_featured, is_approved
      )
      VALUES (
        ${data.supplierId},
        ${data.customerName},
        ${data.customerCompany || null},
        ${data.rating},
        ${data.testimonialText},
        ${data.isFeatured || false},
        ${data.isApproved || true}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getSupplierTestimonials(supplierId?: number, approvedOnly: boolean = true) {
    if (supplierId) {
      const query = approvedOnly
        ? sql`
            SELECT * FROM supplier_testimonials 
            WHERE supplier_id = ${supplierId} AND is_approved = true
            ORDER BY created_at DESC
          `
        : sql`
            SELECT * FROM supplier_testimonials 
            WHERE supplier_id = ${supplierId}
            ORDER BY created_at DESC
          `;
      const result = await query;
      return result.rows;
    } else {
      const query = approvedOnly
        ? sql`
            SELECT * FROM supplier_testimonials 
            WHERE is_approved = true
            ORDER BY created_at DESC
          `
        : sql`SELECT * FROM supplier_testimonials ORDER BY created_at DESC`;
      const result = await query;
      return result.rows;
    }
  },

  async getSupplierTestimonial(id: number) {
    const result = await sql`
      SELECT * FROM supplier_testimonials WHERE id = ${id}
    `;
    return result.rows[0] || null;
  },

  async updateSupplierTestimonial(id: number, data: {
    customerName?: string;
    customerCompany?: string;
    rating?: number;
    testimonialText?: string;
    isFeatured?: boolean;
    isApproved?: boolean;
  }) {
    const updates: string[] = [];
    const values: any[] = [id];
    
    if (data.customerName !== undefined) {
      values.push(data.customerName);
      updates.push('customer_name = $' + values.length);
    }
    if (data.customerCompany !== undefined) {
      values.push(data.customerCompany);
      updates.push('customer_company = $' + values.length);
    }
    if (data.rating !== undefined) {
      values.push(data.rating);
      updates.push('rating = $' + values.length);
    }
    if (data.testimonialText !== undefined) {
      values.push(data.testimonialText);
      updates.push('testimonial_text = $' + values.length);
    }
    if (data.isFeatured !== undefined) {
      values.push(data.isFeatured);
      updates.push('is_featured = $' + values.length);
    }
    if (data.isApproved !== undefined) {
      values.push(data.isApproved);
      updates.push('is_approved = $' + values.length);
    }
    
    if (updates.length === 0) {
      return this.getSupplierTestimonial(id);
    }
    
    updates.push('updated_at = CURRENT_TIMESTAMP');
    
    const query = `
      UPDATE supplier_testimonials 
      SET ${updates.join(', ')}
      WHERE id = $1
      RETURNING *
    `;
    
    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async deleteSupplierTestimonial(id: number) {
    const result = await sql`
      DELETE FROM supplier_testimonials WHERE id = ${id}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  // Supplier Products
  async getSupplierProducts(supplierId?: number, status?: string) {
    let query = `
      SELECT p.*, sp.company_name as supplier_name, u.username
      FROM products p
      LEFT JOIN supplier_profiles sp ON p.supplier_id = sp.user_id
      LEFT JOIN users u ON p.supplier_id = u.id
      WHERE p.supplier_id IS NOT NULL
    `;
    const params: any[] = [];
    let paramIndex = 1;

    if (supplierId) {
      query += ` AND p.supplier_id = $${paramIndex++}`;
      params.push(supplierId);
    }

    if (status) {
      query += ` AND p.status = $${paramIndex++}`;
      params.push(status);
    }

    query += ' ORDER BY p.created_at DESC';

    const result = await sql.query(query, params);
    return result.rows;
  },

  async createSupplierProduct(supplierId: number, data: {
    name: string;
    description: string;
    category: string;
    price: number;
    images?: string[];
    specifications?: any;
    features?: string[];
    status?: string;
  }) {
    const result = await sql`
      INSERT INTO products (
        supplier_id, name, description, category, price, 
        images, specifications, features, status
      )
      VALUES (
        ${supplierId},
        ${data.name},
        ${data.description},
        ${data.category},
        ${data.price},
        ${JSON.stringify(data.images || [])},
        ${JSON.stringify(data.specifications || {})},
        ${JSON.stringify(data.features || [])},
        ${data.status || 'pending'}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async updateSupplierProduct(productId: number, supplierId: number, data: any) {
    const updates: string[] = [];
    const values: any[] = [productId, supplierId];
    let paramIndex = 3;

    const allowedFields = [
      'name', 'description', 'category', 'price', 'original_price', 
      'discount', 'images', 'specifications', 'features', 'status'
    ];

    for (const field of allowedFields) {
      if (data[field] !== undefined) {
        updates.push(`${field} = $${paramIndex++}`);
        
        if (typeof data[field] === 'object') {
          values.push(JSON.stringify(data[field]));
        } else {
          values.push(data[field]);
        }
      }
    }

    if (updates.length === 0) return null;

    updates.push('updated_at = CURRENT_TIMESTAMP');

    const query = `
      UPDATE products 
      SET ${updates.join(', ')}
      WHERE id = $1 AND supplier_id = $2
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async deleteSupplierProduct(productId: number, supplierId: number) {
    const result = await sql`
      DELETE FROM products 
      WHERE id = ${productId} AND supplier_id = ${supplierId}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  // Product Reviews
  async createProductReview(productId: number, userId: number, data: {
    rating: number;
    title?: string;
    content: string;
    images?: string[];
    verifiedPurchase?: boolean;
  }) {
    const result = await sql`
      INSERT INTO product_reviews (
        product_id, user_id, rating, title, content, images, verified_purchase
      )
      VALUES (
        ${productId},
        ${userId},
        ${data.rating},
        ${data.title || null},
        ${data.content},
        ${JSON.stringify(data.images || [])},
        ${data.verifiedPurchase || false}
      )
      ON CONFLICT (product_id, user_id) DO UPDATE SET
        rating = EXCLUDED.rating,
        title = EXCLUDED.title,
        content = EXCLUDED.content,
        images = EXCLUDED.images,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;
    
    // Update product rating average
    await this.updateProductRating(productId);
    
    return result.rows[0];
  },

  async getProductReviews(productId: number, limit: number = 50, offset: number = 0) {
    const result = await sql`
      SELECT r.*, u.username, up.avatar
      FROM product_reviews r
      JOIN users u ON r.user_id = u.id
      LEFT JOIN user_profiles up ON u.id = up.user_id
      WHERE r.product_id = ${productId} AND r.status = 'published'
      ORDER BY r.created_at DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `;
    return result.rows;
  },

  async getUserReviews(userId: number, limit: number = 50) {
    const result = await sql`
      SELECT r.*, p.name as product_name, p.image as product_image
      FROM product_reviews r
      JOIN products p ON r.product_id = p.id
      WHERE r.user_id = ${userId}
      ORDER BY r.created_at DESC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  async updateProductReview(reviewId: number, userId: number, data: {
    rating?: number;
    title?: string;
    content?: string;
    images?: string[];
  }) {
    const updates: string[] = [];
    const values: any[] = [reviewId, userId];
    let paramIndex = 3;

    if (data.rating !== undefined) {
      updates.push(`rating = $${paramIndex++}`);
      values.push(data.rating);
    }
    if (data.title !== undefined) {
      updates.push(`title = $${paramIndex++}`);
      values.push(data.title);
    }
    if (data.content !== undefined) {
      updates.push(`content = $${paramIndex++}`);
      values.push(data.content);
    }
    if (data.images !== undefined) {
      updates.push(`images = $${paramIndex++}`);
      values.push(JSON.stringify(data.images));
    }

    if (updates.length === 0) return null;

    updates.push('updated_at = CURRENT_TIMESTAMP');

    const query = `
      UPDATE product_reviews 
      SET ${updates.join(', ')}
      WHERE id = $1 AND user_id = $2
      RETURNING *
    `;

    const result = await sql.query(query, values);
    
    if (result.rows[0]) {
      await this.updateProductRating(result.rows[0].product_id);
    }
    
    return result.rows[0] || null;
  },

  async deleteProductReview(reviewId: number, userId: number) {
    const result = await sql`
      DELETE FROM product_reviews 
      WHERE id = ${reviewId} AND user_id = ${userId}
      RETURNING product_id
    `;
    
    if (result.rows[0]) {
      await this.updateProductRating(result.rows[0].product_id);
    }
    
    return result.rows[0];
  },

  async markReviewHelpful(reviewId: number, userId: number) {
    try {
      const result = await sql`
        INSERT INTO review_helpful (review_id, user_id)
        VALUES (${reviewId}, ${userId})
        ON CONFLICT (review_id, user_id) DO NOTHING
        RETURNING *
      `;
      
      if (result.rows[0]) {
        await sql`
          UPDATE product_reviews 
          SET helpful_count = helpful_count + 1
          WHERE id = ${reviewId}
        `;
      }
      
      return result.rows[0];
    } catch (error) {
      console.error('Error marking review helpful:', error);
      throw error;
    }
  },

  async updateReviewHelpful(reviewId: number, userId: number, helpful: boolean) {
    const client = createClient();
    await client.connect();

    try {
      await client.query('BEGIN');
      const review = await client.query(
        'SELECT id FROM product_reviews WHERE id = $1 FOR UPDATE',
        [reviewId]
      );
      if (review.rows.length === 0) {
        await client.query('ROLLBACK');
        return null;
      }

      const existing = await client.query(
        'SELECT is_helpful FROM review_helpful WHERE review_id = $1 AND user_id = $2',
        [reviewId, userId]
      );

      if (existing.rows[0]?.is_helpful === helpful) {
        await client.query(
          'DELETE FROM review_helpful WHERE review_id = $1 AND user_id = $2',
          [reviewId, userId]
        );
      } else {
        await client.query(
          `INSERT INTO review_helpful (review_id, user_id, is_helpful)
           VALUES ($1, $2, $3)
           ON CONFLICT (review_id, user_id)
           DO UPDATE SET is_helpful = EXCLUDED.is_helpful`,
          [reviewId, userId, helpful]
        );
      }

      const updated = await client.query(
        `UPDATE product_reviews
         SET helpful_count = (
               SELECT COUNT(*) FROM review_helpful
               WHERE review_id = $1 AND is_helpful = true
             ),
             not_helpful_count = (
               SELECT COUNT(*) FROM review_helpful
               WHERE review_id = $1 AND is_helpful = false
             )
         WHERE id = $1
         RETURNING *`,
        [reviewId]
      );

      await client.query('COMMIT');
      return updated.rows[0] || null;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async updateProductRating(productId: number) {
    const result = await sql`
      SELECT AVG(rating)::DECIMAL(3,2) as avg_rating, COUNT(*) as review_count
      FROM product_reviews
      WHERE product_id = ${productId} AND status = 'published'
    `;
    
    const avgRating = result.rows[0]?.avg_rating || 0;
    const reviewCount = result.rows[0]?.review_count || 0;
    
    await sql`
      UPDATE products 
      SET rating = ${avgRating}, review_count = ${reviewCount}
      WHERE id = ${productId}
    `;
  },

  // Orders
  async createOrder(userId: number, data: {
    orderNumber: string;
    totalAmount: number;
    currency?: string;
    paymentMethod?: string;
    shippingAddress?: any;
    billingAddress?: any;
    items: any[];
    notes?: string;
  }) {
    const result = await sql`
      INSERT INTO orders (
        user_id, order_number, total_amount, currency, payment_method,
        shipping_address, billing_address, items, notes
      )
      VALUES (
        ${userId},
        ${data.orderNumber},
        ${data.totalAmount},
        ${data.currency || 'USD'},
        ${data.paymentMethod || null},
        ${JSON.stringify(data.shippingAddress || {})},
        ${JSON.stringify(data.billingAddress || {})},
        ${JSON.stringify(data.items)},
        ${data.notes || null}
      )
      RETURNING *
    `;
    
    const order = result.rows[0];
    
    // Create order items
    for (const item of data.items) {
      await sql`
        INSERT INTO order_items (
          order_id, product_id, product_name, product_image,
          quantity, unit_price, total_price
        )
        VALUES (
          ${order.id},
          ${item.productId},
          ${item.productName},
          ${item.productImage || null},
          ${item.quantity},
          ${item.unitPrice},
          ${item.totalPrice}
        )
      `;
    }
    
    return order;
  },

  async createWalletOrder(userId: number, data: {
    orderNumber: string;
    totalAmount: number;
    items: Array<{
      productId: number;
      productName: string;
      productImage?: string;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
    }>;
    shippingAddress?: any;
    billingAddress?: any;
    notes?: string;
  }) {
    const client = createClient();
    await client.connect();

    try {
      await client.query('BEGIN');
      const walletResult = await client.query(
        'SELECT wallet FROM users WHERE id = $1 FOR UPDATE',
        [userId]
      );
      const currentBalance = Number(walletResult.rows[0]?.wallet || 0);

      if (currentBalance < data.totalAmount) {
        throw new Error('Insufficient funds');
      }

      const orderResult = await client.query(
        `INSERT INTO orders (
          user_id, order_number, total_amount, currency, payment_method,
          payment_status, charged_amount, final_amount, escrow_status,
          shipping_address, billing_address, items, notes
        ) VALUES ($1, $2, $3, 'USD', 'wallet', 'paid', $3, $3, 'reserved', $4, $5, $6, $7)
        RETURNING *`,
        [
          userId,
          data.orderNumber,
          data.totalAmount,
          JSON.stringify(data.shippingAddress || {}),
          JSON.stringify(data.billingAddress || {}),
          JSON.stringify(data.items),
          data.notes || null,
        ]
      );
      const order = orderResult.rows[0];

      for (const item of data.items) {
        const productResult = await client.query(
          'SELECT details, capacity FROM products WHERE id = $1 FOR UPDATE',
          [item.productId]
        );
        await this.assertCapacityAvailable(
          client,
          item.productId,
          userId,
          item.quantity,
          Number(productResult.rows[0]?.capacity || 0)
        );
        const stock = Number(
          productResult.rows[0]?.details?.stock
          ?? productResult.rows[0]?.details?.stockAvailable
        );
        if (Number.isFinite(stock)) {
          const reserved = await client.query(
            `SELECT COALESCE(SUM(quantity), 0)::int AS total
             FROM inventory_reservations
             WHERE product_id = $1 AND status IN ('reserved', 'committed')`,
            [item.productId]
          );
          if (Number(reserved.rows[0]?.total || 0) + item.quantity > stock) {
            throw new Error(`Insufficient stock for product ${item.productId}`);
          }
        }
        await client.query(
          `INSERT INTO order_items (
            order_id, product_id, product_name, product_image,
            quantity, unit_price, total_price, final_unit_price, final_total_price
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $6, $7)`,
          [
            order.id,
            item.productId,
            item.productName,
            item.productImage || null,
            item.quantity,
            item.unitPrice,
            item.totalPrice,
          ]
        );
        await client.query(
          `INSERT INTO inventory_reservations (
             order_id, product_id, user_id, quantity, status, expires_at
           ) VALUES ($1, $2, $3, $4, 'committed', CURRENT_TIMESTAMP + INTERVAL '365 days')`,
          [order.id, item.productId, userId, item.quantity]
        );
      }

      const newBalance = currentBalance - data.totalAmount;
      await client.query(
        'UPDATE users SET wallet = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [newBalance, userId]
      );
      await client.query(
        `INSERT INTO wallet_transactions (
          user_id, amount, transaction_type, description, balance_after,
          related_order_id, metadata
        ) VALUES ($1, $2, 'purchase', $3, $4, $5, $6)`,
        [
          userId,
          -data.totalAmount,
          `Order ${data.orderNumber}`,
          newBalance,
          order.id,
          JSON.stringify({ orderNumber: data.orderNumber, itemCount: data.items.length }),
        ]
      );
      await client.query('COMMIT');
      return order;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async createPendingEscrowOrder(userId: number, data: {
    orderNumber: string;
    totalAmount: number;
    walletAmount: number;
    items: PricedOrderItem[];
    shippingAddress?: any;
    billingAddress?: any;
    notes?: string;
  }) {
    const client = createClient();
    await client.connect();
    try {
      await client.query('BEGIN');
      const wallet = await client.query(
        `SELECT wallet FROM users WHERE id = $1 FOR UPDATE`,
        [userId]
      );
      const balance = Number(wallet.rows[0]?.wallet || 0);
      if (data.walletAmount > balance) throw new Error('Insufficient funds');

      const orderResult = await client.query(
        `INSERT INTO orders (
           user_id, order_number, total_amount, charged_amount, final_amount,
           currency, payment_method, payment_status, escrow_status,
           shipping_address, billing_address, items, notes
         ) VALUES ($1, $2, $3, $3, $3, 'USD', 'wallet+stripe', 'pending',
           'pending', $4, $5, $6, $7)
         RETURNING *`,
        [
          userId,
          data.orderNumber,
          data.totalAmount,
          JSON.stringify(data.shippingAddress || {}),
          JSON.stringify(data.billingAddress || {}),
          JSON.stringify(data.items),
          data.notes || null,
        ]
      );
      const order = orderResult.rows[0];
      for (const item of data.items) {
        const productResult = await client.query(
          'SELECT capacity FROM products WHERE id = $1 FOR UPDATE',
          [item.productId]
        );
        await this.assertCapacityAvailable(
          client,
          item.productId,
          userId,
          item.quantity,
          Number(productResult.rows[0]?.capacity || 0)
        );
        await client.query(
          `INSERT INTO order_items (
             order_id, product_id, product_name, product_image, quantity,
             unit_price, total_price, final_unit_price, final_total_price
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $6, $7)`,
          [
            order.id,
            item.productId,
            item.productName,
            item.productImage || null,
            item.quantity,
            item.unitPrice,
            item.totalPrice,
          ]
        );
        await client.query(
          `INSERT INTO inventory_reservations (
             order_id, product_id, user_id, quantity, status, expires_at
           ) VALUES ($1, $2, $3, $4, 'reserved', CURRENT_TIMESTAMP + INTERVAL '20 minutes')`,
          [order.id, item.productId, userId, item.quantity]
        );
      }
      if (data.walletAmount > 0) {
        const nextBalance = balance - data.walletAmount;
        await client.query(
          `UPDATE users SET wallet = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
          [userId, nextBalance]
        );
        await client.query(
          `INSERT INTO wallet_transactions (
             user_id, amount, transaction_type, description, balance_after,
             related_order_id, metadata
           ) VALUES ($1, $2, 'purchase', $3, $4, $5, $6)`,
          [
            userId,
            -data.walletAmount,
            `Pending card order ${data.orderNumber}`,
            nextBalance,
            order.id,
            JSON.stringify({ pendingEscrow: true, walletAmount: data.walletAmount }),
          ]
        );
      }
      await client.query('COMMIT');
      return order;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async attachStripeIntentToOrder(orderId: number, paymentIntentId: string) {
    const result = await sql`
      UPDATE orders
      SET stripe_payment_intent_id = ${paymentIntentId}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ${orderId}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async finalizeStripeOrder(paymentIntentId: string) {
    const client = createClient();
    await client.connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query(
        `SELECT * FROM orders WHERE stripe_payment_intent_id = $1 FOR UPDATE`,
        [paymentIntentId]
      );
      const order = existing.rows[0];
      if (!order) throw new Error('Order not found');
      if (order.payment_status === 'paid') return order;
      const updated = await client.query(
        `UPDATE orders
         SET payment_status = 'paid', escrow_status = 'reserved', status = 'pending',
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [order.id]
      );
      await client.query(
        `UPDATE inventory_reservations
         SET status = 'committed', expires_at = CURRENT_TIMESTAMP + INTERVAL '365 days'
         WHERE order_id = $1 AND status = 'reserved'`,
        [order.id]
      );
      await client.query('COMMIT');
      return updated.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async cancelStripeOrder(paymentIntentId: string) {
    const client = createClient();
    await client.connect();
    try {
      await client.query('BEGIN');
      const orderResult = await client.query(
        `SELECT * FROM orders WHERE stripe_payment_intent_id = $1 FOR UPDATE`,
        [paymentIntentId]
      );
      const order = orderResult.rows[0];
      if (!order || order.payment_status === 'paid') return null;
      const walletTransaction = await client.query(
        `SELECT * FROM wallet_transactions
         WHERE related_order_id = $1
           AND metadata->>'pendingEscrow' = 'true'
         FOR UPDATE`,
        [order.id]
      );
      for (const transaction of walletTransaction.rows) {
        const refundAmount = Math.abs(Number(transaction.amount));
        const wallet = await client.query(
          `UPDATE users SET wallet = wallet + $2 WHERE id = $1 RETURNING wallet`,
          [order.user_id, refundAmount]
        );
        await client.query(
          `INSERT INTO wallet_transactions (
             user_id, amount, transaction_type, description, balance_after,
             related_order_id, metadata
           ) VALUES ($1, $2, 'refund', $3, $4, $5, $6)`,
          [
            order.user_id,
            refundAmount,
            `Card payment failed for ${order.order_number}`,
            wallet.rows[0].wallet,
            order.id,
            JSON.stringify({ originalTransactionId: transaction.id }),
          ]
        );
        await client.query(
          `UPDATE wallet_transactions
           SET metadata = metadata || '{"refunded":true}'::jsonb
           WHERE id = $1`,
          [transaction.id]
        );
      }
      await client.query(
        `UPDATE inventory_reservations SET status = 'released' WHERE order_id = $1`,
        [order.id]
      );
      const updated = await client.query(
        `UPDATE orders
         SET payment_status = 'failed', status = 'cancelled',
             escrow_status = 'cancelled', updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 RETURNING *`,
        [order.id]
      );
      await client.query('COMMIT');
      return updated.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async releaseExpiredInventoryReservations() {
    const result = await sql`
      UPDATE inventory_reservations
      SET status = 'released',
          released_at = CURRENT_TIMESTAMP
      WHERE status = 'reserved'
        AND expires_at <= CURRENT_TIMESTAMP
      RETURNING *
    `;
    return result.rows;
  },

  async getExpiredPendingStripeIntents() {
    const result = await sql`
      SELECT DISTINCT o.stripe_payment_intent_id
      FROM inventory_reservations r
      JOIN orders o ON o.id = r.order_id
      WHERE r.status = 'released'
        AND o.payment_status = 'pending'
        AND o.stripe_payment_intent_id IS NOT NULL
        AND r.released_at > CURRENT_TIMESTAMP - INTERVAL '2 days'
    `;
    return result.rows.map((row) => row.stripe_payment_intent_id as string);
  },

  async getSupplierPayouts(supplierUserId: number) {
    const result = await sql`
      SELECT p.*, o.order_number
        , oi.product_name, oi.quantity
      FROM payouts p
      LEFT JOIN orders o ON o.id = p.order_id
      LEFT JOIN order_items oi ON oi.id = p.order_item_id
      WHERE p.supplier_id = ${supplierUserId}
      ORDER BY p.created_at DESC
      LIMIT 100
    `;
    return result.rows;
  },

  async releaseEligibleSupplierPayouts() {
    const candidates = await sql`
      SELECT p.id, p.*, o.order_number, o.delivered_at
      FROM payouts p
      JOIN orders o ON o.id = p.order_id
      WHERE p.status = 'pending'
        AND p.eligible_at <= CURRENT_TIMESTAMP
        AND o.status = 'delivered'
        AND NOT EXISTS (
          SELECT 1 FROM refunds r
          WHERE r.order_id = o.id AND r.status IN ('pending', 'approved')
            AND (r.order_item_id IS NULL OR r.order_item_id = p.order_item_id)
        )
        AND NOT EXISTS (
          SELECT 1 FROM supplier_profiles sp
          WHERE sp.user_id = p.supplier_id
            AND (sp.is_active = false OR sp.is_verified = false)
        )
      ORDER BY p.eligible_at
      LIMIT 100
    `;
    return candidates.rows;
  },

  async markPayoutProcessing(payoutId: number) {
    const result = await sql`
      UPDATE payouts
      SET status = 'processing',
          last_attempt_at = CURRENT_TIMESTAMP,
          retry_count = retry_count + 1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${payoutId} AND status IN ('pending', 'failed')
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async completePayout(payoutId: number, externalTransferId: string) {
    const result = await sql`
      UPDATE payouts
      SET status = 'completed',
          external_transfer_id = ${externalTransferId},
          processed_at = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${payoutId}
      RETURNING *
    `;
    if (result.rows[0]) {
      await sql`
        INSERT INTO payout_events (payout_id, event_type, details)
        VALUES (${payoutId}, 'completed', ${JSON.stringify({ externalTransferId })})
      `;
    }
    return result.rows[0] || null;
  },

  async failPayout(payoutId: number, reason: string) {
    const result = await sql`
      UPDATE payouts
      SET status = 'failed',
          failed_at = CURRENT_TIMESTAMP,
          hold_reason = ${reason},
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${payoutId}
      RETURNING *
    `;
    await sql`
      INSERT INTO payout_events (payout_id, event_type, details)
      VALUES (${payoutId}, 'failed', ${JSON.stringify({ reason })})
    `;
    return result.rows[0] || null;
  },

  async createLaunchFunnelEvent(data: {
    userId?: number;
    anonymousId?: string;
    productId: number;
    eventType: string;
    metadata?: Record<string, unknown>;
  }) {
    const result = await sql`
      INSERT INTO launch_funnel_events (
        user_id, anonymous_id, product_id, event_type, metadata
      ) VALUES (
        ${data.userId || null},
        ${data.anonymousId || null},
        ${data.productId},
        ${data.eventType},
        ${JSON.stringify(data.metadata || {})}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async reserveOrderInventory(userId: number, orderId: number, items: PricedOrderItem[], minutes: number = 15) {
    const client = createClient();
    await client.connect();
    try {
      await client.query('BEGIN');
      for (const item of items) {
        const product = await client.query(
          `SELECT details FROM products WHERE id = $1 FOR UPDATE`,
          [item.productId]
        );
        const currentStock = Number(product.rows[0]?.details?.stock ?? product.rows[0]?.details?.stockAvailable);
        if (Number.isFinite(currentStock) && currentStock < item.quantity) {
          throw new Error(`Insufficient stock for product ${item.productId}`);
        }
        await client.query(
          `INSERT INTO inventory_reservations (
             order_id, product_id, user_id, quantity, expires_at
           ) VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP + ($5 * INTERVAL '1 minute'))`,
          [orderId, item.productId, userId, item.quantity, minutes]
        );
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async settleProductEscrows(productId: number) {
    const client = createClient();
    await client.connect();
    try {
      await client.query('BEGIN');
      const productResult = await client.query(
        `SELECT * FROM products WHERE id = $1 FOR UPDATE`,
        [productId]
      );
      const product = productResult.rows[0];
      if (!product) throw new Error('Product not found');
      const finalUnitPrice = resolveDemandPrice({
        id: Number(product.id),
        name: product.name,
        price: product.price,
        pledges: product.pledges,
        pricingTiers: product.pricing_tiers,
        stage: product.stage,
        status: product.status,
      });

      const orders = await client.query(
        `SELECT DISTINCT o.*
         FROM orders o
         JOIN order_items oi ON oi.order_id = o.id
         WHERE oi.product_id = $1
           AND o.payment_status = 'paid'
           AND o.escrow_status = 'reserved'
           AND NOT EXISTS (
             SELECT 1
             FROM order_items other_oi
             JOIN products other_p ON other_p.id = other_oi.product_id
             WHERE other_oi.order_id = o.id
               AND other_p.stage NOT IN ('recently-completed', 'completed')
           )
         FOR UPDATE OF o`,
        [productId]
      );

      for (const order of orders.rows) {
        const items = await client.query(
          `SELECT oi.*, p.price AS current_product_price, p.pledges AS product_pledges,
                  p.pricing_tiers, p.name AS current_product_name, p.stage AS product_stage,
                  p.status AS product_status,
                  p.supplier_id AS item_supplier_id
           FROM order_items oi
           JOIN products p ON p.id = oi.product_id
           WHERE oi.order_id = $1
           FOR UPDATE OF oi`,
          [order.id]
        );
        let orderFinalAmount = 0;
        const supplierAmounts = new Map<number, number>();
        for (const item of items.rows) {
          const itemFinalUnitPrice = Number(item.product_id) === Number(productId)
            ? finalUnitPrice
            : resolveDemandPrice({
                id: Number(item.product_id),
                name: item.current_product_name,
                price: item.current_product_price,
                pledges: item.product_pledges,
                pricingTiers: item.pricing_tiers,
                stage: item.product_stage,
                status: item.product_status,
              });
          const itemFinalTotal = Math.round(itemFinalUnitPrice * Number(item.quantity) * 100) / 100;
          const adjustment = Math.round((Number(item.total_price) - itemFinalTotal) * 100) / 100;
          orderFinalAmount += itemFinalTotal;
          if (item.item_supplier_id) {
            const supplierId = Number(item.item_supplier_id);
            supplierAmounts.set(supplierId, (supplierAmounts.get(supplierId) || 0) + itemFinalTotal);
          }
          await client.query(
            `UPDATE order_items
             SET final_unit_price = $2,
                 final_total_price = $3,
                 price_adjustment = $4
             WHERE id = $1`,
            [item.id, itemFinalUnitPrice, itemFinalTotal, adjustment]
          );
        }

        const chargedAmount = Number(order.charged_amount || order.total_amount);
        const adjustment = calculateEscrowRefund(chargedAmount, orderFinalAmount);
        await client.query(
          `UPDATE orders
           SET final_amount = $2,
               price_adjustment = $3,
               escrow_status = 'settled',
               settlement_locked = true,
               product_closed_at = CURRENT_TIMESTAMP,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [order.id, orderFinalAmount, adjustment]
        );

        if (adjustment > 0) {
          const wallet = await client.query(
            `UPDATE users
             SET wallet = wallet + $2, updated_at = CURRENT_TIMESTAMP
             WHERE id = $1
             RETURNING wallet`,
            [order.user_id, adjustment]
          );
          await client.query(
            `INSERT INTO wallet_transactions (
               user_id, amount, transaction_type, description, balance_after,
               related_order_id, metadata
             ) VALUES ($1, $2, 'refund', $3, $4, $5, $6)`,
            [
              order.user_id,
              adjustment,
              `Guild price adjustment for ${order.order_number}`,
              wallet.rows[0].wallet,
              order.id,
              JSON.stringify({ source: 'pledge_price_settlement', productId }),
            ]
          );
        }

        for (const item of items.rows) {
          if (!item.item_supplier_id) continue;
          const supplierId = Number(item.item_supplier_id);
          const supplierGross = Number(item.final_total_price ?? item.total_price);
          const platformFee = Math.round(supplierGross * 0.10 * 100) / 100;
          await client.query(
            `INSERT INTO payouts (
               user_id, supplier_id, order_id, order_item_id, customer_user_id,
               gross_amount, platform_fee, net_amount,
               amount, currency, status
             ) VALUES ($1, $1, $2, $6, $7, $3, $4, $5, $5, 'USD', 'pending')
             ON CONFLICT (order_id, supplier_id, order_item_id) DO NOTHING`,
            [
              supplierId,
              order.id,
              supplierGross,
              platformFee,
              Math.round((supplierGross - platformFee) * 100) / 100,
              item.id,
              order.user_id,
            ]
          );
        }
      }

      await client.query(
        `UPDATE inventory_reservations
         SET status = 'committed'
         WHERE product_id = $1 AND status = 'reserved'`,
        [productId]
      );
      await client.query(
        `UPDATE product_orders
         SET cancellation_locked = true
         WHERE product_id = $1`,
        [productId]
      );
      await client.query('COMMIT');
      return orders.rows.length;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async getOrder(orderId: number) {
    const result = await sql`
      SELECT o.*, 
        json_agg(json_build_object(
          'id', oi.id,
          'productId', oi.product_id,
          'productName', oi.product_name,
          'productImage', oi.product_image,
          'quantity', oi.quantity,
          'unitPrice', oi.unit_price,
          'totalPrice', oi.total_price
        )) as order_items
      FROM orders o
      LEFT JOIN order_items oi ON o.id = oi.order_id
      WHERE o.id = ${orderId}
      GROUP BY o.id
      LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async getOrderByNumber(orderNumber: string) {
    const result = await sql`
      SELECT o.*, 
        json_agg(json_build_object(
          'id', oi.id,
          'productId', oi.product_id,
          'productName', oi.product_name,
          'productImage', oi.product_image,
          'quantity', oi.quantity,
          'unitPrice', oi.unit_price,
          'totalPrice', oi.total_price
        )) as order_items
      FROM orders o
      LEFT JOIN order_items oi ON o.id = oi.order_id
      WHERE o.order_number = ${orderNumber}
      GROUP BY o.id
      LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async getUserOrders(userId: number, limit: number = 50, offset: number = 0) {
    const result = await sql`
      SELECT o.*,
        (
          SELECT json_agg(json_build_object(
            'id', oi.id,
            'productId', oi.product_id,
            'productName', oi.product_name,
            'productImage', oi.product_image,
            'quantity', oi.quantity,
            'unitPrice', oi.unit_price,
            'totalPrice', oi.total_price
          ))
          FROM order_items oi
          WHERE oi.order_id = o.id
        ) AS order_items,
        (
          SELECT json_agg(json_build_object(
            'id', e.id,
            'status', e.status,
            'trackingNumber', e.tracking_number,
            'note', e.note,
            'createdAt', e.created_at
          ) ORDER BY e.created_at ASC)
          FROM order_fulfillment_events e
          WHERE e.order_id = o.id
        ) AS fulfillment_events
      FROM orders o
      WHERE o.user_id = ${userId}
      ORDER BY o.created_at DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `;
    return result.rows;
  },

  async hasUserPurchasedProduct(userId: number, productId: number): Promise<{ purchased: boolean; orderId?: number }> {
    const result = await sql`
      SELECT o.id as order_id
      FROM orders o
      INNER JOIN order_items oi ON o.id = oi.order_id
      WHERE o.user_id = ${userId} 
        AND oi.product_id = ${productId}
        AND o.status IN ('completed', 'delivered', 'shipped')
      LIMIT 1
    `;
    
    if (result.rows.length > 0) {
      return { purchased: true, orderId: result.rows[0].order_id };
    }
    return { purchased: false };
  },

  async updateOrderStatus(orderId: number, status: string, data?: {
    trackingNumber?: string;
    shippedAt?: Date;
    deliveredAt?: Date;
    cancelledAt?: Date;
  }) {
    const updates: string[] = [`status = $2`];
    const values: any[] = [orderId, status];
    let paramIndex = 3;

    if (data?.trackingNumber) {
      updates.push(`tracking_number = $${paramIndex++}`);
      values.push(data.trackingNumber);
    }
    if (data?.shippedAt) {
      updates.push(`shipped_at = $${paramIndex++}`);
      values.push(data.shippedAt);
    }
    if (data?.deliveredAt) {
      updates.push(`delivered_at = $${paramIndex++}`);
      values.push(data.deliveredAt);
    }
    if (data?.cancelledAt) {
      updates.push(`cancelled_at = $${paramIndex++}`);
      values.push(data.cancelledAt);
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');

    const query = `
      UPDATE orders 
      SET ${updates.join(', ')}
      WHERE id = $1
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async recordOrderFulfillmentEvent(data: {
    orderId: number;
    status: string;
    trackingNumber?: string;
    note?: string;
    actorId?: number;
  }) {
    const result = await sql`
      INSERT INTO order_fulfillment_events (
        order_id, status, tracking_number, note, actor_id
      ) VALUES (
        ${data.orderId}, ${data.status}, ${data.trackingNumber || null},
        ${data.note || null}, ${data.actorId || null}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getOrderFulfillmentEvents(orderId: number) {
    const result = await sql`
      SELECT * FROM order_fulfillment_events
      WHERE order_id = ${orderId}
      ORDER BY created_at ASC
    `;
    return result.rows;
  },

  // ============================================
  // PHASE 7: CHAT & MESSAGING
  // ============================================

  // Conversations
  async createConversation(data: {
    type: 'direct' | 'group';
    name?: string;
    createdBy: number;
  }) {
    const result = await sql`
      INSERT INTO conversations (type, name, created_by)
      VALUES (${data.type}, ${data.name || null}, ${data.createdBy})
      RETURNING *
    `;
    return result.rows[0];
  },

  async getConversation(conversationId: number) {
    const result = await sql`
      SELECT * FROM conversations WHERE id = ${conversationId}
    `;
    return result.rows[0] || null;
  },

  async getUserConversations(userId: number, limit: number = 50, offset: number = 0) {
    const result = await sql`
      SELECT c.*, 
        (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) as message_count,
        (SELECT MAX(created_at) FROM messages m WHERE m.conversation_id = c.id) as last_message_at
      FROM conversations c
      INNER JOIN conversation_participants cp ON c.id = cp.conversation_id
      WHERE cp.user_id = ${userId} AND cp.is_active = true
      ORDER BY last_message_at DESC NULLS LAST, c.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    return result.rows;
  },

  async updateConversation(conversationId: number, data: { name?: string; isArchived?: boolean }) {
    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (data.name !== undefined) {
      updates.push(`name = $${paramCount++}`);
      values.push(data.name);
    }
    if (data.isArchived !== undefined) {
      updates.push(`is_archived = $${paramCount++}`);
      values.push(data.isArchived);
    }

    if (updates.length === 0) return null;

    updates.push(`updated_at = NOW()`);
    values.push(conversationId);

    const query = `
      UPDATE conversations 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async deleteConversation(conversationId: number) {
    await sql`DELETE FROM conversations WHERE id = ${conversationId}`;
  },

  // Conversation Participants
  async addParticipant(data: { conversationId: number; userId: number; role?: string }) {
    const result = await sql`
      INSERT INTO conversation_participants (conversation_id, user_id, role)
      VALUES (${data.conversationId}, ${data.userId}, ${data.role || 'member'})
      ON CONFLICT (conversation_id, user_id) 
      DO UPDATE SET is_active = true, left_at = NULL
      RETURNING *
    `;
    return result.rows[0];
  },

  async getConversationParticipants(conversationId: number) {
    const result = await sql`
      SELECT cp.*, u.username, u.email
      FROM conversation_participants cp
      INNER JOIN users u ON cp.user_id = u.id
      WHERE cp.conversation_id = ${conversationId} AND cp.is_active = true
      ORDER BY cp.joined_at ASC
    `;
    return result.rows;
  },

  async removeParticipant(conversationId: number, userId: number) {
    await sql`
      UPDATE conversation_participants 
      SET is_active = false, left_at = NOW()
      WHERE conversation_id = ${conversationId} AND user_id = ${userId}
    `;
  },

  async isParticipant(conversationId: number, userId: number): Promise<boolean> {
    const result = await sql`
      SELECT 1 FROM conversation_participants
      WHERE conversation_id = ${conversationId} 
        AND user_id = ${userId} 
        AND is_active = true
    `;
    return result.rows.length > 0;
  },

  async updateParticipantRole(conversationId: number, userId: number, role: string) {
    await sql`
      UPDATE conversation_participants 
      SET role = ${role}
      WHERE conversation_id = ${conversationId} AND user_id = ${userId}
    `;
  },

  // Messages
  async createMessage(data: {
    conversationId: number;
    senderId: number;
    content: string;
    messageType?: string;
    replyToId?: number;
    metadata?: any;
  }) {
    const result = await sql`
      INSERT INTO messages (
        conversation_id, sender_id, content, message_type, reply_to_id, metadata
      ) VALUES (
        ${data.conversationId},
        ${data.senderId},
        ${data.content},
        ${data.messageType || 'text'},
        ${data.replyToId || null},
        ${data.metadata ? JSON.stringify(data.metadata) : null}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getMessage(messageId: number) {
    const result = await sql`
      SELECT m.*, u.username as sender_username
      FROM messages m
      LEFT JOIN users u ON m.sender_id = u.id
      WHERE m.id = ${messageId}
    `;
    return result.rows[0] || null;
  },

  async getConversationMessages(
    conversationId: number, 
    limit: number = 50, 
    offset: number = 0,
    beforeMessageId?: number
  ) {
    if (beforeMessageId) {
      const result = await sql`
        SELECT m.*, u.username as sender_username, u.email as sender_email
        FROM messages m
        LEFT JOIN users u ON m.sender_id = u.id
        WHERE m.conversation_id = ${conversationId} 
          AND m.id < ${beforeMessageId}
          AND m.is_deleted = false
        ORDER BY m.created_at DESC
        LIMIT ${limit}
      `;
      return result.rows.reverse();
    } else {
      const result = await sql`
        SELECT m.*, u.username as sender_username, u.email as sender_email
        FROM messages m
        LEFT JOIN users u ON m.sender_id = u.id
        WHERE m.conversation_id = ${conversationId} AND m.is_deleted = false
        ORDER BY m.created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `;
      return result.rows.reverse();
    }
  },

  async updateMessage(messageId: number, data: { content?: string; isEdited?: boolean }) {
    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (data.content !== undefined) {
      updates.push(`content = $${paramCount++}`);
      values.push(data.content);
      updates.push(`is_edited = true`);
      updates.push(`edited_at = NOW()`);
    }

    if (updates.length === 0) return null;

    values.push(messageId);

    const query = `
      UPDATE messages 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async deleteMessage(messageId: number, hardDelete: boolean = false) {
    if (hardDelete) {
      await sql`DELETE FROM messages WHERE id = ${messageId}`;
    } else {
      await sql`
        UPDATE messages 
        SET is_deleted = true, content = '[Deleted]', deleted_at = NOW()
        WHERE id = ${messageId}
      `;
    }
  },

  async searchMessages(conversationId: number, searchTerm: string, limit: number = 20) {
    const result = await sql`
      SELECT m.*, u.username as sender_username
      FROM messages m
      LEFT JOIN users u ON m.sender_id = u.id
      WHERE m.conversation_id = ${conversationId} 
        AND m.is_deleted = false
        AND m.content ILIKE ${`%${searchTerm}%`}
      ORDER BY m.created_at DESC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  // Message Attachments
  async createAttachment(data: {
    messageId: number;
    fileUrl: string;
    fileName: string;
    fileType: string;
    fileSize: number;
  }) {
    const result = await sql`
      INSERT INTO message_attachments (
        message_id, file_url, file_name, file_type, file_size
      ) VALUES (
        ${data.messageId}, ${data.fileUrl}, ${data.fileName}, 
        ${data.fileType}, ${data.fileSize}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getMessageAttachments(messageId: number) {
    const result = await sql`
      SELECT * FROM message_attachments WHERE message_id = ${messageId}
    `;
    return result.rows;
  },

  async deleteAttachment(attachmentId: number) {
    await sql`DELETE FROM message_attachments WHERE id = ${attachmentId}`;
  },

  // Message Reactions
  async addReaction(data: { messageId: number; userId: number; emoji: string }) {
    const result = await sql`
      INSERT INTO message_reactions (message_id, user_id, emoji)
      VALUES (${data.messageId}, ${data.userId}, ${data.emoji})
      ON CONFLICT (message_id, user_id, emoji) DO NOTHING
      RETURNING *
    `;
    return result.rows[0];
  },

  async removeReaction(data: { messageId: number; userId: number; emoji: string }) {
    await sql`
      DELETE FROM message_reactions 
      WHERE message_id = ${data.messageId} 
        AND user_id = ${data.userId} 
        AND emoji = ${data.emoji}
    `;
  },

  async getMessageReactions(messageId: number) {
    const result = await sql`
      SELECT r.*, u.username
      FROM message_reactions r
      LEFT JOIN users u ON r.user_id = u.id
      WHERE r.message_id = ${messageId}
      ORDER BY r.created_at ASC
    `;
    return result.rows;
  },

  async getReactionCounts(messageId: number) {
    const result = await sql`
      SELECT emoji, COUNT(*) as count, 
        json_agg(json_build_object('userId', user_id, 'username', u.username)) as users
      FROM message_reactions r
      LEFT JOIN users u ON r.user_id = u.id
      WHERE message_id = ${messageId}
      GROUP BY emoji
    `;
    return result.rows;
  },

  // Message Read Status
  async markMessageAsRead(data: { messageId: number; userId: number }) {
    const result = await sql`
      INSERT INTO message_read_status (message_id, user_id)
      VALUES (${data.messageId}, ${data.userId})
      ON CONFLICT (message_id, user_id) DO UPDATE SET read_at = NOW()
      RETURNING *
    `;
    return result.rows[0];
  },

  async markConversationAsRead(conversationId: number, userId: number) {
    // Mark all messages in conversation as read
    const result = await sql`
      INSERT INTO message_read_status (message_id, user_id)
      SELECT m.id, ${userId}
      FROM messages m
      WHERE m.conversation_id = ${conversationId}
        AND m.sender_id != ${userId}
        AND NOT EXISTS (
          SELECT 1 FROM message_read_status mrs 
          WHERE mrs.message_id = m.id AND mrs.user_id = ${userId}
        )
      ON CONFLICT (message_id, user_id) DO UPDATE SET read_at = NOW()
    `;
    return result.rowCount || 0;
  },

  async getUnreadMessageCount(userId: number, conversationId?: number) {
    if (conversationId) {
      const result = await sql`
        SELECT COUNT(*) as count
        FROM messages m
        WHERE m.conversation_id = ${conversationId}
          AND m.sender_id != ${userId}
          AND NOT EXISTS (
            SELECT 1 FROM message_read_status mrs 
            WHERE mrs.message_id = m.id AND mrs.user_id = ${userId}
          )
      `;
      return parseInt(result.rows[0]?.count || '0', 10);
    } else {
      const result = await sql`
        SELECT COUNT(*) as count
        FROM messages m
        INNER JOIN conversation_participants cp ON m.conversation_id = cp.conversation_id
        WHERE cp.user_id = ${userId}
          AND cp.is_active = true
          AND m.sender_id != ${userId}
          AND NOT EXISTS (
            SELECT 1 FROM message_read_status mrs 
            WHERE mrs.message_id = m.id AND mrs.user_id = ${userId}
          )
      `;
      return parseInt(result.rows[0]?.count || '0', 10);
    }
  },

  async getMessageReadStatus(messageId: number) {
    const result = await sql`
      SELECT mrs.*, u.username
      FROM message_read_status mrs
      LEFT JOIN users u ON mrs.user_id = u.id
      WHERE mrs.message_id = ${messageId}
      ORDER BY mrs.read_at DESC
    `;
    return result.rows;
  },

  // Typing Indicators (real-time, stored temporarily)
  async setTypingStatus(data: { conversationId: number; userId: number; isTyping: boolean }) {
    if (data.isTyping) {
      // Store that user is typing (expires after 10 seconds)
      const expiresAt = new Date(Date.now() + 10000).toISOString();
      await sql`
        INSERT INTO typing_indicators (conversation_id, user_id, expires_at)
        VALUES (${data.conversationId}, ${data.userId}, ${expiresAt})
        ON CONFLICT (conversation_id, user_id) 
        DO UPDATE SET expires_at = ${expiresAt}
      `;
    } else {
      await sql`
        DELETE FROM typing_indicators 
        WHERE conversation_id = ${data.conversationId} AND user_id = ${data.userId}
      `;
    }
  },

  async getTypingUsers(conversationId: number) {
    const now = new Date().toISOString();
    const result = await sql`
      SELECT ti.user_id, u.username
      FROM typing_indicators ti
      LEFT JOIN users u ON ti.user_id = u.id
      WHERE ti.conversation_id = ${conversationId} AND ti.expires_at > ${now}
    `;
    return result.rows;
  },

  async cleanupExpiredTypingIndicators() {
    const now = new Date().toISOString();
    await sql`DELETE FROM typing_indicators WHERE expires_at <= ${now}`;
  },

  // ============================================
  // PHASE 8: SEARCH & DISCOVERY
  // ============================================

  // Search Index
  async indexContent(data: {
    entityType: string;
    entityId: number;
    title: string;
    content: string;
    metadata?: any;
  }) {
    const result = await sql`
      INSERT INTO search_index (entity_type, entity_id, title, content, metadata, indexed_at)
      VALUES (${data.entityType}, ${data.entityId}, ${data.title}, ${data.content}, ${JSON.stringify(data.metadata || {})}, CURRENT_TIMESTAMP)
      ON CONFLICT (entity_type, entity_id) 
      DO UPDATE SET 
        title = ${data.title},
        content = ${data.content},
        metadata = ${JSON.stringify(data.metadata || {})},
        indexed_at = CURRENT_TIMESTAMP
      RETURNING *
    `;
    return result.rows[0];
  },

  async searchContent(searchTerm: string, entityTypes?: string[], limit: number = 20) {
    if (!entityTypes || entityTypes.length === 0 || entityTypes.includes('product')) {
      const products = await sql`
        SELECT
          p.id AS entity_id,
          'product' AS entity_type,
          p.name AS title,
          COALESCE(p.description, '') AS content,
          p.image,
          p.slug,
          p.category,
          p.price,
          p.stage,
          p.votes,
          p.pledges
        FROM products p
        WHERE p.status NOT IN ('pending', 'pending-review', 'rejected', 'draft')
          AND (
            p.name ILIKE ${`%${searchTerm}%`}
            OR COALESCE(p.description, '') ILIKE ${`%${searchTerm}%`}
            OR COALESCE(p.category, '') ILIKE ${`%${searchTerm}%`}
          )
        ORDER BY
          CASE WHEN LOWER(p.name) = LOWER(${searchTerm}) THEN 0 ELSE 1 END,
          p.votes DESC,
          p.pledges DESC
        LIMIT ${limit}
      `;
      if (products.rows.length > 0) return products.rows;
    }
    let query;
    if (entityTypes && entityTypes.length > 0) {
      const typesArray = `{${entityTypes.join(',')}}`;
      query = sql`
        SELECT *, 
          ts_rank(search_vector, plainto_tsquery('english', ${searchTerm})) as rank
        FROM search_index
        WHERE search_vector @@ plainto_tsquery('english', ${searchTerm})
          AND entity_type = ANY(${typesArray}::text[])
        ORDER BY rank DESC, indexed_at DESC
        LIMIT ${limit}
      `;
    } else {
      query = sql`
        SELECT *, 
          ts_rank(search_vector, plainto_tsquery('english', ${searchTerm})) as rank
        FROM search_index
        WHERE search_vector @@ plainto_tsquery('english', ${searchTerm})
        ORDER BY rank DESC, indexed_at DESC
        LIMIT ${limit}
      `;
    }
    const result = await query;
    return result.rows;
  },

  async removeFromIndex(entityType: string, entityId: number) {
    await sql`DELETE FROM search_index WHERE entity_type = ${entityType} AND entity_id = ${entityId}`;
  },

  async reindexAll() {
    // This would be called to rebuild the entire search index
    await sql`TRUNCATE search_index`;
    // Then re-index all content from other tables
    // This is a placeholder - actual implementation would query all entities
    return { message: 'Reindex initiated' };
  },

  // Search History
  async saveSearchQuery(userId: number, query: string, resultCount: number) {
    const result = await sql`
      INSERT INTO search_history (user_id, query, result_count)
      VALUES (${userId}, ${query}, ${resultCount})
      RETURNING *
    `;
    return result.rows[0];
  },

  async getUserSearchHistory(userId: number, limit: number = 20) {
    const result = await sql`
      SELECT * FROM search_history
      WHERE user_id = ${userId}
      ORDER BY searched_at DESC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  async clearSearchHistory(userId: number) {
    await sql`DELETE FROM search_history WHERE user_id = ${userId}`;
  },

  async getPopularSearches(limit: number = 10) {
    const result = await sql`
      SELECT query, COUNT(*) as search_count, MAX(searched_at) as last_searched
      FROM search_history
      WHERE searched_at > NOW() - INTERVAL '7 days'
      GROUP BY query
      ORDER BY search_count DESC, last_searched DESC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  // Search Suggestions
  async createSearchSuggestion(data: { suggestion: string; category?: string; priority?: number }) {
    const result = await sql`
      INSERT INTO search_suggestions (suggestion, category, priority)
      VALUES (${data.suggestion}, ${data.category || null}, ${data.priority || 0})
      RETURNING *
    `;
    return result.rows[0];
  },

  async getSearchSuggestions(prefix: string, limit: number = 10) {
    const result = await sql`
      SELECT * FROM search_suggestions
      WHERE suggestion ILIKE ${prefix + '%'}
      ORDER BY priority DESC, suggestion ASC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  async deleteSearchSuggestion(id: number) {
    await sql`DELETE FROM search_suggestions WHERE id = ${id}`;
  },

  // Trending Content
  async trackView(data: { entityType: string; entityId: number; userId?: number }) {
    const result = await sql`
      INSERT INTO trending_content (entity_type, entity_id, view_count, last_viewed)
      VALUES (${data.entityType}, ${data.entityId}, 1, CURRENT_TIMESTAMP)
      ON CONFLICT (entity_type, entity_id)
      DO UPDATE SET 
        view_count = trending_content.view_count + 1,
        last_viewed = CURRENT_TIMESTAMP
      RETURNING *
    `;
    return result.rows[0];
  },

  async getTrendingContent(entityType?: string, limit: number = 20, timeWindow: number = 7) {
    let query;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - timeWindow);

    if (entityType) {
      query = sql`
        SELECT * FROM trending_content
        WHERE entity_type = ${entityType} AND last_viewed > ${cutoffDate.toISOString()}
        ORDER BY view_count DESC, last_viewed DESC
        LIMIT ${limit}
      `;
    } else {
      query = sql`
        SELECT * FROM trending_content
        WHERE last_viewed > ${cutoffDate.toISOString()}
        ORDER BY view_count DESC, last_viewed DESC
        LIMIT ${limit}
      `;
    }
    const result = await query;
    return result.rows;
  },

  async resetTrendingCounts() {
    await sql`UPDATE trending_content SET view_count = 0`;
  },

  // Saved Searches
  async saveSearch(userId: number, name: string, query: string, filters?: any) {
    const result = await sql`
      INSERT INTO saved_searches (user_id, name, query, filters)
      VALUES (${userId}, ${name}, ${query}, ${JSON.stringify(filters || {})})
      RETURNING *
    `;
    return result.rows[0];
  },

  async getSavedSearches(userId: number) {
    const result = await sql`
      SELECT * FROM saved_searches
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
    `;
    return result.rows;
  },

  async deleteSavedSearch(id: number, userId: number) {
    await sql`DELETE FROM saved_searches WHERE id = ${id} AND user_id = ${userId}`;
  },

  // Recommendations
  async createRecommendation(data: {
    userId: number;
    entityType: string;
    entityId: number;
    score: number;
    reason?: string;
  }) {
    const result = await sql`
      INSERT INTO recommendations (user_id, entity_type, entity_id, score, reason)
      VALUES (${data.userId}, ${data.entityType}, ${data.entityId}, ${data.score}, ${data.reason || null})
      ON CONFLICT (user_id, entity_type, entity_id)
      DO UPDATE SET 
        score = ${data.score},
        reason = ${data.reason || null},
        created_at = CURRENT_TIMESTAMP
      RETURNING *
    `;
    return result.rows[0];
  },

  async getUserRecommendations(userId: number, entityType?: string, limit: number = 10) {
    if (!entityType || entityType === 'product') {
      const products = await sql`
        WITH preferred_categories AS (
          SELECT p.category, COUNT(*)::int AS affinity
          FROM votes v
          JOIN products p ON p.id = v.product_id
          WHERE v.user_id = ${userId} AND p.category IS NOT NULL
          GROUP BY p.category
          UNION ALL
          SELECT p.category, COUNT(*)::int * 2
          FROM pledges pl
          JOIN products p ON p.id = pl.product_id
          WHERE pl.user_id = ${userId} AND p.category IS NOT NULL
          GROUP BY p.category
        )
        SELECT
          p.id AS entity_id,
          'product' AS entity_type,
          p.name AS title,
          p.slug,
          p.image,
          p.category,
          p.price,
          p.stage,
          p.votes,
          p.pledges,
          (
            COALESCE((SELECT SUM(affinity) FROM preferred_categories pc WHERE pc.category = p.category), 0) * 10
            + COALESCE(p.votes, 0)
            + COALESCE(p.pledges, 0) * 2
          )::float AS score,
          CASE WHEN EXISTS (SELECT 1 FROM preferred_categories pc WHERE pc.category = p.category)
            THEN 'Based on your votes and pledges'
            ELSE 'Popular with the MIGISTUS community'
          END AS reason
        FROM products p
        WHERE p.status NOT IN ('pending', 'pending-review', 'rejected', 'draft')
          AND NOT EXISTS (
            SELECT 1 FROM orders o
            JOIN order_items oi ON oi.order_id = o.id
            WHERE o.user_id = ${userId} AND oi.product_id = p.id AND o.payment_status = 'paid'
          )
        ORDER BY score DESC, p.created_at DESC
        LIMIT ${limit}
      `;
      if (products.rows.length > 0) return products.rows;
    }
    let query;
    if (entityType) {
      query = sql`
        SELECT * FROM recommendations
        WHERE user_id = ${userId} AND entity_type = ${entityType}
        ORDER BY score DESC, created_at DESC
        LIMIT ${limit}
      `;
    } else {
      query = sql`
        SELECT * FROM recommendations
        WHERE user_id = ${userId}
        ORDER BY score DESC, created_at DESC
        LIMIT ${limit}
      `;
    }
    const result = await query;
    return result.rows;
  },

  async deleteRecommendation(id: number, userId: number) {
    await sql`DELETE FROM recommendations WHERE id = ${id} AND user_id = ${userId}`;
  },

  async clearUserRecommendations(userId: number) {
    await sql`DELETE FROM recommendations WHERE user_id = ${userId}`;
  },

  // Recently Viewed
  async addToRecentlyViewed(userId: number, entityType: string, entityId: number) {
    // First, check if it exists
    const existing = await sql`
      SELECT * FROM recently_viewed
      WHERE user_id = ${userId} AND entity_type = ${entityType} AND entity_id = ${entityId}
    `;

    if (existing.rows.length > 0) {
      // Update the timestamp
      const result = await sql`
        UPDATE recently_viewed
        SET viewed_at = CURRENT_TIMESTAMP
        WHERE user_id = ${userId} AND entity_type = ${entityType} AND entity_id = ${entityId}
        RETURNING *
      `;
      return result.rows[0];
    } else {
      // Insert new record
      const result = await sql`
        INSERT INTO recently_viewed (user_id, entity_type, entity_id)
        VALUES (${userId}, ${entityType}, ${entityId})
        RETURNING *
      `;
      return result.rows[0];
    }
  },

  async getRecentlyViewed(userId: number, entityType?: string, limit: number = 20) {
    let query;
    if (entityType) {
      query = sql`
        SELECT * FROM recently_viewed
        WHERE user_id = ${userId} AND entity_type = ${entityType}
        ORDER BY viewed_at DESC
        LIMIT ${limit}
      `;
    } else {
      query = sql`
        SELECT * FROM recently_viewed
        WHERE user_id = ${userId}
        ORDER BY viewed_at DESC
        LIMIT ${limit}
      `;
    }
    const result = await query;
    return result.rows;
  },

  async clearRecentlyViewed(userId: number) {
    await sql`DELETE FROM recently_viewed WHERE user_id = ${userId}`;
  },

  // Search Filters
  async getAvailableFilters(entityType: string) {
    // This returns metadata about available filters for a given entity type
    // In a real implementation, this would be dynamically generated from the schema
    const filters: any = {
      product: {
        price: { type: 'range', min: 0, max: 10000 },
        category: { type: 'select', options: [] },
        tags: { type: 'multiselect', options: [] },
        rating: { type: 'range', min: 0, max: 5 }
      },
      user: {
        tier: { type: 'select', options: ['Initiate', 'Seeker', 'Knight', 'Lord', 'Master'] },
        reputation: { type: 'range', min: 0, max: 10000 }
      },
      post: {
        created_at: { type: 'daterange' },
        category: { type: 'select', options: [] }
      }
    };

    return filters[entityType] || {};
  },

  // Search Analytics
  async trackSearchAnalytics(data: {
    userId?: number;
    query: string;
    resultCount: number;
    clickedResults: number[];
    searchDuration: number;
  }) {
    const result = await sql`
      INSERT INTO search_analytics (
        user_id, query, result_count, clicked_results, search_duration
      )
      VALUES (
        ${data.userId || null}, 
        ${data.query}, 
        ${data.resultCount}, 
        ${JSON.stringify(data.clickedResults)}, 
        ${data.searchDuration}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getSearchAnalytics(limit: number = 100, offset: number = 0) {
    const result = await sql`
      SELECT 
        query,
        COUNT(*) as search_count,
        AVG(result_count) as avg_results,
        AVG(search_duration) as avg_duration,
        MAX(searched_at) as last_searched
      FROM search_analytics
      WHERE searched_at > NOW() - INTERVAL '30 days'
      GROUP BY query
      ORDER BY search_count DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    return result.rows;
  },

  async getFailedSearches(limit: number = 50) {
    const result = await sql`
      SELECT query, COUNT(*) as fail_count, MAX(searched_at) as last_searched
      FROM search_analytics
      WHERE result_count = 0 AND searched_at > NOW() - INTERVAL '7 days'
      GROUP BY query
      ORDER BY fail_count DESC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  // ============================================
  // PHASE 9: PAYMENTS & SUBSCRIPTIONS
  // ============================================

  // Payment Methods
  async addPaymentMethod(data: {
    userId: number;
    type: string;
    provider: string;
    last4?: string;
    expiryMonth?: number;
    expiryYear?: number;
    isDefault?: boolean;
    token: string;
  }) {
    // If this is default, unset other defaults first
    if (data.isDefault) {
      await sql`UPDATE payment_methods SET is_default = false WHERE user_id = ${data.userId}`;
    }

    const result = await sql`
      INSERT INTO payment_methods (
        user_id, type, provider, last4, expiry_month, expiry_year, is_default, token
      ) VALUES (
        ${data.userId}, ${data.type}, ${data.provider}, ${data.last4 || null},
        ${data.expiryMonth || null}, ${data.expiryYear || null}, 
        ${data.isDefault || false}, ${data.token}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getUserPaymentMethods(userId: number) {
    const result = await sql`
      SELECT * FROM payment_methods 
      WHERE user_id = ${userId} AND is_active = true
      ORDER BY is_default DESC, created_at DESC
    `;
    return result.rows;
  },

  async getPaymentMethod(id: number) {
    const result = await sql`SELECT * FROM payment_methods WHERE id = ${id}`;
    return result.rows[0] || null;
  },

  async setDefaultPaymentMethod(id: number, userId: number) {
    await sql`UPDATE payment_methods SET is_default = false WHERE user_id = ${userId}`;
    const result = await sql`
      UPDATE payment_methods 
      SET is_default = true 
      WHERE id = ${id} AND user_id = ${userId}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async deletePaymentMethod(id: number, userId: number) {
    await sql`
      UPDATE payment_methods 
      SET is_active = false 
      WHERE id = ${id} AND user_id = ${userId}
    `;
  },

  // Transactions
  async createTransaction(data: {
    userId: number;
    type: string;
    amount: number;
    currency?: string;
    status?: string;
    paymentMethodId?: number;
    orderId?: number;
    description?: string;
    metadata?: any;
  }) {
    const result = await sql`
      INSERT INTO transactions (
        user_id, type, amount, currency, status, payment_method_id, 
        order_id, description, metadata
      ) VALUES (
        ${data.userId}, ${data.type}, ${data.amount}, ${data.currency || 'USD'},
        ${data.status || 'pending'}, ${data.paymentMethodId || null},
        ${data.orderId || null}, ${data.description || null}, 
        ${JSON.stringify(data.metadata || {})}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getTransaction(id: number) {
    const result = await sql`SELECT * FROM transactions WHERE id = ${id}`;
    return result.rows[0] || null;
  },

  async getUserTransactions(userId: number, limit: number = 50, offset: number = 0) {
    const result = await sql`
      SELECT * FROM transactions 
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    return result.rows;
  },

  async updateTransactionStatus(id: number, status: string, metadata?: any) {
    const updateData: any = { status };
    if (metadata) {
      updateData.metadata = JSON.stringify(metadata);
    }

    const result = await sql`
      UPDATE transactions 
      SET status = ${status}, 
          metadata = COALESCE(${metadata ? JSON.stringify(metadata) : null}, metadata),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${id}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async getTransactionsByOrder(orderId: number) {
    const result = await sql`
      SELECT * FROM transactions 
      WHERE order_id = ${orderId}
      ORDER BY created_at DESC
    `;
    return result.rows;
  },

  // Subscriptions
  async createSubscription(data: {
    userId: number;
    planId: string;
    status?: string;
    currentPeriodStart: string;
    currentPeriodEnd: string;
    cancelAtPeriodEnd?: boolean;
  }) {
    const result = await sql`
      INSERT INTO subscriptions (
        user_id, plan_id, status, current_period_start, 
        current_period_end, cancel_at_period_end
      ) VALUES (
        ${data.userId}, ${data.planId}, ${data.status || 'active'},
        ${data.currentPeriodStart}, ${data.currentPeriodEnd}, 
        ${data.cancelAtPeriodEnd || false}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getUserSubscription(userId: number) {
    const result = await sql`
      SELECT * FROM subscriptions 
      WHERE user_id = ${userId} AND status IN ('active', 'trialing')
      ORDER BY created_at DESC
      LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async updateSubscription(id: number, data: {
    status?: string;
    planId?: string;
    currentPeriodStart?: string;
    currentPeriodEnd?: string;
    cancelAtPeriodEnd?: boolean;
  }) {
    const updates: string[] = [];
    const values: any[] = [];

    if (data.status !== undefined) {
      updates.push(`status = $${values.length + 1}`);
      values.push(data.status);
    }
    if (data.planId !== undefined) {
      updates.push(`plan_id = $${values.length + 1}`);
      values.push(data.planId);
    }
    if (data.currentPeriodStart !== undefined) {
      updates.push(`current_period_start = $${values.length + 1}`);
      values.push(data.currentPeriodStart);
    }
    if (data.currentPeriodEnd !== undefined) {
      updates.push(`current_period_end = $${values.length + 1}`);
      values.push(data.currentPeriodEnd);
    }
    if (data.cancelAtPeriodEnd !== undefined) {
      updates.push(`cancel_at_period_end = $${values.length + 1}`);
      values.push(data.cancelAtPeriodEnd);
    }

    if (updates.length === 0) return null;

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const query = `
      UPDATE subscriptions 
      SET ${updates.join(', ')}
      WHERE id = $${values.length}
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async cancelSubscription(id: number, cancelAtPeriodEnd: boolean = true) {
    if (cancelAtPeriodEnd) {
      const result = await sql`
        UPDATE subscriptions 
        SET cancel_at_period_end = true,
            canceled_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ${id}
        RETURNING *
      `;
      return result.rows[0] || null;
    } else {
      const result = await sql`
        UPDATE subscriptions 
        SET cancel_at_period_end = false,
            status = 'canceled',
            canceled_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ${id}
        RETURNING *
      `;
      return result.rows[0] || null;
    }
  },

  // Invoices
  async createInvoice(data: {
    userId: number;
    subscriptionId?: number;
    orderId?: number;
    amount: number;
    currency?: string;
    status?: string;
    dueDate?: string;
    items: any[];
  }) {
    const result = await sql`
      INSERT INTO invoices (
        user_id, subscription_id, order_id, amount, currency, 
        status, due_date, items
      ) VALUES (
        ${data.userId}, ${data.subscriptionId || null}, ${data.orderId || null},
        ${data.amount}, ${data.currency || 'USD'}, ${data.status || 'pending'},
        ${data.dueDate || null}, ${JSON.stringify(data.items)}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getInvoice(id: number) {
    const result = await sql`SELECT * FROM invoices WHERE id = ${id}`;
    return result.rows[0] || null;
  },

  async getUserInvoices(userId: number, limit: number = 50, offset: number = 0) {
    const result = await sql`
      SELECT * FROM invoices 
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    return result.rows;
  },

  async updateInvoiceStatus(id: number, status: string, paidAt?: string) {
    const result = await sql`
      UPDATE invoices 
      SET status = ${status},
          paid_at = ${paidAt || null},
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${id}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  // Payouts (for suppliers)
  async createPayout(data: {
    userId: number;
    amount: number;
    currency?: string;
    status?: string;
    method?: string;
    destination?: string;
  }) {
    const result = await sql`
      INSERT INTO payouts (
        user_id, amount, currency, status, method, destination
      ) VALUES (
        ${data.userId}, ${data.amount}, ${data.currency || 'USD'},
        ${data.status || 'pending'}, ${data.method || 'bank_transfer'},
        ${data.destination || null}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getPayout(id: number) {
    const result = await sql`SELECT * FROM payouts WHERE id = ${id}`;
    return result.rows[0] || null;
  },

  async getUserPayouts(userId: number, limit: number = 50, offset: number = 0) {
    const result = await sql`
      SELECT * FROM payouts 
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    return result.rows;
  },

  async updatePayoutStatus(id: number, status: string, processedAt?: string) {
    const result = await sql`
      UPDATE payouts 
      SET status = ${status},
          processed_at = ${processedAt || null},
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${id}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async getPendingPayouts(limit: number = 50) {
    const result = await sql`
      SELECT * FROM payouts 
      WHERE status = 'pending'
      ORDER BY created_at ASC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  // Wallet/Credits
  async getWallet(userId: number) {
    const result = await sql`
      SELECT * FROM wallets 
      WHERE user_id = ${userId}
    `;
    
    if (result.rows.length === 0) {
      // Create wallet if doesn't exist
      const createResult = await sql`
        INSERT INTO wallets (user_id, balance, currency)
        VALUES (${userId}, 0, 'USD')
        RETURNING *
      `;
      return createResult.rows[0];
    }
    
    return result.rows[0];
  },

  async updateWalletBalance(userId: number, amount: number, type: string, description?: string) {
    // Get current wallet
    const wallet = await db.getWallet(userId);
    const newBalance = parseFloat(wallet.balance) + amount;

    // Update balance
    const result = await sql`
      UPDATE wallets 
      SET balance = ${newBalance},
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${userId}
      RETURNING *
    `;

    // Create transaction record
    await sql`
      INSERT INTO wallet_transactions (
        wallet_id, amount, type, balance_after, description
      ) VALUES (
        ${wallet.id}, ${amount}, ${type}, ${newBalance}, ${description || null}
      )
    `;

    return result.rows[0];
  },

  // Refunds
  async getAllRefunds() {
    const result = await sql`
      SELECT 
        r.*,
        u.username,
        u.email,
        o.order_number,
        reviewer.username as reviewer_username
      FROM refunds r
      LEFT JOIN users u ON r.user_id = u.id
      LEFT JOIN orders o ON r.order_id = o.id
      LEFT JOIN users reviewer ON r.reviewed_by = reviewer.id
      ORDER BY r.requested_at DESC
    `;
    return result.rows;
  },

  async getRefundById(id: number) {
    const result = await sql`
      SELECT 
        r.*,
        u.username,
        u.email,
        o.order_number,
        reviewer.username as reviewer_username
      FROM refunds r
      LEFT JOIN users u ON r.user_id = u.id
      LEFT JOIN orders o ON r.order_id = o.id
      LEFT JOIN users reviewer ON r.reviewed_by = reviewer.id
      WHERE r.id = ${id}
    `;
    return result.rows[0] || null;
  },

  async getRefundsByUser(userId: number) {
    const result = await sql`
      SELECT 
        r.*,
        o.order_number
      FROM refunds r
      LEFT JOIN orders o ON r.order_id = o.id
      WHERE r.user_id = ${userId}
      ORDER BY r.requested_at DESC
    `;
    return result.rows;
  },

  async getRefundsByStatus(status: string) {
    const result = await sql`
      SELECT 
        r.*,
        u.username,
        u.email,
        o.order_number
      FROM refunds r
      LEFT JOIN users u ON r.user_id = u.id
      LEFT JOIN orders o ON r.order_id = o.id
      WHERE r.status = ${status}
      ORDER BY r.requested_at DESC
    `;
    return result.rows;
  },

  async createRefund(data: {
    orderId: number;
    userId: number;
    amount: number;
    reason: string;
    description?: string;
    orderItemId?: number;
  }) {
    const client = createClient();
    await client.connect();

    try {
      await client.query('BEGIN');
      const order = await client.query(
        `SELECT id, user_id, total_amount, payment_status, status
         FROM orders
         WHERE id = $1
         FOR UPDATE`,
        [data.orderId]
      );
      const currentOrder = order.rows[0];
      if (!currentOrder || Number(currentOrder.user_id) !== data.userId) {
        throw new RefundValidationError('Order not found or unauthorized', 403);
      }
      if (currentOrder.payment_status !== 'paid' || currentOrder.status === 'cancelled') {
        throw new RefundValidationError('This order is not eligible for a refund');
      }

      const existing = await client.query(
        `SELECT COALESCE(SUM(amount), 0)::numeric AS requested
         FROM refunds
         WHERE order_id = $1
           AND status NOT IN ('rejected', 'cancelled')
           AND ($2::int IS NULL OR order_item_id = $2 OR order_item_id IS NULL)`,
        [data.orderId, data.orderItemId || null]
      );
      validateRefundAmount(
        Number(currentOrder.total_amount),
        Number(existing.rows[0]?.requested || 0),
        data.amount
      );

      const result = await client.query(
        `INSERT INTO refunds (
          order_id, user_id, amount, reason, description, order_item_id, requested_at
        ) VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
        RETURNING *`,
        [
          data.orderId,
          data.userId,
          data.amount,
          data.reason,
          data.description || null,
          data.orderItemId || null,,
        ]
      );

      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async getRefund(id: number) {
    // Alias for getRefundById for backward compatibility
    return this.getRefundById(id);
  },

  async updateRefund(id: number, updates: {
    status?: string;
    reviewedBy?: number;
    reviewerNotes?: string;
    refundMethod?: string;
    refundReference?: string;
  }) {
    const setters = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (updates.status !== undefined) {
      setters.push(`status = $${paramIndex++}`);
      values.push(updates.status);
    }

    if (updates.reviewedBy !== undefined) {
      setters.push(`reviewed_by = $${paramIndex++}`);
      values.push(updates.reviewedBy);
      setters.push(`reviewed_at = CURRENT_TIMESTAMP`);
    }

    if (updates.reviewerNotes !== undefined) {
      setters.push(`reviewer_notes = $${paramIndex++}`);
      values.push(updates.reviewerNotes);
    }

    if (updates.refundMethod !== undefined) {
      setters.push(`refund_method = $${paramIndex++}`);
      values.push(updates.refundMethod);
    }

    if (updates.refundReference !== undefined) {
      setters.push(`refund_reference = $${paramIndex++}`);
      values.push(updates.refundReference);
    }

    // Mark as processed if approved or completed
    if (updates.status && ['approved', 'completed'].includes(updates.status)) {
      setters.push(`processed_at = CURRENT_TIMESTAMP`);
    }

    if (setters.length === 0) return null;

    values.push(id);
    const query = `
      UPDATE refunds 
      SET ${setters.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async updateRefundStatus(id: number, status: string, processedAt?: string) {
    // Backward compatibility wrapper
    return this.updateRefund(id, { status });
  },

  async getTransactionRefunds(transactionId: number) {
    // Legacy function - now redirects to order-based refunds
    const result = await sql`
      SELECT * FROM refunds 
      WHERE order_id = ${transactionId}
      ORDER BY requested_at DESC
    `;
    return result.rows;
  },

  async deleteRefund(id: number) {
    await sql`DELETE FROM refunds WHERE id = ${id}`;
  },

  // Reports
  async getAllReports() {
    const result = await sql`
      SELECT 
        r.*,
        reporter.username as reporter_username,
        reported.username as reported_username,
        reviewer.username as reviewer_username
      FROM reports r
      LEFT JOIN users reporter ON r.reporter_id = reporter.id
      LEFT JOIN users reported ON r.reported_user_id = reported.id
      LEFT JOIN users reviewer ON r.reviewed_by = reviewer.id
      ORDER BY r.created_at DESC
    `;
    return result.rows;
  },

  async getReportById(id: number) {
    const result = await sql`
      SELECT 
        r.*,
        reporter.username as reporter_username,
        reported.username as reported_username,
        reviewer.username as reviewer_username
      FROM reports r
      LEFT JOIN users reporter ON r.reporter_id = reporter.id
      LEFT JOIN users reported ON r.reported_user_id = reported.id
      LEFT JOIN users reviewer ON r.reviewed_by = reviewer.id
      WHERE r.id = ${id}
    `;
    return result.rows[0] || null;
  },

  async getReportsByStatus(status: string) {
    const result = await sql`
      SELECT 
        r.*,
        reporter.username as reporter_username,
        reported.username as reported_username
      FROM reports r
      LEFT JOIN users reporter ON r.reporter_id = reporter.id
      LEFT JOIN users reported ON r.reported_user_id = reported.id
      WHERE r.status = ${status}
      ORDER BY r.created_at DESC
    `;
    return result.rows;
  },

  async getReportsByReason(reason: string) {
    const result = await sql`
      SELECT 
        r.*,
        reporter.username as reporter_username,
        reported.username as reported_username
      FROM reports r
      LEFT JOIN users reporter ON r.reporter_id = reporter.id
      LEFT JOIN users reported ON r.reported_user_id = reported.id
      WHERE r.reason = ${reason}
      ORDER BY r.created_at DESC
    `;
    return result.rows;
  },

  async createReport(data: {
    reporterId?: number;
    reportedUserId?: number;
    reportedContentType?: string;
    reportedContentId?: number;
    reason: string;
    description?: string;
  }) {
    const result = await sql`
      INSERT INTO reports (
        reporter_id, reported_user_id, reported_content_type, 
        reported_content_id, reason, description, created_at
      ) VALUES (
        ${data.reporterId || null}, ${data.reportedUserId || null}, 
        ${data.reportedContentType || null}, ${data.reportedContentId || null},
        ${data.reason}, ${data.description || null}, CURRENT_TIMESTAMP
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async updateReport(id: number, updates: {
    status?: string;
    reviewedBy?: number;
    reviewerNotes?: string;
    actionTaken?: string;
  }) {
    const setters = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (updates.status !== undefined) {
      setters.push(`status = $${paramIndex++}`);
      values.push(updates.status);
    }

    if (updates.reviewedBy !== undefined) {
      setters.push(`reviewed_by = $${paramIndex++}`);
      values.push(updates.reviewedBy);
      setters.push(`reviewed_at = CURRENT_TIMESTAMP`);
    }

    if (updates.reviewerNotes !== undefined) {
      setters.push(`reviewer_notes = $${paramIndex++}`);
      values.push(updates.reviewerNotes);
    }

    if (updates.actionTaken !== undefined) {
      setters.push(`action_taken = $${paramIndex++}`);
      values.push(updates.actionTaken);
    }

    // Mark as resolved if status is resolved or dismissed
    if (updates.status && ['resolved', 'dismissed'].includes(updates.status)) {
      setters.push(`resolved_at = CURRENT_TIMESTAMP`);
    }

    if (setters.length === 0) return null;

    values.push(id);
    const query = `
      UPDATE reports 
      SET ${setters.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async deleteReport(id: number) {
    await sql`DELETE FROM reports WHERE id = ${id}`;
  },

  async getModerationActionsByReport(reportId: number) {
    const result = await sql`
      SELECT 
        ma.*,
        u.username as moderator_username
      FROM moderation_actions ma
      LEFT JOIN users u ON ma.moderator_id = u.id
      WHERE ma.report_id = ${reportId}
      ORDER BY ma.created_at DESC
    `;
    return result.rows;
  },

  // Live Drops
  async getAllLiveDrops() {
    const result = await sql`
      SELECT 
        ld.*,
        p.name as product_name,
        p.image as product_image,
        u.username as created_by_username
      FROM live_drops ld
      LEFT JOIN products p ON ld.product_id = p.id
      LEFT JOIN users u ON ld.created_by = u.id
      ORDER BY ld.start_time DESC
    `;
    return result.rows;
  },

  async getLiveDropById(id: number) {
    const result = await sql`
      SELECT 
        ld.*,
        p.name as product_name,
        p.image as product_image
      FROM live_drops ld
      LEFT JOIN products p ON ld.product_id = p.id
      WHERE ld.id = ${id}
    `;
    return result.rows[0] || null;
  },

  async getLiveDropsByStatus(status: string) {
    const result = await sql`
      SELECT 
        ld.*,
        p.name as product_name,
        p.image as product_image
      FROM live_drops ld
      LEFT JOIN products p ON ld.product_id = p.id
      WHERE ld.status = ${status}
      ORDER BY ld.start_time DESC
    `;
    return result.rows;
  },

  async createLiveDrop(data: {
    productId: number;
    productName: string;
    pledgeGoal: number;
    startTime: string;
    durationHours?: number;
    createdBy?: number;
  }) {
    const result = await sql`
      INSERT INTO live_drops (
        product_id, product_name, pledge_goal, start_time, 
        duration_hours, created_by, created_at
      ) VALUES (
        ${data.productId}, ${data.productName}, ${data.pledgeGoal},
        ${data.startTime}, ${data.durationHours || 24}, 
        ${data.createdBy || null}, CURRENT_TIMESTAMP
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async updateLiveDrop(id: number, updates: {
    status?: string;
    currentPledges?: number;
    participantsCount?: number;
    endTime?: string;
  }) {
    const setters = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (updates.status !== undefined) {
      setters.push(`status = $${paramIndex++}`);
      values.push(updates.status);

      // Set timestamp fields based on status
      if (updates.status === 'active') {
        setters.push(`started_at = CURRENT_TIMESTAMP`);
      } else if (updates.status === 'ended') {
        setters.push(`ended_at = CURRENT_TIMESTAMP`);
      }
    }

    if (updates.currentPledges !== undefined) {
      setters.push(`current_pledges = $${paramIndex++}`);
      values.push(updates.currentPledges);
    }

    if (updates.participantsCount !== undefined) {
      setters.push(`participants_count = $${paramIndex++}`);
      values.push(updates.participantsCount);
    }

    if (updates.endTime !== undefined) {
      setters.push(`end_time = $${paramIndex++}`);
      values.push(updates.endTime);
    }

    if (setters.length === 0) return null;

    values.push(id);
    const query = `
      UPDATE live_drops 
      SET ${setters.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async deleteLiveDrop(id: number) {
    await sql`DELETE FROM live_drops WHERE id = ${id}`;
  },

  async addLiveDropParticipant(dropId: number, userId: number, pledgeAmount: number) {
    const result = await sql`
      INSERT INTO live_drop_participants (
        drop_id, user_id, pledge_amount, joined_at
      ) VALUES (
        ${dropId}, ${userId}, ${pledgeAmount}, CURRENT_TIMESTAMP
      )
      ON CONFLICT (drop_id, user_id) DO UPDATE
      SET pledge_amount = live_drop_participants.pledge_amount + ${pledgeAmount}
      RETURNING *
    `;

    // Update live drop stats
    await sql`
      UPDATE live_drops
      SET 
        current_pledges = (SELECT COALESCE(SUM(pledge_amount), 0) FROM live_drop_participants WHERE drop_id = ${dropId}),
        participants_count = (SELECT COUNT(DISTINCT user_id) FROM live_drop_participants WHERE drop_id = ${dropId})
      WHERE id = ${dropId}
    `;

    return result.rows[0];
  },

  async getLiveDropParticipants(dropId: number) {
    const result = await sql`
      SELECT 
        ldp.*,
        u.username,
        u.tier
      FROM live_drop_participants ldp
      LEFT JOIN users u ON ldp.user_id = u.id
      WHERE ldp.drop_id = ${dropId}
      ORDER BY ldp.joined_at DESC
    `;
    return result.rows;
  },

  async getLiveDropStats() {
    const result = await sql`
      SELECT 
        COUNT(*) FILTER (WHERE status = 'active') as active,
        COUNT(*) FILTER (WHERE status = 'scheduled') as scheduled,
        COALESCE(SUM(participants_count), 0) as total_participants,
        COUNT(*) FILTER (WHERE status = 'ended' AND DATE(ended_at) = CURRENT_DATE) as completed_today
      FROM live_drops
    `;
    return result.rows[0] || { active: 0, scheduled: 0, total_participants: 0, completed_today: 0 };
  },

  // Voting Configuration
  async getVotingConfig() {
    const [tierConfig, settings] = await Promise.all([
      sql`SELECT tier, daily_vote_limit, vote_multiplier FROM voting_config ORDER BY tier`,
      sql`SELECT key, value FROM voting_settings`
    ]);

    // Transform to expected structure
    const config: any = {
      tierLimits: {},
      tierMultipliers: {},
      votingEnabled: true,
      doubleVoteWeek: false,
      tripleVoteWeek: false,
      topWinners: 3
    };

    // Build tier limits and multipliers
    for (const row of tierConfig.rows) {
      config.tierLimits[row.tier] = row.daily_vote_limit;
      config.tierMultipliers[row.tier] = row.vote_multiplier;
    }

    // Apply settings
    for (const row of settings.rows) {
      config[row.key] = row.value;
    }

    return config;
  },

  async updateVotingTierConfig(tier: string, dailyLimit: number, multiplier: number, updatedBy?: number) {
    const result = await sql`
      INSERT INTO voting_config (tier, daily_vote_limit, vote_multiplier, updated_by, updated_at)
      VALUES (${tier}, ${dailyLimit}, ${multiplier}, ${updatedBy || null}, CURRENT_TIMESTAMP)
      ON CONFLICT (tier)
      DO UPDATE SET
        daily_vote_limit = ${dailyLimit},
        vote_multiplier = ${multiplier},
        updated_by = ${updatedBy || null},
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;
    return result.rows[0];
  },

  async updateVotingSetting(key: string, value: any, updatedBy?: number, description?: string) {
    const result = await sql`
      INSERT INTO voting_settings (key, value, description, updated_by, updated_at)
      VALUES (${key}, ${value}, ${description || null}, ${updatedBy || null}, CURRENT_TIMESTAMP)
      ON CONFLICT (key)
      DO UPDATE SET
        value = ${value},
        description = COALESCE(${description || null}, voting_settings.description),
        updated_by = ${updatedBy || null},
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;
    return result.rows[0];
  },

  async updateVotingConfig(config: any, updatedBy?: number) {
    // Update tier configurations
    if (config.tierLimits && config.tierMultipliers) {
      const updates = [];
      for (const [tier, limit] of Object.entries(config.tierLimits)) {
        const multiplier = config.tierMultipliers[tier] || 1;
        updates.push(
          this.updateVotingTierConfig(tier, limit as number, multiplier, updatedBy)
        );
      }
      await Promise.all(updates);
    }

    // Update global settings
    const settingUpdates = [];
    if (config.votingEnabled !== undefined) {
      settingUpdates.push(this.updateVotingSetting('votingEnabled', config.votingEnabled, updatedBy));
    }
    if (config.doubleVoteWeek !== undefined) {
      settingUpdates.push(this.updateVotingSetting('doubleVoteWeek', config.doubleVoteWeek, updatedBy));
    }
    if (config.tripleVoteWeek !== undefined) {
      settingUpdates.push(this.updateVotingSetting('tripleVoteWeek', config.tripleVoteWeek, updatedBy));
    }
    if (config.topWinners !== undefined) {
      settingUpdates.push(this.updateVotingSetting('topWinners', config.topWinners, updatedBy));
    }

    if (settingUpdates.length > 0) {
      await Promise.all(settingUpdates);
    }

    return await this.getVotingConfig();
  },

  async initializeDefaultVotingConfig() {
    // Initialize tier configurations
    await Promise.all([
      this.updateVotingTierConfig('Initiate', 2, 1),
      this.updateVotingTierConfig('Guild', 5, 2),
      this.updateVotingTierConfig('MIGISTUS', 15, 4)
    ]);

    // Initialize settings
    await Promise.all([
      this.updateVotingSetting('votingEnabled', true, undefined, 'Enable/disable voting system'),
      this.updateVotingSetting('doubleVoteWeek', false, undefined, 'Double vote power week'),
      this.updateVotingSetting('tripleVoteWeek', false, undefined, 'Triple vote power week'),
      this.updateVotingSetting('topWinners', 3, undefined, 'Number of top winners displayed')
    ]);

    return await this.getVotingConfig();
  },

  // Tier Rewards/Benefits
  async getTierRewards() {
    const result = await sql`
      SELECT tier, benefit_key, benefit_value, benefit_type
      FROM tier_benefits
      WHERE is_active = true
      ORDER BY tier, display_order, benefit_key
    `;

    // Transform to expected nested structure
    const rewards: any = {};

    for (const row of result.rows) {
      if (!rewards[row.tier]) {
        rewards[row.tier] = {};
      }

      // Handle special cases
      if (row.benefit_key === 'perks' && Array.isArray(row.benefit_value)) {
        rewards[row.tier].perks = row.benefit_value;
      } else {
        rewards[row.tier][row.benefit_key] = row.benefit_value;
      }
    }

    return rewards;
  },

  async getTierBenefits(tier: string) {
    const result = await sql`
      SELECT benefit_key, benefit_value, benefit_type
      FROM tier_benefits
      WHERE tier = ${tier} AND is_active = true
      ORDER BY display_order, benefit_key
    `;

    const benefits: any = {};
    for (const row of result.rows) {
      if (row.benefit_key === 'perks' && Array.isArray(row.benefit_value)) {
        benefits.perks = row.benefit_value;
      } else {
        benefits[row.benefit_key] = row.benefit_value;
      }
    }

    return benefits;
  },

  async updateTierBenefit(
    tier: string,
    benefitKey: string,
    benefitValue: any,
    benefitType: string = 'general',
    updatedBy?: number,
    displayOrder: number = 0
  ) {
    const result = await sql`
      INSERT INTO tier_benefits (
        tier, benefit_key, benefit_value, benefit_type, display_order, updated_by, updated_at
      ) VALUES (
        ${tier}, ${benefitKey}, ${benefitValue}, ${benefitType}, ${displayOrder},
        ${updatedBy || null}, CURRENT_TIMESTAMP
      )
      ON CONFLICT (tier, benefit_key)
      DO UPDATE SET
        benefit_value = ${benefitValue},
        benefit_type = ${benefitType},
        display_order = ${displayOrder},
        updated_by = ${updatedBy || null},
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;
    return result.rows[0];
  },

  async updateTierRewards(tierRewards: any, updatedBy?: number) {
    const updates = [];

    for (const [tier, benefits] of Object.entries(tierRewards)) {
      if (typeof benefits === 'object' && benefits !== null) {
        for (const [key, value] of Object.entries(benefits)) {
          const benefitType = key === 'perks' ? 'perk' :
                             key === 'votingMultiplier' ? 'multiplier' :
                             key === 'chatCooldown' ? 'cooldown' :
                             key === 'discount' ? 'discount' : 'general';
          
          updates.push(
            this.updateTierBenefit(tier, key, value, benefitType, updatedBy)
          );
        }
      }
    }

    await Promise.all(updates);
    return await this.getTierRewards();
  },

  async initializeDefaultTierRewards() {
    const defaultRewards = {
      Initiate: {
        perks: ["Access to drops", "1x voting power"],
        votingMultiplier: 1,
        chatCooldown: 30,
        discount: 0
      },
      Guild: {
        perks: ["All Initiate perks", "2x voting power", "Priority support"],
        votingMultiplier: 2,
        chatCooldown: 10,
        discount: 2
      },
      MIGISTUS: {
        perks: ["All Guild perks", "4x voting power", "Exclusive deals", "Early access"],
        votingMultiplier: 4,
        chatCooldown: 3,
        discount: 5
      }
    };

    await this.updateTierRewards(defaultRewards);
    return defaultRewards;
  },

  // ============================================
  // ANALYTICS SYSTEM
  // ============================================

  // Analytics Events
  async createAnalyticsEvent(data: {
    eventType: string;
    userId?: number;
    sessionId?: string;
    productId?: number;
    supplierId?: number;
    pageUrl?: string;
    referrer?: string;
    metadata?: any;
    userAgent?: string;
    ipAddress?: string;
  }) {
    const result = await sql`
      INSERT INTO analytics_events (
        event_type, user_id, session_id, product_id, supplier_id,
        page_url, referrer, metadata, user_agent, ip_address
      )
      VALUES (
        ${data.eventType},
        ${data.userId || null},
        ${data.sessionId || null},
        ${data.productId || null},
        ${data.supplierId || null},
        ${data.pageUrl || null},
        ${data.referrer || null},
        ${JSON.stringify(data.metadata || {})},
        ${data.userAgent || null},
        ${data.ipAddress || null}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getAnalyticsEvents(filters: {
    eventType?: string;
    userId?: number;
    sessionId?: string;
    productId?: number;
    supplierId?: number;
    startDate?: string;
    endDate?: string;
    limit?: number;
  }) {
    let whereConditions = [];
    let params: any[] = [];
    
    if (filters.eventType) {
      whereConditions.push('event_type = $' + (params.length + 1));
      params.push(filters.eventType);
    }
    if (filters.userId) {
      whereConditions.push('user_id = $' + (params.length + 1));
      params.push(filters.userId);
    }
    if (filters.sessionId) {
      whereConditions.push('session_id = $' + (params.length + 1));
      params.push(filters.sessionId);
    }
    if (filters.productId) {
      whereConditions.push('product_id = $' + (params.length + 1));
      params.push(filters.productId);
    }
    if (filters.supplierId) {
      whereConditions.push('supplier_id = $' + (params.length + 1));
      params.push(filters.supplierId);
    }
    if (filters.startDate) {
      whereConditions.push('created_at >= $' + (params.length + 1));
      params.push(filters.startDate);
    }
    if (filters.endDate) {
      whereConditions.push('created_at <= $' + (params.length + 1));
      params.push(filters.endDate);
    }
    
    const whereClause = whereConditions.length > 0 
      ? 'WHERE ' + whereConditions.join(' AND ')
      : '';
    
    let query = `
      SELECT * FROM analytics_events 
      ${whereClause}
      ORDER BY created_at DESC
    `;
    
    if (filters.limit) {
      params.push(filters.limit);
      query += ` LIMIT $${params.length}`;
    }
    
    const result = await sql.query(query, params);
    return result.rows;
  },

  async getEventStats(filters: {
    supplierId?: number;
    productId?: number;
    startDate?: string;
    endDate?: string;
  }) {
    let whereConditions = [];
    let params: any[] = [];
    
    if (filters.supplierId) {
      whereConditions.push('supplier_id = $' + (params.length + 1));
      params.push(filters.supplierId);
    }
    if (filters.productId) {
      whereConditions.push('product_id = $' + (params.length + 1));
      params.push(filters.productId);
    }
    if (filters.startDate) {
      whereConditions.push('created_at >= $' + (params.length + 1));
      params.push(filters.startDate);
    }
    if (filters.endDate) {
      whereConditions.push('created_at <= $' + (params.length + 1));
      params.push(filters.endDate);
    }
    
    const whereClause = whereConditions.length > 0 
      ? 'WHERE ' + whereConditions.join(' AND ')
      : '';
    
    const query = `
      SELECT 
        event_type,
        COUNT(*)::int as count,
        COUNT(DISTINCT user_id)::int as unique_users,
        COUNT(DISTINCT session_id)::int as unique_sessions
      FROM analytics_events
      ${whereClause}
      GROUP BY event_type
    `;
    
    const result = await sql.query(query, params);
    return result.rows;
  },

  // User Sessions (Updated to use sessions table)
  async createUserSession(data: {
    userId: number;
    sessionId: string;
    currentPage?: string;
    userAgent?: string;
    ipAddress?: string;
  }) {
    // Check if session already exists
    const existing = await sql`
      SELECT * FROM sessions WHERE session_id = ${data.sessionId}
    `;
    
    if (existing.rows.length > 0) {
      // Update existing session
      const result = await sql`
        UPDATE sessions
        SET 
          last_active = CURRENT_TIMESTAMP,
          current_page = ${data.currentPage || null},
          user_agent = COALESCE(${data.userAgent || null}, user_agent),
          ip_address = COALESCE(${data.ipAddress || null}, ip_address),
          is_active = true
        WHERE session_id = ${data.sessionId}
        RETURNING *
      `;
      return result.rows[0];
    } else {
      // Create new session (expires in 24 hours by default)
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const result = await sql`
        INSERT INTO sessions (
          session_id, user_id, expires_at, current_page, user_agent, ip_address
        )
        VALUES (
          ${data.sessionId},
          ${data.userId},
          ${expiresAt.toISOString()},
          ${data.currentPage || null},
          ${data.userAgent || null},
          ${data.ipAddress || null}
        )
        RETURNING *
      `;
      return result.rows[0];
    }
  },

  async updateUserSession(sessionId: string, data: {
    currentPage?: string;
    isActive?: boolean;
  }) {
    const result = await sql`
      UPDATE sessions
      SET 
        last_active = CURRENT_TIMESTAMP,
        current_page = COALESCE(${data.currentPage || null}, current_page),
        is_active = COALESCE(${data.isActive !== undefined ? data.isActive : null}, is_active)
      WHERE session_id = ${sessionId}
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async getUserSession(sessionId: string) {
    const result = await sql`
      SELECT * FROM sessions 
      WHERE session_id = ${sessionId}
    `;
    return result.rows[0] || null;
  },

  async getActiveSessions(userId?: number) {
    // Updated to use sessions table instead of user_sessions
    return this.getAllActiveSessions(userId);
  },

  async endUserSession(sessionId: string) {
    // Updated to use sessions table instead of user_sessions
    return this.endSession(sessionId);
  },

  // Analytics Aggregates
  async createOrUpdateAggregate(data: {
    aggregateType: string;
    entityType: string;
    entityId: number;
    timePeriod: string;
    periodStart: string;
    periodEnd: string;
    metrics: any;
  }) {
    const result = await sql`
      INSERT INTO analytics_aggregates (
        aggregate_type, entity_type, entity_id, time_period,
        period_start, period_end, metrics
      )
      VALUES (
        ${data.aggregateType},
        ${data.entityType},
        ${data.entityId},
        ${data.timePeriod},
        ${data.periodStart},
        ${data.periodEnd},
        ${JSON.stringify(data.metrics)}
      )
      ON CONFLICT (aggregate_type, entity_type, entity_id, time_period, period_start)
      DO UPDATE SET
        metrics = EXCLUDED.metrics,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;
    return result.rows[0];
  },

  async getAggregates(filters: {
    aggregateType?: string;
    entityType?: string;
    entityId?: number;
    timePeriod?: string;
    startDate?: string;
    endDate?: string;
  }) {
    let whereConditions = ['1=1'];
    let params: any[] = [];
    
    if (filters.aggregateType) {
      whereConditions.push('aggregate_type = $' + (params.length + 1));
      params.push(filters.aggregateType);
    }
    if (filters.entityType) {
      whereConditions.push('entity_type = $' + (params.length + 1));
      params.push(filters.entityType);
    }
    if (filters.entityId) {
      whereConditions.push('entity_id = $' + (params.length + 1));
      params.push(filters.entityId);
    }
    if (filters.timePeriod) {
      whereConditions.push('time_period = $' + (params.length + 1));
      params.push(filters.timePeriod);
    }
    if (filters.startDate) {
      whereConditions.push('period_start >= $' + (params.length + 1));
      params.push(filters.startDate);
    }
    if (filters.endDate) {
      whereConditions.push('period_end <= $' + (params.length + 1));
      params.push(filters.endDate);
    }
    
    const whereClause = whereConditions.length > 0 
      ? 'WHERE ' + whereConditions.join(' AND ')
      : '';
    
    const query = `
      SELECT * FROM analytics_aggregates 
      ${whereClause}
      ORDER BY period_start DESC
    `;
    
    const result = await sql.query(query, params);
    return result.rows;
  },

  // ============================================
  // PHASE 10: CONTENT MANAGEMENT SYSTEM
  // ============================================

  // Pages
  async createPage(data: {
    title: string;
    slug: string;
    content: any;
    authorId: number;
    status?: string;
    templateId?: number;
    categoryId?: number;
    publishedAt?: string;
  }) {
    const result = await sql`
      INSERT INTO pages (
        title, slug, content, author_id, status, template_id, 
        category_id, published_at
      ) VALUES (
        ${data.title}, ${data.slug}, ${JSON.stringify(data.content)},
        ${data.authorId}, ${data.status || 'draft'}, ${data.templateId || null},
        ${data.categoryId || null}, ${data.publishedAt || null}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getPage(id: number) {
    const result = await sql`SELECT * FROM pages WHERE id = ${id}`;
    return result.rows[0] || null;
  },

  async getPageBySlug(slug: string) {
    const result = await sql`SELECT * FROM pages WHERE slug = ${slug}`;
    return result.rows[0] || null;
  },

  async getPages(filters: {
    status?: string;
    categoryId?: number;
    authorId?: number;
    limit?: number;
    offset?: number;
  }) {
    const { status, categoryId, authorId, limit = 50, offset = 0 } = filters;
    
    let query = `SELECT * FROM pages WHERE 1=1`;
    const params: any[] = [];
    let paramIndex = 1;

    if (status) {
      query += ` AND status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }
    if (categoryId) {
      query += ` AND category_id = $${paramIndex}`;
      params.push(categoryId);
      paramIndex++;
    }
    if (authorId) {
      query += ` AND author_id = $${paramIndex}`;
      params.push(authorId);
      paramIndex++;
    }

    query += ` ORDER BY created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const result = await sql.query(query, params);
    return result.rows;
  },

  async updatePage(id: number, data: {
    title?: string;
    slug?: string;
    content?: any;
    status?: string;
    templateId?: number;
    categoryId?: number;
    publishedAt?: string;
  }) {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.title !== undefined) {
      updates.push(`title = $${paramIndex}`);
      values.push(data.title);
      paramIndex++;
    }
    if (data.slug !== undefined) {
      updates.push(`slug = $${paramIndex}`);
      values.push(data.slug);
      paramIndex++;
    }
    if (data.content !== undefined) {
      updates.push(`content = $${paramIndex}`);
      values.push(JSON.stringify(data.content));
      paramIndex++;
    }
    if (data.status !== undefined) {
      updates.push(`status = $${paramIndex}`);
      values.push(data.status);
      paramIndex++;
    }
    if (data.templateId !== undefined) {
      updates.push(`template_id = $${paramIndex}`);
      values.push(data.templateId);
      paramIndex++;
    }
    if (data.categoryId !== undefined) {
      updates.push(`category_id = $${paramIndex}`);
      values.push(data.categoryId);
      paramIndex++;
    }
    if (data.publishedAt !== undefined) {
      updates.push(`published_at = $${paramIndex}`);
      values.push(data.publishedAt);
      paramIndex++;
    }

    if (updates.length === 0) return null;

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const query = `
      UPDATE pages 
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async deletePage(id: number) {
    await sql`DELETE FROM pages WHERE id = ${id}`;
  },

  // Page Versions
  async createPageVersion(data: {
    pageId: number;
    content: any;
    authorId: number;
    versionNumber: number;
  }) {
    const result = await sql`
      INSERT INTO page_versions (page_id, content, author_id, version_number)
      VALUES (${data.pageId}, ${JSON.stringify(data.content)}, ${data.authorId}, ${data.versionNumber})
      RETURNING *
    `;
    return result.rows[0];
  },

  async getPageVersions(pageId: number, limit: number = 50) {
    const result = await sql`
      SELECT * FROM page_versions 
      WHERE page_id = ${pageId}
      ORDER BY version_number DESC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  async getPageVersion(id: number) {
    const result = await sql`SELECT * FROM page_versions WHERE id = ${id}`;
    return result.rows[0] || null;
  },

  async restorePageVersion(pageId: number, versionId: number) {
    const version = await db.getPageVersion(versionId);
    if (!version || version.pageId !== pageId) return null;

    return await db.updatePage(pageId, { content: version.content });
  },

  // Media Library
  async createMedia(data: {
    filename: string;
    originalName: string;
    mimeType: string;
    size: number;
    url: string;
    uploadedBy: number;
    alt?: string;
    caption?: string;
  }) {
    const result = await sql`
      INSERT INTO media_library (
        filename, original_name, mime_type, size, url, uploaded_by, alt, caption
      ) VALUES (
        ${data.filename}, ${data.originalName}, ${data.mimeType}, ${data.size},
        ${data.url}, ${data.uploadedBy}, ${data.alt || null}, ${data.caption || null}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getMedia(id: number) {
    const result = await sql`SELECT * FROM media_library WHERE id = ${id}`;
    return result.rows[0] || null;
  },

  async getMediaList(filters: {
    mimeType?: string;
    uploadedBy?: number;
    limit?: number;
    offset?: number;
  }) {
    const { mimeType, uploadedBy, limit = 50, offset = 0 } = filters;
    
    let query = `SELECT * FROM media_library WHERE 1=1`;
    const params: any[] = [];
    let paramIndex = 1;

    if (mimeType) {
      query += ` AND mime_type LIKE $${paramIndex}`;
      params.push(`${mimeType}%`);
      paramIndex++;
    }
    if (uploadedBy) {
      query += ` AND uploaded_by = $${paramIndex}`;
      params.push(uploadedBy);
      paramIndex++;
    }

    query += ` ORDER BY uploaded_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const result = await sql.query(query, params);
    return result.rows;
  },

  async updateMedia(id: number, data: {
    alt?: string;
    caption?: string;
    filename?: string;
  }) {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.alt !== undefined) {
      updates.push(`alt = $${paramIndex}`);
      values.push(data.alt);
      paramIndex++;
    }
    if (data.caption !== undefined) {
      updates.push(`caption = $${paramIndex}`);
      values.push(data.caption);
      paramIndex++;
    }
    if (data.filename !== undefined) {
      updates.push(`filename = $${paramIndex}`);
      values.push(data.filename);
      paramIndex++;
    }

    if (updates.length === 0) return null;

    values.push(id);
    const query = `
      UPDATE media_library 
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async deleteMedia(id: number) {
    await sql`DELETE FROM media_library WHERE id = ${id}`;
  },

  // Content Blocks
  async createContentBlock(data: {
    name: string;
    type: string;
    content: any;
    isGlobal?: boolean;
  }) {
    const result = await sql`
      INSERT INTO content_blocks (name, type, content, is_global)
      VALUES (${data.name}, ${data.type}, ${JSON.stringify(data.content)}, ${data.isGlobal || false})
      RETURNING *
    `;
    return result.rows[0];
  },

  async getContentBlock(id: number) {
    const result = await sql`SELECT * FROM content_blocks WHERE id = ${id}`;
    return result.rows[0] || null;
  },

  async getContentBlocks(filters: {
    type?: string;
    isGlobal?: boolean;
    limit?: number;
    offset?: number;
  }) {
    const { type, isGlobal, limit = 50, offset = 0 } = filters;
    
    let query = `SELECT * FROM content_blocks WHERE 1=1`;
    const params: any[] = [];
    let paramIndex = 1;

    if (type) {
      query += ` AND type = $${paramIndex}`;
      params.push(type);
      paramIndex++;
    }
    if (isGlobal !== undefined) {
      query += ` AND is_global = $${paramIndex}`;
      params.push(isGlobal);
      paramIndex++;
    }

    query += ` ORDER BY name ASC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const result = await sql.query(query, params);
    return result.rows;
  },

  async updateContentBlock(id: number, data: {
    name?: string;
    content?: any;
    isGlobal?: boolean;
  }) {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.name !== undefined) {
      updates.push(`name = $${paramIndex}`);
      values.push(data.name);
      paramIndex++;
    }
    if (data.content !== undefined) {
      updates.push(`content = $${paramIndex}`);
      values.push(JSON.stringify(data.content));
      paramIndex++;
    }
    if (data.isGlobal !== undefined) {
      updates.push(`is_global = $${paramIndex}`);
      values.push(data.isGlobal);
      paramIndex++;
    }

    if (updates.length === 0) return null;

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const query = `
      UPDATE content_blocks 
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async deleteContentBlock(id: number) {
    await sql`DELETE FROM content_blocks WHERE id = ${id}`;
  },

  // Navigation Menus
  async createNavigationMenu(data: {
    name: string;
    location: string;
    items: any[];
  }) {
    const result = await sql`
      INSERT INTO navigation_menus (name, location, items)
      VALUES (${data.name}, ${data.location}, ${JSON.stringify(data.items)})
      RETURNING *
    `;
    return result.rows[0];
  },

  async getNavigationMenu(id: number) {
    const result = await sql`SELECT * FROM navigation_menus WHERE id = ${id}`;
    return result.rows[0] || null;
  },

  async getNavigationMenuByLocation(location: string) {
    const result = await sql`
      SELECT * FROM navigation_menus 
      WHERE location = ${location} AND is_active = true
      ORDER BY created_at DESC
      LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async getNavigationMenus() {
    const result = await sql`
      SELECT * FROM navigation_menus 
      ORDER BY name ASC
    `;
    return result.rows;
  },

  async updateNavigationMenu(id: number, data: {
    name?: string;
    items?: any[];
    isActive?: boolean;
  }) {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.name !== undefined) {
      updates.push(`name = $${paramIndex}`);
      values.push(data.name);
      paramIndex++;
    }
    if (data.items !== undefined) {
      updates.push(`items = $${paramIndex}`);
      values.push(JSON.stringify(data.items));
      paramIndex++;
    }
    if (data.isActive !== undefined) {
      updates.push(`is_active = $${paramIndex}`);
      values.push(data.isActive);
      paramIndex++;
    }

    if (updates.length === 0) return null;

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const query = `
      UPDATE navigation_menus 
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async deleteNavigationMenu(id: number) {
    await sql`DELETE FROM navigation_menus WHERE id = ${id}`;
  },

  // SEO Settings
  async createSEO(data: {
    pageId: number;
    metaTitle?: string;
    metaDescription?: string;
    metaKeywords?: string;
    ogImage?: string;
    canonicalUrl?: string;
  }) {
    const result = await sql`
      INSERT INTO seo_settings (
        page_id, meta_title, meta_description, meta_keywords, og_image, canonical_url
      ) VALUES (
        ${data.pageId}, ${data.metaTitle || null}, ${data.metaDescription || null},
        ${data.metaKeywords || null}, ${data.ogImage || null}, ${data.canonicalUrl || null}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getSEO(pageId: number) {
    const result = await sql`SELECT * FROM seo_settings WHERE page_id = ${pageId}`;
    return result.rows[0] || null;
  },

  async updateSEO(pageId: number, data: {
    metaTitle?: string;
    metaDescription?: string;
    metaKeywords?: string;
    ogImage?: string;
    canonicalUrl?: string;
  }) {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.metaTitle !== undefined) {
      updates.push(`meta_title = $${paramIndex}`);
      values.push(data.metaTitle);
      paramIndex++;
    }
    if (data.metaDescription !== undefined) {
      updates.push(`meta_description = $${paramIndex}`);
      values.push(data.metaDescription);
      paramIndex++;
    }
    if (data.metaKeywords !== undefined) {
      updates.push(`meta_keywords = $${paramIndex}`);
      values.push(data.metaKeywords);
      paramIndex++;
    }
    if (data.ogImage !== undefined) {
      updates.push(`og_image = $${paramIndex}`);
      values.push(data.ogImage);
      paramIndex++;
    }
    if (data.canonicalUrl !== undefined) {
      updates.push(`canonical_url = $${paramIndex}`);
      values.push(data.canonicalUrl);
      paramIndex++;
    }

    if (updates.length === 0) return null;

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(pageId);

    const query = `
      UPDATE seo_settings 
      SET ${updates.join(', ')}
      WHERE page_id = $${paramIndex}
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  // Categories
  async createCategory(data: {
    name: string;
    slug: string;
    description?: string;
    parentId?: number;
  }) {
    const result = await sql`
      INSERT INTO content_categories (name, slug, description, parent_id)
      VALUES (${data.name}, ${data.slug}, ${data.description || null}, ${data.parentId || null})
      RETURNING *
    `;
    return result.rows[0];
  },

  async getCategory(id: number) {
    const result = await sql`SELECT * FROM content_categories WHERE id = ${id}`;
    return result.rows[0] || null;
  },

  async getCategoryBySlug(slug: string) {
    const result = await sql`SELECT * FROM content_categories WHERE slug = ${slug}`;
    return result.rows[0] || null;
  },

  async getCategories(parentId?: number) {
    if (parentId === undefined) {
      const result = await sql`
        SELECT * FROM content_categories 
        ORDER BY name ASC
      `;
      return result.rows;
    } else {
      const result = await sql`
        SELECT * FROM content_categories 
        WHERE parent_id = ${parentId}
        ORDER BY name ASC
      `;
      return result.rows;
    }
  },

  async updateCategory(id: number, data: {
    name?: string;
    slug?: string;
    description?: string;
  }) {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.name !== undefined) {
      updates.push(`name = $${paramIndex}`);
      values.push(data.name);
      paramIndex++;
    }
    if (data.slug !== undefined) {
      updates.push(`slug = $${paramIndex}`);
      values.push(data.slug);
      paramIndex++;
    }
    if (data.description !== undefined) {
      updates.push(`description = $${paramIndex}`);
      values.push(data.description);
      paramIndex++;
    }

    if (updates.length === 0) return null;

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const query = `
      UPDATE content_categories 
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async deleteCategory(id: number) {
    await sql`DELETE FROM content_categories WHERE id = ${id}`;
  },

  // Page Templates
  async createTemplate(data: {
    name: string;
    description?: string;
    structure: any;
  }) {
    const result = await sql`
      INSERT INTO page_templates (name, description, structure)
      VALUES (${data.name}, ${data.description || null}, ${JSON.stringify(data.structure)})
      RETURNING *
    `;
    return result.rows[0];
  },

  async getTemplate(id: number) {
    const result = await sql`SELECT * FROM page_templates WHERE id = ${id}`;
    return result.rows[0] || null;
  },

  async getTemplates() {
    const result = await sql`
      SELECT * FROM page_templates 
      WHERE is_active = true
      ORDER BY name ASC
    `;
    return result.rows;
  },

  async updateTemplate(id: number, data: {
    name?: string;
    description?: string;
    structure?: any;
    isActive?: boolean;
  }) {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.name !== undefined) {
      updates.push(`name = $${paramIndex}`);
      values.push(data.name);
      paramIndex++;
    }
    if (data.description !== undefined) {
      updates.push(`description = $${paramIndex}`);
      values.push(data.description);
      paramIndex++;
    }
    if (data.structure !== undefined) {
      updates.push(`structure = $${paramIndex}`);
      values.push(JSON.stringify(data.structure));
      paramIndex++;
    }
    if (data.isActive !== undefined) {
      updates.push(`is_active = $${paramIndex}`);
      values.push(data.isActive);
      paramIndex++;
    }

    if (updates.length === 0) return null;

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const query = `
      UPDATE page_templates 
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await sql.query(query, values);
    return result.rows[0] || null;
  },

  async deleteTemplate(id: number) {
    await sql`UPDATE page_templates SET is_active = false WHERE id = ${id}`;
  },

  // Admin Settings
  async getAdminSettings() {
    const result = await sql`
      SELECT category, key, value, updated_at
      FROM admin_settings
      ORDER BY category, key
    `;
    
    // Transform flat rows into nested object structure
    const settings: any = {
      site: {},
      voting: { tierMultipliers: {} },
      drops: {},
      features: {},
      security: {}
    };

    for (const row of result.rows) {
      const { category, key, value } = row;
      
      // Handle nested tierMultipliers in voting
      if (category === 'voting' && key === 'tierMultipliers') {
        settings.voting.tierMultipliers = value;
      } else {
        settings[category][key] = value;
      }
    }

    return settings;
  },

  async getAdminSettingsByCategory(category: string) {
    const result = await sql`
      SELECT key, value FROM admin_settings 
      WHERE category = ${category}
    `;
    
    const settings: any = {};
    for (const row of result.rows) {
      settings[row.key] = row.value;
    }
    
    return settings;
  },

  async updateAdminSetting(category: string, key: string, value: any, updatedBy?: number) {
    const result = await sql`
      INSERT INTO admin_settings (category, key, value, updated_by, updated_at)
      VALUES (${category}, ${key}, ${value}, ${updatedBy || null}, CURRENT_TIMESTAMP)
      ON CONFLICT (category, key) 
      DO UPDATE SET 
        value = ${value},
        updated_by = ${updatedBy || null},
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;
    return result.rows[0];
  },

  async updateAdminSettings(settings: any, updatedBy?: number) {
    // Process each category and key
    const updates = [];
    
    for (const [category, categoryData] of Object.entries(settings)) {
      if (category === 'updatedAt') continue; // Skip metadata
      
      if (typeof categoryData === 'object' && categoryData !== null) {
        for (const [key, value] of Object.entries(categoryData)) {
          updates.push(
            sql`
              INSERT INTO admin_settings (category, key, value, updated_by, updated_at)
              VALUES (${category}, ${key}, ${value}, ${updatedBy || null}, CURRENT_TIMESTAMP)
              ON CONFLICT (category, key) 
              DO UPDATE SET 
                value = ${value},
                updated_by = ${updatedBy || null},
                updated_at = CURRENT_TIMESTAMP
            `
          );
        }
      }
    }

    // Execute all updates
    await Promise.all(updates);
    
    // Return updated settings
    return await this.getAdminSettings();
  },

  async initializeDefaultAdminSettings() {
    const defaultSettings = {
      site: {
        siteName: 'MIGISTUS',
        siteDescription: 'The ultimate group buying platform',
        siteTagline: 'Power in Numbers',
        maintenanceMode: false,
        registrationEnabled: true,
        contactEmail: 'contact@migistus.com',
        supportEmail: 'support@migistus.com',
        logo: '/images/logo.png',
        favicon: '/favicon.ico'
      },
      voting: {
        enabled: true,
        maxVotesPerUser: 10,
        votingCooldown: 24,
        tierMultipliers: {
          initiate: 1,
          guild: 2,
          migistus: 3
        },
        autoApproveThreshold: 100
      },
      drops: {
        enabled: true,
        maxActiveDrops: 5,
        defaultDuration: 24,
        pledgeTimeLimit: 2,
        minParticipants: 10,
        maxParticipants: 1000
      },
      features: {
        chatEnabled: true,
        marketingEnabled: true,
        analyticsEnabled: true,
        notificationsEnabled: true,
        emailNotifications: true,
        pushNotifications: false,
        wishlistEnabled: true,
        reviewsEnabled: true
      },
      security: {
        maxLoginAttempts: 5,
        sessionTimeout: 60,
        passwordMinLength: 8,
        twoFactorRequired: false,
        ipWhitelist: [],
        rateLimitPerMinute: 60
      }
    };

    await this.updateAdminSettings(defaultSettings);
    return defaultSettings;
  },

  // Wallet Management Functions
  async getUserWalletBalance(userId: number) {
    const result = await sql`SELECT wallet FROM users WHERE id = ${userId}`;
    return result.rows[0]?.wallet || 0;
  },

  async addWalletTransaction(data: {
    userId: number;
    amount: number;
    type: 'deposit' | 'withdrawal' | 'purchase' | 'refund' | 'transfer_in' | 'transfer_out' | 'admin_adjustment' | 'reward';
    description: string;
    relatedOrderId?: number;
    relatedUserId?: number;
    metadata?: any;
  }) {
    const client = createClient();
    await client.connect();

    try {
      await client.query('BEGIN');
      const balanceResult = await client.query(
        'SELECT wallet FROM users WHERE id = $1 FOR UPDATE',
        [data.userId]
      );
      const currentBalance = Number(balanceResult.rows[0]?.wallet || 0);
      const newBalance = currentBalance + Number(data.amount);
      if (newBalance < 0) {
        throw new Error('Insufficient funds');
      }

      await client.query(
        'UPDATE users SET wallet = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [newBalance, data.userId]
      );
      const result = await client.query(
        `INSERT INTO wallet_transactions (
          user_id, amount, transaction_type, description, balance_after,
          related_order_id, related_user_id, metadata
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *`,
        [
          data.userId,
          data.amount,
          data.type,
          data.description,
          newBalance,
          data.relatedOrderId || null,
          data.relatedUserId || null,
          JSON.stringify(data.metadata || {}),
        ]
      );

      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async creditWalletFromStripe(data: {
    userId: number;
    amount: number;
    paymentIntentId: string;
    metadata?: any;
  }) {
    const client = createClient();
    await client.connect();

    try {
      await client.query('BEGIN');
      const event = await client.query(
        `INSERT INTO stripe_events (id, type)
         VALUES ($1, 'payment_intent.succeeded')
         ON CONFLICT (id) DO NOTHING
         RETURNING id`,
        [data.paymentIntentId]
      );
      if (event.rows.length === 0) {
        await client.query('COMMIT');
        return null;
      }

      const balanceResult = await client.query(
        'SELECT wallet FROM users WHERE id = $1 FOR UPDATE',
        [data.userId]
      );
      if (balanceResult.rows.length === 0) {
        throw new Error('User not found for Stripe payment');
      }

      const newBalance = Number(balanceResult.rows[0].wallet || 0) + data.amount;
      await client.query(
        'UPDATE users SET wallet = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [newBalance, data.userId]
      );
      const transaction = await client.query(
        `INSERT INTO wallet_transactions (
          user_id, amount, transaction_type, description, balance_after,
          metadata, external_reference
        ) VALUES ($1, $2, 'deposit', $3, $4, $5, $6)
        RETURNING *`,
        [
          data.userId,
          data.amount,
          `Stripe payment - ${data.paymentIntentId}`,
          newBalance,
          JSON.stringify(data.metadata || {}),
          data.paymentIntentId,
        ]
      );

      await client.query('COMMIT');
      return transaction.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async recordStripeEvent(eventId: string, type: string): Promise<boolean> {
    const result = await sql`
      INSERT INTO stripe_events (id, type)
      VALUES (${eventId}, ${type})
      ON CONFLICT (id) DO NOTHING
      RETURNING id
    `;
    return result.rows.length > 0;
  },

  async releaseStripeEvent(eventId: string) {
    await sql`DELETE FROM stripe_events WHERE id = ${eventId}`;
  },

  async refundWalletFromStripe(data: {
    paymentIntentId: string;
    refundId: string;
    amount: number;
    metadata?: any;
  }) {
    const client = createClient();
    await client.connect();

    try {
      await client.query('BEGIN');
      const deposit = await client.query(
        `SELECT user_id
         FROM wallet_transactions
         WHERE external_reference = $1
         LIMIT 1`,
        [data.paymentIntentId]
      );
      if (deposit.rows.length === 0) {
        await client.query('COMMIT');
        return null;
      }

      const userId = Number(deposit.rows[0].user_id);
      const balance = await client.query(
        'SELECT wallet FROM users WHERE id = $1 FOR UPDATE',
        [userId]
      );
      const existing = await client.query(
        'SELECT id FROM wallet_transactions WHERE external_reference = $1 LIMIT 1',
        [`refund:${data.refundId}`]
      );
      if (existing.rows.length > 0) {
        await client.query('COMMIT');
        return null;
      }

      const newBalance = Number(balance.rows[0]?.wallet || 0) - data.amount;
      if (newBalance < 0) {
        throw new Error('Wallet balance is insufficient for Stripe refund reversal');
      }

      await client.query(
        'UPDATE users SET wallet = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [newBalance, userId]
      );
      const transaction = await client.query(
        `INSERT INTO wallet_transactions (
          user_id, amount, transaction_type, description, balance_after,
          metadata, external_reference
        ) VALUES ($1, $2, 'refund', $3, $4, $5, $6)
        RETURNING *`,
        [
          userId,
          -data.amount,
          `Stripe refund - ${data.refundId}`,
          newBalance,
          JSON.stringify(data.metadata || {}),
          `refund:${data.refundId}`,
        ]
      );
      await client.query('COMMIT');
      return transaction.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async claimQueuedEmail(emailId: number) {
    const result = await sql`
      UPDATE email_queue
      SET status = 'sending', last_attempt_at = CURRENT_TIMESTAMP
      WHERE id = ${emailId}
        AND status = 'pending'
      RETURNING *
    `;
    return result.rows[0] || null;
  },

  async getWalletTransactions(userId: number, limit: number = 50, offset: number = 0) {
    const result = await sql`
      SELECT 
        wt.*,
        ru.username as related_username
      FROM wallet_transactions wt
      LEFT JOIN users ru ON wt.related_user_id = ru.id
      WHERE wt.user_id = ${userId}
      ORDER BY wt.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    return result.rows;
  },

  async transferFunds(fromUserId: number, toUserId: number, amount: number, description: string) {
    const client = createClient();
    await client.connect();

    try {
      await client.query('BEGIN');
      const firstId = Math.min(fromUserId, toUserId);
      const secondId = Math.max(fromUserId, toUserId);
      const users = await client.query(
        'SELECT id, wallet FROM users WHERE id IN ($1, $2) ORDER BY id FOR UPDATE',
        [firstId, secondId]
      );
      const sender = users.rows.find((row) => Number(row.id) === fromUserId);
      const recipient = users.rows.find((row) => Number(row.id) === toUserId);
      if (!sender || !recipient) throw new Error('User not found');

      const transferAmount = Math.abs(Number(amount));
      const senderBalance = Number(sender.wallet || 0);
      if (senderBalance < transferAmount) throw new Error('Insufficient funds');

      const senderBalanceAfter = senderBalance - transferAmount;
      const recipientBalanceAfter = Number(recipient.wallet || 0) + transferAmount;
      await client.query(
        'UPDATE users SET wallet = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [senderBalanceAfter, fromUserId]
      );
      await client.query(
        'UPDATE users SET wallet = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [recipientBalanceAfter, toUserId]
      );
      await client.query(
        `INSERT INTO wallet_transactions (
          user_id, amount, transaction_type, description, balance_after, related_user_id
        ) VALUES ($1, $2, 'transfer_out', $3, $4, $5)`,
        [fromUserId, -transferAmount, `Transfer to user #${toUserId}: ${description}`, senderBalanceAfter, toUserId]
      );
      await client.query(
        `INSERT INTO wallet_transactions (
          user_id, amount, transaction_type, description, balance_after, related_user_id
        ) VALUES ($1, $2, 'transfer_in', $3, $4, $5)`,
        [toUserId, transferAmount, `Transfer from user #${fromUserId}: ${description}`, recipientBalanceAfter, fromUserId]
      );

      await client.query('COMMIT');
      return { success: true };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async adjustWalletBalance(userId: number, amount: number, description: string, adminId?: number) {
    return await this.addWalletTransaction({
      userId,
      amount,
      type: 'admin_adjustment',
      description: description || `Admin adjustment${adminId ? ` by admin #${adminId}` : ''}`,
      metadata: { adminId }
    });
  },

  // Community Polls Management
  async createCommunityPoll(data: {
    title: string;
    description: string;
    category?: string;
    options?: any[];
    createdBy?: number;
  }) {
    const result = await sql`
      INSERT INTO community_polls (title, description, category, status, created_by, vote_count)
      VALUES (
        ${data.title},
        ${data.description},
        ${data.category || 'general'},
        'pending',
        ${data.createdBy || null},
        0
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getCommunityPolls(status?: string) {
    if (status) {
      const result = await sql`
        SELECT * FROM community_polls
        WHERE status = ${status}
        ORDER BY created_at DESC
      `;
      return result.rows;
    }
    
    const result = await sql`
      SELECT * FROM community_polls
      ORDER BY created_at DESC
    `;
    return result.rows;
  },

  async getCommunityPoll(pollId: number) {
    const result = await sql`
      SELECT * FROM community_polls
      WHERE id = ${pollId}
      LIMIT 1
    `;
    return result.rows[0] || null;
  },

  async updateCommunityPoll(pollId: number, updates: {
    status?: string;
    title?: string;
    description?: string;
    category?: string;
    endDate?: Date;
  }) {
    const fields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (updates.status !== undefined) {
      fields.push(`status = $${paramIndex++}`);
      values.push(updates.status);
    }
    if (updates.title !== undefined) {
      fields.push(`title = $${paramIndex++}`);
      values.push(updates.title);
    }
    if (updates.description !== undefined) {
      fields.push(`description = $${paramIndex++}`);
      values.push(updates.description);
    }
    if (updates.category !== undefined) {
      fields.push(`category = $${paramIndex++}`);
      values.push(updates.category);
    }
    if (updates.endDate !== undefined) {
      fields.push(`end_date = $${paramIndex++}`);
      values.push(updates.endDate);
    }

    if (fields.length === 0) {
      return await this.getCommunityPoll(pollId);
    }

    fields.push(`updated_at = NOW()`);
    values.push(pollId);

    const result = await sql.query(
      `UPDATE community_polls SET ${fields.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      values
    );
    return result.rows[0];
  },

  async deleteCommunityPoll(pollId: number) {
    await sql`
      DELETE FROM community_polls
      WHERE id = ${pollId}
    `;
    return { success: true };
  },

  async incrementPollVoteCount(pollId: number) {
    const result = await sql`
      UPDATE community_polls
      SET vote_count = vote_count + 1
      WHERE id = ${pollId}
      RETURNING *
    `;
    return result.rows[0];
  },

  async getCommunityPollStats() {
    const result = await sql`
      SELECT 
        COUNT(*) FILTER (WHERE status = 'active') as active_polls,
        COUNT(*) FILTER (WHERE status = 'pending') as pending_approval,
        COUNT(*) FILTER (WHERE status = 'ended') as ended_polls,
        COALESCE(SUM(vote_count), 0) as total_votes
      FROM community_polls
    `;
    
    const stats = result.rows[0];
    return {
      activePolls: parseInt(stats.active_polls) || 0,
      totalVotes: parseInt(stats.total_votes) || 0,
      pendingApproval: parseInt(stats.pending_approval) || 0,
      endedPolls: parseInt(stats.ended_polls) || 0
    };
  },

  // Product Orders
  async getProductOrders(filters?: { productId?: number; userId?: number }) {
    let query;
    
    if (filters?.productId && filters?.userId) {
      query = sql`
        SELECT * FROM product_orders
        WHERE product_id = ${filters.productId} 
          AND user_id = ${filters.userId}
          AND status != 'cancelled'
        ORDER BY order_date DESC
      `;
    } else if (filters?.productId) {
      query = sql`
        SELECT * FROM product_orders
        WHERE product_id = ${filters.productId}
        ORDER BY order_date DESC
      `;
    } else if (filters?.userId) {
      query = sql`
        SELECT * FROM product_orders
        WHERE user_id = ${filters.userId}
        ORDER BY order_date DESC
      `;
    } else {
      query = sql`
        SELECT * FROM product_orders
        ORDER BY order_date DESC
      `;
    }
    
    const result = await query;
    return result.rows;
  },

  async getProductOrderById(orderId: string) {
    const result = await sql`
      SELECT * FROM product_orders
      WHERE id = ${orderId}
    `;
    return result.rows[0] || null;
  },

  async createProductOrder(data: {
    productId: number;
    userId: number;
    username: string;
    quantity: number;
  }) {
    const orderId = `order_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const result = await sql`
      INSERT INTO product_orders (
        id, product_id, user_id, username, quantity, order_date, status
      )
      VALUES (
        ${orderId}, ${data.productId}, ${data.userId}, ${data.username}, 
        ${data.quantity}, NOW(), 'pending'
      )
      RETURNING *
    `;
    
    return result.rows[0];
  },

  async updateProductOrderStatus(orderId: string, status: string) {
    if (status === 'cancelled') {
      const locked = await sql`
        SELECT cancellation_locked
        FROM product_orders
        WHERE id = ${orderId}
        LIMIT 1
      `;
      if (locked.rows[0]?.cancellation_locked) {
        throw new Error('This order is locked because the guild launch is complete. Request a staff-reviewed refund instead.');
      }
    }
    const result = await sql`
      UPDATE product_orders
      SET status = ${status}
      WHERE id = ${orderId}
      RETURNING *
    `;
    return result.rows[0];
  },

  // Product Lifecycle Configuration
  async getProductLifecycleConfig() {
    const result = await sql`
      SELECT * FROM product_lifecycle_config
      ORDER BY last_updated DESC
      LIMIT 1
    `;
    
    if (result.rows[0]) {
      return result.rows[0];
    }
    
    // Return default config if none exists
    return {
      voting_to_coming_soon_threshold: 50,
      coming_soon_duration: 7,
      community_drops_duration: 7,
      auto_promotion_enabled: true
    };
  },

  async updateProductLifecycleConfig(data: {
    votingToComingSoonThreshold: number;
    comingSoonDuration: number;
    communityDropsDuration: number;
    autoPromotionEnabled: boolean;
    updatedBy?: string;
  }) {
    const result = await sql`
      INSERT INTO product_lifecycle_config (
        voting_to_coming_soon_threshold,
        coming_soon_duration,
        community_drops_duration,
        auto_promotion_enabled,
        last_updated,
        updated_by
      )
      VALUES (
        ${data.votingToComingSoonThreshold},
        ${data.comingSoonDuration},
        ${data.communityDropsDuration},
        ${data.autoPromotionEnabled},
        NOW(),
        ${data.updatedBy || 'admin'}
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async getProductsForLifecycleProcessing() {
    const result = await sql`
      SELECT id, name, votes, stage, stage_entered_at, promoted_at, completed_at
      FROM products
      WHERE stage IN ('voting', 'coming-soon', 'community-drops')
      ORDER BY id
    `;
    return result.rows;
  },

  async updateProductStage(productId: number, stage: string, promotedAt?: string) {
    const client = createClient();
    await client.connect();

    try {
      await client.query('BEGIN');
      const current = await client.query(
        'SELECT stage FROM products WHERE id = $1 FOR UPDATE',
        [productId]
      );
      if (current.rows.length === 0) {
        await client.query('ROLLBACK');
        return null;
      }

      const fromStage = String(current.rows[0].stage || 'voting');
      const result = await client.query(
        `UPDATE products
         SET stage = $1,
             stage_entered_at = CURRENT_TIMESTAMP,
             promoted_at = $2,
             completed_at = CASE
               WHEN $1 = 'recently-completed' THEN CURRENT_TIMESTAMP
               ELSE completed_at
             END
         WHERE id = $3
         RETURNING *`,
        [stage, promotedAt || new Date().toISOString(), productId]
      );
      await client.query(
        `INSERT INTO product_stage_history (
          product_id, from_stage, to_stage, reason, actor
        ) VALUES ($1, $2, $3, $4, $5)`,
        [productId, fromStage, stage, 'Lifecycle processor transition', 'system:lifecycle']
      );
      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      await client.end();
    }
  },

  async getProductStageHistory(productId: number) {
    const result = await sql`
      SELECT id, product_id, from_stage, to_stage, reason, actor, created_at
      FROM product_stage_history
      WHERE product_id = ${productId}
      ORDER BY created_at DESC
    `;
    return result.rows;
  },

  async getProductStageStats() {
    const result = await sql`
      SELECT 
        stage,
        COUNT(*) as count
      FROM products
      GROUP BY stage
    `;
    
    const stats: any = {
      voting: 0,
      'coming-soon': 0,
      'community-drops': 0,
      'recently-completed': 0
    };
    
    for (const row of result.rows) {
      const stage = row.stage || 'voting';
      stats[stage] = parseInt(row.count);
    }
    
    return stats;
  },

  // Moderation System
  async getModerationSettings() {
    const result = await sql`
      SELECT * FROM moderation_settings
      ORDER BY updated_at DESC
      LIMIT 1
    `;
    
    if (result.rows[0]) {
      return {
        profanityList: result.rows[0].profanity_list || [],
        filterSettings: result.rows[0].filter_settings || {}
      };
    }
    
    return {
      profanityList: [],
      filterSettings: {}
    };
  },

  async updateModerationSettings(data: {
    profanityList: string[];
    filterSettings: any;
  }) {
    const result = await sql`
      INSERT INTO moderation_settings (profanity_list, filter_settings, updated_at)
      VALUES (${JSON.stringify(data.profanityList)}, ${JSON.stringify(data.filterSettings)}, NOW())
      RETURNING *
    `;
    return result.rows[0];
  },

  async getModerationLogs(limit: number = 100) {
    const result = await sql`
      SELECT * FROM moderation_logs
      ORDER BY timestamp DESC
      LIMIT ${limit}
    `;
    return result.rows;
  },

  async createModerationLog(data: {
    type: string;
    action: string;
    reportId?: number;
    moderatorId: number;
    reportedUserId?: number;
  }) {
    const result = await sql`
      INSERT INTO moderation_logs (
        type, action, report_id, moderator_id, reported_user_id, timestamp
      )
      VALUES (
        ${data.type}, ${data.action}, ${data.reportId || null},
        ${data.moderatorId}, ${data.reportedUserId || null}, NOW()
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  // Maintenance Status
  async getMaintenanceStatus() {
    const result = await sql`
      SELECT maintenance_mode FROM site_settings
      ORDER BY updated_at DESC
      LIMIT 1
    `;
    return result.rows[0]?.maintenance_mode || false;
  },

  async setMaintenanceMode(enabled: boolean) {
    const result = await sql`
      INSERT INTO site_settings (maintenance_mode, updated_at)
      VALUES (${enabled}, NOW())
      RETURNING *
    `;
    return result.rows[0];
  },

  // Email Campaigns
  async getEmailCampaigns() {
    const result = await sql`
      SELECT * FROM email_campaigns
      ORDER BY created_at DESC
    `;
    return result.rows;
  },

  async getEmailCampaign(id: number) {
    const result = await sql`
      SELECT * FROM email_campaigns
      WHERE id = ${id}
    `;
    return result.rows[0];
  },

  async createEmailCampaign(data: {
    name: string;
    subject: string;
    content: string;
    targetTier?: string;
    scheduledFor?: string;
    status: string;
    senderId?: number;
    channel?: string;
    targetAudience?: Record<string, unknown>;
    requestKey?: string;
    targetedCount?: number;
  }) {
    const result = await sql`
      INSERT INTO email_campaigns (
        name, subject, content, target_tier, scheduled_for, status,
        sender_id, channel, target_audience, request_key, targeted_count, created_at
      )
      VALUES (
        ${data.name}, ${data.subject}, ${data.content}, ${data.targetTier || null},
        ${data.scheduledFor || null}, ${data.status}, ${data.senderId || null},
        ${data.channel || 'email'}, ${JSON.stringify(data.targetAudience || {})},
        ${data.requestKey || null}, ${data.targetedCount || 0}, NOW()
      )
      RETURNING *
    `;
    return result.rows[0];
  },

  async updateEmailCampaign(id: number, updates: {
    name?: string;
    subject?: string;
    content?: string;
    targetTier?: string;
    scheduledFor?: string;
    status?: string;
    sentAt?: string;
    inboxCount?: number;
    emailCount?: number;
    failedCount?: number;
  }) {
    const result = await sql`
      UPDATE email_campaigns
      SET 
        name = COALESCE(${updates.name || null}, name),
        subject = COALESCE(${updates.subject || null}, subject),
        content = COALESCE(${updates.content || null}, content),
        target_tier = COALESCE(${updates.targetTier || null}, target_tier),
        scheduled_for = COALESCE(${updates.scheduledFor || null}, scheduled_for),
        status = COALESCE(${updates.status || null}, status),
        sent_at = COALESCE(${updates.sentAt || null}, sent_at),
        inbox_count = COALESCE(${updates.inboxCount ?? null}, inbox_count),
        email_count = COALESCE(${updates.emailCount ?? null}, email_count),
        failed_count = COALESCE(${updates.failedCount ?? null}, failed_count),
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;
    return result.rows[0];
  },

  async getCampaignByRequestKey(requestKey: string) {
    const result = await sql`
      SELECT * FROM email_campaigns WHERE request_key = ${requestKey} LIMIT 1
    `;
    return result.rows[0] || null;
  },

  // Password Reset Tokens
  async createPasswordResetToken(email: string, token: string, expiresAt: Date) {
    await sql`
      DELETE FROM password_reset_tokens
      WHERE email = ${email.toLowerCase()}
    `;
    const result = await sql`
      INSERT INTO password_reset_tokens (email, token, expires_at, created_at)
      VALUES (${email.toLowerCase()}, ${token}, ${expiresAt.toISOString()}, NOW())
      RETURNING *
    `;
    return result.rows[0];
  },

  async getPasswordResetToken(token: string) {
    const result = await sql`
      SELECT * FROM password_reset_tokens
      WHERE token = ${token} AND expires_at > NOW() AND used = false
    `;
    return result.rows[0];
  },

  async markPasswordResetTokenUsed(token: string) {
    const result = await sql`
      UPDATE password_reset_tokens
      SET used = true
      WHERE token = ${token}
      RETURNING *
    `;
    return result.rows[0];
  },

  async cleanupExpiredResetTokens() {
    await sql`
      DELETE FROM password_reset_tokens
      WHERE expires_at < NOW() OR used = true
    `;
  },

  // Product Chat Messages
  async getChatMessages(productId: number, limit: number = 100, offset: number = 0) {
    const result = await sql`
      SELECT * FROM product_chat_messages
      WHERE product_id = ${productId}
      ORDER BY created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;
    return result.rows.reverse(); // Return in chronological order
  },

  async createChatMessage(data: {
    productId: number;
    senderId: number;
    senderName: string;
    message: string;
    filtered: boolean;
  }) {
    const result = await sql`
      INSERT INTO product_chat_messages (product_id, sender_id, sender_name, message, filtered, created_at)
      VALUES (${data.productId}, ${data.senderId}, ${data.senderName}, ${data.message}, ${data.filtered}, NOW())
      RETURNING *
    `;
    return result.rows[0];
  },

  async deleteChatMessage(id: number) {
    await sql`
      DELETE FROM product_chat_messages
      WHERE id = ${id}
    `;
  },

  async clearProductChat(productId: number) {
    await sql`
      DELETE FROM product_chat_messages
      WHERE product_id = ${productId}
    `;
  }
};

// Helper to check if we're in production
export const isProduction = () => {
  return process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production';
};

// Helper to initialize database tables (run this once)
export async function initializeDatabase() {
  // This will be run via a setup script or API endpoint
  // The actual schema should be created in Vercel Postgres dashboard
  console.log('Database should be initialized via Vercel Postgres dashboard');
  console.log('Run the schema.sql file in your Vercel Postgres database');
}

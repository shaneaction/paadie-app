import { z } from 'zod';
import { 
  insertPoolSchema, 
  insertPaymentSchema,
  insertPoolMemberSchema,
  insertWaitlistSchema,
  pools,
  poolMembers,
  payments,
  userReliability,
  waitlist
} from './schema';
import { users } from './models/auth';

// ============================================
// SHARED ERROR SCHEMAS
// ============================================
export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
  forbidden: z.object({
    message: z.string()
  })
};

// ============================================
// API CONTRACT
// ============================================
export const api = {
  pools: {
    list: {
      method: 'GET' as const,
      path: '/api/pools' as const,
      input: z.object({
        status: z.enum(['pending', 'active', 'completed']).optional(),
        isDefault: z.string().optional(), // 'true' or 'false'
      }).optional(),
      responses: {
        200: z.array(z.custom<typeof pools.$inferSelect>()),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/pools/:id' as const,
      responses: {
        200: z.any(), // Returning complex joined object PoolDetailsResponse
        404: errorSchemas.notFound,
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/pools' as const,
      input: insertPoolSchema,
      responses: {
        201: z.custom<typeof pools.$inferSelect>(),
        400: errorSchemas.validation,
        403: errorSchemas.forbidden,
      },
    },
    join: {
      method: 'POST' as const,
      path: '/api/pools/:id/join' as const,
      responses: {
        200: z.custom<typeof poolMembers.$inferSelect>(),
        400: errorSchemas.validation,
        403: errorSchemas.forbidden,
        404: errorSchemas.notFound,
      }
    }
  },
  waitlist: {
    join: {
      method: 'POST' as const,
      path: '/api/waitlist' as const,
      input: z.object({
        email: z.string().email(),
        name: z.string().optional(),
        referredBy: z.string().optional(),
      }),
      responses: {
        201: z.object({
          message: z.string(),
          position: z.number(),
          referralCode: z.string(),
        }),
        400: errorSchemas.validation,
        409: z.object({ message: z.string() }),
      },
    },
    position: {
      method: 'GET' as const,
      path: '/api/waitlist/:email' as const,
      responses: {
        200: z.object({
          position: z.number(),
          referralCode: z.string().nullable(),
          createdAt: z.string().nullable(),
        }),
        404: errorSchemas.notFound,
      },
    },
  },
  user: {
    dashboard: {
      method: 'GET' as const,
      path: '/api/user/dashboard' as const,
      responses: {
        200: z.any(), // UserDashboardResponse
        401: errorSchemas.forbidden
      }
    }
  }
};

// ============================================
// REQUIRED: buildUrl helper
// ============================================
export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type CreatePoolRequest, type JoinPoolRequest } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import type { PoolDetailsResponse, UserDashboardResponse, Pool } from "@shared/schema";

// Helper for generic API errors
function handleApiError(error: unknown) {
  if (error instanceof Error) return error.message;
  return "An unexpected error occurred";
}

// === QUERIES ===

// GET /api/pools
export function usePools(status?: 'pending' | 'active' | 'completed', isDefault?: boolean) {
  return useQuery({
    queryKey: [api.pools.list.path, { status, isDefault }],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (status) params.status = status;
      if (isDefault !== undefined) params.isDefault = String(isDefault);
      
      const url = buildUrl(api.pools.list.path);
      const queryString = new URLSearchParams(params).toString();
      const fullUrl = queryString ? `${url}?${queryString}` : url;

      const res = await fetch(fullUrl, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch pools");
      return api.pools.list.responses[200].parse(await res.json());
    },
  });
}

// GET /api/pools/:id
export function usePool(id: number) {
  return useQuery({
    queryKey: [api.pools.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.pools.get.path, { id });
      const res = await fetch(url, { credentials: "include" });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch pool details");
      
      // We manually cast here because Zod schema in routes might be strict on exact shape
      // while backend returns a complex joined object.
      // In a real scenario, we'd update shared/routes.ts to have the full schema.
      return (await res.json()) as PoolDetailsResponse; 
    },
    enabled: !!id,
  });
}

// GET /api/user/dashboard
export function useUserDashboard() {
  return useQuery({
    queryKey: [api.user.dashboard.path],
    queryFn: async () => {
      const res = await fetch(api.user.dashboard.path, { credentials: "include" });
      if (res.status === 401) throw new Error("Unauthorized");
      if (!res.ok) throw new Error("Failed to fetch dashboard");
      return (await res.json()) as UserDashboardResponse;
    },
  });
}

// === MUTATIONS ===

// POST /api/pools
export function useCreatePool() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: CreatePoolRequest) => {
      const res = await fetch(api.pools.create.path, {
        method: api.pools.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });

      if (!res.ok) {
        if (res.status === 403) throw new Error("You are not eligible to create pools yet.");
        if (res.status === 400) {
          const error = api.pools.create.responses[400].parse(await res.json());
          throw new Error(error.message);
        }
        throw new Error("Failed to create pool");
      }
      return api.pools.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.pools.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.user.dashboard.path] });
      toast({
        title: "Pool Created",
        description: "Your new savings pool is ready for members.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: handleApiError(error),
        variant: "destructive",
      });
    },
  });
}

// POST /api/pools/:id/join
export function useJoinPool() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ poolId }: JoinPoolRequest) => {
      const url = buildUrl(api.pools.join.path, { id: poolId });
      const res = await fetch(url, {
        method: api.pools.join.method,
        credentials: "include",
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        if (res.status === 403) throw new Error(errorData.message || "You cannot join this pool.");
        if (res.status === 400) throw new Error(errorData.message || "Invalid join request.");
        if (res.status === 404) throw new Error("Pool not found.");
        throw new Error("Failed to join pool");
      }
      return api.pools.join.responses[200].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.pools.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.user.dashboard.path] });
      queryClient.invalidateQueries({ queryKey: [api.pools.get.path] });
      toast({
        title: "Joined Pool!",
        description: "You have successfully joined the savings pool.",
      });
    },
    onError: (error) => {
      toast({
        title: "Join Failed",
        description: handleApiError(error),
        variant: "destructive",
      });
    },
  });
}

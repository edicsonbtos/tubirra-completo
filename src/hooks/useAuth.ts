import { trpc } from "@/providers/trpc";
import { useCallback, useMemo } from "react";

export type UserRole = "super_admin" | "cashier" | "bartender";

export type AuthUser = {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  businessId: number;
  businessName: string;
  isActive: boolean;
};

export function useAuth() {
  const utils = trpc.useUtils();

  const {
    data: user,
    isLoading,
    refetch,
  } = trpc.auth.me.useQuery(undefined, {
    staleTime: 1000 * 60 * 5,
    retry: false,
  });

  const loginMutation = trpc.auth.login.useMutation({
    onSuccess: (data) => {
      localStorage.setItem("tubirra_token", data.token);
      utils.invalidate();
    },
  });

  const logout = useCallback(() => {
    localStorage.removeItem("tubirra_token");
    utils.invalidate();
    window.location.href = "/login";
  }, [utils]);

  return useMemo(() => {
    const authUser = user
      ? ({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role as UserRole,
          businessId: user.businessId,
          businessName: user.businessName || "",
          isActive: user.isActive,
        } as AuthUser)
      : null;

    return {
      user: authUser,
      isAuthenticated: !!authUser,
      isLoading: isLoading,
      isAdmin: authUser?.role === "super_admin",
      isCashier: authUser?.role === "cashier",
      isBartender: authUser?.role === "bartender",
      hasMultipleRoles: authUser?.role === "super_admin",
      login: loginMutation.mutate,
      loginLoading: loginMutation.isPending,
      loginError: loginMutation.error?.message || null,
      logout,
      refresh: refetch,
    };
  }, [
    user,
    isLoading,
    loginMutation.isPending,
    loginMutation.error,
    loginMutation.mutate,
    logout,
    refetch,
  ]);
}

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

  // The server sets an httpOnly cookie on successful login, so the client
  // only needs to refetch the session; it never stores the token locally.
  const loginMutation = trpc.auth.login.useMutation({
    onSuccess: () => {
      utils.invalidate();
    },
  });

  // Clear the cookie server-side (the httpOnly cookie cannot be removed from
  // the client), then reset state and go to login.
  const logoutMutation = trpc.auth.logout.useMutation();

  const logout = useCallback(() => {
    logoutMutation.mutate(undefined, {
      onSuccess: () => {
        utils.invalidate();
        window.location.href = "/login";
      },
      onError: () => {
        utils.invalidate();
        window.location.href = "/login";
      },
    });
  }, [utils, logoutMutation]);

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

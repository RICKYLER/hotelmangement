import type { AuthUser, Permission } from "@/lib/types";


export function hasPermission(user: AuthUser | null, permission: Permission) {
  return Boolean(user?.permissions?.includes(permission));
}


export function hasAnyPermission(user: AuthUser | null, permissions: Permission[]) {
  return permissions.some((permission) => hasPermission(user, permission));
}

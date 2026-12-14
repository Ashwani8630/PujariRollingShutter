export type AdminUserRole = "owner" | "admin" | "user";

export interface PublicAdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminUserRole;
  twoFactorEnabled: boolean;
  isEnvControlled?: boolean;
  createdAt: string;
  updatedAt?: string;
}

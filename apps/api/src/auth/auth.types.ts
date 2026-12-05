import { StaffRole } from "@prisma/client";

export interface AuthenticatedStaff {
  id: string;
  email: string;
  displayName: string;
  role: StaffRole;
}

export interface StaffSessionContext {
  id: string;
  csrfTokenHash: string;
}

export interface AuthenticatedRequest {
  headers: Record<string, string | string[] | undefined>;
  method: string;
  staff?: AuthenticatedStaff;
  staffSession?: StaffSessionContext;
}

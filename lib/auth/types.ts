export type PlatformRole = "parent" | "student" | "teacher";

export type AccountStatus = "active" | "pending" | "suspended";

export type PlatformAccount = {
  role: PlatformRole;
  id: string;
  name: string;
  status: AccountStatus;
  email: string | null;
  alias: string | null;
};

export type Child = {
  id: string;
  full_name: string;
  status: string;
  points: number;
  level_id: string | null;
  level_name: string | null;
  linked_at: string | null;
  last_active_at: string | null;
  login_alias: string | null;
  has_login: boolean;
};

export type ChildLevelOption = {
  id: string;
  name: string;
  stage: string;
};

export type AuthResult =
  | { ok: true; needsConfirmation?: boolean }
  | { ok: false; code?: string; message: string };

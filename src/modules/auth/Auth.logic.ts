import { ErpSettingsState, PaidServiceStatus, UserAccount } from "@/types/erp.types";

export type AuthMode = "login" | "signup";

export interface LoginPayload {
  email: string;
  password: string;
}

export interface SignUpPayload {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
  confirmPassword: string;
  roleId?: string;
}

export interface AuthResult {
  ok: boolean;
  error?: string;
  nextSettings?: ErpSettingsState;
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Empty" | "Weak" | "Fair" | "Good" | "Strong";
}

export interface TrialEntry {
  email: string;
  startedAt: number;
  expiresAt: number;
  userId: string;
}

export const TECH_PUBLISHER_NAME = "PrimeTech";
export const TRIAL_DURATION_DAYS = 3;
export const TRIAL_DURATION_MS = TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000;
const TRIAL_REGISTRY_KEY = "sbt_erp_trial_registry_v1";

const BLOCKED_TEMP_DOMAINS = new Set<string>([
  "mailinator.com",
  "tempmail.com",
  "temp-mail.org",
  "guerrillamail.com",
  "guerrillamail.net",
  "guerrillamail.org",
  "10minutemail.com",
  "yopmail.com",
  "trashmail.com",
  "getnada.com",
  "sharklasers.com",
  "fakeinbox.com",
  "dispostable.com",
  "maildrop.cc",
  "mohmal.com",
  "burnermail.io",
  "tempail.com",
  "emailondeck.com",
]);

export function normalizeEmail(value: string | undefined | null): string {
  return (value ?? "").trim().toLowerCase();
}

export function validateRealBusinessEmail(
  rawEmail: string
): { valid: boolean; normalized: string; reason?: string } {
  const email = normalizeEmail(rawEmail);

  if (!email) {
    return { valid: false, normalized: "", reason: "Email address is required." };
  }

  if (email.includes("+")) {
    return {
      valid: false,
      normalized: email,
      reason: "Email aliases ('+') are not allowed. Use your direct email address.",
    };
  }

  const parts = email.split("@");
  if (parts.length !== 2) {
    return { valid: false, normalized: email, reason: "Enter a valid email address." };
  }

  const [localPart, domain] = parts;

  if (!localPart || localPart.length < 3) {
    return {
      valid: false,
      normalized: email,
      reason: "Email username must be at least 3 characters.",
    };
  }

  if (/^(fake|test|temp|dummy|spam|noreply|asdf|qwerty|abc|xyz)\d*$/i.test(localPart)) {
    return {
      valid: false,
      normalized: email,
      reason: "Temporary or test email addresses are not permitted.",
    };
  }

  if (!/^[a-z0-9._-]+$/.test(localPart)) {
    return {
      valid: false,
      normalized: email,
      reason: "Email contains invalid characters.",
    };
  }

  if (!domain || !domain.includes(".")) {
    return { valid: false, normalized: email, reason: "Enter a valid email domain." };
  }

  const domainParts = domain.split(".");
  const tld = domainParts[domainParts.length - 1] ?? "";
  if (tld.length < 2 || !/^[a-z]+$/.test(tld)) {
    return { valid: false, normalized: email, reason: "Invalid email domain extension." };
  }

  if (BLOCKED_TEMP_DOMAINS.has(domain)) {
    return {
      valid: false,
      normalized: email,
      reason: "Disposable/fake email providers are blocked. Use a genuine email.",
    };
  }

  return { valid: true, normalized: email };
}

export function loadTrialRegistry(): Record<string, TrialEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(TRIAL_REGISTRY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveTrialRegistry(registry: Record<string, TrialEntry>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TRIAL_REGISTRY_KEY, JSON.stringify(registry));
  } catch {
    // ignore storage quota errors
  }
}

export function getTrialEntryForEmail(email: string): TrialEntry | null {
  const normalized = normalizeEmail(email);
  if (!normalized) return null;
  const registry = loadTrialRegistry();
  return registry[normalized] ?? null;
}

export function getRemainingTrialDays(settings: ErpSettingsState): number {
  const email = normalizeEmail(
    settings.security?.activeEmail || settings.security?.savedLoginEmail
  );
  const entry = getTrialEntryForEmail(email);
  const paidAny = Boolean(settings.paidService?.isPaid);
  if (paidAny || settings.paidService?.isSoftwareAdmin) {
    return TRIAL_DURATION_DAYS;
  }
  if (!entry) return 0;
  const remainingMs = Math.max(0, entry.expiresAt - Date.now());
  return Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const value = password ?? "";
  if (!value) return { score: 0, label: "Empty" };

  let points = 0;
  if (value.length >= 6) points += 1;
  if (value.length >= 10) points += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) points += 1;
  if (/[0-9]/.test(value) || /[^A-Za-z0-9]/.test(value)) points += 1;

  if (points <= 1) return { score: 1, label: "Weak" };
  if (points === 2) return { score: 2, label: "Fair" };
  if (points === 3) return { score: 3, label: "Good" };
  return { score: 4, label: "Strong" };
}

export function getRememberedEmail(settings: ErpSettingsState): string {
  return (
    settings.security?.savedLoginEmail ||
    settings.security?.activeEmail ||
    ""
  ).trim();
}

export function isPaidServiceLocked(settings: ErpSettingsState): boolean {
  const paid = settings.paidService;
  if (!paid) return false;

  if (paid.isSoftwareAdmin) return false;

  const statusValue = String(paid.status ?? "");
  if (
    paid.isPaid === false ||
    statusValue === "unpaid" ||
    statusValue === "locked" ||
    statusValue === "expired" ||
    statusValue === "suspended"
  ) {
    return true;
  }

  const activeEmail = normalizeEmail(
    settings.security?.activeEmail || settings.security?.savedLoginEmail
  );
  if (activeEmail && !paid.isPaid) {
    const trial = getTrialEntryForEmail(activeEmail);
    if (!trial || Date.now() > trial.expiresAt) {
      return true;
    }
  }

  return false;
}

export function authenticateUser(
  settings: ErpSettingsState,
  payload: LoginPayload
): AuthResult {
  const emailCheck = validateRealBusinessEmail(payload.email);
  const password = payload.password ?? "";

  if (!emailCheck.valid) {
    return { ok: false, error: emailCheck.reason || "Valid email required." };
  }
  if (!password.trim()) {
    return { ok: false, error: "Please enter your password." };
  }

  const email = emailCheck.normalized;
  const usersList = Array.isArray(settings.users) ? settings.users : [];
  const matchedUser = usersList.find(
    (u) => normalizeEmail(u.email) === email
  );

  if (matchedUser && matchedUser.isActive === false) {
    return {
      ok: false,
      error: "This user account is deactivated. Contact administrator.",
    };
  }

  const configuredPassword = (matchedUser?.password ?? "").trim();
  if (configuredPassword && configuredPassword !== password) {
    return { ok: false, error: "Incorrect password. Please try again." };
  }

  const adminEmail = normalizeEmail(settings.paidService?.softwareAdminEmail);
  const isAdminLogin =
    matchedUser?.roleId === "role-admin" ||
    (Boolean(adminEmail) && email === adminEmail);

  const existingTrial = getTrialEntryForEmail(email);
  const trialExpired =
    !isAdminLogin &&
    !settings.paidService?.isPaid &&
    (!existingTrial || Date.now() > existingTrial.expiresAt);

  const nextStatus: PaidServiceStatus = isAdminLogin
    ? settings.paidService?.status ?? "active"
    : settings.paidService?.isPaid
      ? "active"
      : trialExpired
        ? "expired"
        : settings.paidService?.status ?? "active";

  const nextSettings: ErpSettingsState = {
    ...settings,
    security: {
      ...settings.security,
      activeUserId:
        matchedUser?.id ?? settings.security?.activeUserId ?? "usr-user-1",
      activeEmail: email,
      savedLoginEmail: email,
      isLoggedIn: true,
    },
    paidService: {
      ...settings.paidService,
      isSoftwareAdmin: Boolean(isAdminLogin),
      status: nextStatus,
    },
  };

  return { ok: true, nextSettings };
}

export function registerUserAccount(
  settings: ErpSettingsState,
  payload: SignUpPayload
): AuthResult {
  const fullName = (payload.fullName ?? "").trim();
  const emailCheck = validateRealBusinessEmail(payload.email);
  const phone = (payload.phone ?? "").trim();
  const password = payload.password ?? "";
  const confirmPassword = payload.confirmPassword ?? "";

  if (!fullName || fullName.length < 2) {
    return { ok: false, error: "Full name is required." };
  }
  if (!emailCheck.valid) {
    return {
      ok: false,
      error: emailCheck.reason || "Please enter a valid email address.",
    };
  }
  if (!password.trim() || password.trim().length < 4) {
    return { ok: false, error: "Password must be at least 4 characters." };
  }
  if (password !== confirmPassword) {
    return { ok: false, error: "Passwords do not match." };
  }

  const email = emailCheck.normalized;
  const existingUsers = Array.isArray(settings.users) ? settings.users : [];
  const duplicate = existingUsers.some(
    (u) => normalizeEmail(u.email) === email
  );
  if (duplicate) {
    return {
      ok: false,
      error: "This email is already registered. Please sign in instead.",
    };
  }

  const adminEmail = normalizeEmail(settings.paidService?.softwareAdminEmail);
  const isAdminUser = Boolean(adminEmail) && email === adminEmail;

  const newUserId = `usr-${Date.now()}`;
  const baseUsername =
    email.split("@")[0]?.replace(/[^a-z0-9._-]/gi, "") || `user${Date.now()}`;
  const defaultWarehouseId =
    Array.isArray(settings.warehouses) && settings.warehouses[0]?.id
      ? settings.warehouses[0].id
      : "wh-w01";

  const newUser: UserAccount = {
    id: newUserId,
    fullName,
    username: baseUsername,
    email,
    phone,
    password: password.trim(),
    roleId:
      payload.roleId ||
      (isAdminUser ? "role-admin" : settings.roles?.[1]?.id || "role-staff"),
    assignedWarehouseId: defaultWarehouseId,
    isActive: true,
  };

  const registry = loadTrialRegistry();
  const now = Date.now();
  let trialEntry = registry[email];
  let trialAlreadyUsedBefore = false;

  if (!trialEntry) {
    trialEntry = {
      email,
      startedAt: now,
      expiresAt: now + TRIAL_DURATION_MS,
      userId: newUserId,
    };
    registry[email] = trialEntry;
    saveTrialRegistry(registry);
  } else {
    trialAlreadyUsedBefore = true;
  }

  const trialExpired =
    !isAdminUser &&
    !settings.paidService?.isPaid &&
    (trialAlreadyUsedBefore || now > trialEntry.expiresAt);

  const nextStatus: PaidServiceStatus = isAdminUser
    ? settings.paidService?.status ?? "active"
    : settings.paidService?.isPaid
      ? "active"
      : trialExpired
        ? "expired"
        : "active";

  const nextSettings: ErpSettingsState = {
    ...settings,
    users: [...existingUsers, newUser],
    security: {
      ...settings.security,
      activeUserId: newUser.id,
      activeEmail: email,
      savedLoginEmail: email,
      isLoggedIn: true,
    },
    paidService: {
      ...settings.paidService,
      isSoftwareAdmin: Boolean(isAdminUser),
      status: nextStatus,
    },
  };

  return { ok: true, nextSettings };
}
"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  Mail,
  Moon,
  Phone,
  Receipt,
  ShieldCheck,
  Sun,
  User,
  UserPlus,
  Warehouse,
  X,
} from "lucide-react";
import { ActionButton, SelectInput } from "@/components/ui";
import { ThemeMode } from "@/config/theme.config";
import { ErpSettingsState } from "@/types/erp.types";
import {
  AuthMode,
  authenticateUser,
  evaluatePasswordStrength,
  getRememberedEmail,
  registerUserAccount,
  TECH_PUBLISHER_NAME,
} from "./Auth.logic";

interface AuthUiProps {
  settings: ErpSettingsState;
  themeMode: ThemeMode;
  onToggleThemeMode: () => void;
  onAuthSuccess: (nextSettings: ErpSettingsState) => void;
}

const PrimeTechMark: React.FC<{ className?: string }> = ({
  className = "h-5 w-5",
}) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="4" y="5" width="14" height="6" rx="2" fill="currentColor" />
    <rect
      x="4"
      y="14"
      width="24"
      height="6"
      rx="2"
      fill="currentColor"
      fillOpacity="0.85"
    />
    <rect
      x="4"
      y="23"
      width="11"
      height="4.5"
      rx="1.8"
      fill="currentColor"
      fillOpacity="0.6"
    />
    <rect x="21" y="5" width="7" height="6" rx="2" fill="#10b981" />
  </svg>
);

export const AuthUi: React.FC<AuthUiProps> = ({
  settings,
  themeMode,
  onToggleThemeMode,
  onAuthSuccess,
}) => {
  const [mode, setMode] = useState<AuthMode>("login");

  const [loginEmail, setLoginEmail] = useState<string>(() =>
    getRememberedEmail(settings)
  );
  const [loginPassword, setLoginPassword] = useState<string>("");
  const [showLoginPassword, setShowLoginPassword] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string>("");

  const [fullName, setFullName] = useState<string>("");
  const [signupEmail, setSignupEmail] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [roleId, setRoleId] = useState<string>(
    settings.roles?.find((r) => r.id !== "role-admin")?.id ||
      settings.roles?.[0]?.id ||
      "role-staff"
  );
  const [signupPassword, setSignupPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [showSignupPassword, setShowSignupPassword] = useState<boolean>(false);
  const [signupError, setSignupError] = useState<string>("");

  useEffect(() => {
    const remembered = getRememberedEmail(settings);
    if (remembered) {
      setLoginEmail(remembered);
    }
  }, [settings]);

  const workspaceName =
    (settings.company?.name ?? "").trim() || "Business Workspace";

  const passwordStrength = evaluatePasswordStrength(signupPassword);
  const passwordsMatch =
    Boolean(confirmPassword) && signupPassword === confirmPassword;

  const roleOptions =
    Array.isArray(settings.roles) && settings.roles.length > 0
      ? settings.roles.map((r) => ({ value: r.id, label: r.name }))
      : [
          { value: "role-admin", label: "Admin" },
          { value: "role-staff", label: "Staff" },
        ];

  const handleLoginSubmit = () => {
    const res = authenticateUser(settings, {
      email: loginEmail,
      password: loginPassword,
    });
    if (!res.ok || !res.nextSettings) {
      setLoginError(res.error || "Unable to sign in.");
      return;
    }
    setLoginError("");
    setLoginPassword("");
    onAuthSuccess(res.nextSettings);
  };

  const handleSignUpSubmit = () => {
    const res = registerUserAccount(settings, {
      fullName,
      email: signupEmail,
      phone,
      roleId,
      password: signupPassword,
      confirmPassword,
    });
    if (!res.ok || !res.nextSettings) {
      setSignupError(res.error || "Unable to create account.");
      return;
    }
    setSignupError("");
    setSignupPassword("");
    setConfirmPassword("");
    onAuthSuccess(res.nextSettings);
  };

  const strengthBarColors: Record<number, string> = {
    0: "var(--sbt-border)",
    1: "var(--sbt-danger)",
    2: "#f59e0b",
    3: "#3b82f6",
    4: "#10b981",
  };

  return (
    <div
      style={{
        backgroundColor: "var(--sbt-page-bg)",
        color: "var(--sbt-text-main)",
      }}
      className="h-screen w-screen overflow-hidden grid grid-cols-1 lg:grid-cols-12"
    >
      {/* Left Enterprise ERP Showcase */}
      <div
        style={{
          backgroundColor: "var(--sbt-navbar-bg)",
          borderRight: "1px solid var(--sbt-navbar-border)",
        }}
        className="hidden lg:flex lg:col-span-6 flex-col justify-between p-7 xl:p-9 overflow-hidden relative"
      >
        <div
          style={{
            background:
              "radial-gradient(circle at 12% 14%, rgba(59,130,246,0.22), transparent 55%), radial-gradient(circle at 88% 88%, rgba(16,185,129,0.14), transparent 50%)",
          }}
          className="pointer-events-none absolute inset-0"
        />

        {/* Top Tech Publisher Identity */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              style={{
                backgroundColor: "var(--sbt-primary)",
                color: "var(--sbt-primary-text)",
                borderRadius: "var(--sbt-card-radius)",
              }}
              className="flex h-11 w-11 shrink-0 items-center justify-center shadow-lg"
            >
              <PrimeTechMark className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-base font-extrabold tracking-tight">
                {TECH_PUBLISHER_NAME}
              </div>
              <div
                style={{ color: "var(--sbt-navbar-muted)" }}
                className="truncate text-xs"
              >
                Enterprise Resource Planning &amp; Business Management Suite
              </div>
            </div>
          </div>
        </div>

        {/* Center Business Value Pitch */}
        <div className="relative z-10 max-w-xl space-y-4 my-auto">
          <div className="space-y-2">
            <h2 className="text-2xl xl:text-3xl font-extrabold tracking-tight leading-tight">
              Structured Operations for Billing, Inventory &amp; Accounts
            </h2>
            <p
              style={{ color: "var(--sbt-navbar-muted)" }}
              className="text-xs xl:text-sm leading-relaxed"
            >
              Engineered by{" "}
              <strong className="text-current">{TECH_PUBLISHER_NAME}</strong> to
              give wholesale, distribution, and retail businesses reliable
              day-to-day control over stock movement, customer and supplier
              ledgers, and financial reporting.
            </p>
          </div>

          {/* 3 Core Operational Capabilities */}
          <div className="grid grid-cols-3 gap-2.5">
            <div
              style={{
                backgroundColor: "var(--sbt-card-bg)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-card-radius)",
              }}
              className="p-3 space-y-1"
            >
              <Receipt
                style={{ color: "var(--sbt-primary)" }}
                className="h-4 w-4"
              />
              <div className="text-xs font-bold">Invoicing</div>
              <p
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] leading-snug"
              >
                Fast sales &amp; purchase voucher records
              </p>
            </div>

            <div
              style={{
                backgroundColor: "var(--sbt-card-bg)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-card-radius)",
              }}
              className="p-3 space-y-1"
            >
              <Warehouse style={{ color: "#10b981" }} className="h-4 w-4" />
              <div className="text-xs font-bold">Inventory</div>
              <p
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] leading-snug"
              >
                Multi-warehouse stock &amp; balance tracking
              </p>
            </div>

            <div
              style={{
                backgroundColor: "var(--sbt-card-bg)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-card-radius)",
              }}
              className="p-3 space-y-1"
            >
              <BarChart3 style={{ color: "#f59e0b" }} className="h-4 w-4" />
              <div className="text-xs font-bold">Ledgers &amp; Reports</div>
              <p
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] leading-snug"
              >
                Party accounts, cash flow &amp; summaries
              </p>
            </div>
          </div>

          {/* Clean Workspace Assurance Card */}
          <div
            style={{
              backgroundColor: "var(--sbt-card-bg)",
              border: "1px solid var(--sbt-border)",
              borderRadius: "var(--sbt-card-radius)",
            }}
            className="p-3.5 flex items-center gap-3"
          >
            <ShieldCheck
              style={{ color: "var(--sbt-primary)" }}
              className="h-5 w-5 shrink-0"
            />
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs font-bold">
                Role-Based Access &amp; Audit-Ready Records
              </div>
              <p
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] leading-snug"
              >
                Every user session operates under assigned permissions with
                structured data storage across your business locations.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Publisher Footer */}
        <div
          style={{
            borderTop: "1px solid var(--sbt-navbar-border)",
            color: "var(--sbt-navbar-muted)",
          }}
          className="relative z-10 pt-3 flex items-center justify-between text-[11px]"
        >
          <span className="truncate font-medium">
            {TECH_PUBLISHER_NAME} Software Systems
          </span>
          <span className="shrink-0">Enterprise ERP Platform</span>
        </div>
      </div>

      {/* Right Authentication Portal */}
      <div className="lg:col-span-6 h-full flex flex-col justify-between px-5 py-3.5 sm:px-10 overflow-hidden">
        {/* Top Bar */}
        <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0">
          <div className="flex lg:hidden items-center gap-2.5 min-w-0">
            <div
              style={{
                backgroundColor: "var(--sbt-primary)",
                color: "var(--sbt-primary-text)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center"
            >
              <PrimeTechMark className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold">
                {TECH_PUBLISHER_NAME}
              </div>
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="truncate text-[11px]"
              >
                Enterprise ERP Platform
              </div>
            </div>
          </div>

          <ActionButton
            variant="secondary"
            aria-label="Toggle Theme Mode"
            onClick={onToggleThemeMode}
            icon={
              themeMode === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )
            }
            className="px-3 py-2 text-xs"
          >
            <span className="hidden sm:inline">
              {themeMode === "dark" ? "Light Mode" : "Dark Mode"}
            </span>
          </ActionButton>
        </div>

        {/* Centered Elevated Auth Card */}
        <div className="mx-auto w-full max-w-[435px] my-auto overflow-hidden">
          <div
            style={{
              backgroundColor: "var(--sbt-card-bg)",
              border: "1px solid var(--sbt-border)",
              borderRadius: "var(--sbt-card-radius)",
            }}
            className="p-5 sm:p-6 shadow-2xl space-y-3.5 overflow-hidden"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <h1 className="text-lg font-bold tracking-tight">
                  {mode === "login" ? "Sign In" : "Create Account"}
                </h1>
                <p
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-xs"
                >
                  {mode === "login"
                    ? `Sign in to ${workspaceName}`
                    : `Register a new user account for ${workspaceName}`}
                </p>
              </div>
              <ShieldCheck
                style={{ color: "var(--sbt-primary)" }}
                className="h-5 w-5 shrink-0 mt-0.5"
              />
            </div>

            {/* Segmented Mode Switcher */}
            <div
              style={{
                backgroundColor: "var(--sbt-subtle-bg)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="grid grid-cols-2 gap-1 p-1"
            >
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setLoginError("");
                }}
                style={{
                  backgroundColor:
                    mode === "login" ? "var(--sbt-primary)" : "transparent",
                  color:
                    mode === "login"
                      ? "var(--sbt-primary-text)"
                      : "var(--sbt-text-muted)",
                  borderRadius: "var(--sbt-input-radius)",
                }}
                className="flex items-center justify-center gap-1.5 py-2 text-xs font-semibold transition-all cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setSignupError("");
                }}
                style={{
                  backgroundColor:
                    mode === "signup" ? "var(--sbt-primary)" : "transparent",
                  color:
                    mode === "signup"
                      ? "var(--sbt-primary-text)"
                      : "var(--sbt-text-muted)",
                  borderRadius: "var(--sbt-input-radius)",
                }}
                className="flex items-center justify-center gap-1.5 py-2 text-xs font-semibold transition-all cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Sign Up</span>
              </button>
            </div>

            {mode === "login" ? (
              <div
                className="space-y-3"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleLoginSubmit();
                  }
                }}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium">Email Address</label>
                    {loginEmail && (
                      <button
                        type="button"
                        onClick={() => {
                          setLoginEmail("");
                          setLoginPassword("");
                        }}
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="inline-flex items-center gap-1 text-[11px] hover:underline cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                        <span>Switch user</span>
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Mail
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    />
                    <input
                      type="email"
                      autoComplete="email"
                      placeholder="name@company.com"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      style={{
                        backgroundColor: "var(--sbt-input-bg)",
                        color: "var(--sbt-text-main)",
                        border: "1px solid var(--sbt-border)",
                        borderRadius: "var(--sbt-input-radius)",
                      }}
                      className="w-full pl-9 pr-3 py-2.5 text-xs outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium">Password</label>
                  <div className="relative">
                    <KeyRound
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    />
                    <input
                      type={showLoginPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      style={{
                        backgroundColor: "var(--sbt-input-bg)",
                        color: "var(--sbt-text-main)",
                        border: "1px solid var(--sbt-border)",
                        borderRadius: "var(--sbt-input-radius)",
                      }}
                      className="w-full pl-9 pr-9 py-2.5 text-xs outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                    <button
                      type="button"
                      aria-label={
                        showLoginPassword ? "Hide Password" : "Show Password"
                      }
                      onClick={() => setShowLoginPassword((p) => !p)}
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 cursor-pointer"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {loginError && (
                  <div
                    style={{
                      backgroundColor: "rgba(239, 68, 68, 0.1)",
                      color: "var(--sbt-danger)",
                      borderRadius: "var(--sbt-input-radius)",
                    }}
                    className="flex items-center gap-2 px-3 py-2 text-xs"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}

                <ActionButton
                  variant="primary"
                  fullWidth
                  onClick={handleLoginSubmit}
                  className="py-2.5 text-xs font-semibold justify-center gap-2"
                >
                  <span>Sign In</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </ActionButton>
              </div>
            ) : (
              <div
                className="space-y-2"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSignUpSubmit();
                  }
                }}
              >
                <div className="space-y-0.5">
                  <label className="block text-xs font-medium">Full Name</label>
                  <div className="relative">
                    <User
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    />
                    <input
                      type="text"
                      placeholder="Full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      style={{
                        backgroundColor: "var(--sbt-input-bg)",
                        color: "var(--sbt-text-main)",
                        border: "1px solid var(--sbt-border)",
                        borderRadius: "var(--sbt-input-radius)",
                      }}
                      className="w-full pl-9 pr-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="space-y-0.5">
                    <label className="block text-xs font-medium">Email</label>
                    <div className="relative">
                      <Mail
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      />
                      <input
                        type="email"
                        autoComplete="email"
                        placeholder="name@company.com"
                        value={signupEmail}
                        onChange={(e) => setSignupEmail(e.target.value)}
                        style={{
                          backgroundColor: "var(--sbt-input-bg)",
                          color: "var(--sbt-text-main)",
                          border: "1px solid var(--sbt-border)",
                          borderRadius: "var(--sbt-input-radius)",
                        }}
                        className="w-full pl-8 pr-2 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/40"
                      />
                    </div>
                  </div>

                  <div className="space-y-0.5">
                    <label className="block text-xs font-medium">Phone</label>
                    <div className="relative">
                      <Phone
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      />
                      <input
                        type="text"
                        placeholder="0300-0000000"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        style={{
                          backgroundColor: "var(--sbt-input-bg)",
                          color: "var(--sbt-text-main)",
                          border: "1px solid var(--sbt-border)",
                          borderRadius: "var(--sbt-input-radius)",
                        }}
                        className="w-full pl-8 pr-2 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/40"
                      />
                    </div>
                  </div>
                </div>

                <SelectInput
                  label="Role"
                  value={roleId}
                  onChange={(e) => setRoleId(e.target.value)}
                  options={roleOptions}
                  className="text-xs"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="space-y-0.5">
                    <label className="block text-xs font-medium">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showSignupPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Min 4 characters"
                        value={signupPassword}
                        onChange={(e) => setSignupPassword(e.target.value)}
                        style={{
                          backgroundColor: "var(--sbt-input-bg)",
                          color: "var(--sbt-text-main)",
                          border: "1px solid var(--sbt-border)",
                          borderRadius: "var(--sbt-input-radius)",
                        }}
                        className="w-full pl-3 pr-8 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/40"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignupPassword((p) => !p)}
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 cursor-pointer"
                      >
                        {showSignupPassword ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-0.5">
                    <label className="block text-xs font-medium">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <input
                        type={showSignupPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Confirm password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        style={{
                          backgroundColor: "var(--sbt-input-bg)",
                          color: "var(--sbt-text-main)",
                          border: "1px solid var(--sbt-border)",
                          borderRadius: "var(--sbt-input-radius)",
                        }}
                        className="w-full pl-3 pr-7 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/40"
                      />
                      {passwordsMatch && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 absolute right-2 top-1/2 -translate-y-1/2" />
                      )}
                    </div>
                  </div>
                </div>

                {signupPassword && (
                  <div className="space-y-1">
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          style={{
                            backgroundColor:
                              passwordStrength.score >= step
                                ? strengthBarColors[passwordStrength.score]
                                : "var(--sbt-border)",
                          }}
                          className="h-1 rounded-full transition-colors"
                        />
                      ))}
                    </div>
                    <div
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="flex justify-between text-[10px]"
                    >
                      <span>Password Strength</span>
                      <span>{passwordStrength.label}</span>
                    </div>
                  </div>
                )}

                {signupError && (
                  <div
                    style={{
                      backgroundColor: "rgba(239, 68, 68, 0.1)",
                      color: "var(--sbt-danger)",
                      borderRadius: "var(--sbt-input-radius)",
                    }}
                    className="flex items-center gap-2 px-3 py-1.5 text-xs"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{signupError}</span>
                  </div>
                )}

                <ActionButton
                  variant="primary"
                  fullWidth
                  onClick={handleSignUpSubmit}
                  className="py-2 text-xs font-semibold justify-center gap-2"
                >
                  <span>Create Account</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </ActionButton>
              </div>
            )}
          </div>
        </div>

        {/* Bottom PrimeTech Branding */}
        <div
          style={{ color: "var(--sbt-text-muted)" }}
          className="flex items-center justify-center gap-1.5 text-[11px] shrink-0"
        >
          <PrimeTechMark className="h-3.5 w-3.5" />
          <span>
            Powered by <strong className="font-semibold">{TECH_PUBLISHER_NAME}</strong>
          </span>
        </div>
      </div>
    </div>
  );
};
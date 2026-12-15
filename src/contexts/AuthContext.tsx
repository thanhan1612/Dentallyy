"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { account } from "@/appwrite-config/appwrite.config";
import { doctorService } from "@/api/doctors";
import { clearServerSession, establishServerSession } from "@/lib/auth/establish-server-session";

export type UserRole = "super_admin" | "branch_admin" | "staff" | "doctor";

export interface StaffProfile {
  $id?: string;
  name?: string;
  lastName?: string;
  role?: string;
  staff_email?: string;
  email?: string;
  branch?: { $id?: string };
  branchId?: string;
}

/**
 * Either the Appwrite account (labels, email) or a staff list the UI reads as `user[0]`.
 * Call sites already use both shapes; this type covers those reads without `any`.
 */
export interface ClinicUser extends StaffProfile {
  labels?: string[];
  0?: StaffProfile;
  length?: number;
}

interface AuthContextType {
  isAuthenticated: boolean;
  user: ClinicUser | null;
  isLoading: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const REFRESH_AFTER_MS = 8 * 60 * 1000;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<ClinicUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const lastRefresh = useRef(0);

  const logout = useCallback(async () => {
    try {
      await account.deleteSession("current");
    } catch {
      // The Appwrite session is already gone.
    }
    try {
      await clearServerSession();
    } catch {
      // The cookie route is best-effort; middleware also drops invalid tokens.
    }
    setIsAuthenticated(false);
    setUser(null);
    setIsLoading(false);
    lastRefresh.current = 0;
  }, []);

  const fetchProfile = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await account.get();
      await establishServerSession();
      lastRefresh.current = Date.now();

      let nextUser = result as unknown as ClinicUser;
      try {
        const doctorData = await doctorService.getDoctorDocuments({
          fieldId: "id",
          value: result.$id,
        });
        if (doctorData?.data?.length > 0) {
          nextUser = doctorData.data as unknown as ClinicUser;
        }
      } catch {
        // Keep the account profile when the staff row cannot be loaded.
      }

      setUser(nextUser);
      setIsAuthenticated(true);
    } catch {
      setUser(null);
      setIsAuthenticated(false);
      try {
        await clearServerSession();
      } catch {
        // Ignore cookie cleanup failures during a logged-out boot.
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refreshServerSession = useCallback(async () => {
    try {
      await account.get();
    } catch {
      await logout();
      return;
    }
    try {
      await establishServerSession();
      lastRefresh.current = Date.now();
    } catch {
      // Leave the browser session in place; the next login visit will retry.
    }
  }, [logout]);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const timer = window.setInterval(() => {
      void refreshServerSession();
    }, REFRESH_AFTER_MS);
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastRefresh.current < REFRESH_AFTER_MS) return;
      void refreshServerSession();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [isAuthenticated, refreshServerSession]);

  return (
    <AuthContext.Provider value={{ isAuthenticated, user, isLoading, login: fetchProfile, logout, refreshProfile: fetchProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, supabaseConfigured } from "@/lib/supabase";

export type AdminProfile = {
  id: string;
  email: string;
  display_name: string | null;
  is_super_admin: boolean;
  active: boolean;
  must_change_password: boolean;
  last_login_at: string | null;
};

type AdminState = {
  profile: AdminProfile | null;
  /** E-mail of the signed-in auth user, whatever its rights — null when there is no session. */
  sessionEmail: string | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  signOut: () => Promise<void>;
  changePassword: (password: string) => Promise<void>;
};

const IDLE_LIMIT_MS = 30 * 60 * 1000;
const IDLE_KEY = "rafiq.admin.lastActivity";

const AdminContext = createContext<AdminState | null>(null);

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const signedOut = useRef(false);
  const pendingReload = useRef<ReturnType<typeof setTimeout> | null>(null);

  const signOut = useCallback(async () => {
    signedOut.current = true;
    try {
      await supabase.auth.signOut();
    } finally {
      window.localStorage.removeItem(IDLE_KEY);
      setProfile(null);
      router.replace("/admin/gate");
    }
  }, [router]);

  const loadProfile = useCallback(async () => {
    if (!supabaseConfigured) {
      setError("لم تُضبط بيانات الاتصال بـSupabase.");
      setLoading(false);
      return;
    }
    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user;
    if (!user) {
      setProfile(null);
      setSessionEmail(null);
      setError(null);
      setLoading(false);
      return;
    }
    setSessionEmail(user.email ?? null);
    const { data, error: profileError } = await supabase
      .from("profiles")
      .select("id,email,display_name,is_super_admin,active,must_change_password,last_login_at")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      setError(profileError.message);
      setProfile(null);
      setLoading(false);
      return;
    }
    if (!data) {
      // A real session without an administrative profile: a parent or teacher account was
      // used on this screen. That is not an error to report as a failed query — the layout
      // names it and offers the way back to the gate.
      setProfile(null);
      setError(null);
      setLoading(false);
      return;
    }
    if (!data.is_super_admin || !data.active) {
      await supabase.auth.signOut();
      setProfile(null);
      setError("هذا الحساب لا يملك صلاحية الدخول إلى لوحة التحكم.");
      setLoading(false);
      return;
    }
    setProfile(data as AdminProfile);
    setError(null);
    setLoading(false);
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    await loadProfile();
  }, [loadProfile]);

  const changePassword = useCallback(async (password: string) => {
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) throw new Error(updateError.message);
    if (profile) {
      const { error: flagError } = await supabase
        .from("profiles")
        .update({ must_change_password: false })
        .eq("id", profile.id);
      if (flagError) throw new Error(flagError.message);
      setProfile({ ...profile, must_change_password: false });
    }
  }, [profile]);

  useEffect(() => {
    if (!supabaseConfigured) {
      setLoading(false);
      setError("لم تُضبط بيانات الاتصال بـSupabase.");
      return;
    }
    void loadProfile();
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT" && !signedOut.current) {
        setProfile(null);
        setSessionEmail(null);
        router.replace("/admin/gate");
        return;
      }
      if (event === "SIGNED_IN") {
        // Signing in from /admin/gate happens with this provider already mounted: without
        // this reload the panel kept the pre-login state (no profile → "جلسة إدارية مطلوبة").
        signedOut.current = false;
        setLoading(true);
        // supabase-js holds its auth lock while it notifies listeners, so a getSession()
        // started from inside this callback can wait on the lock the callback holds.
        // Deferring to a fresh task releases the lock first.
        if (pendingReload.current) clearTimeout(pendingReload.current);
        pendingReload.current = setTimeout(() => {
          pendingReload.current = null;
          void loadProfile();
        }, 0);
      }
    });
    return () => {
      if (pendingReload.current) clearTimeout(pendingReload.current);
      pendingReload.current = null;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile, router]);

  // Administrative sessions end after 30 minutes without activity.
  useEffect(() => {
    if (!profile) return;
    const stored = Number(window.localStorage.getItem(IDLE_KEY) ?? 0);
    if (stored && Date.now() - stored > IDLE_LIMIT_MS) {
      void signOut();
      return;
    }

    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      window.localStorage.setItem(IDLE_KEY, String(Date.now()));
      clearTimeout(timer);
      timer = setTimeout(() => void signOut(), IDLE_LIMIT_MS);
    };
    reset();
    window.addEventListener("pointerdown", reset);
    window.addEventListener("keydown", reset);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", reset);
      window.removeEventListener("keydown", reset);
    };
  }, [profile, signOut]);

  return (
    <AdminContext.Provider
      value={{ profile, sessionEmail, loading, error, reload, signOut, changePassword }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin(): AdminState {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin must be used inside AdminProvider");
  return ctx;
}

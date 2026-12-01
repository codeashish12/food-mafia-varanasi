"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, ShieldCheck, ArrowLeft } from "lucide-react";
import { useToast } from "@/components/providers/ToastProvider";

export default function AdminLoginPage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [supabaseConfigured, setSupabaseConfigured] = useState(false);
  const [localInitialized, setLocalInitialized] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/auth")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.authenticated) {
          router.replace("/admin");
          return;
        }
        setSupabaseConfigured(Boolean(data.supabaseConfigured));
        setLocalInitialized(Boolean(data.localInitialized));
      })
      .catch(() => {
        if (active) setErrorMsg("Unable to reach authentication server.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  const mode = !supabaseConfigured && !localInitialized ? "setup" : "login";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Authentication failed.");
      }
      pushToast({
        type: "success",
        title:
          mode === "setup" ? "Owner Account Initialized" : "Signed In",
        description: `Welcome to Food Mafia Management (${data.identity.email}).`,
      });
      router.replace("/admin");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-obsidian px-4 py-12 text-cream">
      <div className="w-full max-w-md border border-white/15 bg-charcoal p-8 shadow-2xl">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-cream/60 uppercase hover:text-gold"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Website
        </Link>

        <div className="mt-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center border border-mafia-red/40 bg-mafia-red/15 text-mafia-red">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold tracking-[0.2em] text-gold uppercase">
              Food Mafia • Pihu Foods
            </p>
            <h1 className="font-display text-3xl font-extrabold uppercase">
              {mode === "setup" ? "Initialize Staff Owner" : "Management Sign In"}
            </h1>
          </div>
        </div>

        {loading ? (
          <div className="mt-8 space-y-3">
            <div className="h-10 animate-pulse bg-obsidian" />
            <div className="h-10 animate-pulse bg-obsidian" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            {mode === "setup" && (
              <div className="border border-gold/30 bg-gold/10 p-3.5 text-xs leading-relaxed text-gold">
                First-run local setup: Create your secure owner email and
                password (min 8 characters) to unlock the management dashboard.
                For production, configure Supabase Auth in{" "}
                <code>.env.local</code>.
              </div>
            )}

            {supabaseConfigured && (
              <div className="border border-white/10 bg-obsidian p-3 text-xs text-cream/70">
                Supabase Authentication active. Sign in with an account listed
                in <code>admin_profiles</code>.
              </div>
            )}

            {errorMsg && (
              <div className="border border-mafia-red/50 bg-mafia-red/15 p-3 text-xs text-cream">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold tracking-wider text-cream/75 uppercase">
                Staff Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@foodmafia.local"
                className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm text-cream placeholder:text-cream/35 focus:border-flame focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold tracking-wider text-cream/75 uppercase">
                Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full border border-white/15 bg-obsidian px-3.5 py-3 text-sm text-cream placeholder:text-cream/35 focus:border-flame focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 bg-mafia-red py-3.5 text-xs font-bold tracking-[0.18em] text-cream uppercase transition-colors hover:bg-flame disabled:opacity-50"
            >
              <Lock className="h-4 w-4" />
              <span>
                {submitting
                  ? "Verifying..."
                  : mode === "setup"
                  ? "Create Owner Account"
                  : "Access Dashboard"}
              </span>
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

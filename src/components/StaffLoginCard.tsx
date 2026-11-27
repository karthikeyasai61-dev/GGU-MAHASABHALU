"use client";

import { useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { Lock } from "lucide-react";
import { getClientAuth } from "@/lib/firebase-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function StaffLoginCard({ title }: { title: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const auth = getClientAuth();
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const token = await cred.user.getIdToken();
      await fetch("/api/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "log_login" }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto w-full rounded-2xl bg-white border-2 border-[#C8962E] p-6 shadow-sm space-y-5 my-10">
      <div className="text-center space-y-1">
        <div className="w-12 h-12 rounded-full bg-[#7A1424] text-[#F6C21C] flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" />
        </div>
        <h1 className="text-xl font-bold text-[#7A1424]">{title}</h1>
        <p className="text-xs text-[#2A0E12]/70">
          Sign in with your authorized Firebase Auth staff account.
        </p>
      </div>

      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-[#7A1424] mb-1">
            Staff Email
          </label>
          <Input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="staff@example.com"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-[#7A1424] mb-1">
            Password
          </label>
          <Input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs">
            {error}
          </div>
        )}
        <Button type="submit" size="lg" disabled={loading} className="w-full">
          {loading ? "Signing in..." : "Sign In"}
        </Button>
      </form>
    </div>
  );
}

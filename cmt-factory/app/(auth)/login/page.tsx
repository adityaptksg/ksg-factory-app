"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import type { Messages } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/components/i18n-provider";

/** Better Auth answers in English; its error codes decide what the visitor reads. */
type SignInError = { code?: string; status?: number; minutes?: number };

function signInMessage(error: SignInError, { login }: Messages): string {
  if (error.code === "MISSING") return login.missing;
  if (error.code === "TOO_MANY_FAILED_ATTEMPTS") return login.locked(error.minutes ?? 15);
  if (error.code === "BANNED_USER") return login.deactivated;
  if (error.status === 429) return login.tooMany;
  if (error.status === 401 || error.code === "INVALID_EMAIL") return login.wrong;
  return login.failed;
}

export default function LoginPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<SignInError | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError({ code: "MISSING" });
      return;
    }
    setError(null);
    setPending(true);
    // A dropped connection throws; it must not leave the button spinning.
    const { error } = await authClient.signIn.email({ email, password }).catch(() => ({ error: {} }));
    setPending(false);
    if (error) {
      setError(error);
      return;
    }
    router.push("/"); // the home page picks the right start page for the role
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{t.login.signIn}</CardTitle>
        <CardDescription>{t.login.subtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <div className="grid gap-2">
            <Label htmlFor="email">{t.common.email}</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">{t.common.password}</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && <div role="alert" className="text-sm text-red-600">{signInMessage(error, t)}</div>}
          <Button type="submit" disabled={pending} className="w-full">
            {pending ? t.login.signingIn : t.login.signIn}
          </Button>
        </form>

        {process.env.NODE_ENV !== "production" && (
          <div className="mt-6 rounded-md border border-dashed p-3 text-xs text-muted-foreground">
            <p className="mb-1 font-medium">{t.login.testAccounts}</p>
            <p>owner@cmt.local / Owner12345!</p>
            <p>supervisor@cmt.local / Super12345!</p>
            <p>employee@cmt.local / Employee12345!</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

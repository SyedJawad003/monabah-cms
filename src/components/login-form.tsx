"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function LoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Sign-in failed.");
      router.replace("/dashboard");
      router.refresh();
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-card">
        <Link className="login-brand" href="/login">MONABAH<span> CMS</span></Link>
        <p className="eyebrow">Private store administration</p>
        <h1>Welcome <em>back.</em></h1>
        <p className="login-copy">Sign in to manage products, inventory, and order fulfilment.</p>
        <form onSubmit={submit} className="stack-form">
          <label htmlFor="admin-password">Administrator password</label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={16}
          />
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button--dark button--wide" disabled={busy}>
            {busy ? "Signing in..." : "Sign in"}
          </button>
        </form>
        <p className="login-footnote">Store catalog connected · customer checkouts appear in order management</p>
      </div>
    </main>
  );
}

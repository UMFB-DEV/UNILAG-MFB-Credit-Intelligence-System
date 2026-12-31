"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Invalid credentials or inactive account.");
        setLoading(false);
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Could not sign in. Please try again.");
      setLoading(false);
    }
  }

  return (
    <form className="form-stack login-form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label className="field-label" htmlFor="login-username">
          Username
        </label>
        <input
          id="login-username"
          name="username"
          className="input"
          type="text"
          autoComplete="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          autoFocus
        />
      </div>
      <div className="field">
        <label className="field-label" htmlFor="login-password">
          Password
        </label>
        <input
          id="login-password"
          name="password"
          className="input"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-secondary" disabled={loading}>
          {loading ? (
            <>
              <span className="spinner" aria-hidden="true" /> Signing in...
            </>
          ) : (
            "Sign in"
          )}
        </button>
      </div>
      {error ? (
        <div className="alert alert-error" role="alert">
          <span className="alert-icon" aria-hidden="true">
            ✕
          </span>
          <div className="alert-body">{error}</div>
        </div>
      ) : null}
    </form>
  );
}

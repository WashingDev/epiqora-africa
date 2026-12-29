"use client";

import { FormEvent, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { getApiBaseUrl } from "../api-client";

export default function AcceptInvitationPage() {
  const [token, setToken] = useState("");
  const [tokenChecked, setTokenChecked] = useState(false);
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const invitationToken = params.get("token") ?? "";

    if (invitationToken) {
      window.history.replaceState(
        null,
        "",
        window.location.pathname,
      );
    }

    queueMicrotask(() => {
      if (!active) return;
      setToken(invitationToken);
      setTokenChecked(true);
    });

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!token) {
      setError("The invitation link is missing its security token.");
      return;
    }

    if (password.length < 12 || password.length > 128) {
      setError("Your password must contain between 12 and 128 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setPending(true);

    try {
      const response = await fetch(
        `${getApiBaseUrl()}/auth/accept-invitation`,
        {
          method: "POST",
          credentials: "include",
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            token,
            fullName: fullName.trim(),
            password,
          }),
        },
      );

      if (!response.ok) {
        let message = "We could not accept this invitation.";

        try {
          const body = await response.json() as {
            message?: string | string[];
          };

          if (Array.isArray(body.message)) {
            message = body.message.join(", ");
          } else if (typeof body.message === "string") {
            message = body.message;
          }
        } catch {
          // Keep the generic error when the API has no JSON response.
        }

        throw new Error(message);
      }

      setAccepted(true);
      setToken("");
      setPassword("");
      setConfirmPassword("");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  if (!tokenChecked) {
    return (
      <main className="auth-page">
        <section className="auth-card auth-message">
          <div className="auth-spinner" aria-hidden="true" />
          <h1>Checking invitation</h1>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="auth-brand" href="/" aria-label="Epiqora home">
          <Image
            src="/epiqora-logo.png"
            alt="Epiqora Africa — Outbreak Intelligence"
            width={1536}
            height={1024}
            priority
            className="auth-brand-image"
          />
        </Link>

        <div className="auth-kicker">INSTITUTIONAL ACCESS</div>

        {accepted ? (
          <>
            <h1>Account activated</h1>
            <p>
              Your invitation has been accepted successfully.
              You can now sign in using your new Epiqora credentials.
            </p>

            <Link href="/login" className="auth-primary-button">
              Continue to sign in
            </Link>
          </>
        ) : !token ? (
          <>
            <h1>Invitation link unavailable</h1>
            <p>
              This page requires a valid invitation link.
              Please ask your organization administrator for a new invitation.
            </p>

            <Link href="/login" className="auth-link-button">
              Return to sign in
            </Link>
          </>
        ) : (
          <>
            <h1>Complete your invitation</h1>
            <p>
              Set up your Epiqora account to access your assigned
              organization workspace.
            </p>

            <form className="auth-form" onSubmit={handleSubmit}>
              <label className="form-field">
                <span>
                  Full name <b>*</b>
                </span>
                <input
                  type="text"
                  name="fullName"
                  autoComplete="name"
                  maxLength={150}
                  required
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder="Enter your full name"
                />
              </label>

              <label className="form-field">
                <span>
                  Password <b>*</b>
                </span>
                <input
                  type="password"
                  name="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={128}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 12 characters"
                />
              </label>

              <label className="form-field">
                <span>
                  Confirm password <b>*</b>
                </span>
                <input
                  type="password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={128}
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Enter your password again"
                />
              </label>

              {error && (
                <p className="auth-error" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="auth-primary-button"
                disabled={pending}
              >
                {pending ? "Activating account..." : "Accept invitation"}
              </button>
            </form>

            <div className="auth-security-note">
              Your invitation is securely validated by Epiqora.
              Passwords are never displayed or stored in this page&apos;s URL.
            </div>
          </>
        )}
      </section>
    </main>
  );
}

import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { safeAppDestination, type AppDestination } from "./app-paths";
import { useChurnData } from "./ChurnProvider";

interface AuthScreenProps {
  destination: AppDestination;
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" className="google-mark" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function messageForAuthError(message: string): string {
  const lowered = message.toLowerCase();
  if (lowered.includes("invalid login credentials")) return "That email and password combination was not recognized.";
  if (lowered.includes("already registered")) return "An account already exists for this email. Sign in instead.";
  if (lowered.includes("email not confirmed")) return "Confirm your email from the link we sent, then sign in.";
  return "We could not complete sign-in. Check your details and try again.";
}

export function AuthScreen({ destination }: AuthScreenProps) {
  const navigate = useNavigate();
  const { user, authLoading } = useChurnData();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    if (authLoading || !user) return;
    let target = destination;
    const storedTarget = window.sessionStorage.getItem("churn-auth-return");
    if (storedTarget) {
      target = safeAppDestination(storedTarget);
      window.sessionStorage.removeItem("churn-auth-return");
    }
    void navigate({ to: target, replace: true });
  }, [authLoading, destination, navigate, user]);

  async function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    window.sessionStorage.setItem("churn-auth-return", destination);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth` },
        });
        if (error) throw error;
        if (!data.session) {
          setStatusMessage("Check your email for a confirmation link. Your private workspace will be ready after confirmation.");
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
      window.sessionStorage.removeItem("churn-auth-return");
      void navigate({ to: destination, replace: true });
    } catch (error) {
      setErrorMessage(messageForAuthError(error instanceof Error ? error.message : ""));
    } finally {
      setBusy(false);
    }
  }

  async function signInWithProvider(provider: "google" | "lovable") {
    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    window.sessionStorage.setItem("churn-auth-return", destination);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: `${window.location.origin}/auth`,
      });
      if (result.error) {
        window.sessionStorage.removeItem("churn-auth-return");
        setErrorMessage("We could not start that sign-in option. Please try again.");
        setBusy(false);
        return;
      }
      if (result.redirected) return;
      void navigate({ to: destination, replace: true });
    } catch {
      window.sessionStorage.removeItem("churn-auth-return");
      setErrorMessage("We could not start that sign-in option. Please try again.");
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-topbar">
        <Link className="auth-brand" to="/">
          <span className="brand-mark"><ArrowRight size={17} /></span>
          <span><strong>churn<span>signal</span></strong><small>INTELLIGENCE SUITE</small></span>
        </Link>
        <Link className="auth-back-link" to={destination}><ArrowLeft size={14} /> Back to analysis</Link>
      </div>

      <div className="auth-layout">
        <section className="auth-intro">
          <div className="page-eyebrow">PRIVATE ANALYST WORKSPACE</div>
          <h1>Keep your customer file close.</h1>
          <p>Sign in to save uploaded records privately to your analyst account and return to your portfolio from any device.</p>
          <div className="auth-privacy-note"><ShieldCheck size={17} /><span><strong>Private by account</strong><small>Only your account can access its saved customer data.</small></span></div>
        </section>

        <section className="auth-panel">
          <div className="auth-mode-switch" role="group" aria-label="Account mode">
            <Button className={mode === "signin" ? "is-current" : ""} onClick={() => { setMode("signin"); setErrorMessage(""); setStatusMessage(""); }} variant="ghost">Sign in</Button>
            <Button className={mode === "signup" ? "is-current" : ""} onClick={() => { setMode("signup"); setErrorMessage(""); setStatusMessage(""); }} variant="ghost">Create account</Button>
          </div>
          <div className="auth-form-heading"><span>CHURN SIGNAL ACCESS</span><h2>{mode === "signin" ? "Welcome back." : "Create your account."}</h2><p>{mode === "signin" ? "Sign in to open your private workspace." : "Use an email address you can confirm."}</p></div>

          <form className="auth-form" onSubmit={submitEmail}>
            <label htmlFor="auth-email">Email</label>
            <Input autoComplete="email" id="auth-email" onChange={(event) => setEmail(event.currentTarget.value)} placeholder="you@company.com" required type="email" value={email} />
            <label htmlFor="auth-password">Password</label>
            <Input autoComplete={mode === "signin" ? "current-password" : "new-password"} id="auth-password" onChange={(event) => setPassword(event.currentTarget.value)} placeholder="Enter your password" required type="password" value={password} />
            <Button className="primary-action auth-submit" disabled={busy || authLoading} type="submit">
              {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
            </Button>
          </form>

          {errorMessage && <p className="auth-message is-error" role="alert">{errorMessage}</p>}
          {statusMessage && <p className="auth-message is-success" role="status">{statusMessage}</p>}

          <div className="auth-divider"><span>OR CONTINUE WITH</span></div>
          <div className="auth-providers">
            <Button className="provider-button google-button" disabled={busy || authLoading} onClick={() => void signInWithProvider("google")} variant="outline"><GoogleMark /> Continue with Google</Button>
            <Button className="provider-button lovable-button" disabled={busy || authLoading} onClick={() => void signInWithProvider("lovable")} variant="outline"><LovableMark className="lovable-mark" /> Continue with Lovable</Button>
          </div>
          <p className="auth-footer-note">No profile details are collected beyond your sign-in account.</p>
        </section>
      </div>
    </main>
  );
}
"use client";

import { useActionState } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { Alert, Button } from "@/components/ui";
import { signInAction, type SignInState } from "@/app/sign-in/actions";

const initialState: SignInState = { error: null };

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signInAction, initialState);

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next} />

      {state.error && <Alert tone="error" title="Could not sign in">{state.error}</Alert>}

      <div>
        <label htmlFor="email" className="label">
          University email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          className="input"
          placeholder="you@university.edu"
        />
      </div>

      <div>
        <label htmlFor="password" className="label">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="input"
          placeholder="Your password"
        />
      </div>

      <Button type="submit" loading={pending} className="w-full" icon={<LockKeyhole className="h-4 w-4" />}>
        {pending ? "Signing in…" : "Sign in to the portal"}
      </Button>

      <p className="flex items-center justify-center gap-1.5 text-center text-[13px] text-slate-500">
        Lecturer and administrator accounts only
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </p>
    </form>
  );
}

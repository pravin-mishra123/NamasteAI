"use client";
import { useState } from "react";
import { Provider } from "react-redux";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  loginSchema,
  signupSchema,
  type SignupInput,
  type LoginInput,
} from "@/lib/contracts/auth";
import { authApi, createAuthStore } from "./auth-api";
import { finishAuthChange, useSessionSync } from "./session-sync";

export function AuthForm({ login }: { login: boolean }) {
  useSessionSync(null);
  return <AccountForm login={login} />;
}
type AccountProps = {
  login: boolean;
  invitation?: { token: string; onSuccess: () => void };
};
export function AccountForm(props: AccountProps) {
  const [store] = useState(createAuthStore);
  return (
    <Provider store={store}>
      <Fields {...props} />
    </Provider>
  );
}

function Fields({ login, invitation }: AccountProps) {
  const [visible, setVisible] = useState(false);
  const [signIn] = authApi.useLoginMutation();
  const [signup] = authApi.useSignupMutation();
  const {
    register,
    getFieldState,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput | LoginInput>({
    resolver: zodResolver(login ? loginSchema : signupSchema),
    mode: "onTouched",
  });
  const submit = handleSubmit(async (values) => {
    const result =
      "name" in values
        ? await signup({ ...values, invitationToken: invitation?.token })
        : await signIn(values);
    if (!result.error) {
      if (invitation) return invitation.onSuccess();
      finishAuthChange(
        result.data.data.weddingId ? "/dashboard" : "/onboarding",
      );
      return;
    }
    const status = "status" in result.error ? result.error.status : null;
    if (status === 401) {
      setError("root", {
        message: "Incorrect email or password. Please try again.",
      });
      return;
    }
    if (status === 409) {
      setError(
        "email",
        { message: "An account with this email already exists." },
        { shouldFocus: true },
      );
      return;
    }
    setError("root", {
      message:
        status === 429
          ? "Too many attempts. Try again in 15 minutes."
          : status === 400
            ? "Please check your details and try again."
            : "The account service is unavailable. Please try again later.",
    });
  });
  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-5">
      {(
        [
          ["name", "Full name", "Aarav Sharma", "name"],
          ["email", "Email address", "you@example.com", "email"],
          [
            "password",
            "Password",
            login ? "Enter your password" : "Create a password",
            login ? "current-password" : "new-password",
          ],
        ] as const
      ).map(([field, label, placeholder, autoComplete]) => {
        if (login && field === "name") return null;
        const password = field === "password";
        const error = getFieldState(field).error;
        return (
          <div key={field}>
            <label htmlFor={field} className="mb-2 block text-sm font-medium">
              {label}
            </label>
            <div className="relative">
              <input
                {...register(field)}
                id={field}
                required
                readOnly={isSubmitting}
                type={
                  password && !visible
                    ? "password"
                    : field === "email"
                      ? "email"
                      : "text"
                }
                placeholder={invitation ? undefined : placeholder}
                autoComplete={autoComplete}
                aria-invalid={!!error}
                aria-describedby={
                  error
                    ? field + "-error"
                    : invitation && field === "email"
                      ? "invite-hint"
                      : password && !login
                        ? "password-hint"
                        : undefined
                }
                className="h-12 w-full rounded-lg border border-[#d7c1c5] bg-white px-4 pr-12 text-base placeholder:text-[#897d81] focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none aria-invalid:border-destructive"
              />
              {password && (
                <button
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                  className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-lg text-muted-foreground hover:text-primary"
                >
                  {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              )}
            </div>
            {invitation && field === "email" && (
              <p
                id="invite-hint"
                className="mt-2 text-xs text-muted-foreground"
              >
                Use the email address that received this invitation.
              </p>
            )}
            {error ? (
              <p
                role="alert"
                id={field + "-error"}
                className="mt-2 text-sm text-destructive"
              >
                {error.message}
              </p>
            ) : (
              password &&
              !login && (
                <p
                  id="password-hint"
                  className="mt-2 text-xs text-muted-foreground"
                >
                  Use 15–128 characters. Spaces are welcome.
                </p>
              )
            )}
          </div>
        );
      })}
      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}
      <Button className="h-12 w-full" type="submit" disabled={isSubmitting}>
        {isSubmitting ? (
          <>
            <LoaderCircle className="motion-safe:animate-spin" />
            {login ? "Logging in…" : "Creating account…"}
          </>
        ) : invitation ? (
          login ? (
            "Sign in and continue"
          ) : (
            "Create account and continue"
          )
        ) : login ? (
          "Log in"
        ) : (
          "Create account"
        )}
      </Button>
    </form>
  );
}

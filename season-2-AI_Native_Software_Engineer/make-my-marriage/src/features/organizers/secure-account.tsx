import { useState } from "react";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { signupSchema } from "@/lib/contracts/auth";

export function SecureAccount({
  onContinue,
  message,
}: {
  onContinue: (password: string) => void;
  message: string;
}) {
  const [error, setError] = useState(message);
  const [visible, setVisible] = useState([false, false]);
  return (
    <form
      method="post"
      className="space-y-5 text-left"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const parsed = signupSchema.shape.password.safeParse(form.get("new"));
        if (!parsed.success) return setError(parsed.error.issues[0].message);
        if (parsed.data !== form.get("confirm"))
          return setError("Passwords do not match.");
        onContinue(parsed.data);
      }}
    >
      {["new", "confirm"].map((field, i) => (
        <div key={field}>
          <label className="font-medium" htmlFor={field}>
            {i ? "Confirm new password" : "New password"} *
          </label>
          <div className="relative mt-2">
            <input
              className="h-12 w-full rounded-lg border px-4 pr-12 text-base"
              autoComplete="new-password"
              id={field}
              name={field}
              required
              type={visible[i] ? "text" : "password"}
            />
            <button
              type="button"
              className="absolute inset-y-0 right-0 grid w-12 place-items-center"
              aria-label={
                (visible[i] ? "Hide " : "Show ") +
                (i ? "confirmation" : "new password")
              }
              onClick={() =>
                setVisible(visible.map((v, j) => (i === j ? !v : v)))
              }
            >
              {visible[i] ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {!i && (
            <p className="mt-2 text-xs">
              Use 15–128 characters and choose a different password.
            </p>
          )}
        </div>
      ))}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <p className="flex gap-2 rounded-lg bg-[#faf6ee] p-4">
        <ShieldCheck className="shrink-0 text-[#906723]" />
        When you accept, your password will change and other devices will be
        signed out.
      </p>
      <button className="primary" type="submit">
        Secure account and continue
      </button>
    </form>
  );
}

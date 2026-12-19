"use client";
import { useRef, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight } from "lucide-react";
import { weddingSchema } from "@/lib/contracts/wedding";
import { finishAuthChange } from "@/features/auth/session-sync";
import { useHydrated } from "./use-hydrated";

import styles from "./wedding.module.css";

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className={styles.field}>
      {label} <span className="text-primary">*</span>
      {children}
      {error && (
        <small role="alert" className="block text-destructive">
          {error}
        </small>
      )}
    </label>
  );
}
export function WeddingForm() {
  const hydrated = useHydrated();
  const {
    register,
    getValues,
    setValue,
    setFocus,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(weddingSchema),
    mode: "onTouched",
    defaultValues: { timezone: "Asia/Kolkata" },
  });
  const previous = useRef("");
  function suggestTitle() {
    const bride = getValues("brideName")?.trim();
    const groom = getValues("groomName")?.trim();
    if (!bride || !groom) {
      const missing = !bride ? "brideName" : "groomName";
      setError(missing, { message: "Enter both names to suggest a title." });
      setFocus(missing);
      return;
    }
    const short = bride + " & " + groom;
    const long = short + "'s Wedding";
    const title = previous.current === long ? short : long;
    previous.current = title;
    setValue("name", title, { shouldValidate: true, shouldDirty: true });
  }
  const submit = handleSubmit(async (input) => {
    try {
      const response = await fetch("/api/v1/wedding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (response.status === 401) return finishAuthChange("/login");
      if (response.status === 201 || response.status === 409)
        return finishAuthChange("/dashboard");
      if (response.status === 400) {
        const result = await response.json().catch(() => null);
        setError("root", {
          message:
            result?.error?.details?.[0]?.message ??
            "Check the wedding details and try again.",
        });
        return;
      }
      setError("root", {
        message:
          response.status === 403
            ? "Please open the app at its configured address and sign in again."
            : "The wedding service couldn’t save your details. Please try again shortly.",
      });
    } catch {
      setError("root", {
        message:
          "Couldn’t reach the server. Check your connection and try again.",
      });
    }
  });
  return (
    <form method="post" onSubmit={submit} noValidate className={styles.form}>
      <section aria-label="Wedding details">
        <Field label="Bride's name" error={errors.brideName?.message}>
          <input required {...register("brideName")} />
        </Field>
        <Field label="Groom's name" error={errors.groomName?.message}>
          <input required {...register("groomName")} />
        </Field>
        <Field label="Wedding date" error={errors.weddingDate?.message}>
          <input type="date" required {...register("weddingDate")} />
        </Field>
        <Field
          label="Wedding city / location"
          error={errors.location?.city?.message}
        >
          <input
            required
            placeholder="e.g. Udaipur, Rajasthan"
            {...register("location.city")}
          />
        </Field>
      </section>
      <div className={styles.field}>
        <div className={styles.titleRow}>
          <label htmlFor="wedding-title">
            Wedding title <span>(optional)</span>
          </label>
          <button type="button" onClick={suggestTitle}>
            <span aria-hidden>✨</span> Suggest from names
          </button>
        </div>
        <input
          id="wedding-title"
          placeholder="A title for your celebration"
          {...register("name")}
        />
        {errors.name && <small role="alert">{errors.name.message}</small>}
      </div>
      <label className={styles.field}>
        Description <span>(optional)</span>
        <textarea
          placeholder="Share a short note about your celebration..."
          rows={3}
          {...register("description")}
        />
        {errors.description && (
          <small role="alert">{errors.description.message}</small>
        )}
      </label>
      <label className={styles.field}>
        Time zone
        <select {...register("timezone")}>
          <option value="Asia/Kolkata">
            India Standard Time (Asia/Kolkata)
          </option>
          <option value="America/New_York">
            Eastern Time (America/New_York)
          </option>
          <option value="Europe/London">
            Greenwich Mean Time (Europe/London)
          </option>
          <option value="Asia/Dubai">Gulf Standard Time (Asia/Dubai)</option>
        </select>
      </label>
      {errors.root && <p role="alert">{errors.root.message}</p>}
      <button type="submit" disabled={!hydrated || isSubmitting}>
        {isSubmitting ? "Creating wedding…" : "Create wedding"}
        <ArrowRight size={19} />
      </button>
    </form>
  );
}

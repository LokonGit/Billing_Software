"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, KeyRound, UserRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { FormInput } from "@/components/common/FormField";
import { DEFAULT_PASSWORD } from "@/constants/defaults";
import { useTheme } from "@/context/ThemeContext";
import { useSettingsStore } from "@/lib/store/useSettingsStore";

const schema = z.object({
  username: z.string().trim().min(1, "Enter your user name"),
  password: z.string().min(1, "Enter your password"),
});
type LoginValues = z.infer<typeof schema>;

/** Sign-in dialog on the desktop background. Users and passwords are managed in Settings → Users. */
export default function LoginPage() {
  const router = useRouter();
  const login = useSettingsStore((s) => s.login);
  const users = useSettingsStore((s) => s.users);
  const company = useSettingsStore((s) => s.general.companyName);
  const { resolved, toggle } = useTheme();
  const [show, setShow] = useState(false);
  const [authError, setAuthError] = useState("");
  const firstRun = users.length === 1 && users[0].id === "usr1" && (users[0].password ?? DEFAULT_PASSWORD) === DEFAULT_PASSWORD && !users[0].lastLogin;
  const { register, handleSubmit, formState } = useForm<LoginValues>({ resolver: zodResolver(schema), defaultValues: { username: "", password: "" } });

  const onSubmit = (values: LoginValues) => {
    setAuthError("");
    const name = values.username.trim().toLowerCase();
    const user = users.find((u) => u.name.toLowerCase() === name || u.email.toLowerCase() === name);
    if (!user || values.password !== (user.password ?? DEFAULT_PASSWORD)) return setAuthError("Invalid user name or password.");
    if (user.status === "Disabled") return setAuthError("This user is disabled. Ask the administrator to enable it.");
    login(user.id);
    router.replace("/dashboard");
  };

  return (
    <div className="desk-bg flex min-h-screen flex-col">
      <div className="bar-title flex h-[24px] items-center gap-2 border-b border-border-strong/60 px-2 text-[11px]">
        <img src="/logo.svg" alt="" className="h-4 w-4" />
        <span className="flex-1 font-bold uppercase">BillBook – Accounting &amp; Billing</span>
        <button onClick={toggle} className="px-1 text-[11px] underline">{resolved === "dark" ? "Light mode" : "Dark mode"}</button>
      </div>
      <main className="flex flex-1 items-center justify-center p-4">
        <section className="win w-full max-w-[400px] shadow-pop" aria-label="Login">
          <div className="win-title bar-title">
            <KeyRound className="h-3.5 w-3.5 text-th" />
            <span className="font-bold">Login</span>
          </div>
          <div className="cream-strip border-b border-border px-3 py-2 text-center">
            <p className="text-[16px]">{company || "BillBook"}</p>
            <p className="text-[11px] text-fg-muted">Enter your user name and password</p>
          </div>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-2.5 p-4">
            <div className="grid grid-cols-[6.5rem_1fr] items-start gap-x-2 gap-y-2.5">
              <label htmlFor="username" className="pt-1 text-[12px] font-bold">User Name</label>
              <FormInput id="username" autoFocus autoComplete="username" {...register("username")} error={formState.errors.username?.message} leftIcon={<UserRound />} />
              <label htmlFor="password" className="pt-1 text-[12px] font-bold">Password</label>
              <FormInput
                id="password"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                {...register("password")}
                error={formState.errors.password?.message}
                leftIcon={<KeyRound />}
                rightSlot={
                  <button type="button" onClick={() => setShow((s) => !s)} className="p-1 text-fg-subtle hover:text-fg" aria-label={show ? "Hide password" : "Show password"}>
                    {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                }
              />
            </div>
            {authError && <p className="border border-red-400 bg-red-50 px-2 py-1 text-[11px] font-bold text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300" role="alert">{authError}</p>}
            {firstRun && (
              <p className="border border-dashed border-border-strong bg-cream px-2 py-1 text-[11px]">
                First sign-in: user <b>admin</b>, password <b>admin</b>. Change it under Utility → Users &amp; Passwords.
              </p>
            )}
            <div className="flex justify-end gap-1.5 pt-1">
              <Button type="submit" size="lg" loading={formState.isSubmitting}>Login</Button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}

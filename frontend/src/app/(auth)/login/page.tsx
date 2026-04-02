"use client";

import { Building2, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Field, inputClassName } from "@/components/ui/field";
import { loginRequest } from "@/lib/api";


interface LoginFormValues {
  username: string;
  password: string;
}

const emptySubscribe = () => () => undefined;


export default function LoginPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const isHydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    defaultValues: {
      username: "admin",
      password: "Hotel@123",
    },
  });

  async function onSubmit(values: LoginFormValues) {
    try {
      await loginRequest(values);
      await refreshUser();
      toast.success("Signed in successfully.");
      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Sign-in failed.");
    }
  }

  return (
    <main className="grid min-h-screen bg-[radial-gradient(circle_at_top,_rgba(245,193,88,0.22),_transparent_28%),linear-gradient(135deg,#08111f_0%,#10213a_44%,#12354f_100%)] px-6 py-12 text-white lg:grid-cols-[1.1fr_0.9fr]">
      <section className="hidden flex-col justify-between rounded-[2rem] border border-white/10 bg-white/5 p-10 backdrop-blur lg:flex">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
              <Building2 className="h-7 w-7 text-amber-300" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.28em] text-slate-300">Harbor Light</p>
              <h1 className="font-serif text-5xl font-semibold">Hotel Management Cloud</h1>
            </div>
          </div>
          <p className="max-w-xl text-lg text-slate-200">
            Coordinate arrivals, room inventory, billing, and reporting from one live operations console built for
            front desk and hotel leadership teams.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {[
            "Role-based dashboards for admin, reception, and staff",
            "Reservations, check-in, check-out, and room control",
            "Automated invoices, payments, and occupancy insights",
            "Responsive SaaS-style workspace with modern charts",
          ].map((item) => (
            <div key={item} className="rounded-3xl border border-white/10 bg-white/5 p-5 text-sm text-slate-200">
              {item}
            </div>
          ))}
        </div>
      </section>

      <section className="flex items-center justify-center lg:px-12">
        <div className="w-full max-w-md rounded-[2rem] border border-white/10 bg-white p-8 text-slate-950 shadow-2xl shadow-slate-950/20">
          <div className="mb-8 space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Secure sign-in
            </div>
            <h2 className="text-3xl font-semibold tracking-tight">Welcome back</h2>
            <p className="text-sm text-slate-500">
              Use the seeded hotel accounts to access the operations workspace.
            </p>
          </div>

          {isHydrated ? (
            <form className="space-y-5" onSubmit={handleSubmit(onSubmit)}>
              <Field label="Username" error={errors.username?.message}>
                <input
                  suppressHydrationWarning
                  autoComplete="username"
                  className={inputClassName}
                  placeholder="admin"
                  {...register("username", { required: "Username is required." })}
                />
              </Field>
              <Field label="Password" error={errors.password?.message}>
                <input
                  suppressHydrationWarning
                  type="password"
                  autoComplete="current-password"
                  className={inputClassName}
                  placeholder="Hotel@123"
                  {...register("password", { required: "Password is required." })}
                />
              </Field>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Signing in..." : "Sign in to dashboard"}
              </Button>
            </form>
          ) : (
            <div className="space-y-5" aria-hidden="true">
              <div className="space-y-2">
                <div className="h-4 w-20 rounded-full bg-slate-200" />
                <div className="h-12 rounded-2xl bg-slate-100" />
              </div>
              <div className="space-y-2">
                <div className="h-4 w-20 rounded-full bg-slate-200" />
                <div className="h-12 rounded-2xl bg-slate-100" />
              </div>
              <div className="h-11 rounded-2xl bg-slate-900/90" />
            </div>
          )}

          <div className="mt-8 rounded-3xl bg-slate-50 p-4 text-sm text-slate-600">
            Demo credentials: `admin`, `reception`, or `staff` with password `Hotel@123`.
          </div>
        </div>
      </section>
    </main>
  );
}

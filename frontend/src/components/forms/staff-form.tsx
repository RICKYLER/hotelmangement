"use client";

import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { apiFetch } from "@/lib/api";
import { roles, shifts } from "@/lib/constants";
import type { StaffMember, StaffStatus, UserRole, ShiftType } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, inputClassName } from "@/components/ui/field";


interface StaffFormValues {
  full_name: string;
  position: string;
  shift: ShiftType;
  contact_number: string;
  email: string;
  role: UserRole;
  status: StaffStatus;
}


export function StaffForm({
  onSuccess,
  initialValues,
}: {
  onSuccess: () => Promise<void> | void;
  initialValues?: StaffMember | null;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<StaffFormValues>({
    defaultValues: initialValues
      ? {
          full_name: initialValues.full_name,
          position: initialValues.position,
          shift: initialValues.shift,
          contact_number: initialValues.contact_number,
          email: initialValues.email,
          role: initialValues.role,
          status: initialValues.status,
        }
      : {
          full_name: "",
          position: "",
          shift: "Morning",
          contact_number: "",
          email: "",
          role: "Staff",
          status: "Active",
        },
  });

  async function onSubmit(values: StaffFormValues) {
    try {
      if (initialValues) {
        await apiFetch(`staff/${initialValues.id}`, {
          method: "PATCH",
          body: JSON.stringify(values),
        });
        toast.success("Staff member updated.");
      } else {
        await apiFetch("staff", {
          method: "POST",
          body: JSON.stringify(values),
        });
        toast.success("Staff member added.");
      }
      reset();
      await onSuccess();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save staff member.");
    }
  }

  return (
    <Card className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">People ops</p>
        <h3 className="mt-2 text-xl font-semibold text-slate-950">
          {initialValues ? "Edit staff profile" : "Add staff member"}
        </h3>
      </div>
      <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit(onSubmit)}>
        <Field label="Full name">
          <input className={inputClassName} {...register("full_name")} />
        </Field>
        <Field label="Position">
          <input className={inputClassName} {...register("position")} />
        </Field>
        <Field label="Shift">
          <select className={inputClassName} {...register("shift")}>
            {shifts.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Contact number">
          <input className={inputClassName} {...register("contact_number")} />
        </Field>
        <Field label="Email">
          <input className={inputClassName} type="email" {...register("email")} />
        </Field>
        <Field label="Role">
          <select className={inputClassName} {...register("role")}>
            {roles.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select className={inputClassName} {...register("status")}>
            {["Active", "On Leave", "Inactive"].map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>
        <div className="md:col-span-2">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : initialValues ? "Save changes" : "Add staff member"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

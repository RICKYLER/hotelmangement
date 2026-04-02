"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, inputClassName, textareaClassName } from "@/components/ui/field";
import { apiFetch } from "@/lib/api";
import { roomTypes } from "@/lib/constants";
import type { Guest } from "@/lib/types";


interface GuestFormValues {
  full_name: string;
  phone_number: string;
  email: string;
  address: string;
  id_type: string;
  id_number: string;
  vip: boolean;
  vip_tier: string;
  preferences: string;
  notes: string;
  preferred_room_type: string;
  document_url: string;
}


export function GuestForm({
  mode,
  initialValues,
}: {
  mode: "create" | "edit";
  initialValues?: Guest | null;
}) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<GuestFormValues>({
    defaultValues: initialValues
      ? {
          full_name: initialValues.full_name,
          phone_number: initialValues.phone_number,
          email: initialValues.email,
          address: initialValues.address,
          id_type: initialValues.id_type,
          id_number: initialValues.id_number,
          vip: initialValues.vip,
          vip_tier: initialValues.vip_tier ?? "",
          preferences: initialValues.preferences ?? "",
          notes: initialValues.notes ?? "",
          preferred_room_type: initialValues.preferred_room_type ?? "",
          document_url: initialValues.document_url ?? "",
        }
      : {
          full_name: "",
          phone_number: "",
          email: "",
          address: "",
          id_type: "Passport",
          id_number: "",
          vip: false,
          vip_tier: "",
          preferences: "",
          notes: "",
          preferred_room_type: "",
          document_url: "",
        },
  });

  async function onSubmit(values: GuestFormValues) {
    const payload = {
      ...values,
      vip_tier: values.vip ? values.vip_tier || null : null,
      preferences: values.preferences || null,
      notes: values.notes || null,
      preferred_room_type: values.preferred_room_type || null,
      document_url: values.document_url || null,
    };

    try {
      if (mode === "create") {
        await apiFetch("guests", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success("Guest created successfully.");
      } else if (initialValues) {
        await apiFetch(`guests/${initialValues.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        toast.success("Guest updated successfully.");
      }
      router.push("/guests");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save guest.");
    }
  }

  return (
    <Card>
      <form className="grid gap-6 md:grid-cols-2" onSubmit={handleSubmit(onSubmit)}>
        <Field label="Full name" error={errors.full_name?.message}>
          <input
            className={inputClassName}
            placeholder="Emma Wilson"
            {...register("full_name", { required: "Guest name is required." })}
          />
        </Field>
        <Field label="Phone number" error={errors.phone_number?.message}>
          <input
            className={inputClassName}
            placeholder="+65 9123 4567"
            {...register("phone_number", { required: "Phone number is required." })}
          />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <input
            type="email"
            className={inputClassName}
            placeholder="guest@example.com"
            {...register("email", { required: "Email is required." })}
          />
        </Field>
        <Field label="ID type" error={errors.id_type?.message}>
          <select className={inputClassName} {...register("id_type", { required: true })}>
            {["Passport", "National ID", "Driver's License"].map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>
        <Field label="ID number" error={errors.id_number?.message}>
          <input
            className={inputClassName}
            placeholder="P123456"
            {...register("id_number", { required: "ID number is required." })}
          />
        </Field>
        <Field label="Preferred room type">
          <select className={inputClassName} {...register("preferred_room_type")}>
            <option value="">No preference</option>
            {roomTypes.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Address" error={errors.address?.message} className="md:col-span-2">
          <textarea
            className={textareaClassName}
            placeholder="Complete guest address"
            {...register("address", { required: "Address is required." })}
          />
        </Field>
        <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700">
          <input type="checkbox" className="h-4 w-4 rounded border-slate-300" {...register("vip")} />
          Mark as VIP guest
        </label>
        <Field label="VIP tier">
          <input className={inputClassName} placeholder="Gold" {...register("vip_tier")} />
        </Field>
        <Field label="Preferences" className="md:col-span-2">
          <textarea
            className={textareaClassName}
            placeholder="Pillow, room location, food, transport, or arrival preferences"
            {...register("preferences")}
          />
        </Field>
        <Field label="Guest notes" className="md:col-span-2">
          <textarea
            className={textareaClassName}
            placeholder="Repeat-stay notes, service recovery details, loyalty context, or billing alerts"
            {...register("notes")}
          />
        </Field>
        <Field label="Document URL" className="md:col-span-2">
          <input
            className={inputClassName}
            placeholder="https://example.com/guest-document.pdf"
            {...register("document_url")}
          />
        </Field>
        <div className="md:col-span-2 flex justify-end gap-3">
          <Button variant="secondary" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : mode === "create" ? "Create guest" : "Save changes"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

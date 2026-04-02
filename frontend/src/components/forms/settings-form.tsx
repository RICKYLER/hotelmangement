"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, inputClassName } from "@/components/ui/field";
import { apiFetch } from "@/lib/api";
import type { HotelSettings } from "@/lib/types";


export function SettingsForm({
  initialValues,
  onSuccess,
}: {
  initialValues: HotelSettings;
  onSuccess?: () => Promise<void> | void;
}) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<HotelSettings>({
    defaultValues: initialValues,
  });

  async function onSubmit(values: HotelSettings) {
    try {
      await apiFetch("settings", {
        method: "PATCH",
        body: JSON.stringify({
          hotel_name: values.hotel_name,
          address: values.address,
          phone_number: values.phone_number,
          email: values.email,
          currency: values.currency,
          tax_rate: Number(values.tax_rate),
          service_fee_rate: Number(values.service_fee_rate),
          low_availability_threshold: Number(values.low_availability_threshold),
          check_in_time: values.check_in_time,
          check_out_time: values.check_out_time,
        }),
      });
      toast.success("Hotel settings updated.");
      await onSuccess?.();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update settings.");
    }
  }

  return (
    <Card>
      <form className="grid gap-6 md:grid-cols-2" onSubmit={handleSubmit(onSubmit)}>
        <Field label="Hotel name">
          <input className={inputClassName} {...register("hotel_name")} />
        </Field>
        <Field label="Email">
          <input className={inputClassName} type="email" {...register("email")} />
        </Field>
        <Field label="Phone number">
          <input className={inputClassName} {...register("phone_number")} />
        </Field>
        <Field label="Currency">
          <input className={inputClassName} {...register("currency")} />
        </Field>
        <Field label="Tax rate">
          <input className={inputClassName} type="number" step="0.01" {...register("tax_rate", { valueAsNumber: true })} />
        </Field>
        <Field label="Service fee rate">
          <input
            className={inputClassName}
            type="number"
            step="0.01"
            {...register("service_fee_rate", { valueAsNumber: true })}
          />
        </Field>
        <Field label="Low availability threshold">
          <input
            className={inputClassName}
            type="number"
            {...register("low_availability_threshold", { valueAsNumber: true })}
          />
        </Field>
        <Field label="Address" className="md:col-span-2">
          <input className={inputClassName} {...register("address")} />
        </Field>
        <Field label="Check-in time">
          <input className={inputClassName} {...register("check_in_time")} />
        </Field>
        <Field label="Check-out time">
          <input className={inputClassName} {...register("check_out_time")} />
        </Field>
        <div className="md:col-span-2 flex justify-end">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save settings"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

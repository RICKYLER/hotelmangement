"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, inputClassName, textareaClassName } from "@/components/ui/field";
import { roomStatuses, roomTypes } from "@/lib/constants";
import { apiFetch } from "@/lib/api";
import type { Room } from "@/lib/types";


interface RoomFormProps {
  mode: "create" | "edit";
  initialValues?: Room | null;
}


interface RoomFormValues {
  room_number: string;
  room_type: Room["room_type"];
  floor: number;
  price_per_night: number;
  capacity: number;
  status: Room["status"];
  description: string;
}


export function RoomForm({ mode, initialValues }: RoomFormProps) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RoomFormValues>({
    defaultValues: initialValues
      ? {
          room_number: initialValues.room_number,
          room_type: initialValues.room_type,
          floor: initialValues.floor,
          price_per_night: initialValues.price_per_night,
          capacity: initialValues.capacity,
          status: initialValues.status,
          description: initialValues.description ?? "",
        }
      : {
          room_number: "",
          room_type: "Standard",
          floor: 1,
          price_per_night: 145,
          capacity: 2,
          status: "Available",
          description: "",
        },
  });

  async function onSubmit(values: RoomFormValues) {
    try {
      if (mode === "create") {
        await apiFetch("rooms", {
          method: "POST",
          body: JSON.stringify(values),
        });
        toast.success("Room created successfully.");
      } else if (initialValues) {
        await apiFetch(`rooms/${initialValues.id}`, {
          method: "PATCH",
          body: JSON.stringify(values),
        });
        toast.success("Room updated successfully.");
      }
      router.push("/rooms");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save room.");
    }
  }

  return (
    <Card>
      <form className="grid gap-6 md:grid-cols-2" onSubmit={handleSubmit(onSubmit)}>
        <Field label="Room number" error={errors.room_number?.message}>
          <input
            className={inputClassName}
            placeholder="204"
            {...register("room_number", { required: "Room number is required." })}
          />
        </Field>
        <Field label="Room type" error={errors.room_type?.message}>
          <select className={inputClassName} {...register("room_type", { required: true })}>
            {roomTypes.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Floor" error={errors.floor?.message}>
          <input
            type="number"
            className={inputClassName}
            {...register("floor", {
              required: "Floor is required.",
              valueAsNumber: true,
              min: { value: 1, message: "Floor must be at least 1." },
            })}
          />
        </Field>
        <Field label="Rate per night" error={errors.price_per_night?.message}>
          <input
            type="number"
            className={inputClassName}
            {...register("price_per_night", {
              required: "Price is required.",
              valueAsNumber: true,
              min: { value: 1, message: "Price must be greater than 0." },
            })}
          />
        </Field>
        <Field label="Capacity" error={errors.capacity?.message}>
          <input
            type="number"
            className={inputClassName}
            {...register("capacity", {
              required: "Capacity is required.",
              valueAsNumber: true,
              min: { value: 1, message: "Capacity must be at least 1." },
            })}
          />
        </Field>
        <Field label="Status" error={errors.status?.message}>
          <select className={inputClassName} {...register("status", { required: true })}>
            {roomStatuses.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Description" error={errors.description?.message} className="md:col-span-2">
          <textarea
            className={textareaClassName}
            placeholder="Describe amenities, bed type, or location details."
            {...register("description")}
          />
        </Field>
        <div className="md:col-span-2 flex justify-end gap-3">
          <Button variant="secondary" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : mode === "create" ? "Create room" : "Save changes"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

"use client";

import { useState } from "react";
import { toast } from "sonner";

import { SettingsForm } from "@/components/forms/settings-form";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, inputClassName } from "@/components/ui/field";
import { LoadingCard } from "@/components/ui/loading-card";
import { apiFetch } from "@/lib/api";
import { roomTypes } from "@/lib/constants";
import { useResource } from "@/lib/hooks";
import type { HotelSettings, PricingRule } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/utils";


interface SettingsPageData {
  settings: HotelSettings | null;
  pricingRules: PricingRule[];
}

interface PricingRuleFormState {
  room_type: string;
  season_name: string;
  effective_from: string;
  effective_to: string;
  base_price: string;
  weekend_price: string;
  corporate_discount_rate: string;
  early_check_in_fee: string;
  late_check_out_fee: string;
}


function emptyRuleForm(): PricingRuleFormState {
  const today = new Date().toISOString().slice(0, 10);
  return {
    room_type: "Standard",
    season_name: "",
    effective_from: today,
    effective_to: today,
    base_price: "",
    weekend_price: "",
    corporate_discount_rate: "0",
    early_check_in_fee: "0",
    late_check_out_fee: "0",
  };
}


export default function SettingsPage() {
  const [editingRuleId, setEditingRuleId] = useState<number | null>(null);
  const [ruleForm, setRuleForm] = useState<PricingRuleFormState>(emptyRuleForm);
  const { data, error, isLoading, refetch } = useResource<SettingsPageData>(
    { settings: null, pricingRules: [] },
    async () => {
      const [settings, pricingRules] = await Promise.all([
        apiFetch<HotelSettings>("settings"),
        apiFetch<PricingRule[]>("settings/pricing-rules"),
      ]);
      return { settings, pricingRules };
    },
    [],
  );

  function setRuleField(field: keyof PricingRuleFormState, value: string) {
    setRuleForm((current) => ({ ...current, [field]: value }));
  }

  function beginEdit(rule: PricingRule) {
    setEditingRuleId(rule.id);
    setRuleForm({
      room_type: rule.room_type,
      season_name: rule.season_name,
      effective_from: rule.effective_from,
      effective_to: rule.effective_to,
      base_price: String(rule.base_price),
      weekend_price: rule.weekend_price ? String(rule.weekend_price) : "",
      corporate_discount_rate: String(rule.corporate_discount_rate),
      early_check_in_fee: String(rule.early_check_in_fee),
      late_check_out_fee: String(rule.late_check_out_fee),
    });
  }

  function resetRuleEditor() {
    setEditingRuleId(null);
    setRuleForm(emptyRuleForm());
  }

  async function saveRule() {
    try {
      const payload = {
        room_type: ruleForm.room_type,
        season_name: ruleForm.season_name,
        effective_from: ruleForm.effective_from,
        effective_to: ruleForm.effective_to,
        base_price: Number(ruleForm.base_price),
        weekend_price: ruleForm.weekend_price ? Number(ruleForm.weekend_price) : null,
        corporate_discount_rate: Number(ruleForm.corporate_discount_rate),
        early_check_in_fee: Number(ruleForm.early_check_in_fee),
        late_check_out_fee: Number(ruleForm.late_check_out_fee),
      };
      if (editingRuleId) {
        await apiFetch(`settings/pricing-rules/${editingRuleId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        toast.success("Pricing rule updated.");
      } else {
        await apiFetch("settings/pricing-rules", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success("Pricing rule created.");
      }
      resetRuleEditor();
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save pricing rule.");
    }
  }

  function exportConfig() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "hotel-settings-backup.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Configuration"
        title="Hotel settings"
        description="Maintain hotel profile, billing policy, seasonal pricing, service fees, and export-ready operating configuration."
      />
      {isLoading ? (
        <LoadingCard />
      ) : error || !data.settings ? (
        <Card>
          <p className="text-sm text-rose-600">{error ?? "Settings unavailable."}</p>
        </Card>
      ) : (
        <>
          <SettingsForm initialValues={data.settings} onSuccess={refetch} />
          <Card className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Default tax rate</p>
              <p className="mt-2 text-xl font-semibold text-slate-950">{Math.round(data.settings.tax_rate * 100)}%</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Service fee rate</p>
              <p className="mt-2 text-xl font-semibold text-slate-950">
                {Math.round(data.settings.service_fee_rate * 100)}%
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Low room threshold</p>
              <p className="mt-2 text-xl font-semibold text-slate-950">
                {data.settings.low_availability_threshold} rooms
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Pricing rule count</p>
              <p className="mt-2 text-xl font-semibold text-slate-950">{data.pricingRules.length}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Check-in / Check-out</p>
              <p className="mt-2 text-xl font-semibold text-slate-950">
                {data.settings.check_in_time} / {data.settings.check_out_time}
              </p>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-slate-950 p-4 text-white">
              <div>
                <p className="text-sm text-slate-300">Backup and export</p>
                <p className="mt-2 text-xl font-semibold">JSON snapshot</p>
              </div>
              <Button variant="secondary" onClick={exportConfig}>
                Export
              </Button>
            </div>
          </Card>

          <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
            <Card>
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Room pricing rules</p>
                  <h3 className="mt-2 text-xl font-semibold text-slate-950">
                    {editingRuleId ? "Edit pricing rule" : "Create seasonal rule"}
                  </h3>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Room type">
                    <select
                      className={inputClassName}
                      value={ruleForm.room_type}
                      onChange={(event) => setRuleField("room_type", event.target.value)}
                    >
                      {roomTypes.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Season name">
                    <input
                      className={inputClassName}
                      value={ruleForm.season_name}
                      onChange={(event) => setRuleField("season_name", event.target.value)}
                    />
                  </Field>
                  <Field label="Effective from">
                    <input
                      type="date"
                      className={inputClassName}
                      value={ruleForm.effective_from}
                      onChange={(event) => setRuleField("effective_from", event.target.value)}
                    />
                  </Field>
                  <Field label="Effective to">
                    <input
                      type="date"
                      className={inputClassName}
                      value={ruleForm.effective_to}
                      onChange={(event) => setRuleField("effective_to", event.target.value)}
                    />
                  </Field>
                  <Field label="Base price">
                    <input
                      type="number"
                      className={inputClassName}
                      value={ruleForm.base_price}
                      onChange={(event) => setRuleField("base_price", event.target.value)}
                    />
                  </Field>
                  <Field label="Weekend price">
                    <input
                      type="number"
                      className={inputClassName}
                      value={ruleForm.weekend_price}
                      onChange={(event) => setRuleField("weekend_price", event.target.value)}
                    />
                  </Field>
                  <Field label="Corporate discount rate">
                    <input
                      type="number"
                      step="0.01"
                      className={inputClassName}
                      value={ruleForm.corporate_discount_rate}
                      onChange={(event) => setRuleField("corporate_discount_rate", event.target.value)}
                    />
                  </Field>
                  <Field label="Early check-in fee">
                    <input
                      type="number"
                      className={inputClassName}
                      value={ruleForm.early_check_in_fee}
                      onChange={(event) => setRuleField("early_check_in_fee", event.target.value)}
                    />
                  </Field>
                  <Field label="Late check-out fee">
                    <input
                      type="number"
                      className={inputClassName}
                      value={ruleForm.late_check_out_fee}
                      onChange={(event) => setRuleField("late_check_out_fee", event.target.value)}
                    />
                  </Field>
                </div>
                <div className="flex justify-end gap-3">
                  <Button variant="secondary" onClick={resetRuleEditor}>
                    Clear
                  </Button>
                  <Button onClick={() => void saveRule()}>
                    {editingRuleId ? "Save changes" : "Create rule"}
                  </Button>
                </div>
              </div>
            </Card>

            <Card className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Published rules</p>
                <h3 className="mt-2 text-xl font-semibold text-slate-950">Seasonal pricing matrix</h3>
              </div>
              <div className="grid gap-3">
                {data.pricingRules.map((rule) => (
                  <div key={rule.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-semibold text-slate-900">{rule.season_name}</p>
                        <p className="text-sm text-slate-500">
                          {rule.room_type} - {formatDate(rule.effective_from)} to {formatDate(rule.effective_to)}
                        </p>
                      </div>
                      <Button variant="secondary" onClick={() => beginEdit(rule)}>
                        Edit
                      </Button>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Base</p>
                        <p className="mt-1 font-semibold text-slate-900">{formatCurrency(rule.base_price)}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Weekend</p>
                        <p className="mt-1 font-semibold text-slate-900">
                          {formatCurrency(rule.weekend_price ?? 0)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Corporate</p>
                        <p className="mt-1 font-semibold text-slate-900">
                          {Math.round(rule.corporate_discount_rate * 100)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Arrival / departure fees</p>
                        <p className="mt-1 font-semibold text-slate-900">
                          {formatCurrency(rule.early_check_in_fee)} / {formatCurrency(rule.late_check_out_fee)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
                {data.pricingRules.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-sm text-slate-500">
                    No pricing rules have been configured yet.
                  </div>
                ) : null}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import type { MessageDelivery, MessagePreview, MessageTemplate } from "@/lib/types";


export function CommunicationPanel({
  resourceType,
  resourceId,
  title,
  description,
  defaultTemplateKey,
}: {
  resourceType: string;
  resourceId: number | null | undefined;
  title: string;
  description: string;
  defaultTemplateKey?: string;
}) {
  const [templateKey, setTemplateKey] = useState(defaultTemplateKey ?? "");
  const [toAddress, setToAddress] = useState("");
  const [preview, setPreview] = useState<MessagePreview | null>(null);
  const [delivery, setDelivery] = useState<MessageDelivery | null>(null);
  const [working, setWorking] = useState(false);

  const { data: templates } = useResource<MessageTemplate[]>(
    [],
    () => apiFetch<MessageTemplate[]>("communications/templates"),
    [],
  );

  useEffect(() => {
    if (!templateKey && templates[0]?.key) {
      setTemplateKey(defaultTemplateKey ?? templates[0].key);
    }
  }, [defaultTemplateKey, templateKey, templates]);

  async function previewMessage() {
    if (!resourceId || !templateKey) return;
    setWorking(true);
    try {
      const nextPreview = await apiFetch<MessagePreview>("communications/preview", {
        method: "POST",
        body: JSON.stringify({
          template_key: templateKey,
          resource_type: resourceType,
          resource_id: resourceId,
          to_address: toAddress || null,
        }),
      });
      setPreview(nextPreview);
      setToAddress(nextPreview.to_address);
    } catch (previewError) {
      toast.error(previewError instanceof Error ? previewError.message : "Unable to preview message.");
    } finally {
      setWorking(false);
    }
  }

  async function sendMessage() {
    if (!resourceId || !templateKey) return;
    setWorking(true);
    try {
      const nextDelivery = await apiFetch<MessageDelivery>("communications/send", {
        method: "POST",
        body: JSON.stringify({
          template_key: templateKey,
          resource_type: resourceType,
          resource_id: resourceId,
          to_address: toAddress || null,
        }),
      });
      setDelivery(nextDelivery);
      toast.success(nextDelivery.status === "Sent" ? "Message sent." : "Delivery attempted.");
    } catch (sendError) {
      toast.error(sendError instanceof Error ? sendError.message : "Unable to send message.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <Card className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Communications</p>
        <h3 className="mt-2 text-xl font-semibold text-slate-950">{title}</h3>
        <p className="mt-2 text-sm text-slate-500">{description}</p>
      </div>

      {!resourceId ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
          Save the parent record first before sending communications.
        </div>
      ) : (
        <>
          <select
            className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
            value={templateKey}
            onChange={(event) => setTemplateKey(event.target.value)}
          >
            <option value="">Select a template</option>
            {templates.map((template) => (
              <option key={template.id} value={template.key}>
                {template.key}
              </option>
            ))}
          </select>
          <input
            className="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm"
            placeholder="Recipient address"
            value={toAddress}
            onChange={(event) => setToAddress(event.target.value)}
          />
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" disabled={working || !templateKey} onClick={() => void previewMessage()}>
              Preview
            </Button>
            <Button disabled={working || !templateKey} onClick={() => void sendMessage()}>
              Send
            </Button>
          </div>
        </>
      )}

      {preview ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="font-semibold text-slate-900">{preview.subject ?? preview.template_key}</p>
          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{preview.body}</p>
        </div>
      ) : null}

      {delivery ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          Delivery status: <span className="font-semibold text-slate-900">{delivery.status}</span>
          {delivery.error_message ? <p className="mt-2 text-rose-600">{delivery.error_message}</p> : null}
        </div>
      ) : null}
    </Card>
  );
}

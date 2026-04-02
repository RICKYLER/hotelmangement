"use client";

import {
  createContext,
  startTransition,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import type { LiveEvent, NotificationItem, SocketTokenResponse } from "@/lib/types";


type LiveTopic = "dashboard" | "reservations" | "operations" | "approvals" | "billing" | "night_audit";

interface LiveUpdatesContextValue {
  connected: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  revisions: Record<LiveTopic, number>;
  markNotificationRead: (notificationId: number) => Promise<void>;
  refreshNotifications: () => Promise<void>;
}

const initialRevisions: Record<LiveTopic, number> = {
  dashboard: 0,
  reservations: 0,
  operations: 0,
  approvals: 0,
  billing: 0,
  night_audit: 0,
};

const topicMap: Record<string, LiveTopic[]> = {
  dashboard: ["dashboard"],
  notifications: ["dashboard"],
  reservations: ["reservations", "dashboard"],
  operations: ["operations", "dashboard"],
  approvals: ["approvals", "operations", "billing", "dashboard"],
  billing: ["billing", "dashboard"],
  night_audit: ["night_audit", "dashboard"],
};

const LiveUpdatesContext = createContext<LiveUpdatesContextValue | undefined>(undefined);

async function requestSocketToken(): Promise<SocketTokenResponse | null> {
  const response = await fetch("/api/auth/ws-token", {
    method: "POST",
    cache: "no-store",
  });
  if (!response.ok) {
    return null;
  }
  return (await response.json()) as SocketTokenResponse;
}

function backendWebsocketUrl() {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";
  const target = new URL(baseUrl);
  target.protocol = target.protocol === "https:" ? "wss:" : "ws:";
  target.pathname = "/api/v1/live";
  target.search = "";
  return target.toString();
}

export function LiveUpdatesProvider({ children }: { children: React.ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [revisions, setRevisions] = useState(initialRevisions);
  const socketRef = useRef<WebSocket | null>(null);
  const pollRef = useRef<number | null>(null);
  const reconnectRef = useRef<number | null>(null);

  async function refreshNotifications() {
    try {
      const [itemsResponse, countResponse] = await Promise.all([
        fetch("/api/proxy/notifications?limit=12", { cache: "no-store" }),
        fetch("/api/proxy/notifications/unread-count", { cache: "no-store" }),
      ]);
      if (!itemsResponse.ok || !countResponse.ok) {
        return;
      }
      const [items, countPayload] = await Promise.all([
        itemsResponse.json() as Promise<NotificationItem[]>,
        countResponse.json() as Promise<{ count: number }>,
      ]);
      startTransition(() => {
        setNotifications(items);
        setUnreadCount(countPayload.count);
      });
    } catch {
      // Silent by design; the UI degrades gracefully.
    }
  }

  function bumpTopics(topics: string[]) {
    setRevisions((current) => {
      const next = { ...current };
      const seen = new Set<LiveTopic>();
      for (const topic of topics) {
        for (const mapped of topicMap[topic] ?? []) {
          if (seen.has(mapped)) continue;
          seen.add(mapped);
          next[mapped] += 1;
        }
      }
      return next;
    });
  }

  async function markNotificationRead(notificationId: number) {
    const response = await fetch(`/api/proxy/notifications/${notificationId}/read`, {
      method: "POST",
      cache: "no-store",
    });
    if (response.ok) {
      await refreshNotifications();
    }
  }

  function stopPolling() {
    if (pollRef.current) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }

  function ensurePolling() {
    if (pollRef.current) return;
    pollRef.current = window.setInterval(() => {
      void refreshNotifications();
      bumpTopics(["dashboard", "reservations", "operations", "approvals", "billing", "night_audit"]);
    }, 30_000);
  }

  function scheduleReconnect() {
    if (reconnectRef.current) return;
    reconnectRef.current = window.setTimeout(() => {
      reconnectRef.current = null;
      void connect();
    }, 5_000);
  }

  async function connect() {
    const tokenPayload = await requestSocketToken();
    if (!tokenPayload?.socket_token) {
      setConnected(false);
      ensurePolling();
      scheduleReconnect();
      return;
    }

    try {
      const socket = new WebSocket(`${backendWebsocketUrl()}?token=${encodeURIComponent(tokenPayload.socket_token)}`);
      socketRef.current = socket;

      socket.onopen = () => {
        setConnected(true);
        stopPolling();
      };

      socket.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data) as LiveEvent;
          if (payload.topics?.includes("notifications")) {
            void refreshNotifications();
          }
          if (payload.topics?.length) {
            bumpTopics(payload.topics);
          }
        } catch {
          // Ignore malformed events.
        }
      };

      socket.onclose = () => {
        setConnected(false);
        ensurePolling();
        scheduleReconnect();
      };

      socket.onerror = () => {
        setConnected(false);
        ensurePolling();
      };
    } catch {
      setConnected(false);
      ensurePolling();
      scheduleReconnect();
    }
  }

  useEffect(() => {
    void refreshNotifications();
    void connect();

    return () => {
      stopPolling();
      if (reconnectRef.current) {
        window.clearTimeout(reconnectRef.current);
      }
      socketRef.current?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value: LiveUpdatesContextValue = {
    connected,
    notifications,
    unreadCount,
    revisions,
    markNotificationRead,
    refreshNotifications,
  };

  return <LiveUpdatesContext.Provider value={value}>{children}</LiveUpdatesContext.Provider>;
}

export function useLiveUpdates() {
  const context = useContext(LiveUpdatesContext);
  if (!context) {
    throw new Error("useLiveUpdates must be used within LiveUpdatesProvider.");
  }
  return context;
}

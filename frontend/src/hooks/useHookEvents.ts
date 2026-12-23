import { useEffect, useRef, useState } from "react";
import { getHookEventsUrl } from "../lib/api";
import type {
  ConnectionState,
  RequestReceivedEvent,
  ResyncRequiredEvent,
} from "../types/webhook";

interface UseHookEventsOptions {
  hookId: string | null;
  enabled: boolean;
  onRequestReceived: (event: RequestReceivedEvent) => void;
  onResyncRequired: (event: ResyncRequiredEvent) => void;
}

function parseJsonEvent<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * Manages the Server-Sent Events subscription for the currently selected hook.
 * Always closes the previous EventSource when switching hooks or unmounting,
 * and rejects events whose hook_id does not match the active hookId.
 */
export function useHookEvents({
  hookId,
  enabled,
  onRequestReceived,
  onResyncRequired,
}: UseHookEventsOptions): ConnectionState {
  const [connectionState, setConnectionState] = useState<ConnectionState>("idle");

  // Keep latest callbacks in refs so EventSource is only recreated when hookId/enabled changes
  const onRequestRef = useRef(onRequestReceived);
  const onResyncRef = useRef(onResyncRequired);
  useEffect(() => {
    onRequestRef.current = onRequestReceived;
    onResyncRef.current = onResyncRequired;
  });

  useEffect(() => {
    if (!hookId || !enabled) {
      setConnectionState("idle");
      return;
    }

    let cancelled = false;
    setConnectionState("connecting");

    const source = new EventSource(getHookEventsUrl(hookId));

    const handleOpen = () => {
      if (!cancelled) setConnectionState("connected");
    };

    const handleError = () => {
      if (!cancelled) setConnectionState("disconnected");
    };

    const handlePing = () => {
      if (!cancelled) setConnectionState("connected");
    };

    const handleRequestReceived = (message: MessageEvent<string>) => {
      if (cancelled) return;
      const data = parseJsonEvent<RequestReceivedEvent>(message.data);
      if (!data || data.type !== "request_received" || data.hook_id !== hookId) return;
      onRequestRef.current(data);
    };

    const handleResyncRequired = (message: MessageEvent<string>) => {
      if (cancelled) return;
      const data = parseJsonEvent<ResyncRequiredEvent>(message.data);
      if (!data || data.type !== "resync_required" || data.hook_id !== hookId) return;
      onResyncRef.current(data);
    };

    const handleBeforeUnload = () => {
      source.close();
    };

    source.addEventListener("open", handleOpen);
    source.addEventListener("error", handleError);
    source.addEventListener("ping", handlePing as EventListener);
    source.addEventListener("request_received", handleRequestReceived as EventListener);
    source.addEventListener("resync_required", handleResyncRequired as EventListener);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      cancelled = true;
      source.removeEventListener("open", handleOpen);
      source.removeEventListener("error", handleError);
      source.removeEventListener("ping", handlePing as EventListener);
      source.removeEventListener("request_received", handleRequestReceived as EventListener);
      source.removeEventListener("resync_required", handleResyncRequired as EventListener);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      source.close();
    };
  }, [hookId, enabled]);

  return connectionState;
}

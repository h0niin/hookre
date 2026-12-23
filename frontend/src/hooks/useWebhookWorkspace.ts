import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, createHook as apiCreateHook, getRequestDetail, listHookRequests } from "../lib/api";
import {
  HOOKS_STORAGE_KEY,
  loadSavedHooks,
  persistSavedHooks,
  removeSavedHook,
} from "../lib/hooksStorage";
import type {
  CapturedRequest,
  ConnectionState,
  RequestReceivedEvent,
  SavedHook,
} from "../types/webhook";
import { useHookEvents } from "./useHookEvents";

const MAX_HISTORY_CLIENT = 100;

export interface StatusNotice {
  tone: "info" | "success" | "error";
  message: string;
}

type HistoryMode = "push" | "replace" | "none";

function readHookFromUrl(): string | null {
  const value = new URLSearchParams(window.location.search).get("hook");
  return value ? value.trim() || null : null;
}

function writeHookToUrl(hookId: string | null, mode: HistoryMode): void {
  if (mode === "none") return;
  const url = new URL(window.location.href);
  if (hookId) {
    url.searchParams.set("hook", hookId);
  } else {
    url.searchParams.delete("hook");
  }
  const target = `${url.pathname}${url.search}${url.hash}`;
  if (mode === "push") {
    window.history.pushState(null, "", target);
  } else {
    window.history.replaceState(null, "", target);
  }
}

function mergeRequests(existing: CapturedRequest[], incoming: CapturedRequest): CapturedRequest[] {
  const deduped = existing.filter((item) => item.id !== incoming.id);
  const next = [incoming, ...deduped];
  next.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  return next.slice(0, MAX_HISTORY_CLIENT);
}

function saveHookKeepingOrder(hooks: SavedHook[], hookId: string): SavedHook[] {
  if (hooks.some((hook) => hook.id === hookId)) return hooks;
  return [{ id: hookId, addedAt: new Date().toISOString() }, ...hooks];
}

export interface WebhookWorkspace {
  savedHooks: SavedHook[];
  activeHookId: string | null;
  hookCounts: Record<string, number>;
  requests: CapturedRequest[];
  selectedRequestId: string | null;
  selectedRequest: CapturedRequest | null;
  historyLoading: boolean;
  historyError: string | null;
  historyNotFound: boolean;
  detailLoading: boolean;
  detailError: string | null;
  creatingHook: boolean;
  sseConnected: boolean;
  connectionState: ConnectionState;
  notice: StatusNotice | null;
  clearNotice: () => void;
  setNotice: (notice: StatusNotice | null) => void;
  createNewHook: () => Promise<void>;
  selectHook: (hookId: string, historyMode?: HistoryMode) => Promise<boolean>;
  removeHook: (hookId: string) => void;
  refreshHistory: () => Promise<void>;
  selectRequest: (requestId: string) => Promise<void>;
}

export function useWebhookWorkspace(): WebhookWorkspace {
  const [savedHooks, setSavedHooks] = useState<SavedHook[]>(() => loadSavedHooks());
  const [activeHookId, setActiveHookId] = useState<string | null>(null);
  const [hookReadyForSse, setHookReadyForSse] = useState(false);
  const [hookCounts, setHookCounts] = useState<Record<string, number>>({});
  const [requests, setRequests] = useState<CapturedRequest[]>([]);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<CapturedRequest | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyNotFound, setHistoryNotFound] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [creatingHook, setCreatingHook] = useState(false);
  const [notice, setNotice] = useState<StatusNotice | null>(null);

  const activeHookIdRef = useRef<string | null>(null);
  const savedHooksRef = useRef<SavedHook[]>(savedHooks);
  const switchSeqRef = useRef(0);
  const detailSeqRef = useRef(0);
  const historyAbortRef = useRef<AbortController | null>(null);
  const detailAbortRef = useRef<AbortController | null>(null);
  const selectedRequestIdRef = useRef<string | null>(null);

  activeHookIdRef.current = activeHookId;
  savedHooksRef.current = savedHooks;
  selectedRequestIdRef.current = selectedRequestId;

  const updateSavedHooks = useCallback((updater: (prev: SavedHook[]) => SavedHook[]) => {
    setSavedHooks((prev) => {
      const next = updater(prev);
      persistSavedHooks(next);
      return next;
    });
  }, []);

  const clearDetailState = useCallback(() => {
    detailAbortRef.current?.abort();
    detailAbortRef.current = null;
    detailSeqRef.current += 1;
    setSelectedRequestId(null);
    setSelectedRequest(null);
    setDetailLoading(false);
    setDetailError(null);
  }, []);

  const loadHistoryForHook = useCallback(
    async (hookId: string, seq: number, isBackgroundRefresh = false): Promise<boolean> => {
      historyAbortRef.current?.abort();
      const controller = new AbortController();
      historyAbortRef.current = controller;

      if (!isBackgroundRefresh) {
        setHistoryLoading(true);
      }
      setHistoryError(null);
      setHistoryNotFound(false);

      try {
        const items = await listHookRequests(hookId, controller.signal);
        if (seq !== switchSeqRef.current || activeHookIdRef.current !== hookId) {
          return false;
        }
        setRequests(items);
        setHookCounts((prev) => ({ ...prev, [hookId]: items.length }));
        setHookReadyForSse(true);
        setHistoryLoading(false);
        updateSavedHooks((prev) => saveHookKeepingOrder(prev, hookId));
        return true;
      } catch (err) {
        if (controller.signal.aborted || seq !== switchSeqRef.current) {
          return false;
        }
        setHistoryLoading(false);
        if (err instanceof ApiError && err.status === 404) {
          setHookReadyForSse(false);
          setHistoryNotFound(true);
          setHistoryError("Hook not found or expired on the server.");
          return false;
        }
        setHistoryError(err instanceof Error ? err.message : "Failed to load request history.");
        return false;
      }
    },
    [updateSavedHooks],
  );

  const selectHook = useCallback(
    async (rawHookId: string, historyMode: HistoryMode = "push"): Promise<boolean> => {
      const hookId = rawHookId.trim();
      if (!hookId) return false;

      const seq = (switchSeqRef.current += 1);
      historyAbortRef.current?.abort();
      clearDetailState();

      activeHookIdRef.current = hookId;
      setActiveHookId(hookId);
      setHookReadyForSse(false);
      setRequests([]);
      setHistoryError(null);
      setHistoryNotFound(false);
      setNotice(null);
      writeHookToUrl(hookId, historyMode);

      return loadHistoryForHook(hookId, seq, false);
    },
    [clearDetailState, loadHistoryForHook],
  );

  const refreshHistory = useCallback(async () => {
    const hookId = activeHookIdRef.current;
    if (!hookId) return;
    await loadHistoryForHook(hookId, switchSeqRef.current, true);
  }, [loadHistoryForHook]);

  const createNewHook = useCallback(async () => {
    setCreatingHook(true);
    setNotice(null);
    try {
      const hook = await apiCreateHook();
      updateSavedHooks((prev) => saveHookKeepingOrder(prev, hook.id));
      await selectHook(hook.id, "push");
      setNotice({ tone: "success", message: `Created hook ${hook.id}.` });
    } catch (err) {
      setNotice({
        tone: "error",
        message: err instanceof Error ? `Could not create hook: ${err.message}` : "Could not create hook.",
      });
    } finally {
      setCreatingHook(false);
    }
  }, [selectHook, updateSavedHooks]);

  const removeHook = useCallback(
    (hookId: string) => {
      const next = removeSavedHook(savedHooksRef.current, hookId);
      savedHooksRef.current = next;
      persistSavedHooks(next);
      setSavedHooks(next);
      const nextHookId = next[0]?.id ?? null;

      setHookCounts((prev) => {
        if (!(hookId in prev)) return prev;
        const copy = { ...prev };
        delete copy[hookId];
        return copy;
      });

      if (hookId !== activeHookIdRef.current) {
        setNotice({
          tone: "info",
          message: `Removed "${hookId}" from sidebar. Server data is kept.`,
        });
        return;
      }

      if (nextHookId) {
        void selectHook(nextHookId, "push").then(() => {
          setNotice({
            tone: "info",
            message: `Removed "${hookId}" from sidebar. Server data is kept.`,
          });
        });
      } else {
        switchSeqRef.current += 1;
        historyAbortRef.current?.abort();
        clearDetailState();
        activeHookIdRef.current = null;
        setActiveHookId(null);
        setHookReadyForSse(false);
        setRequests([]);
        setHistoryLoading(false);
        setHistoryError(null);
        setHistoryNotFound(false);
        writeHookToUrl(null, "push");
        setNotice({
          tone: "info",
          message: `Removed "${hookId}" from sidebar. Server data is kept.`,
        });
      }
    },
    [clearDetailState, selectHook],
  );

  const selectRequest = useCallback(async (requestId: string) => {
    const hookId = activeHookIdRef.current;
    if (!hookId) return;

    detailAbortRef.current?.abort();
    const controller = new AbortController();
    detailAbortRef.current = controller;
    const seq = (detailSeqRef.current += 1);

    setSelectedRequestId(requestId);
    setDetailLoading(true);
    setDetailError(null);

    try {
      const record = await getRequestDetail(requestId, controller.signal);
      if (
        seq !== detailSeqRef.current ||
        activeHookIdRef.current !== hookId ||
        selectedRequestIdRef.current !== requestId
      ) {
        return;
      }
      setSelectedRequest(record);
      setDetailLoading(false);
    } catch (err) {
      if (controller.signal.aborted || seq !== detailSeqRef.current) return;
      setDetailLoading(false);
      setSelectedRequest(null);
      setDetailError(err instanceof Error ? err.message : "Failed to load request details.");
    }
  }, []);

  const handleRequestReceived = useCallback(
    (event: RequestReceivedEvent) => {
      const currentHookId = activeHookIdRef.current;
      if (!currentHookId || event.hook_id !== currentHookId) return;
      const capturedSeq = switchSeqRef.current;

      void getRequestDetail(event.request_id)
        .then((record) => {
          if (
            capturedSeq !== switchSeqRef.current ||
            activeHookIdRef.current !== currentHookId ||
            record.hook_id !== currentHookId
          ) {
            return;
          }
          setRequests((prev) => {
            const next = mergeRequests(prev, record);
            setHookCounts((counts) => ({ ...counts, [currentHookId]: next.length }));
            return next;
          });
        })
        .catch(() => {
          if (capturedSeq === switchSeqRef.current && activeHookIdRef.current === currentHookId) {
            void loadHistoryForHook(currentHookId, capturedSeq, true);
          }
        });
    },
    [loadHistoryForHook],
  );

  const handleResyncRequired = useCallback(() => {
    const currentHookId = activeHookIdRef.current;
    if (!currentHookId) return;
    void loadHistoryForHook(currentHookId, switchSeqRef.current, true);
    setNotice({
      tone: "info",
      message: "Live stream overflowed; request history resynchronized.",
    });
  }, [loadHistoryForHook]);

  const connectionState = useHookEvents({
    hookId: activeHookId,
    enabled: hookReadyForSse,
    onRequestReceived: handleRequestReceived,
    onResyncRequired: handleResyncRequired,
  });

  // Initial hook selection from URL or saved hooks
  useEffect(() => {
    const urlHook = readHookFromUrl();
    if (urlHook) {
      void selectHook(urlHook, "replace");
      return;
    }
    const stored = loadSavedHooks();
    if (stored.length > 0) {
      void selectHook(stored[0].id, "replace");
    }
    // Intentionally run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Browser back / forward support
  useEffect(() => {
    const handlePopState = () => {
      const urlHook = readHookFromUrl();
      if (urlHook) {
        if (urlHook !== activeHookIdRef.current) {
          void selectHook(urlHook, "none");
        }
        return;
      }
      switchSeqRef.current += 1;
      historyAbortRef.current?.abort();
      clearDetailState();
      activeHookIdRef.current = null;
      setActiveHookId(null);
      setHookReadyForSse(false);
      setRequests([]);
      setHistoryLoading(false);
      setHistoryError(null);
      setHistoryNotFound(false);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [clearDetailState, selectHook]);

  // Cross-tab localStorage sync for saved hooks list
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === HOOKS_STORAGE_KEY) {
        setSavedHooks(loadSavedHooks());
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // Cleanup any pending requests on unmount
  useEffect(() => {
    return () => {
      historyAbortRef.current?.abort();
      detailAbortRef.current?.abort();
    };
  }, []);

  const clearNotice = useCallback(() => setNotice(null), []);

  return {
    savedHooks,
    activeHookId,
    hookCounts,
    requests,
    selectedRequestId,
    selectedRequest,
    historyLoading,
    historyError,
    historyNotFound,
    detailLoading,
    detailError,
    creatingHook,
    sseConnected: connectionState === "connected",
    connectionState,
    notice,
    clearNotice,
    setNotice,
    createNewHook,
    selectHook,
    removeHook,
    refreshHistory,
    selectRequest,
  };
}

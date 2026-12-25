import { X } from "lucide-react";
import { useState } from "react";
import { EmptyWorkspace } from "./components/EmptyWorkspace";
import { EndpointCard } from "./components/EndpointCard";
import { Header } from "./components/Header";
import { RequestDetail } from "./components/RequestDetail";
import { RequestList } from "./components/RequestList";
import { Sidebar } from "./components/Sidebar";
import { useWebhookWorkspace } from "./hooks/useWebhookWorkspace";

export function App() {
  const workspace = useWebhookWorkspace();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  return (
    <div className="flex h-full bg-cream-surface text-ink-black">
      {/* Full-height olive-charcoal navigation rail */}
      <Sidebar
        savedHooks={workspace.savedHooks}
        activeHookId={workspace.activeHookId}
        hookCounts={workspace.hookCounts}
        creatingHook={workspace.creatingHook}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onCreateHook={() => void workspace.createNewHook()}
        onSelectHook={(hookId) => void workspace.selectHook(hookId, "push")}
        onRemoveHook={workspace.removeHook}
      />

      {/* Right workspace column */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <Header
          connectionState={workspace.connectionState}
          activeHookId={workspace.activeHookId}
          onOpenSidebar={() => setMobileSidebarOpen(true)}
        />

        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto lg:overflow-hidden">
          {!workspace.activeHookId ? (
            <EmptyWorkspace
              creatingHook={workspace.creatingHook}
              onCreateHook={() => void workspace.createNewHook()}
              onLoadHook={(hookId) => void workspace.selectHook(hookId, "push")}
            />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-3.5 p-3.5 lg:p-4">
              <EndpointCard hookId={workspace.activeHookId} />

              {/* Unified copper-bezeled split IDE workbench */}
              <div className="bezel-copper grid min-h-[520px] flex-1 grid-cols-1 grid-rows-[minmax(0,300px)_minmax(0,1fr)] overflow-hidden rounded-[14px] bg-obsidian lg:min-h-0 lg:grid-cols-[minmax(272px,324px)_minmax(0,1fr)] lg:grid-rows-1">
                <RequestList
                  key={workspace.activeHookId}
                  requests={workspace.requests}
                  selectedRequestId={workspace.selectedRequestId}
                  loading={workspace.historyLoading}
                  error={workspace.historyError}
                  notFound={workspace.historyNotFound}
                  sseConnected={workspace.sseConnected}
                  onSelectRequest={(id) => void workspace.selectRequest(id)}
                  onRefresh={() => void workspace.refreshHistory()}
                  onCreateHook={() => void workspace.createNewHook()}
                />

                <div className="flex min-h-0 min-w-0 flex-col border-t-2 border-copper lg:border-l-2 lg:border-t-0">
                  <RequestDetail
                    record={workspace.selectedRequest}
                    loading={workspace.detailLoading}
                    error={workspace.detailError}
                    hasSelectedId={workspace.selectedRequestId !== null}
                  />
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {workspace.notice && (
        <div
          className={[
            "fixed bottom-4 right-4 z-50 flex max-w-[min(420px,calc(100vw-2rem))] items-center gap-3 rounded-[8px] border px-3.5 py-2 text-[12px] font-medium shadow-lg",
            workspace.notice.tone === "error"
              ? "border-ember-orange/45 bg-[#fff1ea] text-[#8f2e0d]"
              : workspace.notice.tone === "success"
                ? "border-mist-divider bg-paper-bright text-olive-deep"
                : "border-mist-divider bg-paper-white text-slate-text",
          ].join(" ")}
          role="status"
        >
          <span className="min-w-0 flex-1">{workspace.notice.message}</span>
          <button
            type="button"
            onClick={workspace.clearNotice}
            className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-fog-text transition-colors hover:bg-cream-surface hover:text-ink-black"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;

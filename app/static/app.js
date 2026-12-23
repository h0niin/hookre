const $ = (id) => document.getElementById(id);

const HOOKS_KEY = "webhookInspector.hooks";
let savedHooks = [];
let activeHookId = null;
let selectedRequestId = null;
let eventSource = null;
let historySeq = 0;
let switchSeq = 0;
let refreshTimer = null;

function setStatus(message, ok = false) {
  const el = $("hook-status");
  el.textContent = message;
  el.classList.toggle("ok", ok);
}

function setConnection(connected) {
  const el = $("connection");
  el.textContent = connected ? "Connected" : "Disconnected / reconnecting";
  el.classList.toggle("connected", connected);
  el.classList.toggle("disconnected", !connected);
}

async function api(url, options = {}) {
  const resp = await fetch(url, options);
  let data = null;
  try {
    data = await resp.json();
  } catch {
    data = null;
  }
  if (!resp.ok) {
    throw new Error(data?.detail || `HTTP ${resp.status}`);
  }
  return data;
}

function webhookUrl(hookId) {
  return `${location.protocol}//${location.host}/hook/${hookId}`;
}

function loadSavedHooks() {
  try {
    const raw = JSON.parse(localStorage.getItem(HOOKS_KEY) || "[]");
    return Array.isArray(raw) ? raw.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function saveHooks() {
  localStorage.setItem(HOOKS_KEY, JSON.stringify(savedHooks));
}

function addHook(hookId) {
  savedHooks = [hookId, ...savedHooks.filter((id) => id !== hookId)];
  saveHooks();
  renderHookList();
}

function updateUrl(hookId, push = false) {
  const url = new URL(location.href);
  if (hookId) url.searchParams.set("hook", hookId);
  else url.searchParams.delete("hook");
  history[push ? "pushState" : "replaceState"](null, "", url);
}

function renderHookList() {
  const list = $("hook-list");
  list.replaceChildren();
  if (!savedHooks.length) {
    list.append(Object.assign(document.createElement("li"), {
      className: "empty",
      textContent: "No saved hooks yet.",
    }));
    return;
  }
  for (const hookId of savedHooks) {
    const li = document.createElement("li");
    li.classList.toggle("selected", hookId === activeHookId);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "hook-select";
    btn.textContent = hookId;
    btn.title = hookId;
    btn.addEventListener("click", () => selectHook(hookId, true));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "hook-remove";
    remove.textContent = "×";
    remove.title = "Remove from sidebar (server data is kept)";
    remove.setAttribute("aria-label", `Remove ${hookId} from sidebar`);
    remove.addEventListener("click", () => removeHook(hookId));
    li.append(btn, remove);
    list.append(li);
  }
}

function removeHook(hookId) {
  savedHooks = savedHooks.filter((id) => id !== hookId);
  saveHooks();
  setStatus("Hook removed from sidebar (server data kept).", true);
  if (hookId !== activeHookId) {
    renderHookList();
    return;
  }
  if (savedHooks.length) {
    selectHook(savedHooks[0], true);
  } else {
    closeEventSource();
    clearTimeout(refreshTimer);
    historySeq++;
    activeHookId = null;
    clearDetails();
    updateUrl(null, true);
    renderHookList();
    renderEmptyState();
  }
}

function decodeBody(bodyBase64, contentType = "") {
  if (!bodyBase64) return "(empty)";
  let bytes;
  try {
    const binary = atob(bodyBase64);
    bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  } catch {
    return bodyBase64;
  }
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return bodyBase64;
  }
  if (text.includes("\u0000")) return bodyBase64;
  if ((contentType || "").toLowerCase().includes("json") || /^\s*[[{]/.test(text)) {
    try {
      return JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      // leave unparseable text as-is
    }
  }
  return text;
}

function formatHeaders(headers) {
  const entries = Object.entries(headers || {});
  return entries.length ? entries.map(([k, v]) => `${k}: ${v}`).join("\n") : "(none)";
}

function formatQuery(record) {
  const pairs = record.query_params || [];
  if (pairs.length) return pairs.map(([k, v]) => `${k}: ${v}`).join("\n");
  return record.query || "(none)";
}

function methodBadge(method) {
  const span = document.createElement("span");
  span.className = `method method-${method}`;
  span.textContent = method;
  return span;
}

function closeEventSource() {
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }
  setConnection(false);
}

function connectSSE(hookId) {
  closeEventSource();
  const source = new EventSource(`/api/hooks/${encodeURIComponent(hookId)}/events`);
  eventSource = source;

  source.onopen = () => {
    if (eventSource === source) setConnection(true);
  };
  source.onerror = () => {
    if (eventSource === source) setConnection(false);
  };
  source.addEventListener("request_received", (event) => {
    const data = JSON.parse(event.data);
    if (eventSource !== source || data.hook_id !== activeHookId) return;
    scheduleRefresh();
  });
  source.addEventListener("resync_required", (event) => {
    const data = JSON.parse(event.data);
    if (eventSource !== source || data.hook_id !== activeHookId) return;
    clearTimeout(refreshTimer);
    loadHistory();
  });
}

function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(loadHistory, 80);
}

async function loadHistory() {
  if (!activeHookId) return;
  const hookId = activeHookId;
  const seq = ++historySeq;
  try {
    const items = await api(`/api/hooks/${encodeURIComponent(hookId)}/requests`);
    if (seq !== historySeq || hookId !== activeHookId) return;
    renderHistory(items);
  } catch (err) {
    if (seq === historySeq) setStatus(`History error: ${err.message}`);
  }
}

function renderHistory(items) {
  const list = $("history-list");
  list.replaceChildren();
  for (const item of items) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.requestId = item.id;
    btn.classList.toggle("selected", item.id === selectedRequestId);
    btn.append(
      methodBadge(item.method),
      Object.assign(document.createElement("span"), { className: "path", textContent: item.path }),
      Object.assign(document.createElement("span"), {
        className: "meta",
        textContent: `${item.body_size} B · ${item.timestamp}`,
      }),
    );
    btn.addEventListener("click", () => selectRequest(item.id));
    li.append(btn);
    list.append(li);
  }
  if (!items.length) {
    list.append(Object.assign(document.createElement("li"), { textContent: "No requests yet." }));
  }
}

function clearDetails() {
  selectedRequestId = null;
  $("detail-empty").hidden = false;
  $("detail-content").hidden = true;
  $("replay-output").textContent = "";
  $("replay-output").classList.remove("error");
}

function renderEmptyState() {
  renderHookList();
  $("active-hook").textContent = "No active hook";
  $("webhook-url").textContent = "";
  $("copy-url").disabled = true;
  $("history-list").replaceChildren(Object.assign(document.createElement("li"), {
    textContent: "Create a hook from the sidebar to start inspecting requests.",
  }));
  clearDetails();
}

async function selectRequest(requestId) {
  const hookId = activeHookId;
  selectedRequestId = requestId;
  for (const btn of $("history-list").querySelectorAll("button")) {
    btn.classList.toggle("selected", btn.dataset.requestId === requestId);
  }
  $("detail-empty").hidden = true;
  $("detail-content").hidden = false;
  $("replay-output").textContent = "";
  $("replay-output").classList.remove("error");

  try {
    const record = await api(`/api/requests/${encodeURIComponent(requestId)}`);
    if (selectedRequestId !== requestId || hookId !== activeHookId) return;
    renderDetail(record);
  } catch (err) {
    if (selectedRequestId !== requestId || hookId !== activeHookId) return;
    $("replay-output").textContent = `Failed to load request: ${err.message}`;
    $("replay-output").classList.add("error");
  }
}

function renderDetail(record) {
  const summary = $("detail-summary");
  summary.replaceChildren();
  const fields = [
    ["Method", methodBadge(record.method)],
    ["Full URL", record.url],
    ["Path", record.path],
    ["Timestamp", record.timestamp],
    ["Content-Type", record.content_type || "(none)"],
    ["Body size", `${record.body_size} B`],
  ];
  for (const [label, value] of fields) {
    const div = document.createElement("div");
    div.append(`${label}: `);
    if (typeof value === "string") {
      div.append(Object.assign(document.createElement("span"), { textContent: value }));
    } else {
      div.append(value);
    }
    summary.append(div);
  }
  $("detail-headers").textContent = formatHeaders(record.headers);
  $("detail-query").textContent = formatQuery(record);
  $("detail-body").textContent = decodeBody(record.body_base64, record.content_type);
}

async function selectHook(hookId, push = false) {
  hookId = hookId.trim();
  if (!hookId) return false;
  const seq = ++switchSeq;
  closeEventSource();
  clearTimeout(refreshTimer);
  historySeq++;
  activeHookId = hookId;
  clearDetails();
  $("history-list").replaceChildren();
  updateUrl(hookId, push);
  renderHookList();

  try {
    const items = await api(`/api/hooks/${encodeURIComponent(hookId)}/requests`);
    if (seq !== switchSeq) return false;
    addHook(hookId);
    setStatus(`Loaded hook ${hookId}.`, true);
    $("active-hook").textContent = `Active hook ID: ${hookId}`;
    $("webhook-url").textContent = webhookUrl(hookId);
    $("copy-url").disabled = false;
    renderHistory(items);
    connectSSE(hookId);
    return true;
  } catch (err) {
    if (seq !== switchSeq) return false;
    activeHookId = null;
    updateUrl(null, false);
    renderHookList();
    renderEmptyState();
    setStatus(`Could not load hook: ${err.message}`);
    return false;
  }
}

async function createHook() {
  try {
    const hook = await api("/api/hooks", { method: "POST" });
    setStatus("Hook created.", true);
    await selectHook(hook.id, true);
  } catch (err) {
    setStatus(`Could not create hook: ${err.message}`);
  }
}

function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function customHeaders() {
  const raw = $("replay-headers").value.trim();
  if (!raw) return null;
  const parsed = JSON.parse(raw);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Custom headers must be a JSON object");
  }
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value !== "string") {
      throw new Error(`Header "${key}" must have a string value`);
    }
  }
  return parsed;
}

async function replay() {
  const output = $("replay-output");
  output.classList.remove("error");
  if (!selectedRequestId) return;

  const targetUrl = $("replay-target").value.trim();
  if (!targetUrl) {
    output.textContent = "Target URL is required.";
    output.classList.add("error");
    return;
  }
  let headers;
  try {
    headers = customHeaders();
  } catch (err) {
    output.textContent = `Invalid custom headers: ${err.message}`;
    output.classList.add("error");
    return;
  }

  const payload = { target_url: targetUrl };
  if (headers) payload.headers = headers;
  if ($("override-body").checked) {
    payload.body_base64 = toBase64($("replay-body").value);
  }

  try {
    const result = await api(`/api/requests/${encodeURIComponent(selectedRequestId)}/replay`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    output.textContent = [
      `Status: ${result.status_code}`,
      `Body size: ${result.body_size} B`,
      "",
      "Response headers:",
      formatHeaders(result.headers),
      "",
      "Response body:",
      decodeBody(result.body_base64),
    ].join("\n");
  } catch (err) {
    output.textContent = `Replay error: ${err.message}`;
    output.classList.add("error");
  }
}

async function copyUrl() {
  if (!activeHookId) return;
  const url = webhookUrl(activeHookId);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
    } else {
      const input = document.createElement("textarea");
      input.value = url;
      document.body.append(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    }
    setStatus("Webhook URL copied.", true);
  } catch (err) {
    setStatus(`Copy failed: ${err.message}`);
  }
}

$("new-hook").addEventListener("click", createHook);
$("load-hook").addEventListener("click", () => {
  const hookId = $("hook-id-input").value.trim();
  if (!hookId) {
    setStatus("Enter a hook ID.");
    return;
  }
  $("hook-id-input").value = "";
  selectHook(hookId, true);
});
$("copy-url").addEventListener("click", copyUrl);
$("replay-button").addEventListener("click", replay);
window.addEventListener("beforeunload", closeEventSource);
window.addEventListener("storage", (event) => {
  if (event.key === HOOKS_KEY) {
    savedHooks = loadSavedHooks();
    renderHookList();
  }
});
window.addEventListener("popstate", async () => {
  const urlHook = new URLSearchParams(location.search).get("hook");
  if (urlHook) {
    if (await selectHook(urlHook)) return;
  }
  if (savedHooks.length) await selectHook(savedHooks[0]);
  else {
    closeEventSource();
    updateUrl(null, false);
    renderEmptyState();
    setStatus("");
  }
});

async function init() {
  savedHooks = loadSavedHooks();
  const initialHook = new URLSearchParams(location.search).get("hook");
  if (initialHook) {
    if (!(await selectHook(initialHook)) && savedHooks.length) await selectHook(savedHooks[0]);
  } else if (savedHooks.length) {
    await selectHook(savedHooks[0]);
  } else {
    renderEmptyState();
    setStatus("");
  }
}

init();

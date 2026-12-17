import secrets
from datetime import datetime, timezone


_hooks: dict[str, dict] = {}
_requests: dict[str, dict] = {}
_hook_requests: dict[str, list[str]] = {}


def create_hook() -> dict:
    hook_id = secrets.token_urlsafe(12)
    hook = {"id": hook_id}
    _hooks[hook_id] = hook
    _hook_requests[hook_id] = []
    return hook


def get_hook(hook_id: str) -> dict | None:
    return _hooks.get(hook_id)


def save_request(hook_id: str, data: dict) -> dict:
    request_id = secrets.token_urlsafe(12)
    record = {
        "id": request_id,
        "hook_id": hook_id,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        **data,
    }
    _requests[request_id] = record
    _hook_requests[hook_id].insert(0, request_id)
    return record


def get_request(request_id: str) -> dict | None:
    return _requests.get(request_id)


def get_hook_requests(hook_id: str) -> list[dict] | None:
    if hook_id not in _hooks:
        return None
    return [_requests[rid] for rid in _hook_requests.get(hook_id, []) if rid in _requests]


def clear() -> None:
    _hooks.clear()
    _requests.clear()
    _hook_requests.clear()

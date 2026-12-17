import secrets


_hooks: dict[str, dict] = {}


def create_hook() -> dict:
    hook_id = secrets.token_urlsafe(12)
    hook = {"id": hook_id}
    _hooks[hook_id] = hook
    return hook


def get_hook(hook_id: str) -> dict | None:
    return _hooks.get(hook_id)

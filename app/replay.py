import asyncio
import base64
import ipaddress
import os
import socket
from typing import NamedTuple
from urllib.parse import urlsplit, urlunsplit

import httpx

HOP_BY_HOP = {
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade",
    "host",
    "content-length",
}
MAX_REPLAY_RESPONSE_BYTES = 1024 * 1024

_BLOCKED_NETWORKS = tuple(
    ipaddress.ip_network(network)
    for network in (
        "0.0.0.0/8",
        "10.0.0.0/8",
        "100.64.0.0/10",
        "127.0.0.0/8",
        "169.254.0.0/16",
        "172.16.0.0/12",
        "192.0.0.0/24",
        "192.0.2.0/24",
        "192.88.99.0/24",
        "192.168.0.0/16",
        "198.18.0.0/15",
        "198.51.100.0/24",
        "203.0.113.0/24",
        "224.0.0.0/4",
        "240.0.0.0/4",
        "::/128",
        "::1/128",
        "::ffff:0:0/96",
        "64:ff9b::/96",
        "64:ff9b:1::/48",
        "100::/64",
        "2001::/23",
        "2001:db8::/32",
        "2002::/16",
        "3fff::/20",
        "fc00::/7",
        "fe80::/10",
        "ff00::/8",
    )
)

_LOCAL_NETWORKS = tuple(
    ipaddress.ip_network(network)
    for network in (
        "127.0.0.0/8",
        "10.0.0.0/8",
        "172.16.0.0/12",
        "192.168.0.0/16",
        "100.64.0.0/10",
        "::1/128",
        "fc00::/7",
    )
)


class SafeTarget(NamedTuple):
    url: str
    host_header: str
    sni_hostname: str


def filter_headers(headers: dict[str, str]) -> dict[str, str]:
    connection = next((v for k, v in headers.items() if k.lower() == "connection"), "")
    named = {h.strip().lower() for h in connection.split(",") if h.strip()}
    blocked = HOP_BY_HOP | named
    return {k: v for k, v in headers.items() if k.lower() not in blocked}


def reconstruct_body(body_base64: str) -> bytes:
    return base64.b64decode(body_base64.encode("ascii"))


def _parse_ip(address: str) -> ipaddress.IPv4Address | ipaddress.IPv6Address | None:
    try:
        ip = ipaddress.ip_address(address.split("%", 1)[0])
    except ValueError:
        return None
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        return ip.ipv4_mapped
    return ip


def is_public_ip(address: str) -> bool:
    """Return True only for globally routable unicast addresses."""
    ip = _parse_ip(address)
    if ip is None:
        return False
    if (
        not ip.is_global
        or ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    ):
        return False
    return not any(ip.version == network.version and ip in network for network in _BLOCKED_NETWORKS)


def _is_local_network_ip(address: str) -> bool:
    ip = _parse_ip(address)
    if ip is None:
        return False
    return any(ip.version == network.version and ip in network for network in _LOCAL_NETWORKS)


def allow_private_replay() -> bool:
    return os.getenv("ALLOW_PRIVATE_REPLAY", "").strip().lower() in {"1", "true", "yes", "on"}


async def _resolve_target_ip(host: str, port: int, allow_private: bool) -> str:
    try:
        infos = await asyncio.get_running_loop().getaddrinfo(
            host, port, family=socket.AF_UNSPEC, type=socket.SOCK_STREAM
        )
    except OSError as exc:
        raise ValueError("Could not resolve target host") from exc
    addresses = [str(info[4][0]) for info in infos]
    if not addresses:
        raise ValueError("Could not resolve target host")
    for address in addresses:
        if not (is_public_ip(address) or (allow_private and _is_local_network_ip(address))):
            if allow_private:
                raise ValueError("Target URL resolves to a blocked IP address")
            raise ValueError("Target URL must resolve to a public IP address")
    return addresses[0]


async def prepare_target(target_url: str) -> SafeTarget:
    """Validate a replay URL and pin it to a vetted IP address."""
    if not isinstance(target_url, str) or not target_url:
        raise ValueError("target_url is required")
    if any(ord(ch) < 0x20 or ord(ch) == 0x7F or ch.isspace() or ch == "\\" for ch in target_url):
        raise ValueError("Target URL contains invalid characters")
    try:
        parts = urlsplit(target_url)
        host = parts.hostname
        port = parts.port
    except ValueError as exc:
        raise ValueError("Target URL is invalid") from exc

    scheme = parts.scheme.lower()
    if scheme not in {"http", "https"}:
        raise ValueError("Target URL must use http or https")
    if "@" in parts.netloc or parts.username is not None or parts.password is not None:
        raise ValueError("Target URL must not include credentials")
    if not host or "%" in host:
        raise ValueError("Target URL host is invalid")
    host = host.rstrip(".")
    if not host:
        raise ValueError("Target URL host is invalid")
    if port is not None and not 1 <= port <= 65535:
        raise ValueError("Target URL has an invalid port")

    try:
        ascii_host = str(ipaddress.ip_address(host))
    except ValueError:
        try:
            ascii_host = host.encode("idna").decode("ascii")
        except UnicodeError as exc:
            raise ValueError("Target URL host is invalid") from exc
        if (
            not ascii_host
            or len(ascii_host) > 253
            or any(not (ch.isalnum() or ch in "-.") for ch in ascii_host)
        ):
            raise ValueError("Target URL host is invalid")

    effective_port = port if port is not None else (443 if scheme == "https" else 80)
    pinned_ip = await _resolve_target_ip(ascii_host, effective_port, allow_private_replay())

    authority = f"[{ascii_host}]" if ":" in ascii_host else ascii_host
    host_header = authority + (f":{port}" if port is not None else "")
    pinned_authority = f"[{pinned_ip}]" if ":" in pinned_ip else pinned_ip
    pinned_netloc = pinned_authority + (f":{port}" if port is not None else "")
    pinned_url = urlunsplit((scheme, pinned_netloc, parts.path or "/", parts.query, ""))
    return SafeTarget(pinned_url, host_header, ascii_host)


async def replay_request(
    record: dict,
    target_url: str,
    *,
    headers: dict[str, str] | None = None,
    body: bytes | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> dict:
    target = await prepare_target(target_url)
    out_headers = filter_headers(headers if headers is not None else record.get("headers", {}))
    out_headers["Host"] = target.host_header
    out_body = body if body is not None else reconstruct_body(record.get("body_base64", ""))
    async with (
        httpx.AsyncClient(
            follow_redirects=False, timeout=10.0, transport=transport, trust_env=False
        ) as client,
        client.stream(
            record["method"],
            target.url,
            headers=out_headers,
            content=out_body,
            extensions={"sni_hostname": target.sni_hostname},
        ) as resp,
    ):
        chunks: list[bytes] = []
        size = 0
        async for chunk in resp.aiter_bytes():
            size += len(chunk)
            if size > MAX_REPLAY_RESPONSE_BYTES:
                raise ValueError("Replay response exceeded size limit")
            chunks.append(chunk)
        body_bytes = b"".join(chunks)
        return {
            "status_code": resp.status_code,
            "headers": dict(resp.headers),
            "body_base64": base64.b64encode(body_bytes).decode("ascii"),
            "body_size": len(body_bytes),
        }

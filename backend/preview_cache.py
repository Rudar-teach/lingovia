"""Optional shared cache for the public seed preview. Never cache private learners."""

import json
import os
from functools import lru_cache

import httpx

from .hosted_db import http


@lru_cache(maxsize=2)
def cached_preview(day, build_preview):
    endpoint = os.getenv("UPSTASH_REDIS_REST_URL") or os.getenv("KV_REST_API_URL")
    token = os.getenv("UPSTASH_REDIS_REST_TOKEN") or os.getenv("KV_REST_API_TOKEN")
    if not (endpoint and token):
        return build_preview(day)
    headers = {"Authorization": "Bearer " + token}
    key = f"lingovia:preview:v2:{day.isoformat()}"
    try:
        response = http.post(endpoint, json=["GET", key], headers=headers, timeout=2)
        response.raise_for_status()
        hit = response.json().get("result")
        if hit:
            return json.loads(hit)
    except (httpx.HTTPError, ValueError):
        return build_preview(day)
    data = build_preview(day)
    try:
        http.post(
            endpoint, json=["SET", key, json.dumps(data), "EX", 86400], headers=headers, timeout=2
        )
    except httpx.HTTPError:
        pass
    return data

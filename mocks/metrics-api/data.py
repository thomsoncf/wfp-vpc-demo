"""Hand-crafted seed data for the Worldwide metrics API.

Deterministic, readable in a live demo, and small enough to page through in a
terminal. The summary rollup is computed once at import time from the points.
"""

from typing import Any


def _summarize(points: list[dict[str, Any]]) -> dict[str, Any]:
    requests_total = sum(point["requests"] for point in points)
    errors_total = sum(point["errors"] for point in points)
    p95_values = sorted(point["p95_ms"] for point in points)
    midpoint = len(p95_values) // 2
    return {
        "window": "last_50_minutes",
        "points": len(points),
        "requests_total": requests_total,
        "errors_total": errors_total,
        "error_rate": round(errors_total / max(requests_total, 1), 4),
        "p50_ms": p95_values[midpoint],
        "p95_ms": p95_values[int(len(p95_values) * 0.95) - 1],
        "p99_ms": p95_values[-1],
        "regions": sorted({point["region"] for point in points}),
    }


# Fifty one-minute-spaced points across five regions. Values chosen to look
# realistic in a demo: low-but-nonzero error rates, p95 that spikes a little in
# apac-northeast-1, nothing scary.
METRICS_POINTS: list[dict[str, Any]] = [
    {"timestamp": "2026-04-23T09:00:00Z", "requests": 1280, "errors": 4,  "p95_ms": 142, "region": "enam-east-1"},
    {"timestamp": "2026-04-23T09:01:00Z", "requests": 1312, "errors": 5,  "p95_ms": 138, "region": "enam-east-1"},
    {"timestamp": "2026-04-23T09:02:00Z", "requests": 1298, "errors": 3,  "p95_ms": 151, "region": "enam-east-1"},
    {"timestamp": "2026-04-23T09:03:00Z", "requests": 1340, "errors": 6,  "p95_ms": 147, "region": "enam-east-1"},
    {"timestamp": "2026-04-23T09:04:00Z", "requests": 1355, "errors": 4,  "p95_ms": 144, "region": "enam-east-1"},
    {"timestamp": "2026-04-23T09:05:00Z", "requests": 1377, "errors": 5,  "p95_ms": 149, "region": "enam-east-1"},
    {"timestamp": "2026-04-23T09:06:00Z", "requests": 1401, "errors": 7,  "p95_ms": 155, "region": "enam-east-1"},
    {"timestamp": "2026-04-23T09:07:00Z", "requests": 1388, "errors": 6,  "p95_ms": 151, "region": "enam-east-1"},
    {"timestamp": "2026-04-23T09:08:00Z", "requests": 1420, "errors": 5,  "p95_ms": 146, "region": "enam-east-1"},
    {"timestamp": "2026-04-23T09:09:00Z", "requests": 1448, "errors": 4,  "p95_ms": 140, "region": "enam-east-1"},

    {"timestamp": "2026-04-23T09:00:00Z", "requests":  820, "errors": 2,  "p95_ms": 188, "region": "wnam-west-1"},
    {"timestamp": "2026-04-23T09:01:00Z", "requests":  845, "errors": 3,  "p95_ms": 192, "region": "wnam-west-1"},
    {"timestamp": "2026-04-23T09:02:00Z", "requests":  861, "errors": 2,  "p95_ms": 195, "region": "wnam-west-1"},
    {"timestamp": "2026-04-23T09:03:00Z", "requests":  877, "errors": 4,  "p95_ms": 199, "region": "wnam-west-1"},
    {"timestamp": "2026-04-23T09:04:00Z", "requests":  902, "errors": 3,  "p95_ms": 201, "region": "wnam-west-1"},
    {"timestamp": "2026-04-23T09:05:00Z", "requests":  918, "errors": 5,  "p95_ms": 204, "region": "wnam-west-1"},
    {"timestamp": "2026-04-23T09:06:00Z", "requests":  935, "errors": 4,  "p95_ms": 198, "region": "wnam-west-1"},
    {"timestamp": "2026-04-23T09:07:00Z", "requests":  941, "errors": 3,  "p95_ms": 196, "region": "wnam-west-1"},
    {"timestamp": "2026-04-23T09:08:00Z", "requests":  952, "errors": 4,  "p95_ms": 193, "region": "wnam-west-1"},
    {"timestamp": "2026-04-23T09:09:00Z", "requests":  966, "errors": 3,  "p95_ms": 190, "region": "wnam-west-1"},

    {"timestamp": "2026-04-23T09:00:00Z", "requests":  611, "errors": 1,  "p95_ms": 172, "region": "weur-west-1"},
    {"timestamp": "2026-04-23T09:01:00Z", "requests":  624, "errors": 2,  "p95_ms": 176, "region": "weur-west-1"},
    {"timestamp": "2026-04-23T09:02:00Z", "requests":  633, "errors": 2,  "p95_ms": 174, "region": "weur-west-1"},
    {"timestamp": "2026-04-23T09:03:00Z", "requests":  658, "errors": 3,  "p95_ms": 179, "region": "weur-west-1"},
    {"timestamp": "2026-04-23T09:04:00Z", "requests":  671, "errors": 2,  "p95_ms": 181, "region": "weur-west-1"},
    {"timestamp": "2026-04-23T09:05:00Z", "requests":  688, "errors": 3,  "p95_ms": 177, "region": "weur-west-1"},
    {"timestamp": "2026-04-23T09:06:00Z", "requests":  694, "errors": 2,  "p95_ms": 175, "region": "weur-west-1"},
    {"timestamp": "2026-04-23T09:07:00Z", "requests":  710, "errors": 4,  "p95_ms": 183, "region": "weur-west-1"},
    {"timestamp": "2026-04-23T09:08:00Z", "requests":  728, "errors": 3,  "p95_ms": 178, "region": "weur-west-1"},
    {"timestamp": "2026-04-23T09:09:00Z", "requests":  741, "errors": 2,  "p95_ms": 174, "region": "weur-west-1"},

    {"timestamp": "2026-04-23T09:00:00Z", "requests":  480, "errors": 3,  "p95_ms": 238, "region": "apac-northeast-1"},
    {"timestamp": "2026-04-23T09:01:00Z", "requests":  492, "errors": 4,  "p95_ms": 244, "region": "apac-northeast-1"},
    {"timestamp": "2026-04-23T09:02:00Z", "requests":  505, "errors": 5,  "p95_ms": 258, "region": "apac-northeast-1"},
    {"timestamp": "2026-04-23T09:03:00Z", "requests":  517, "errors": 7,  "p95_ms": 272, "region": "apac-northeast-1"},
    {"timestamp": "2026-04-23T09:04:00Z", "requests":  528, "errors": 6,  "p95_ms": 268, "region": "apac-northeast-1"},
    {"timestamp": "2026-04-23T09:05:00Z", "requests":  540, "errors": 5,  "p95_ms": 254, "region": "apac-northeast-1"},
    {"timestamp": "2026-04-23T09:06:00Z", "requests":  551, "errors": 4,  "p95_ms": 246, "region": "apac-northeast-1"},
    {"timestamp": "2026-04-23T09:07:00Z", "requests":  563, "errors": 4,  "p95_ms": 241, "region": "apac-northeast-1"},
    {"timestamp": "2026-04-23T09:08:00Z", "requests":  575, "errors": 3,  "p95_ms": 239, "region": "apac-northeast-1"},
    {"timestamp": "2026-04-23T09:09:00Z", "requests":  588, "errors": 3,  "p95_ms": 236, "region": "apac-northeast-1"},

    {"timestamp": "2026-04-23T09:00:00Z", "requests":  312, "errors": 1,  "p95_ms": 211, "region": "sam-east-1"},
    {"timestamp": "2026-04-23T09:01:00Z", "requests":  321, "errors": 1,  "p95_ms": 214, "region": "sam-east-1"},
    {"timestamp": "2026-04-23T09:02:00Z", "requests":  330, "errors": 2,  "p95_ms": 218, "region": "sam-east-1"},
    {"timestamp": "2026-04-23T09:03:00Z", "requests":  338, "errors": 2,  "p95_ms": 221, "region": "sam-east-1"},
    {"timestamp": "2026-04-23T09:04:00Z", "requests":  347, "errors": 3,  "p95_ms": 224, "region": "sam-east-1"},
    {"timestamp": "2026-04-23T09:05:00Z", "requests":  356, "errors": 2,  "p95_ms": 220, "region": "sam-east-1"},
    {"timestamp": "2026-04-23T09:06:00Z", "requests":  365, "errors": 2,  "p95_ms": 217, "region": "sam-east-1"},
    {"timestamp": "2026-04-23T09:07:00Z", "requests":  374, "errors": 1,  "p95_ms": 215, "region": "sam-east-1"},
    {"timestamp": "2026-04-23T09:08:00Z", "requests":  382, "errors": 2,  "p95_ms": 213, "region": "sam-east-1"},
    {"timestamp": "2026-04-23T09:09:00Z", "requests":  390, "errors": 1,  "p95_ms": 210, "region": "sam-east-1"},
]


METRICS_SUMMARY: dict[str, Any] = _summarize(METRICS_POINTS)

"""Export only slow request spans to the host logs, without learner identifiers."""

import json
import logging

from opentelemetry.sdk.trace import SpanProcessor, TracerProvider


class SlowRequests(SpanProcessor):
    def on_end(self, span):
        elapsed = (span.end_time - span.start_time) / 1_000_000
        if elapsed >= 750:
            logging.getLogger(__name__).warning(
                json.dumps(
                    {
                        "event": "slow_request",
                        "route": span.name,
                        "duration_ms": round(elapsed),
                        "trace_id": format(span.context.trace_id, "032x"),
                    }
                )
            )


provider = TracerProvider()
provider.add_span_processor(SlowRequests())
tracer = provider.get_tracer("lingovia.api")

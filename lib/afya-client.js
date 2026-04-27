function createAfyaClient(config, log) {
  async function postToAfya(endpoint, payload, requestContext) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.requestTimeoutMs);
    const url = `${config.apiBaseUrl}${endpoint}`;
    const startedAt = Date.now();

    log("info", "upstream_request_started", {
      request_id: requestContext.requestId,
      endpoint,
      url,
      timeout_ms: config.requestTimeoutMs,
      payload
    });

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      const text = await response.text();
      let body;

      try {
        body = text ? JSON.parse(text) : {};
      } catch (error) {
        body = {
          success: false,
          message: "Upstream API returned a non-JSON response",
          raw_response: text
        };
      }

      log(response.ok ? "info" : "warn", "upstream_request_finished", {
        request_id: requestContext.requestId,
        endpoint,
        status_code: response.status,
        duration_ms: Date.now() - startedAt,
        upstream_success: Boolean(body && body.success)
      });

      if (!response.ok) {
        log("warn", "upstream_non_ok_response_body", {
          request_id: requestContext.requestId,
          endpoint,
          status_code: response.status,
          body
        });
      }

      return {
        ok: response.ok,
        statusCode: response.status,
        body
      };
    } catch (error) {
      const message =
        error.name === "AbortError"
          ? `Upstream request timed out after ${config.requestTimeoutMs}ms`
          : `Upstream request failed: ${error.message}`;

      log("error", "upstream_request_failed", {
        request_id: requestContext.requestId,
        endpoint,
        duration_ms: Date.now() - startedAt,
        message
      });

      return {
        ok: false,
        statusCode: 502,
        body: {
          success: false,
          message
        }
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    postToAfya
  };
}

module.exports = {
  createAfyaClient
};

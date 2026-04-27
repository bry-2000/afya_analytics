function createApiRouter(deps) {
  const {
    config,
    runtimeState,
    updateRuntimeState,
    publicState,
    readJsonBody,
    sendJson,
    postToAfya,
    parseBearerToken,
    isAccessTokenExpired,
    log
  } = deps;

  return async function handleApiRequest(req, res, pathname, requestContext) {
    if (req.method === "GET" && pathname === "/api/state") {
      log("debug", "api_state_requested", {
        request_id: requestContext.requestId
      });
      sendJson(res, 200, { success: true, data: publicState(config) });
      return;
    }

    if (req.method === "POST" && pathname === "/api/initiate-handshake") {
      let body;
      try {
        body = await readJsonBody(req, log);
      } catch (error) {
        log("warn", "initiate_handshake_invalid_body", {
          request_id: requestContext.requestId,
          message: error.message
        });
        sendJson(res, 400, { success: false, message: error.message });
        return;
      }

      const callbackUrl =
        typeof body.callback_url === "string" && body.callback_url.trim()
          ? body.callback_url.trim()
          : config.callbackUrl;

      const requestPayload = {
        platform_name: config.platformName,
        platform_key: config.platformKey,
        platform_secret: config.platformSecret,
        callback_url: callbackUrl
      };

      log("info", "initiate_handshake_received", {
        request_id: requestContext.requestId,
        callback_url: callbackUrl
      });

      const upstream = await postToAfya("/initiate-handshake", requestPayload, requestContext);
      const data = upstream.body && typeof upstream.body === "object" ? upstream.body.data : null;

      if (upstream.ok && data && data.handshake_token) {
        updateRuntimeState({
          lastStatus: "handshake_initiated",
          handshakeToken: data.handshake_token,
          handshakeExpiresAt: data.expires_at || null
        });
        log("info", "initiate_handshake_success", {
          request_id: requestContext.requestId,
          handshake_expires_at: data.expires_at || null,
          handshake_expires_in_seconds: data.expires_in_seconds || null
        });
      } else {
        updateRuntimeState({
          lastStatus: "initiate_failed"
        });
        log("warn", "initiate_handshake_failed", {
          request_id: requestContext.requestId,
          upstream_status_code: upstream.statusCode,
          upstream_message: upstream.body && upstream.body.message ? upstream.body.message : "Unknown upstream error"
        });
      }

      sendJson(res, upstream.statusCode, {
        success: Boolean(upstream.body && upstream.body.success),
        message: upstream.body && upstream.body.message ? upstream.body.message : "Initiate handshake request completed",
        data,
        request: {
          platform_name: config.platformName,
          platform_key: config.platformKey,
          callback_url: callbackUrl
        },
        upstream_status_code: upstream.statusCode
      });
      return;
    }

    if (req.method === "POST" && pathname === "/api/complete-handshake") {
      let body;
      try {
        body = await readJsonBody(req, log);
      } catch (error) {
        log("warn", "complete_handshake_invalid_body", {
          request_id: requestContext.requestId,
          message: error.message
        });
        sendJson(res, 400, { success: false, message: error.message });
        return;
      }

      const handshakeToken = typeof body.handshake_token === "string" ? body.handshake_token.trim() : "";
      if (!handshakeToken) {
        log("warn", "complete_handshake_missing_token", {
          request_id: requestContext.requestId
        });
        sendJson(res, 400, { success: false, message: "handshake_token is required" });
        return;
      }

      const requestPayload = {
        handshake_token: handshakeToken,
        platform_key: config.platformKey
      };

      log("info", "complete_handshake_received", {
        request_id: requestContext.requestId
      });

      const upstream = await postToAfya("/complete-handshake", requestPayload, requestContext);
      const data = upstream.body && typeof upstream.body === "object" ? upstream.body.data : null;

      if (upstream.ok && data && data.access_token) {
        updateRuntimeState({
          lastStatus: "authenticated",
          accessToken: data.access_token,
          refreshToken: data.refresh_token || null,
          tokenType: data.token_type || "Bearer",
          accessTokenExpiresAt: data.expires_at || null
        });
        log("info", "complete_handshake_success", {
          request_id: requestContext.requestId,
          access_token_expires_at: data.expires_at || null,
          token_type: data.token_type || null
        });
      } else {
        updateRuntimeState({
          lastStatus: "complete_failed"
        });
        log("warn", "complete_handshake_failed", {
          request_id: requestContext.requestId,
          upstream_status_code: upstream.statusCode,
          upstream_message: upstream.body && upstream.body.message ? upstream.body.message : "Unknown upstream error"
        });
      }

      sendJson(res, upstream.statusCode, {
        success: Boolean(upstream.body && upstream.body.success),
        message: upstream.body && upstream.body.message ? upstream.body.message : "Complete handshake request completed",
        data,
        request: {
          handshake_token: handshakeToken,
          platform_key: config.platformKey
        },
        upstream_status_code: upstream.statusCode
      });
      return;
    }

    if (req.method === "GET" && pathname === "/api/protected-resource") {
      const authHeader = req.headers.authorization || "";
      const bearerToken = parseBearerToken(authHeader);

      if (!bearerToken) {
        log("warn", "protected_resource_denied", {
          request_id: requestContext.requestId,
          reason: "missing_or_invalid_authorization_header"
        });
        sendJson(res, 401, {
          success: false,
          message: "Unauthorized: provide Authorization header in format 'Bearer <access_token>'",
          request_id: requestContext.requestId
        });
        return;
      }

      if (!runtimeState.accessToken) {
        log("warn", "protected_resource_denied", {
          request_id: requestContext.requestId,
          reason: "no_access_token_in_server_state"
        });
        sendJson(res, 401, {
          success: false,
          message: "Unauthorized: no access token has been issued yet. Complete handshake first.",
          request_id: requestContext.requestId
        });
        return;
      }

      if (isAccessTokenExpired(runtimeState.accessTokenExpiresAt)) {
        log("warn", "protected_resource_denied", {
          request_id: requestContext.requestId,
          reason: "access_token_expired",
          access_token_expires_at: runtimeState.accessTokenExpiresAt
        });
        sendJson(res, 401, {
          success: false,
          message: "Unauthorized: access token expired. Initiate and complete a new handshake.",
          expires_at: runtimeState.accessTokenExpiresAt,
          request_id: requestContext.requestId
        });
        return;
      }

      if (bearerToken !== runtimeState.accessToken) {
        log("warn", "protected_resource_denied", {
          request_id: requestContext.requestId,
          reason: "token_mismatch"
        });
        sendJson(res, 401, {
          success: false,
          message: "Unauthorized: provided token does not match the active access token.",
          request_id: requestContext.requestId
        });
        return;
      }

      log("info", "protected_resource_granted", {
        request_id: requestContext.requestId
      });
      sendJson(res, 200, {
        success: true,
        message: "Access granted to protected resource",
        data: {
          resource_name: "Afyanalytics Protected Test Resource",
          platform_name: config.platformName,
          platform_key: config.platformKey,
          authenticated_with: runtimeState.tokenType || "Bearer",
          token_expires_at: runtimeState.accessTokenExpiresAt,
          server_time: new Date().toISOString()
        },
        request_id: requestContext.requestId
      });
      return;
    }

    sendJson(res, 404, { success: false, message: "API route not found" });
  };
}

module.exports = {
  createApiRouter
};

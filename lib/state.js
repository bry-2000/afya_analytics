const runtimeState = {
  lastStatus: "idle",
  handshakeToken: null,
  handshakeExpiresAt: null,
  accessToken: null,
  refreshToken: null,
  tokenType: null,
  accessTokenExpiresAt: null,
  lastUpdatedAt: null
};

function updateRuntimeState(update) {
  Object.assign(runtimeState, update, { lastUpdatedAt: new Date().toISOString() });
}

function publicState(config) {
  return {
    config: {
      api_base_url: config.apiBaseUrl,
      platform_name: config.platformName,
      platform_key: config.platformKey,
      default_callback_url: config.callbackUrl
    },
    runtime_state: runtimeState
  };
}

module.exports = {
  runtimeState,
  updateRuntimeState,
  publicState
};

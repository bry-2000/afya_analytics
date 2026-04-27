function parseBearerToken(authHeader) {
  if (typeof authHeader !== "string" || !authHeader.trim()) {
    return null;
  }

  const [scheme, token] = authHeader.split(" ");
  if (!scheme || !token || scheme.toLowerCase() !== "bearer") {
    return null;
  }
  return token.trim();
}

function isAccessTokenExpired(accessTokenExpiresAt) {
  if (!accessTokenExpiresAt) return false;
  const expiryMs = new Date(accessTokenExpiresAt).getTime();
  if (Number.isNaN(expiryMs)) return false;
  return Date.now() >= expiryMs;
}

module.exports = {
  parseBearerToken,
  isAccessTokenExpired
};

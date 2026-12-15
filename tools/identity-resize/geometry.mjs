/**
 * Deterministic aspect-preserving target geometry for trusted server-side
 * identity derivatives. This module does not decode or resize image bytes.
 * The caller must decode the verified canonical asset and apply these
 * dimensions with the pinned image codec before persisting the derivative.
 */
export function getIdentityDerivativeSize(width, height, maxEdge = 510) {
  for (const [name, value] of Object.entries({ width, height, maxEdge })) {
    if (!Number.isSafeInteger(value) || value <= 0) {
      throw new TypeError(`${name} must be a positive safe integer`);
    }
  }
  if (maxEdge > 510) {
    throw new RangeError("maxEdge must remain below the provider's 512px limit");
  }
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale))
  };
}

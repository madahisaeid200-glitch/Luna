// Node-only test shim for Cloudflare's built-in module specifier.
// Production/Preview deployments resolve cloudflare:workers in the Workers runtime.
const mockModule = "data:text/javascript," + encodeURIComponent(
  "export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }"
);
export async function resolve(specifier, context, nextResolve) {
  if (specifier === "cloudflare:workers") {
    return { url: mockModule, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}

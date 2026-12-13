import { createStationPresence } from "../../lib/station-presence.mjs";

export const dynamic = "force-dynamic";
const registryKey = Symbol.for("sri.field-station.visitors.v1");
const registry = globalThis[registryKey] ??= createStationPresence();
const options = {headers:{"Cache-Control":"no-store"}};
export function GET() {
  return Response.json({peers:registry.peers()}, options);
}
export async function POST(request) {
  const origin = request.headers.get("origin");
  if (origin) {
    let source;
    try { source = new URL(origin); } catch { return new Response(null,{status:403}); }
    if (!["http:", "https:"].includes(source.protocol) || source.host !== request.headers.get("host")) return new Response(null,{status:403});
  }
  if (Number(request.headers.get("content-length")) > 1024) return new Response(null,{status:413});
  let message;
  try {
    const text = await request.text();
    if (text.length > 1024) return new Response(null,{status:413});
    message = JSON.parse(text);
    if (!message || typeof message !== "object" || Array.isArray(message)) return new Response(null,{status:400});
  } catch { return new Response(null,{status:400}); }
  const {status,body} = registry.update(message);
  return Response.json(body,{...options,status});
}

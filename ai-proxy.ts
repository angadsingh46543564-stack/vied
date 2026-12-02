import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Key is read from the Edge Function secret OPENAI_API_KEY
// (Supabase Dashboard > Edge Functions > Secrets). Never put the key in this file.
const MODEL = "gpt-4o-mini";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const key = Deno.env.get("OPENAI_API_KEY");
    if (!key) return json({ error: "AI key not configured", text: "" }, 503);
    const { prompt, max_tokens } = await req.json();
    if (!prompt || typeof prompt !== "string") return json({ error: "Missing prompt" }, 400);
    if (prompt.length > 8000) return json({ error: "Prompt too long" }, 413);
    const maxTok = Math.min(Math.max(parseInt(max_tokens) || 500, 100), 2000);
    const oaRes = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: MODEL, messages: [{ role: "user", content: prompt }], max_tokens: maxTok }),
    });
    const data = await oaRes.json();
    const text = data?.choices?.[0]?.message?.content || "";
    return json({ text, error: oaRes.ok ? undefined : (data?.error?.message || "AI error") }, oaRes.ok ? 200 : 502);
  } catch (e) {
    return json({ error: String(e), text: "" }, 500);
  }
});

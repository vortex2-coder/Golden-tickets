import { createClient } from "npm:@supabase/supabase-js@2";

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const json = (body: unknown, status: number, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });

function corsHeaders(origin: string | null): HeadersInit | null {
  if (!origin) return {};
  const configured = Deno.env.get("SITE_URL");
  if (!configured) return null;
  const allowedOrigins = configured.split(",").map((value) => new URL(value.trim()).origin);
  if (!allowedOrigins.includes(origin)) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

Deno.serve(async (req) => {
  let cors: HeadersInit | null;
  try {
    cors = corsHeaders(req.headers.get("Origin"));
  } catch (error) {
    console.error("invite-checkin-official has an invalid SITE_URL configuration", error);
    return json({ error: "Invitation service is not configured." }, 500);
  }
  if (!cors) return json({ error: "Origin is not allowed." }, 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405, cors);

  let invitedUserId: string | null = null;
  let officialId: string | null = null;
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anon || !service) throw new HttpError(500, "Invitation service is not configured.");

    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) throw new HttpError(401, "Authentication required.");
    const caller = createClient(url, anon, { global: { headers: { Authorization: authorization } } });
    const { data: { user }, error: authError } = await caller.auth.getUser();
    if (authError || !user) throw new HttpError(401, "A valid signed-in session is required.");

    const admin = createClient(url, service);
    const { data: profile, error: profileError } = await admin.from("organiser_profiles")
      .select("id").eq("user_id", user.id).eq("active", true).single();
    if (profileError || !profile) throw new HttpError(403, "An active organiser profile is required.");

    let payload: unknown;
    try {
      payload = await req.json();
    } catch {
      throw new HttpError(400, "A valid JSON request body is required.");
    }
    if (!payload || typeof payload !== "object") throw new HttpError(400, "Invalid request body.");
    const body = payload as Record<string, unknown>;
    const eventId = typeof body.event_id === "string" ? body.event_id : "";
    const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId)
      || fullName.length < 2 || fullName.length > 120
      || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new HttpError(400, "Provide a valid event, full name, and email address.");
    }

    const { data: event, error: eventError } = await admin.from("organiser_events")
      .select("id,organiser_id,status").eq("id", eventId).eq("organiser_id", profile.id).single();
    if (eventError) throw new Error("Could not verify event assignment.");
    if (!event || !["approved", "published"].includes(event.status)) {
      throw new HttpError(404, "Event not found or not approved.");
    }

    const { count, error: countError } = await admin.from("organiser_checkin_officials")
      .select("id", { count: "exact", head: true }).eq("event_id", eventId).eq("active", true);
    if (countError) throw new Error("Could not verify the event's check-in official limit.");
    if ((count ?? 0) >= 30) throw new HttpError(409, "This event has reached the 30 active check-in official limit.");

    const siteUrl = Deno.env.get("SITE_URL")?.split(",")[0]?.trim();
    if (!siteUrl) throw new HttpError(500, "Invitation service is not configured.");
    const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { full_name: fullName, account_type: "checkin_official" },
      redirectTo: `${new URL(siteUrl).origin}/scan`,
    });
    if (inviteError || !invited.user) {
      console.error("invite-checkin-official could not create invitation", inviteError);
      throw new HttpError(502, "Could not send the official invitation.");
    }
    invitedUserId = invited.user.id;

    const { data: official, error: officialError } = await admin.from("organiser_checkin_officials")
      .insert({
        event_id: eventId,
        full_name: fullName,
        email,
        user_id: invited.user.id,
        active: true,
      }).select("id").single();
    if (officialError || !official) throw new Error("Could not save the check-in official assignment.");
    officialId = official.id;

    const { error: auditError } = await admin.from("organiser_audit_log").insert({
      actor_user_id: user.id,
      organiser_id: profile.id,
      action: "checkin_official_invited",
      entity_type: "official",
      entity_id: official.id,
    });
    if (auditError) throw new Error("Could not record the official invitation audit entry.");

    return json({
      official_id: official.id,
      message: "Invitation sent. The official must accept it and sign in at /scan.",
    }, 200, cors);
  } catch (error) {
    if (invitedUserId) {
      if (officialId) {
        const { error: officialCleanupError } = await createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
        ).from("organiser_checkin_officials").delete().eq("id", officialId);
        if (officialCleanupError) console.error("Could not roll back check-in official row", officialCleanupError);
      }
      const { error: userCleanupError } = await createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      ).auth.admin.deleteUser(invitedUserId);
      if (userCleanupError) console.error("Could not roll back invited auth user", userCleanupError);
    }
    if (error instanceof HttpError) return json({ error: error.message }, error.status, cors);
    console.error("invite-checkin-official failed", error);
    return json({ error: "Could not complete the official invitation." }, 500, cors);
  }
});

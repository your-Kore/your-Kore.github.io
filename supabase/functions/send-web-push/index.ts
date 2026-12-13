import { createClient } from "supabase"
import webpush from "web-push"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders })
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405)

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""
  const authorization = request.headers.get("authorization") || ""
  if (!serviceKey || authorization !== `Bearer ${serviceKey}`) {
    return json({ error: "Unauthorized" }, 401)
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")
  const vapidPublic = Deno.env.get("VAPID_PUBLIC_KEY")
  const vapidPrivate = Deno.env.get("VAPID_PRIVATE_KEY")
  const vapidSubject = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com"
  if (!supabaseUrl || !vapidPublic || !vapidPrivate) {
    return json({ error: "Push server is not configured" }, 500)
  }

  let payload: any
  try { payload = await request.json() } catch { return json({ error: "Invalid JSON" }, 400) }
  const record = payload?.record
  if (!["INSERT", "UPDATE"].includes(payload?.type) || payload?.table !== "notifications" || !record?.user_id) {
    return json({ ignored: true })
  }
  // Updates with a read_at timestamp are read receipts, not new account activity.
  if (payload.type === "UPDATE" && record.read_at !== null) return json({ ignored: true, reason: "Notification marked as read" })

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const [{ data: actor }, { data: subscriptions, error: subscriptionsError }] = await Promise.all([
    admin.from("profiles").select("display_name,username").eq("id", record.actor_id).maybeSingle(),
    admin.from("push_subscriptions").select("id,endpoint,p256dh,auth").eq("user_id", record.user_id),
  ])
  if (subscriptionsError) return json({ error: "Could not read push subscriptions" }, 500)
  if (!subscriptions?.length) return json({ sent: 0, reason: "No installed devices subscribed" })

  const actorName = actor?.display_name || (actor?.username ? `@${actor.username}` : "Участник Kore")
  const messages: Record<string, string> = {
    follow: `${actorName} подписался на тебя`,
    like: `${actorName} оценил твою публикацию`,
    comment: `${actorName} прокомментировал публикацию`,
    message: `${actorName} отправил тебе сообщение`,
    message_reaction: `${actorName} отреагировал на твоё сообщение`,
  }
  const body = messages[record.kind] || "В твоём аккаунте Kore произошло новое событие."
  const pushPayload = JSON.stringify({
    title: "Kore",
    body,
    url: "./",
    tag: `kore-${record.kind || "event"}`,
  })

  webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate)
  let sent = 0
  let removed = 0
  for (const subscription of subscriptions) {
    try {
      await webpush.sendNotification({
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      }, pushPayload, { TTL: 120, urgency: "high" })
      sent += 1

    } catch (error) {
      const pushError = error as {
        statusCode?: number
        body?: string
        headers?: Record<string, string>
        message?: string
      }

      const statusCode = Number(pushError?.statusCode || 0)

      if (statusCode === 404 || statusCode === 410) {
        await admin.from("push_subscriptions").delete().eq("id", subscription.id)
        removed += 1
      } else {
        console.error("Web Push delivery failed:", {
          statusCode: statusCode || "unknown",
          body: pushError?.body,
          message: pushError?.message,
        })
      }
    }

  }

  return json({ sent, removed })
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders })
}

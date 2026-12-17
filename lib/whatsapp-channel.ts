/**
 * WhatsApp Channel link shown under the email signup card. The URL comes from
 * `NEXT_PUBLIC_WHATSAPP_CHANNEL_URL` (inlined at build time, so the env access
 * must stay a literal). Returns null when unset or not a whatsapp.com channel
 * link, so callers render nothing extra.
 */
export function getWhatsAppChannelUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const isChannel =
      url.protocol === "https:" &&
      (url.hostname === "whatsapp.com" || url.hostname === "www.whatsapp.com") &&
      url.pathname.startsWith("/channel/") &&
      url.pathname.length > "/channel/".length;
    return isChannel ? url.toString() : null;
  } catch {
    return null;
  }
}

const SAFE_INTENT_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;

export function parseHomeQuery(
  query: Record<string, string | string[] | undefined>,
  allowedIntents?: readonly string[],
): { initialIntent?: string; campaign: string } {
  const intent = query.intent || query.focus;
  let initialIntent: string | undefined;
  if (typeof intent === "string" && SAFE_INTENT_PATTERN.test(intent)) {
    if (!allowedIntents || allowedIntents.includes(intent)) {
      initialIntent = intent;
    }
  }
  const campaign = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (
      /^(utm_(source|medium|campaign|term|content|id)|gclid|gbraid|wbraid|msclkid|twclid|rdt_cid|fbclid)$/.test(
        key,
      ) &&
      typeof value === "string" &&
      value.length <= 256
    ) {
      campaign.set(key, value);
    }
  }
  return { initialIntent, campaign: campaign.toString() };
}

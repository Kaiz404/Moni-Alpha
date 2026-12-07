/**
 * Where the paywall stands in the flow: after the Ask Moni stop, before `finished` (#165). Until it
 * is built the guide passes straight through, and `paywall_seen` is never recorded.
 */
export async function paywallStop(): Promise<void> {}

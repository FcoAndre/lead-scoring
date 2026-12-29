const HUBSPOT_UI = "https://app-eu1.hubspot.com";
const HUBSPOT_PORTAL_ID = "148989784";

export function hubSpotContactUrl(contactId: string) {
  return `${HUBSPOT_UI}/contacts/${HUBSPOT_PORTAL_ID}/record/0-1/${contactId}`;
}

export function hubSpotDealUrl(dealId: string) {
  return `${HUBSPOT_UI}/contacts/${HUBSPOT_PORTAL_ID}/record/0-3/${dealId}`;
}

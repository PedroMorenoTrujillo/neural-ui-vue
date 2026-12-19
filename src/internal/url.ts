/*! Angular URL policy, MIT. See THIRD_PARTY_NOTICES.md. */
const SAFE_URL_PATTERN = /^(?!javascript:)(?:[a-z0-9+.-]+:|[^&:\/?#]*(?:[\/?#]|$))/i;
export function safeUrl(url: string) {
  return SAFE_URL_PATTERN.test(url) ? url : 'unsafe:' + url;
}

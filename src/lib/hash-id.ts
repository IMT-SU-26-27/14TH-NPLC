// The id in the address bar after "#". A hash with a broken % code (a link cut off in a chat) counts as no id.
export function currentHashId(): string {
  try {
    return decodeURIComponent(window.location.hash.slice(1));
  } catch {
    return "";
  }
}

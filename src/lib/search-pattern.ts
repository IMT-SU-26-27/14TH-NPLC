// A typed search as an ilike pattern. Characters with a meaning in the filter syntax become "_", which matches any one
// character, so "Tim (Alpha)" is still found.
export function searchPattern(q: string): string {
  return `%${q.replace(/[,()%*\\]/g, "_")}%`;
}

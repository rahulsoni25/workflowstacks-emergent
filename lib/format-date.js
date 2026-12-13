// One date format for every listing surface: "Sep 4, 2026".
// A numeric date ("9/4/2026") reads as 4 September to most of the world and as
// 9 April to the rest; a named month cannot be misread. UTC so the server
// render and the browser agree (no hydration mismatch around midnight).
export function formatDate(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
}

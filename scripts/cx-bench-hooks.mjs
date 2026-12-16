// Resolve hook for scripts/cx-bench.mjs: lets plain Node load the app's
// "@/..." imports and extension-less relative imports.
import { pathToFileURL } from 'node:url'
const root = pathToFileURL(process.cwd() + '/').href
export async function resolve(specifier, context, next) {
  let s = specifier
  if (s.startsWith('@/')) s = root + s.slice(2)
  if ((s.startsWith('file:') || s.startsWith('.')) && !/\.(m?js|json)$/.test(s)) s += '.js'
  return next(s, context)
}

import { pathToFileURL } from 'node:url'; import fs from 'node:fs'
// Lets scripts/connector-check.mjs import route files without a build: resolves
// '@/...', treats .js as ESM and replaces the database with 'no database'.
const R = new URL('..', import.meta.url).pathname
export async function resolve(s,c,n){
  if(s==='@/lib/mongo') return {url:'data:text/javascript,export const getDb=async()=>{throw new Error("no db")}',shortCircuit:true}
  if(s.startsWith('@/')||s.startsWith('.')&&c.parentURL?.startsWith(pathToFileURL(R).href)){let p=s.startsWith('@/')?R+s.slice(2):new URL(s,c.parentURL).pathname; if(!fs.existsSync(p)||fs.statSync(p).isDirectory())p+='.js'; return {url:pathToFileURL(p).href,format:'module',shortCircuit:true}}
  return n(s,c)}
export async function load(u,c,n){ if(u.startsWith('file:')&&u.startsWith(pathToFileURL(R).href)) return {format:'module',source:fs.readFileSync(new URL(u)),shortCircuit:true}; return n(u,c)}

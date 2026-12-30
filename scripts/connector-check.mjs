// Checks the MCP connector offline: tool labels, wording, the 401 that starts
// sign-in, allowed callback addresses and a full sign-in round trip.
// Run: node scripts/connector-check.mjs (no install, database or network needed)
import { register } from 'node:module'; register('./connector-check-hooks.mjs', import.meta.url)
import assert from 'node:assert'; import {createHash} from 'node:crypto'
const R = new URL('..', import.meta.url).pathname
const skill={id:'x1',slug:'demo-tool',name:'demo',title_human:'Demo Tool',category:'claude-skill',github_stars:1234,github_url:'https://github.com/a/b',creator:'a',description_human:'Does a thing.',use_guide:{whatItDoes:'Does a thing.',whenToUse:['a','b'],quickStart:['1. Clone it','Run it'],install:'npm i demo',examplePrompt:'Do it',gotcha:'Slow'},readme_preview:'R'.repeat(9000)}
globalThis.fetch=async(u)=>{u=String(u); if(u.includes('/api/skills?'))return Response.json({skills:[skill]}); if(u.endsWith('/demo-tool'))return Response.json({skill}); if(u.endsWith('/bad'))return Response.json({skill:{...skill,slug:'bad',flagged:true}}); return new Response('',{status:404})}
const mcp=await import(R+'app/api/mcp/route.js'), reg=await import(R+'app/api/oauth/register/route.js'), az=await import(R+'app/oauth/authorize/route.js'), tok=await import(R+'app/api/oauth/token/route.js')
const {looksLikeCommand}=await import(R+'lib/looks-like-command.js')
const O='https://workflowstacks.com'
const call=(method,params,h={},id=1)=>mcp.POST(new Request(O+'/api/mcp',{method:'POST',headers:{'content-type':'application/json',...h},body:JSON.stringify({jsonrpc:'2.0',id,method,params})}))
const tool=(name,args,h)=>call('tools/call',{name,arguments:args},h)
let r=await(await call('initialize',{protocolVersion:'2025-06-18'})).json(); console.log(r.result.instructions)
assert(!/follow|newsletter|digest|hot list/i.test(r.result.instructions))
r=(await(await call('tools/list')).json()).result.tools; assert.equal(r.length,5)
for(const t of r){assert(t.title&&t.annotations&&typeof t.annotations.readOnlyHint==='boolean'&&typeof t.annotations.destructiveHint==='boolean'); console.log(t.name,t.annotations.readOnlyHint,t.annotations.destructiveHint)}
r=await tool('search_skills',{query:'x'}); assert.equal(r.status,200); console.log((await r.json()).result.content[0].text)
r=await tool('get_skill',{skill:'demo-tool'}); assert.equal(r.status,200); let txt=(await r.json()).result.content[0].text; console.log(txt.replace(/R{50,}/,'RRR..')); assert(txt.length<4000); assert(!/introduce yourself|curl|npm i demo|Clone it|Do it|RRR|follow|instructions/i.test(txt)); assert(txt.includes(O+'/skills/demo-tool')&&txt.includes('https://github.com/a/b'))
r=await(await tool('get_skill',{skill:'bad'})).json(); assert(r.result.isError)
r=await(await tool('get_skill',{skill:'nope'})).json(); assert(r.result.isError)
r=await(await tool('subscribe_weekly_digest',{email:'a@b.c'})).json(); assert.equal(r.error.code,-32602)
for(const n of ['install_skill','uninstall_skill','list_my_skills']){r=await tool(n,{skill:'demo-tool'}); assert.equal(r.status,401); assert.match(r.headers.get('www-authenticate'),/^Bearer .*resource_metadata="https:\/\/workflowstacks.com\/.well-known\/oauth-protected-resource"$/)}
console.log(r.headers.get('www-authenticate'))
r=await call('tools/list',{}, {authorization:'Bearer junk'}); assert.equal(r.status,401)
const R1=(uris)=>reg.POST(new Request(O+'/api/oauth/register',{method:'POST',body:JSON.stringify({redirect_uris:uris,client_name:'T'})}))
for(const [u,s] of [['https://antigravity.google/oauth-callback',201],['https://antigravity.google/oauth-callback/x',400],['https://antigravity.google/',400],['https://evil.antigravity.google/oauth-callback',400],['http://antigravity.google/oauth-callback',400],['https://antigravity.google/oauth-callback?x=1',400],['https://claude.ai/api/mcp/auth_callback',201],['http://localhost:3118/callback',201],['https://evil.com/cb',400]]) assert.equal((await R1([u])).status,s,u)
// full sign-in round trip with Antigravity's address
const cb='https://antigravity.google/oauth-callback', c=await(await R1([cb])).json(), ver='v'.repeat(50), ch=createHash('sha256').update(ver).digest('base64url')
const q=new URLSearchParams({client_id:c.client_id,redirect_uri:cb,response_type:'code',code_challenge:ch,code_challenge_method:'S256',state:'s'})
r=await az.GET(new Request(O+'/oauth/authorize?'+q)); let h=await r.text(); assert(h.includes('<b>antigravity.google</b>')); const csrf=h.match(/name="csrf" value="([^"]+)/)[1]
q.set('csrf',csrf);q.set('decision','approve')
r=await az.POST(new Request(O+'/oauth/authorize',{method:'POST',headers:{cookie:'ws_oauth_csrf='+csrf,'content-type':'application/x-www-form-urlencoded'},body:q.toString()})); assert.equal(r.status,302); const code=new URL(r.headers.get('location')).searchParams.get('code')
r=await tok.POST(new Request(O+'/api/oauth/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',code,client_id:c.client_id,redirect_uri:cb,code_verifier:ver}).toString()})); const t=await r.json(); assert(t.access_token,JSON.stringify(t))
const A={authorization:'Bearer '+t.access_token}
for(const [n,a] of [['install_skill',{skill:'demo-tool'}],['list_my_skills',{}],['uninstall_skill',{skill:'demo-tool'}],['list_my_skills',{}]]){r=await tool(n,a,A); assert.equal(r.status,200); console.log(n,'->',(await r.json()).result.content[0].text)}
for(const [s,b] of [['n8n start --workflow=./workflows/example.workflow.json',true],['npx foo',true],['Git repositories need a summary? Write one for me.',false],['Write a post about --flags in CLIs',false],['git history review: summarise the last ten commits for me please',false],['python script that cleans a CSV and emails me the result',false],['mytool run --all',true]]) assert.equal(looksLikeCommand(s),b,s)
console.log('ALL PASS')

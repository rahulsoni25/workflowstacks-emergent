import { isAiRelevant, guideRichness } from '../lib/skill-relevance.js'
const B='https://workflowstacks.com'
const sm=await (await fetch(B+'/sitemap.xml')).text()
const slugs=[...sm.matchAll(/\/skills\/((?!page\/)[^<\/]+)<\/loc>/g)].map(m=>m[1])
const rows=[];let i=0
await Promise.all(Array.from({length:8},async()=>{while(i<slugs.length){const s=slugs[i++];try{const j=await (await fetch(`${B}/api/skills/${s}`,{signal:AbortSignal.timeout(20000)})).json();const k=j.skill||j;rows.push({s,rich:guideRichness(k.use_guide),score:k.rewrite_score,stars:k.github_stars,cat:k.category,ver:k.install_verified??k.verify_status??null,inst:k.install_count??0})}catch(e){rows.push({s,err:String(e.message).slice(0,40)})}}}))
const ok=rows.filter(r=>!r.err)
console.log('RESULT n',slugs.length,'ok',ok.length)
const q=(a,p)=>a.sort((x,y)=>x-y)[Math.floor(a.length*p)]
for(const p of [.05,.25,.5,.75,.9,.95,.99])console.log('RESULT rich p',p,q(ok.map(r=>r.rich),p))
for(const t of [600,800,1000,1200,1400,1600,2000])for(const sc of [8,9,10])console.log('RESULT rich>=',t,'score>=',sc,ok.filter(r=>r.rich>=t&&r.score>=sc).length)
const c={};for(const r of ok)c[r.cat]=(c[r.cat]||0)+1;console.log('RESULT cats',JSON.stringify(c))
for(const s of ['facebook-ads-analyzer','lookml-generator','rileytestut-clip','obsidian-clipper','oysterworkflow','supoclip','clippedai','clipper2','video-use','openclaw-marketing-skills','claude-seo','superpowers','browser-use'])console.log('RESULT',JSON.stringify(rows.find(r=>r.s===s)||{s,absent:1}))
console.log('RESULT sample',JSON.stringify(ok.slice(0,4)))

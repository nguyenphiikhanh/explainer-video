import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {runInNewContext} from 'node:vm'

const root=fileURLToPath(new URL('../../../',import.meta.url))
const dir=resolve(root,'docs/thumbnails')
globalThis.window=globalThis
globalThis.ThumbFrames={}
await import('../../../docs/styles-data.js')
await import('../../../docs/thumbnails/cases.js')
await import('../../../docs/thumbnails/recipes.js')
await import('../../../docs/thumbnails/engine.js')
const E=ThumbEngine

test('Case links resolve cleanly to the gallery thumbnail view',()=>{
 const html=readFileSync(resolve(dir,'index.html'),'utf8')
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1]
 assert(!/app\.js|localStorage|frames\//.test(html))
 for(const item of ThumbCases){
  for(const target of ['?case='+item.slug+'&view=edit','?case='+item.no+'#studio']){
   const location=new URL(target,'file:///docs/thumbnails/index.html')
   let dest
   location.replace=url=>{dest=new URL(url)}
   runInNewContext(script,{location,window:{ThumbCases},URL,URLSearchParams})
   assert.equal(dest.pathname,'/docs/index.html')
   assert.equal(dest.hash,'#thumbnails')
   assert.equal(dest.searchParams.get('cover'),item.no)
  }
 }
})

test('Single style vn-sarcastic-roast has matching cover, proof, frames, hooks, and SVG renders',async()=>{
 assert.equal(ThumbCases.length,1)
 assert.deepEqual(ThumbCases.map(x=>x.slug),EXPLAINER_GALLERY_DATA.styles.map(x=>x.id))
 assert.deepEqual(ThumbCases.map(x=>x.slug),['vn-sarcastic-roast'])
 const t=ThumbCases[0]
 assert(existsSync(resolve(dir,t.file))&&existsSync(resolve(dir,t.proof)))
 await import('../../../docs/thumbnails/frames/'+t.no+'.js')
 const f=ThumbFrames[t.no]
 assert.equal(f.length,3)
 assert(f.every(E.validImage))
 const b=E.plan({case:t.slug},f)
 assert.equal(b.no,t.no)
 assert.equal(new Set(b.hooks).size,5)
 assert.equal(new Set(b.candidates.map(c=>c.layout)).size,3)
 for(const vertical of [false,true]){
  b.vertical=vertical
  for(let i=0;i<3;i++){
   const svg=E.svg(b,i)
   assert(svg.includes(vertical?'width="1080" height="1920"':'width="1280" height="720"'))
   assert(svg.includes('id="scene"')&&svg.includes('id="type"')&&svg.includes('data:image/jpeg'))
   assert(!/NaN|undefined|Infinity/.test(svg.replace(/base64,[A-Za-z0-9+/=]+/g,'')))
  }
 }
})

test('English-only brief generation and HTML escaping work on fresh topics',async()=>{
 const t=ThumbCases[0]
 const topic='Corporate buzzword bingo',evidence='Three-hour meeting produced zero decisions'
 for(const vertical of [true,false]){
  const text=ThumbRecipes.brief(t,false,topic,evidence,vertical)
  for(const key of [topic,evidence,'#'+t.no,t.file,vertical?'9:16 · 1080×1920':'16:9 · 1280×720'])assert(text.includes(key))
  assert(!text.includes(t.hooks[0]))
 }
 const b=E.plan({case:t.slug},ThumbFrames[t.no])
 b.candidates[0].hook='<script> & roast'
 const escaped=E.svg(b)
 assert(!escaped.includes('<script>'))
 assert(escaped.includes('&lt;'))
})

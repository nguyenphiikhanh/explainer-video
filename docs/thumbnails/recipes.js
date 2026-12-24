// The example is visual reference only. A recipe describes roles that a NEW subject can fill.
;(function(root){
'use strict'
const groups=[
 ['1','Comic reversal','Enlarge a glossy promise or tiny trigger on the left, then slash it with a deadpan reaction and verdict on the right.']
]
const map=new Map()
for(const [ids,...row] of groups)for(const n of ids.split(' '))map.set(Number(n),row)
function recipe(item){
 const row=map.get(+item.no)||groups[0].slice(1)
 return {name:row[0],idea:row[1]}
}
function brief(item,_zh,topic='',evidence='',vertical=false){
 const {name,idea}=recipe(item)
 const source='docs/thumbnails/'+item.file
 const subject=topic.trim()||'Use my current video or script'
 const fact=evidence.trim()
 const size=vertical?'9:16 · 1080×1920':'16:9 · 1280×720'
 return [
  'Use the explainer-video Skill to make thumbnails for my video ('+size+').',
  'My topic: '+subject,fact&&'Key scene or fact: '+fact,
  'Composition #'+item.no+' · '+name+'. '+idea,
  vertical&&'Recompose for portrait. Preserve the key action and reserve space for type. Avoid cropping a wide image.',
  'If available, study '+source+' for perspective, finish, lighting, palette and type hierarchy. Replace its objects and words with material from my video.',
  'Read my script or footage first. Ask for missing evidence. Never invent numbers. Write five short hooks in the video language that complement the title.',
  'Show three distinct shots. A follows the reference composition, B shows the consequence, C zooms into a clue. Use clean artwork with editable type and keep the lower right clear. If imagery is missing, give me text-free art prompts first. No unrelated placeholders.',
  'Check at 168 px wide. Deliver a comparison, JPGs and editable sources. Leave the title and video intact. Do not upload.'
 ].filter(Boolean).join('\n')
}
root.ThumbRecipes={recipe,brief}
})(globalThis)

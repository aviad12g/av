// Author-written practice material. These are NOT model outputs or ASL.
export const cards=[
  ['Fold, then unfold', 'to mark the middle.'],
  ['Bring both corners', 'to the middle.'],
  ['Fold both edges', 'in once more.'],
  ['Close the plane', 'along the crease.'],
  ['Open both wings', 'until they’re level.']
]
export const cardSeconds=3, actionSeconds=3.5
export function rehearsalData(){
  return {status:'completed',segments:cards.map((lines,i)=>({
    start:i*cardSeconds+.1,end:(i+1)*cardSeconds-.1,text:lines.join(' ')
  }))}
}

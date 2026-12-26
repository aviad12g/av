import {dataURL} from './lib/footage.js'
import {safeJSON,approved} from './lib/lesson.js'
import {escapeHTML as esc} from './lib/ui.js'
// The build injects a standalone, player-only bundle. No editor, API client or telemetry.
export async function exportHTML(lesson,clips){
  if(!approved(lesson))throw Error('Review all steps first.')
  const {title,kind,steps}=lesson
  const signer=clips.length?await dataURL(clips[0].file):null
  const demo=clips.length?await dataURL(clips[1].file):null
  const page=`<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; script-src 'unsafe-inline'; media-src data: blob:; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
  <meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · TurnCue</title>
  <style>${OFFLINE_STYLE}</style></head><body><div id="app"></div>
  <script type="application/json" id="lesson">${safeJSON({title,kind,steps,signer,demo})}</script>
  <script>${OFFLINE_JS.replace(/<\/script/gi,'<\\/script')}</script></body></html>`
  return new Blob([page],{type:'text/html;charset=utf-8'})
}

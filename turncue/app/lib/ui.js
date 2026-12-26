export const q=(s,p=document)=>p.querySelector(s)
export const qa=(s,p=document)=>Array.from(p.querySelectorAll(s))
export function icon(name,size=20){
 const shapes={
   prev:'<path d="M5 5v14M18 5 8 12l10 7z"/>',
   next:'<path d="M19 5v14M6 5l10 7-10 7z"/>',
   play:'<path fill="currentColor" d="M6 4l13 8-13 8Z"/>',
   pause:'<path stroke-width="4" d="M7 5v14M17 5v14"/>',
   done:'<path d="m4 12 5 5L20 6"/>',
   close:'<path d="m6 6 12 12M6 18 18 6"/>',
   plus:'<path d="M12 4v16M4 12h16"/>',
   back:'<path d="m10 5-7 7 7 7M3 12h17"/>',
   menu:'<path d="M5 6h14M5 12h14M5 18h14"/>',
   start:'<path d="M3 4v6h6M4 9a9 9 0 1 1-.4 6"/>',
   screen:'<path d="M8 4H4v4M16 4h4v4M8 20H4v-4m12 4h4v-4"/>',
   edit:'<path d="M14 5l5 5M3 21l5-1 13-13-5-5L3 15Z"/>',
   import:'<path d="M4 15v5h16v-5M12 16V3m0 0L7 8m5-5 5 5"/>',
   export:'<path d="M4 15v5h16v-5M12 3v12m0 0-5-5m5 5 5-5"/>',
   lesson:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>',
   studio:'<path d="M4 7h4m4 0h8M4 17h9m4 0h3"/><circle cx="10" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
   info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>',
   clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
   lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
   sign:'<circle cx="12" cy="6" r="3"/><path d="M7 19v-5a5 5 0 0 1 10 0v5M3 12v4l6 4 5-5m7-3v4l-5 3-5-4"/>',
   help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3v.1"/>',
   film:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4m10 0h4M3 15h4m10 0h4"/>',
   caption:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M10 10a2.5 2.5 0 1 0 0 4m7-4a2.5 2.5 0 1 0 0 4"/>',
   keyboard:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8"/>',
   split:'<path d="M12 3v18M3 12h5l-3-3m3 3-3 3m16-3h-5l3-3m-3 3 3 3"/>',
   merge:'<path d="m4 5 5 5m0-5v5H4m16 9-5-5m0 5v-5h5M6 18l12-12"/>',
   undo:'<path d="M4 9h10a6 6 0 0 1 0 12h-4M9 4 4 9l5 5"/>',
   flag:'<path d="M5 21V4c5-3 8 3 15 0v10c-7 3-10-3-15 0"/>'
 }
 return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9">${shapes[name]||''}</svg>`
}
export const logo=`<span class="logo"><svg width="39" height="39" viewBox="0 0 40 40" fill="none" aria-hidden="true">
<path fill="#60ddc8" d="M3 10.1A7 7 0 0 1 10 3h14.5L14 14v11L3 34z"/><path d="M16 15 27.5 3l9.9 10.8-21.4 22z" fill="#fd8656"/><path fill="#ffe9a5" d="M16 15 27.5 3l-3 11z"/></svg>TurnCue</span>`
export const escapeHTML=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
export function download(blob,name){
  const a=document.createElement('a')
  a.download=name;a.href=URL.createObjectURL(blob)
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}


import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
const content={'.css':'text/css','.js':'text/javascript','.html':'text/html','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain','.mp4':'video/mp4'}
createServer(async(req,res)=>{
  const p=req.url==='/'?'/index.html':req.url
  if(!/^\/(assets\/)?[\w-]+\.[a-z0-9]+$/.test(p)||!content[extname(p)]){res.writeHead(404);res.end();return}
  try{
    const data=await readFile('dist'+p)
    res.writeHead(200,{'Content-Type':content[extname(p)],'Cache-Control':'no-store'})
    res.end(data)
  }catch{res.writeHead(404);res.end()}
}).listen(5173,'127.0.0.1',()=>console.log('TurnCue at http://127.0.0.1:5173'))

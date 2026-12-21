import fs from 'node:fs/promises'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {renderMasthead} from './render-masthead.mjs'
import {refreshHeader} from './refresh-header.mjs'
import {creditPage} from './public-page-copy.mjs'
import {loadEvents} from './build-whats-on.mjs'

export async function buildNeighbourhood({root,out,template,versions,design,interactions}){
  const read=file=>fs.readFile(path.join(root,'site',file),'utf8')
  async function asset(name,data){
    const version=createHash('sha256').update(data).digest('hex').slice(0,16)
    const filename=name.replace(/(\.[^.]+)$/,'-'+version+'$1')
    await fs.writeFile(path.join(out,'assets',filename),data)
    return '/assets/'+filename
  }
  async function bundle(file){
    const output=await build({alias:{'board-events':path.join(out,'community/event-links.js')},entryPoints:[path.join(root,'site',file)],bundle:true,format:'iife',target:'es2022',minify:true,write:false})
    return asset(file,output.outputFiles[0].contents)
  }
  const events=await loadEvents(root)
  const fields='id name area category org venue mode start end status price cost booking tags dates rule checked changes cancelled deadline'.split(' ')
  const catalogue=events.map(e=>Object.fromEntries(fields.map(k=>[k,e[k]])))
  const html=(await read('neighbourhood.html'))
    .replace('<!-- masthead -->',()=>renderMasthead(template,'support'))
    .replace('/assets/reading-navigation.js',versions.get('/assets/reading-navigation.js'))
    .replace('type="application/json">',()=>'type="application/json">'+JSON.stringify(catalogue).replaceAll('<','\\u003c'))
  await fs.mkdir(path.join(out,'neighbourhood'),{recursive:true})
  await fs.writeFile(path.join(out,'neighbourhood/index.html'),creditPage(html))
  const local=await bundle('local.js')
  const shared=await asset('local.css',await read('local.css'))
  const header=await asset('masthead.css',await read('masthead.css'))
  const nav=await bundle('masthead.js')
  const styles={
    '/':await asset('home-refresh.css',await read('home-refresh.css')),
    '/neighbourhood/':await asset('neighbourhood.css',[design,interactions,await read('neighbourhood.css')].join('\n'))
  }
  const scripts={'/':await bundle('home-extras.js'),'/neighbourhood/':await bundle('neighbourhood.js')}
  const css=url=>'<link rel="stylesheet" href="'+url+'">'
  for(const route of ['/','/neighbourhood/','/whats-on/','/community/','/guides/','/neurodiversity/','/christmas/','/guides/pets/']){
    const file=path.join(out,route,'index.html')
    const page=refreshHeader(await fs.readFile(file,'utf8'),route)
    if(!page.includes('id="nh"'))throw Error('Missing shared navigation on '+route)
    const head='<script src="'+local+'"></script>'+[shared,styles[route],header].filter(Boolean).map(css).join('')
    const end=[nav,scripts[route]].filter(Boolean).map(url=>'<script defer src="'+url+'"></script>').join('')
    await fs.writeFile(file,page.replace('</head>',head+'</head>').replace('</body>',end+'</body>'))
  }
}

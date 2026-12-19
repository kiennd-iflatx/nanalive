/** Grids and region colours for the five trial models. Headless Chrome, canvas getImageData. */
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { launch } from '/home/kiennd/Xhouse_proj/ZooOnline/scripts/qa/lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/tmp/claude-1000/s/957643542785/scratchpad/nana/trial';
const PORT = 9878;

const PAGE = `<!DOCTYPE html><meta charset="utf-8"><body><script>
function isBg(r,g,b){const mx=Math.max(r,g,b),mn=Math.min(r,g,b);const sat=mx===0?0:(mx-mn)/mx;return mx/255>0.92&&sat<0.11;}
const hex=(r,g,b)=>'#'+[r,g,b].map(n=>n.toString(16).padStart(2,'0')).join('');
function loadImage(url){return new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>rej(new Error(url));im.src=url;});}
async function prep(url){
  const im=await loadImage(url);
  const c=document.createElement('canvas'); c.width=im.width; c.height=im.height;
  const ctx=c.getContext('2d',{willReadFrequently:true}); ctx.drawImage(im,0,0);
  return {data:ctx.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height};
}
function frac(sprite,fx,fy,fw,fh){return{x:sprite.x+Math.floor(sprite.w*fx),y:sprite.y+Math.floor(sprite.h*fy),w:Math.max(2,Math.floor(sprite.w*fw)),h:Math.max(2,Math.floor(sprite.h*fh))};}
function topColors(S,box,pred,n=5){
  const buckets=new Map();
  for(let y=box.y;y<box.y+box.h;y+=2)for(let x=box.x;x<box.x+box.w;x+=2){
    const i=(y*S.w+x)*4,r=S.data[i],g=S.data[i+1],b=S.data[i+2];
    if(isBg(r,g,b))continue; if(pred&&!pred(r,g,b))continue;
    const key=(r>>3)+','+(g>>3)+','+(b>>3);
    let bk=buckets.get(key); if(!bk)buckets.set(key,bk={n:0,r:0,g:0,b:0});
    bk.n++;bk.r+=r;bk.g+=g;bk.b+=b;
  }
  return [...buckets.values()].sort((a,b)=>b.n-a.n).slice(0,n).map(bk=>({hex:hex(Math.round(bk.r/bk.n),Math.round(bk.g/bk.n),Math.round(bk.b/bk.n)),n:bk.n}));
}
function cellOf(S,x0,y0,x1,y1){
  const buckets=new Map(); let n=0,darkN=0,dr=0,dg=0,db=0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=(y*S.w+x)*4,r=S.data[i],g=S.data[i+1],b=S.data[i+2];
    if(isBg(r,g,b))continue; n++;
    if(r+g+b<135){darkN++;dr+=r;dg+=g;db+=b;}
    const key=(r>>3)+','+(g>>3)+','+(b>>3);
    let bk=buckets.get(key); if(!bk)buckets.set(key,bk={n:0,r:0,g:0,b:0});
    bk.n++;bk.r+=r;bk.g+=g;bk.b+=b;
  }
  if(n<2)return null;
  if(darkN>n*0.18)return [Math.round(dr/darkN),Math.round(dg/darkN),Math.round(db/darkN)];
  let best=null; for(const bk of buckets.values()) if(!best||bk.n>best.n) best=bk;
  return [Math.round(best.r/best.n),Math.round(best.g/best.n),Math.round(best.b/best.n)];
}
function downsample(S,box,cols,rows){
  const cells=[];
  for(let j=0;j<rows;j++){
    const y0=box.y+Math.floor(box.h*j/rows), y1=Math.max(y0+1,box.y+Math.floor(box.h*(j+1)/rows));
    for(let i=0;i<cols;i++){
      const x0=box.x+Math.floor(box.w*i/cols), x1=Math.max(x0+1,box.x+Math.floor(box.w*(i+1)/cols));
      cells.push(cellOf(S,x0,y0,x1,y1));
    }
  }
  const pals=[];
  for(const c of cells){
    if(!c)continue;
    let hit=null;
    for(const p of pals) if(Math.abs(p.r-c[0])+Math.abs(p.g-c[1])+Math.abs(p.b-c[2])<20){hit=p;break;}
    if(!hit) pals.push({r:c[0],g:c[1],b:c[2],n:1,sr:c[0],sg:c[1],sb:c[2]});
    else {hit.n++;hit.sr+=c[0];hit.sg+=c[1];hit.sb+=c[2];}
  }
  pals.sort((a,b)=>b.n-a.n);
  const CH='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const palette={'.':'#00000000'};
  const entries=pals.slice(0,48).map((p,i)=>{
    const ch=CH[i]; const r=Math.round(p.sr/p.n),g=Math.round(p.sg/p.n),b=Math.round(p.sb/p.n);
    palette[ch]=hex(r,g,b); return {ch,r,g,b};
  });
  const nearest=c=>{
    if(!c||!entries.length) return '.';
    let best=entries[0],bd=1e9;
    for(const e of entries){const d=Math.abs(e.r-c[0])+Math.abs(e.g-c[1])+Math.abs(e.b-c[2]); if(d<bd){bd=d;best=e;}}
    return best.ch;
  };
  const lines=[];
  for(let j=0;j<rows;j++) lines.push(cells.slice(j*cols,(j+1)*cols).map(nearest).join(''));
  return {w:cols,h:rows,palette,rows:lines};
}
function preview(grid,scale){
  const c=document.createElement('canvas'); c.width=grid.w*scale; c.height=grid.h*scale;
  const g=c.getContext('2d');
  for(let y=0;y<grid.h;y++)for(let x=0;x<grid.w;x++){
    const col=grid.palette[grid.rows[y][x]]||'#fff';
    g.fillStyle=col.length>7?'#ffffff':col; g.fillRect(x*scale,y*scale,scale,scale);
  }
  return c.toDataURL('image/png');
}
function skinBox(S,sprite,fx0,fx1,fy0,fy1){
  let minX=1e9,minY=1e9,maxX=-1,maxY=-1,n=0;
  const x0=sprite.x+Math.floor(sprite.w*fx0), x1=sprite.x+Math.floor(sprite.w*fx1);
  const y0=sprite.y+Math.floor(sprite.h*fy0), y1=sprite.y+Math.floor(sprite.h*fy1);
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=(y*S.w+x)*4,r=S.data[i],g=S.data[i+1],b=S.data[i+2];
    if(r>210&&g>150&&g<235&&b>120&&b<215&&(r-g)>18&&(r-b)>40){
      n++; if(x<minX)minX=x; if(x>maxX)maxX=x; if(y<minY)minY=y; if(y>maxY)maxY=y;
    }
  }
  if(n<25) return null;
  return {x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1,n};
}
window.run=async()=>{
  const turn=await prep('/ref/turnaround.png');
  const expr=await prep('/ref/expressions.png');
  const animals=await prep('/ref/animals-farm.png');
  const items=await prep('/ref/items-indoor.png');
  const B={
    nana:{x:80,y:238,w:612,h:1083},
    happy:{x:272,y:231,w:605,h:505}, annoyed:{x:1081,y:231,w:598,h:505}, sad:{x:1882,y:231,w:598,h:505},
    love:{x:248,y:881,w:625,h:504}, scared:{x:1079,y:881,w:598,h:504}, sleepy:{x:1857,y:881,w:623,h:504},
    henF:{x:132,y:177,w:304,h:476}, henS:{x:510,y:177,w:400,h:475},
    shibaF:{x:1008,y:894,w:235,h:430}, shibaS:{x:1317,y:897,w:429,h:428},
    stove:{x:149,y:143,w:315,h:318}, bed:{x:1809,y:127,w:372,h:334},
  };
  const colors={};
  const region=(S,sprite,name,f,pred)=>{ colors[name]=topColors(S,frac(sprite,...f),pred,6); };
  const noInk=(r,g,b)=>r+g+b>150;
  region(turn,B.nana,'cap',[0.32,0.02,0.36,0.10],noInk);
  region(turn,B.nana,'hair',[0.18,0.18,0.18,0.16],noInk);
  region(turn,B.nana,'skin',[0.38,0.28,0.24,0.12],noInk);
  region(turn,B.nana,'vest',[0.28,0.50,0.12,0.12],noInk);
  region(turn,B.nana,'shirt',[0.44,0.52,0.12,0.10],noInk);
  region(turn,B.nana,'shorts',[0.36,0.72,0.28,0.08],noInk);
  region(turn,B.nana,'boot',[0.30,0.90,0.16,0.08],noInk);
  region(turn,B.nana,'belt',[0.40,0.655,0.20,0.03],(r,g,b)=>r>70&&r<170&&g<110&&b<90&&r>g+15);
  region(turn,B.nana,'whistleC',[0.46,0.545,0.08,0.05],(r,g,b)=>Math.max(r,g,b)-Math.min(r,g,b)<30&&r>130&&r<220);
  region(animals,B.henF,'henBody',[0.25,0.28,0.50,0.30],noInk);
  region(animals,B.henF,'henComb',[0.38,0.02,0.24,0.12],noInk);
  region(animals,B.henF,'henBeak',[0.40,0.22,0.20,0.08],noInk);
  region(animals,B.henF,'henLeg',[0.30,0.82,0.16,0.12],noInk);
  region(animals,B.shibaF,'shibaCoat',[0.30,0.20,0.40,0.25],noInk);
  region(animals,B.shibaF,'shibaCream',[0.32,0.42,0.36,0.18],noInk);
  region(animals,B.shibaF,'shibaNose',[0.42,0.36,0.16,0.08],noInk);
  region(animals,B.shibaS,'shibaBack',[0.40,0.28,0.30,0.25],noInk);
  region(items,B.bed,'wood',[0.15,0.55,0.30,0.25],noInk);
  region(items,B.bed,'blanket',[0.40,0.40,0.30,0.22],noInk);
  region(items,B.bed,'pillow',[0.55,0.22,0.22,0.16],noInk);
  region(items,B.stove,'brick',[0.15,0.35,0.35,0.30],noInk);
  region(items,B.stove,'iron',[0.20,0.08,0.50,0.16],noInk);
  region(items,B.stove,'fire',[0.22,0.12,0.16,0.12],(r,g,b)=>r>180&&g>80&&g<200&&r>b+40);
  region(items,B.stove,'log',[0.40,0.62,0.30,0.18],noInk);
  const grids={};
  const previews={};
  const add=(id,S,box,cols,rows)=>{
    const grid=downsample(S,box,cols,rows); grid.id=id; grids[id]=grid; previews[id]=preview(grid,8);
  };
  const face=skinBox(turn,B.nana,0.30,0.70,0.20,0.44);
  if(face) add('face',turn,face,24,24);
  for(const id of ['happy','annoyed','sad','love','scared','sleepy']){
    const box=skinBox(expr,B[id],0.26,0.74,0.38,0.78);
    if(box) add('face-'+id,expr,box,24,24);
    else add('face-'+id,expr,frac(B[id],0.30,0.42,0.40,0.32),24,24);
  }
  add('badge',turn,frac(B.nana,0.42,0.045,0.16,0.10),12,12);
  add('whistle',turn,frac(B.nana,0.455,0.53,0.09,0.065),8,8);
  add('hen-face',animals,frac(B.henF,0.22,0.08,0.56,0.36),16,16);
  add('shiba-face',animals,frac(B.shibaF,0.18,0.06,0.64,0.46),16,18);
  add('plank',items,frac(B.bed,0.08,0.48,0.28,0.28),16,10);
  add('blanket',items,frac(B.bed,0.38,0.38,0.34,0.22),16,10);
  add('brick',items,frac(B.stove,0.12,0.32,0.34,0.28),16,12);
  add('fur',animals,frac(B.shibaS,0.38,0.30,0.28,0.22),12,8);
  return {colors,grids,previews,face};
};
</script>`;

function serve() {
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    if (u === '/s.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(PAGE); return; }
    const f = path.join(ROOT, u);
    fs.readFile(f, (err, buf) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': path.extname(f) === '.png' ? 'image/png' : 'application/octet-stream' });
      res.end(buf);
    });
  });
  return new Promise((r) => server.listen(PORT, '127.0.0.1', () => r(server)));
}

const server = await serve();
fs.mkdirSync(OUT, { recursive: true });
const browser = await launch(0);
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('PAGE', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/s.html`);
  const result = await page.evaluate(() => window.run());
  for (const [id, url] of Object.entries(result.previews)) {
    fs.writeFileSync(path.join(OUT, `v3-${id}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
  delete result.previews;
  fs.writeFileSync(path.join(ROOT, 'pack', 'sampled.json'), JSON.stringify(result));
  for (const [k, v] of Object.entries(result.colors)) console.log(k, v.map((t) => `${t.hex}:${t.n}`).join(' '));
  console.log('face box', result.face);
  console.log('grids', Object.keys(result.grids).join(' '));
} finally {
  await browser.close();
  server.close();
}

import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {screens,groups} from './catalog.mjs';

const here=dirname(fileURLToPath(import.meta.url));
const root=resolve(here,'../../..');
const require=createRequire(import.meta.url);
const React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
const lucide=require('lucide-react');
const icons={chevronLeft:'ChevronLeft',chevronRight:'ChevronRight',check:'Check',circle:'Circle',circleDot:'CircleDot',minus:'Minus',plus:'Plus',settings:'Settings',more:'Ellipsis',pencil:'Pencil',close:'X',droplets:'Droplets'};
const C={selected:'#F2F8FF',ink:'#191F28',body:'#4E5968',muted:'#6B7684',line:'#E5E8EB',surface:'#F2F4F6',blue:'#3182F6',deep:'#1B64DA',weak:'#E8F3FF',white:'#FFFFFF',warning:'#FFF6E7',amber:'#80530A',red:'#D12939',redWeak:'#FFEEEE'};
const W=390,H=844,P=24,CW=W-2*P;
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function lines(text,width,size){
  const out=[];
  for(const para of String(text).split('\n')){
    let line='',used=0;
    for(const ch of para){
      const cw=(/[^\u0000-\u00ff]/u.test(ch)?1:ch===' '?0.32:0.56)*size;
      if(used+cw>width&&line){out.push(line.trimEnd());line='';used=0;}
      line+=ch;used+=cw;
    }
    out.push(line.trimEnd());
  }
  return out;
}
function render(s){
  const nodes=[],links=[];
  const rect=(x,y,w,h,color=C.surface,r=12,stroke=null,name='면')=>nodes.push({type:'rect',x,y,w,h,color,r,stroke,name});
  const text=(value,x,y,width=CW,size=15,color=C.body,weight=400,align='left',name='문구')=>{
    const l=lines(value,width,size),lh=Math.ceil(size*1.55),height=l.length*lh;
    nodes.push({type:'text',x,y,w:width,h:height,text:l.join('\n'),size,color,weight,align,name}); return height;
  };
  const icon=(name,x,y,size=22,color=C.muted)=>{
    const component=lucide[icons[name]];
    if(!component)throw Error(`Missing icon ${name}`);
    const svg=renderToStaticMarkup(React.createElement(component,{width:size,height:size,color,strokeWidth:2}));
    nodes.push({type:'icon',name,x,y,w:size,h:size,svg});
  };
  rect(0,0,W,H,C.white,24,null,'모바일 화면');
  text('살림잇다',P,15,260,14,C.ink,600);
  icon('more',308,15,20);icon('close',346,15,20);
  rect(0,50,W,1,C.line,0);
  if(s.backTarget){icon('chevronLeft',P,67,20);links.push({x:12,y:55,w:44,h:44,target:s.backTarget,label:'뒤로'});}
  let y=112;
  y+=text(s.title,P,y,CW,26,C.ink,700)+10;
  if(s.subtitle)y+=text(s.subtitle,P,y,CW,14,C.body)+24;
  for(const b of s.body){
    const blockTop=y;
    if(b.type==='paragraph'){y+=text(b.text,P,y,CW,14)+16;}
    else if(b.type==='notice'){
      const bg=b.tone==='info'?C.weak:b.tone==='warning'?C.warning:b.tone==='danger'?C.redWeak:C.surface;
      const color=b.tone==='warning'?C.amber:b.tone==='danger'?C.red:b.tone==='info'?C.deep:C.body;
      const titleH=lines(b.title,CW-32,15).length*24;
      const bodyH=lines(b.text,CW-32,14).length*22;
      rect(P,y,CW,titleH+bodyH+36,bg,14);
      text(b.title,P+16,y+14,CW-32,15,color,600);
      text(b.text,P+16,y+20+titleH,CW-32,14,color);
      y+=titleH+bodyH+50;
    }else if(b.type==='field'){
      text(b.label,P,y,CW,13,C.body,500);y+=25;
      rect(P,y,CW,52,C.white,12,b.error?C.red:C.line,'입력');
      text(b.value||'입력해 주세요',P+15,y+14,CW-30,16,b.value?C.ink:C.muted);y+=60;
      if(b.help)y+=text(b.help,P,y,CW,12,b.error?C.red:C.muted)+7;
      y+=14;
    }else if(b.type==='option'){
      const th=lines(b.text,CW-68,14).length*22;
      const height=56+th;
      rect(P,y,CW,height,b.selected?C.selected:C.white,16,b.selected?C.blue:C.line,'선택 카드');
      text(b.title,P+16,y+15,CW-68,17,C.ink,600);
      text(b.text,P+16,y+46,CW-68,14,C.body);
      icon(b.selected?'circleDot':'circle',W-P-40,y+(height-22)/2,22,b.selected?C.blue:C.muted);
      y+=height+12;
    }else if(b.type==='row'){
      const available=b.icon==='none'?CW:CW-36;
      const titleH=text(b.title,P,y+9,available,15,C.ink,600);
      const bodyH=b.text?text(b.text,P,y+titleH+12,available,14,C.muted):0;
      const h=titleH+bodyH+28;
      if(b.icon!=='none')icon(b.icon,W-P-24,y+(h-22)/2,22);
      rect(P,y+h,CW,1,C.line,0);y+=h+9;
    }else if(b.type==='summary'){
      rect(P,y,CW,84,C.weak,16);text(b.title,P+16,y+14,CW-32,20,C.deep,700);text(b.text,P+16,y+49,CW-32,13);y+=100;
    }else if(b.type==='tabs'){
      const width=CW/b.labels.length;b.labels.forEach((label,i)=>{text(label,P+i*width,y,width,15,i===0?C.ink:C.muted,600,'center');});
      rect(P,y+33,CW,1,C.line,0);rect(P,y+32,width,3,C.ink,0);y+=56;
    }else if(b.type==='stockrow'){
      rect(P,y,42,42,C.weak,12);icon('droplets',P+10,y+10,22,C.blue);
      text(b.name,P+54,y-2,180,17,C.ink,600);
      text(`남은 수량 ${b.quantity}${b.unit}`,P+54,y+28,205,14,C.ink);
      text(`부족 기준 ${b.threshold}${b.unit}`,P+54,y+51,200,12,C.muted);
      rect(P+54,y+78,160,44,C.surface,12);icon('minus',P+64,y+90,20,b.quantity===0?C.line:C.body);
      text('1',P+108,y+88,50,16,C.ink,600,'center');icon('plus',P+177,y+90,20,C.body);
      text('변경량',P+230,y+91,90,12,C.muted);y+=128;
    }else if(b.type==='quantity'){
      text('지금 남은 수량',P,y,CW,14,C.body,400,'center');y+=30;
      text(`${b.value}${b.unit}`,P,y,CW,56,C.ink,700,'center');y+=94;
      if(b.low){rect(165,y,60,27,C.redWeak,7);text('부족',165,y+3,60,13,C.red,600,'center');y+=42;}
    }else if(b.type==='delta'){
      const x=99;rect(x,y,192,56,C.surface,14);
      icon('minus',x+16,y+17,22,b.current===0?C.line:C.body);
      text(String(b.value),x+64,y+10,64,22,C.ink,600,'center');icon('plus',x+154,y+17,22,C.body);y+=74;
    }else if(b.type==='skeleton'){
      [CW,CW-72,CW-32].forEach((w,i)=>rect(P,y+i*54,w,28,C.surface,8));y+=178;
    }else if(b.type==='brand'){
      const svg=readFileSync(join(here,'../icons/logo.svg'),'utf8');nodes.push({type:'icon',name:'살림잇다 로고',x:147,y,w:96,h:96,svg});y+=120;
    }else if(b.type==='chips'){
      if(b.label)y+=text(b.label,P,y,CW,13,C.body,500)+10;
      let x=P;
      for(let i=0;i<b.labels.length;i++){
        const label=b.labels[i],width=Math.max(55,lines(label,1000,14)[0].length*14+26);
        if(x+width>W-P){x=P;y+=44;}
        rect(x,y,width,36,i===0?C.weak:C.surface,18);
        text(label,x,y+7,width,14,i===0?C.deep:C.body,500,'center');x+=width+8;
      }y+=58;
    }else throw Error(`Unknown block ${b.type}`);
    if(b.target)links.push({x:P,y:blockTop,w:CW,h:y-blockTop-8,target:b.target,label:b.title||b.name||'선택'});
  }
  const footerH=s.actions.length?24+s.actions.length*62+12:0;
  const start=H-footerH;
  if(s.actions.length&&y>start-12)throw Error(`${s.id}: content ${y}px overlaps actions at ${start}px`);
  if(!s.actions.length&&y>H-24)throw Error(`${s.id}: content overflows ${y}`);
  if(s.actions.length){
    rect(0,start,W,footerH,C.white,0);rect(0,start,W,1,C.line,0);
    s.actions.forEach((a,i)=>{
      const ay=start+12+i*62;
      const bg=a.disabled?'#E5E8EB':a.kind==='secondary'?C.surface:a.kind==='danger'?C.red:C.deep;
      const color=a.disabled?C.muted:a.kind==='secondary'?C.body:C.white;
      rect(P,ay,CW,52,bg,14,null,`행동 · ${a.label}`);text(a.label,P+12,ay+14,CW-24,16,color,600,'center',`버튼 · ${a.label}`);
      if(a.target&&!a.disabled)links.push({x:P,y:ay,w:CW,h:52,target:a.target,label:a.label});
    });
  }
  if(s.id==='B01'||s.id==='B03'){
    const tab=nodes.find(n=>n.type==='text'&&n.text.startsWith('전체 '));
    if(tab)links.push({x:tab.x,y:tab.y,w:tab.w,h:44,target:'B08',label:'전체 물품'});
  }
  if(s.id==='B01'){
    for(const n of nodes.filter(n=>n.type==='text'&&['치약','주방세제'].includes(n.text)))links.push({x:n.x,y:n.y-4,w:250,h:72,target:n.text==='치약'?'C02':'C10',label:n.text+' 상세'});
  }
  if(['C02','C10','C08'].includes(s.id)){
    const n=nodes.find(n=>n.type==='text'&&n.size===22&&n.text==='1');
    if(n)links.push({x:n.x-5,y:n.y-5,w:n.w+10,h:48,target:'C04',label:'변경량 입력'});
  }
  return {nodes,links,contentBottom:y};
}
function nodeSvg(n){
  if(n.type==='rect')return `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${n.r}" fill="${n.color}"${n.stroke?` stroke="${n.stroke}" stroke-width="1.5"`:''}/>`;
  if(n.type==='icon'){
    const viewBox=/viewBox="([^"]+)"/.exec(n.svg)?.[1]??'0 0 24 24';
    const color=/color="([^"]+)"/.exec(n.svg)?.[1]??'#191F28';
    return `<svg x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" viewBox="${viewBox}" color="${color}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${n.svg.replace(/^[\s\S]*?<svg[^>]*>/,'').replace(/<\/svg>\s*$/,'')}</svg>`;
  }
  return `<text font-family="Noto Sans KR, Apple SD Gothic Neo, sans-serif" font-size="${n.size}" font-weight="${n.weight}" fill="${n.color}" text-anchor="${n.align==='center'?'middle':'start'}">${n.text.split('\n').map((l,i)=>`<tspan x="${n.align==='center'?n.x+n.w/2:n.x}" y="${n.y+n.size+i*Math.ceil(n.size*1.55)}">${esc(l)}</tspan>`).join('')}</text>`;
}
const ids=new Set(screens.map(s=>s.id));
if(ids.size!==screens.length)throw Error('Duplicate screen ID');
const built=screens.map(s=>{
  for(const path of s.basis)readFileSync(join(root,path));
  for(const a of s.actions)if(a.target&&!ids.has(a.target))throw Error(`Missing ${s.id} -> ${a.target}`);
  const result=render(s);
  for(const l of result.links)if(!ids.has(l.target))throw Error(`Missing ${s.id} -> ${l.target}`);
  return {...s,...result,width:W,height:H};
});
mkdirSync(join(here,'screens'),{recursive:true});
for(const s of built){
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><title>${esc(s.id+' '+s.name)}</title>${s.nodes.map(nodeSvg).join('')}</svg>`;
  writeFileSync(join(here,'screens',s.id+'.svg'),svg+'\n');
}
const manifest={version:3,date:'2026-11-27',target:'http://localhost:9001',reviewStatus:'기획·디자인 검토본 / 제품 승인 아님',groups,tokens:C,screens:built};
writeFileSync(join(here,'screens.json'),JSON.stringify(manifest,null,2)+'\n');
const colors={'기존 요구사항':'#E8F3FF','누락 상태 보완':'#E8F3FF','검토 제안':'#FFF6E7','계약 필요':'#FFF6E7','정책 미정':'#FFEEEE'};
const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>살림잇다 · 기획과 디자인 보완 v3</title><style>
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:#EDF0F3;color:#191F28;font:15px/1.6 -apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo',sans-serif}header{padding:48px 40px 28px;background:#fff;border-bottom:1px solid #E5E8EB}h1{font-size:32px;margin:10px 0}p{max-width:900px;color:#4E5968}nav{position:sticky;top:0;background:#ffffffed;padding:14px 40px;z-index:2;display:flex;gap:20px;flex-wrap:wrap;border-bottom:1px solid #E5E8EB}a{color:#1B64DA;text-decoration:none}section{padding:32px 40px}h2{margin:0 0 8px;font-size:24px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(350px,1fr));gap:36px 24px}.card{max-width:422px;scroll-margin-top:95px}.card h3{font-size:16px;margin:0 0 8px}.phone{position:relative;width:100%;max-width:390px;box-shadow:0 8px 24px #191f2810;border-radius:24px;overflow:hidden;background:white;line-height:0}.phone svg{display:block;width:100%;height:auto}.hit{position:absolute;border-radius:14px}.hit:hover{outline:3px solid #3182F6}.meta{font-size:12px;line-height:1.7;margin-top:12px;max-width:390px}.tag{display:inline-block;padding:4px 9px;border-radius:7px;font-size:12px;margin:0 0 8px}.label{font-size:12px;color:#6B7684}.banner{display:inline-block;font-size:12px;background:#E8F3FF;color:#1B64DA;border-radius:6px;padding:5px 9px}footer{padding:30px 40px;background:white}code{font-size:12px}@media(max-width:600px){header,section{padding:24px 16px}nav{padding:12px 16px;gap:12px}.grid{grid-template-columns:minmax(0,1fr)}h1{font-size:26px}}
</style><header><div class="banner">살림잇다 · 기존 기능 보완 / 2026.11.27</div><h1>흐름의 빈 곳을 채우는 화면들</h1><p>확정된 가구 정책과 변경량 기본 1을 유지하면서 정상·빈 상태·실패·권한·재진입을 연결합니다. 주황 표시는 제안 또는 계약 필요, 정책 검토 보드는 실제 앱 화면이 아닙니다.</p><p class="label">${built.length}개 화면 · 버튼으로 연결된 화면 이동 가능 · Penpot 대상 localhost:9001 · 실제 저장 확인 전 업로드 완료 아님</p></header><nav>${Object.entries(groups).map(([id,name])=>`<a href="#group-${id}">${esc(name)}</a>`).join('')}</nav>${Object.entries(groups).map(([id,name])=>`<section id="group-${id}"><h2>${esc(name)}</h2><p class="label">제품 화면과 검토 주석을 분리했습니다.</p><div class="grid">${built.filter(s=>s.group===id).map(s=>`<article class="card" id="${s.id}"><h3>${s.id} · ${esc(s.name)}</h3><span class="tag" style="background:${colors[s.status]}">${s.status}</span><div class="phone">${readFileSync(join(here,'screens',s.id+'.svg'),'utf8')}${s.links.map(l=>`<a class="hit" style="left:${l.x/W*100}%;top:${l.y/H*100}%;width:${l.w/W*100}%;height:${l.h/H*100}%" href="#${l.target}" aria-label="${esc(l.label)}"></a>`).join('')}</div><div class="meta">근거: ${s.basis.map(esc).join(' · ')}<br>${s.issues.map(i=>`<a href="https://linear.app/rojojun/issue/${i}">${i}</a>`).join(' · ')}${s.gaps.length?'<br>보완 항목: '+s.gaps.join(', '):''}</div></article>`).join('')}</div></section>`).join('')}<footer>기획 결정과 구현·검증은 별도입니다. 전체 근거와 미결정 항목: docs/12-product-design-audit.md</footer></html>`;
writeFileSync(join(here,'index.html'),html+'\n');
execFileSync('python3',[join(here,'assemble_penpot.py')],{stdio:'inherit'});
console.log(`Generated ${built.length} screens; links, sources and content/action containment checked.`);

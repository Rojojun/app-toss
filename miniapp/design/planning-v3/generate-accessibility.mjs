import {readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const source=JSON.parse(readFileSync(join(here,'screens.json'),'utf8'));
const chosen=['A04','B01','C01','C02','D02','E05','E06','E14'];
const result=[];
// Flow layout for narrow and enlarged-text design cases. Text is rewrapped,
// never geometrically scaled down. The document grows so actions follow content.
for(const mode of [{name:'320',width:320,scale:1},{name:'200%',width:390,scale:2}])for(const id of chosen){
  const s=source.screens.find(s=>s.id===id),w=mode.width,cw=w-48,k=mode.scale,nodes=[];
  let y=100;
  const rect=(x,y,w,h,color='#F2F4F6',r=14,stroke=null,name='면')=>nodes.push({type:'rect',x,y,w,h,color,r,stroke,name});
  const wrap=(str,width,size)=>String(str).split('\n').flatMap(p=>{
    const measure=s=>[...s].reduce((sum,ch)=>sum+(/[^\u0000-\u00ff]/u.test(ch)?1:ch===' '?0.32:0.56)*size,0);
    const lines=[];let line='';const limit=width*.96;
    for(const word of p.split(/\s+/)){
      const candidate=line?line+' '+word:word;
      if(measure(candidate)<=limit){line=candidate;continue;}
      if(line){lines.push(line);line='';}
      for(const ch of word){if(measure(line+ch)>limit&&line){lines.push(line);line='';}line+=ch;}
    }
    lines.push(line);return lines;
  });
  const text=(str,x,top,width,size=14,color='#4E5968',weight=400,name='문구')=>{
    size*=k;const lines=wrap(str,width,size),h=Math.ceil(size*1.55)*lines.length;
    nodes.push({type:'text',x,y:top,w:width,h,text:lines.join('\n'),size,color,weight,align:'left',name});return h;
  };
  const flow=(str,size=14,color='#4E5968',weight=400)=>{y+=text(str,24,y,cw,size,color,weight)+16;};
  flow(s.title,26,'#191F28',700);if(s.subtitle)flow(s.subtitle);
  for(const b of s.body){
    if(b.type==='paragraph')flow(b.text);
    else if(b.type==='field'){
      flow(b.label,13,'#4E5968',500);
      const value=b.value||'입력해 주세요',h=Math.max(52,Math.ceil(16*k*1.55)*wrap(value,cw-30,16*k).length+28);
      rect(24,y,cw,h,'#FFFFFF',12,b.error?'#D12939':'#E5E8EB','입력');text(value,39,y+14,cw-30,16,b.value?'#191F28':'#6B7684');y+=h+12;
      if(b.help)flow(b.help,12,b.error?'#D12939':'#6B7684');
    }else if(['notice','option','summary'].includes(b.type)){
      const top=y;const color=b.tone==='warning'?'#80530A':b.tone==='danger'?'#D12939':'#4E5968';
      const bg=b.tone==='warning'?'#FFF6E7':b.tone==='danger'?'#FFEEEE':b.tone==='info'||b.type==='summary'?'#E8F3FF':'#F2F4F6';
      // Background is inserted before its text, keeping layers editable.
      const idx=nodes.length;nodes.push(null);y+=16;
      y+=text((b.selected?'선택됨 · ':'')+b.title,40,y,cw-32,15,color,600)+8;
      if(b.text)y+=text(b.text,40,y,cw-32,14,color)+8;y+=8;
      nodes[idx]={type:'rect',x:24,y:top,w:cw,h:y-top,color:bg,r:14,stroke:null,name:'안내/선택'};y+=16;
    }else if(b.type==='row'){
      flow(b.title,15,'#191F28',600);if(b.text)flow(b.text,14,'#6B7684');rect(24,y,cw,1,'#E5E8EB',0);y+=20;
    }else if(b.type==='quantity'){
      flow('지금 남은 수량');flow(b.value+b.unit,42,'#191F28',700);if(b.low)flow('부족',14,'#D12939',600);
    }else if(b.type==='delta'){
      flow('변경량 '+b.value,18,'#191F28',600);flow('− 사용     수량 입력     + 추가',12);
    }else if(b.type==='stockrow'){
      flow(b.name,17,'#191F28',600);flow('현재 재고 '+b.quantity+b.unit+' · 부족 기준 '+b.threshold+b.unit,14);
      flow('변경량 1 · − 사용 / + 추가',14);rect(24,y,cw,1,'#E5E8EB',0);y+=20;
    }else if(b.type==='chips'||b.type==='tabs'){
      if(b.label)flow(b.label,13);for(const label of b.labels)flow(label,14,'#1B64DA',500);
    }else if(b.type==='skeleton'){rect(24,y,cw,28);y+=52;}
    else throw Error('Unsupported accessibility block '+b.type);
  }
  const links=[];y+=16;
  for(const a of s.actions){
    const h=Math.max(52,wrap(a.label,cw-24,16*k).length*Math.ceil(16*k*1.55)+28);
    const color=a.disabled?'#6B7684':a.kind==='secondary'?'#4E5968':'#FFFFFF';
    rect(24,y,cw,h,a.disabled?'#E5E8EB':a.kind==='secondary'?'#F2F4F6':a.kind==='danger'?'#D12939':'#1B64DA',14,null,'행동 · '+a.label);
    text(a.label,36,y+14,cw-24,16,color,600,'버튼 · '+a.label);y+=h+12;
  }
  const height=Math.max(844,y+24);
  nodes.unshift({type:'rect',x:0,y:0,w,h:height,color:'#FFFFFF',r:24,stroke:null,name:'모바일 화면'});
  result.push({...s,id:s.id+'@'+mode.name,name:s.name+' · '+mode.name,group:'G',width:w,height,nodes,links,contentBottom:y,status:'접근성 설계 보완',sourceScreen:s.id});
}
writeFileSync(join(here,'accessibility.json'),JSON.stringify({...source,groups:{G:'09 · 작은 화면과 큰 글자'},screens:result},null,2)+'\n');
console.log('Generated '+result.length+' reflowed accessibility design cases');

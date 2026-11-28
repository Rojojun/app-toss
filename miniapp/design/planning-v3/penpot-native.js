// Authenticated LOCAL Penpot execute_code. Load screens.json as storage.salimManifest.
// Additive and idempotent: preserves the original six review pages.
storage.setupSalimNative = async function () {
  const m=storage.salimManifest;
  if(m?.target!=='http://localhost:9001')throw Error('Local manifest required');
  const file=penpot.currentFile;
  if(file?.id!=='626bde7d-5298-80ba-8008-fe91d7550b0f')throw Error('Wrong destination file');
  const page=(name)=>file.pages.find(p=>p.name===name)||Object.assign(penpot.createPage(),{name});
  storage.salimNativePage=page('07 · 전체 화면 · 편집과 프로토타입');
  storage.salimLibraryPage=page('08 · 공통 컴포넌트와 토큰');
  await penpot.openPage(storage.salimLibraryPage);
  const lib=penpot.library.local;
  storage.salimFont=penpot.fonts.findByName('Noto Sans KR');
  if(!storage.salimFont)throw Error('Noto Sans KR required');
  storage.salimColor={};storage.salimColorTokens={};storage.salimFontTokens={};
  const set=lib.tokens.sets.find(s=>s.name==='salim/light')||lib.tokens.addSet({name:'salim/light',active:true});
  if(!set.active)set.toggleActive();
  for(const [key,value] of Object.entries(m.tokens)){
    const name='salim.color.'+key;
    const t=set.tokens.find(t=>t.name===name)||set.addToken({type:'color',name,value});
    storage.salimColorTokens[value.toUpperCase()]=t;
    const c=lib.colors.find(c=>c.path.replace(/\s*\/\s*/g,'/')==='Salim/Color'&&c.name===key)||lib.createColor();
    c.name=key;c.path='Salim/Color';c.color=value;c.opacity=1;
    storage.salimColor[value.toUpperCase()]=c;
  }
  const sizes=[...new Set(m.screens.flatMap(s=>s.nodes.filter(n=>n.type==='text').map(n=>n.size)))];
  for(const size of sizes){
    const name='salim.font.size'+size;
    storage.salimFontTokens[size]=set.tokens.find(t=>t.name===name)||set.addToken({type:'fontSizes',name,value:String(size)});
  }
  for(const radius of [7,8,12,14,16,24]){
    const name='salim.radius.r'+radius;
    if(!set.tokens.some(t=>t.name===name))set.addToken({type:'borderRadius',name,value:String(radius)});
  }
  storage.salimText=function(n,parent,x=0,y=0){
    const t=penpot.createText(n.text);if(!t)throw Error('Text creation');
    storage.salimFont.applyToText(t,storage.salimFont.variants.find(v=>v.fontWeight===String(n.weight||400)));
    t.fontSize=String(n.size);t.lineHeight='1.55';t.align=n.align||'left';t.verticalAlign='top';
    t.fills=[{fillColor:n.color,fillOpacity:1}];
    t.resize(n.w,n.h+4);t.growType='auto-height';parent.appendChild(t);t.x=x+n.x;t.y=y+n.y;t.name=n.name||'문구';
    const color=storage.salimColorTokens[n.color?.toUpperCase()];if(color&&!storage.salimDeferTokens)t.applyToken(color);
    const font=storage.salimFontTokens[n.size];if(font&&!storage.salimDeferTokens)t.applyToken(font);
    return t;
  };
  storage.salimRect=function(n,parent,x=0,y=0){
    const r=penpot.createRectangle();r.resize(n.w,n.h);r.borderRadius=n.r||0;
    r.fills=[{fillColor:n.color,fillOpacity:1}];
    r.strokes=n.stroke?[{strokeColor:n.stroke,strokeWidth:1.5,strokeStyle:'solid',strokeAlignment:'inner'}]:[];
    parent.appendChild(r);r.x=x+n.x;r.y=y+n.y;r.name=n.name||'면';
    const token=storage.salimColorTokens[n.color?.toUpperCase()];if(token&&!storage.salimDeferTokens)r.applyToken(token);
    return r;
  };
  storage.salimComponents={};
  storage.salimComponent=function(key,width,height,build){
    let c=lib.components.find(c=>c.getPluginData('salim-component-key')===key);
    if(!c){
      const i=lib.components.filter(c=>c.path==='Salim').length;
      const b=penpot.createBoard();b.name=key;b.resize(width,height);b.fills=[];
      storage.salimLibraryPage.root.appendChild(b);b.x=(i%3)*460;b.y=Math.floor(i/3)*170+150;
      build(b,b.x,b.y);c=lib.createComponent([b]);c.name=key.replaceAll('/',' · ');c.path='Salim';c.setPluginData('salim-component-key',key);
    }
    storage.salimComponents[key]=c;return c;
  };
  const sample=m.screens[0];
  for(const n of m.screens.flatMap(s=>s.nodes).filter(n=>n.type==='icon'&&n.name!=='살림잇다 로고')){
    const key='Icon/'+n.name+'/'+n.w+'/'+(/stroke="([^"]+)"/.exec(n.svg)?.[1]||'default');
    if(storage.salimComponents[key])continue;
    storage.salimComponent(key,n.w,n.h,(b,x,y)=>{
      const g=penpot.createShapeFromSvg(n.svg);if(!g)throw Error('Icon '+n.name);g.resize(n.w,n.h);b.appendChild(g);g.x=x;g.y=y;
    });
  }
  storage.salimInstance=function(key,parent,x,y){
    const n=storage.salimComponents[key].instance();parent.appendChild(n);n.x=x;n.y=y;return n;
  };
  storage.salimComponent('Header',390,51,(b,x,y)=>{
    for(const n of sample.nodes.filter(n=>n.y<51&&n.name!=='모바일 화면')){
      if(n.type==='text')storage.salimText(n,b,x,y);
      else if(n.type==='rect')storage.salimRect(n,b,x,y);
      else {const key='Icon/'+n.name+'/'+n.w+'/'+(/stroke="([^"]+)"/.exec(n.svg)?.[1]||'default');storage.salimInstance(key,b,x+n.x,y+n.y);}
    }
  });
  for(const [kind,bg,fg] of [['primary','#1B64DA','#FFFFFF'],['secondary','#F2F4F6','#4E5968'],['danger','#D12939','#FFFFFF'],['disabled','#E5E8EB','#6B7684']]){
    storage.salimComponent('Button/'+kind,342,52,(b,x,y)=>{
      storage.salimRect({x:0,y:0,w:342,h:52,r:14,color:bg},b,x,y);
      storage.salimText({x:12,y:14,w:318,h:25,size:16,color:fg,weight:600,align:'center',text:'확인',name:'Label'},b,x,y);
    });
  }
  for(const kind of ['default','error'])storage.salimComponent('Input/'+kind,342,52,(b,x,y)=>{
    storage.salimRect({x:0,y:0,w:342,h:52,r:12,color:'#FFFFFF',stroke:kind==='error'?'#D12939':'#E5E8EB'},b,x,y);
    storage.salimText({x:15,y:14,w:312,h:25,size:16,color:'#191F28',weight:400,text:'입력해 주세요',name:'Value'},b,x,y);
  });
  const title=storage.salimLibraryPage.findShapes({name:'살림잇다 · 디자인 기준'})[0];
  if(!title)storage.salimText({x:0,y:0,w:1300,h:60,size:26,color:'#191F28',weight:700,text:'살림잇다 · 디자인 기준',name:'살림잇다 · 디자인 기준'},storage.salimLibraryPage.root);
  const weights=[400,500,600,700];
  for(const size of sizes)for(const weight of weights){
    const name='size'+size+'-weight'+weight;
    const t=lib.typographies.find(t=>t.path.replace(/\s*\/\s*/g,'/')==='Salim/Type'&&t.name===name)||lib.createTypography();
    t.name=name;t.path='Salim/Type';t.setFont(storage.salimFont,storage.salimFont.variants.find(v=>v.fontWeight===String(weight)));
    t.fontSize=String(size);t.fontWeight=String(weight);t.lineHeight='1.55';t.letterSpacing='0';
  }
  return {fileId:file.id,pageId:storage.salimNativePage.id,libraryPageId:storage.salimLibraryPage.id,components:lib.components.filter(c=>c.path==='Salim').length,tokens:set.tokens.length,typographies:lib.typographies.filter(t=>t.path.replace(/\s*\/\s*/g,'/')==='Salim/Type').length};
};

storage.importSalimNative=async function(groupKey,range={}){
  const m=storage.salimManifest,page=storage.salimNativePage;
  await penpot.openPage(page);
  const order=Object.keys(m.groups),groupIndex=order.indexOf(groupKey);
  let baseY=150;
  for(const key of order.slice(0,groupIndex))baseY+=Math.ceil(m.screens.filter(s=>s.group===key).length/4)*1050+200;
  const screens=m.screens.filter(s=>s.group===groupKey).sort((a,b)=>a.id.localeCompare(b.id));
  const out=[];
  if(!page.findShapes({name:'Section '+groupKey}).length)storage.salimText({x:0,y:baseY-130,w:1800,h:50,size:26,weight:700,color:'#191F28',text:m.groups[groupKey],name:'Section '+groupKey},page.root);
  for(let i=range.start||0;i<Math.min(range.end??screens.length,screens.length);i++){
    const s=screens[i];let board=page.findShapes({type:'board'}).find(b=>b.getPluginData('salim-screen-id')===s.id);
    if(board){out.push({screen:s.id,id:board.id,reused:true});continue;}
    const x=(i%4)*486;let y=baseY;for(let row=0;row<Math.floor(i/4);row++)y+=Math.max(...screens.slice(row*4,row*4+4).map(s=>s.height))+206;
    storage.salimText({x,y:y-55,w:390,h:30,size:17,weight:700,color:'#191F28',text:s.id+' · '+s.name,name:'설계 · '+s.id},page.root);
    storage.salimText({x,y:y-28,w:390,h:24,size:12,weight:500,color:s.status==='기존 요구사항'||s.status==='누락 상태 보완'?'#1B64DA':'#80530A',text:s.status,name:'상태 · '+s.id},page.root);
    board=penpot.createBoard();board.name=s.id+' · '+s.name;board.resize(s.width,s.height);board.borderRadius=24;board.clipContent=true;
    page.root.appendChild(board);board.x=x;board.y=y;board.fills=[{fillColor:'#FFFFFF',fillOpacity:1}];board.applyToken(storage.salimColorTokens['#FFFFFF']);
    board.setPluginData('salim-screen-id',s.id);board.setPluginData('salim-source',JSON.stringify({basis:s.basis,issues:s.issues,gaps:s.gaps,status:s.status,date:m.date}));
    const header=storage.salimInstance('Header',board,x,y);header.resize(s.width,51);
    for(let j=0;j<s.nodes.length;j++){
      const n=s.nodes[j];if(n.name==='모바일 화면'||n.y<51)continue;
      if(n.type==='rect'&&n.name.startsWith('행동 · ')){
        const label=s.nodes[j+1];const action=s.actions.find(a=>'행동 · '+a.label===n.name);
        if(label.size>16){storage.salimRect(n,board,x,y);storage.salimText(label,board,x,y);j++;continue;}
        const key='Button/'+(action.disabled?'disabled':action.kind);
        const instance=storage.salimInstance(key,board,x+n.x,y+n.y);instance.name=n.name;instance.resize(n.w,n.h);
        const caption=instance.children.find(c=>c.type==='text');caption.characters=label.text;caption.resize(label.w,label.h+4);caption.x=x+label.x;caption.y=y+label.y;caption.fontSize=String(label.size);j++;continue;
      }
      if(n.type==='rect'&&n.name==='입력'){
        const label=s.nodes[j+1];if(label.size>16){storage.salimRect(n,board,x,y);storage.salimText(label,board,x,y);j++;continue;}const instance=storage.salimInstance('Input/'+(n.stroke==='#D12939'?'error':'default'),board,x+n.x,y+n.y);instance.name='입력 · '+label.text;instance.resize(n.w,n.h);
        const value=instance.children.find(c=>c.type==='text');value.characters=label.text;value.resize(label.w,label.h+4);value.fontSize=String(label.size);value.x=x+label.x;value.y=y+label.y;value.fills=[{fillColor:label.color,fillOpacity:1}];j++;continue;
      }
      if(n.type==='rect')storage.salimRect(n,board,x,y);
      else if(n.type==='text')storage.salimText(n,board,x,y);
      else if(n.name==='살림잇다 로고'){
        if(!storage.salimLogoMedia)throw Error('Logo media required');
        const r=penpot.createRectangle();r.name=n.name;r.resize(n.w,n.h);r.borderRadius=18;r.fills=[{fillImage:storage.salimLogoMedia}];board.appendChild(r);r.x=x+n.x;r.y=y+n.y;
      }else{
        const key='Icon/'+n.name+'/'+n.w+'/'+(/stroke="([^"]+)"/.exec(n.svg)?.[1]||'default');storage.salimInstance(key,board,x+n.x,y+n.y);
      }
    }
    storage.salimText({x,y:y+s.height+16,w:s.width,h:90,size:12,color:'#6B7684',text:s.basis.join('\n')+'\n'+s.issues.concat(s.gaps).join(' · '),name:'근거 · '+s.id},page.root);
    if(groupKey==='G')board.setPluginData('salim-layout-revision','word-wrap-v2-2026-11-28');
    out.push({screen:s.id,id:board.id});
  }
  return {pageId:page.id,created:out};
};

storage.linkSalimNative=async function(){
  const page=storage.salimNativePage;await penpot.openPage(page);
  const boards=page.findShapes({type:'board'}).filter(b=>b.getPluginData('salim-screen-id'));
  const byId=Object.fromEntries(boards.map(b=>[b.getPluginData('salim-screen-id'),b]));let linked=0;
  for(const s of storage.salimManifest.screens){
    const b=byId[s.id];if(!b)throw Error('Missing '+s.id);
    for(const n of b.children.filter(n=>n.name.startsWith('이동 · ')))if(!s.links.some(l=>'이동 · '+l.label===n.name))n.remove();
    for(const l of s.links){
      if(!byId[l.target])throw Error('Missing destination '+l.target);
      const name='이동 · '+l.label;
      const existing=b.children.find(n=>n.name===name&&Math.abs(n.x-b.x-l.x)<1&&Math.abs(n.y-b.y-l.y)<1);
      if(existing){if(existing.interactions[0]?.action.destination?.id===byId[l.target].id)continue;for(const i of existing.interactions)i.remove();existing.addInteraction('click',{type:'navigate-to',destination:byId[l.target],preserveScrollPosition:false});continue;}
      const n=penpot.createRectangle();n.name=name;n.resize(l.w,l.h);n.fills=[{fillColor:'#FFFFFF',fillOpacity:0}];n.opacity=0;b.appendChild(n);n.x=b.x+l.x;n.y=b.y+l.y;
      n.addInteraction('click',{type:'navigate-to',destination:byId[l.target],preserveScrollPosition:false});linked++;
    }
  }
  // Design-only processing demos, never a statement about a real API result.
  for(const [id,target] of [['A00','A01'],['E11','E12'],['E18','E17']]){
    if(!byId[id].interactions.length)byId[id].addInteraction('after-delay',{type:'navigate-to',destination:byId[target],preserveScrollPosition:false},1500);
  }
  for(const [name,id] of [['시작과 공간 생성','A01'],['물품과 재고','B01'],['초대와 멤버','D11'],['가구장 분리','E01'],['구성원 분리','E08'],['초대 오류','D09'],['수량 충돌','C05'],['알림 정책 검토','F05']])if(!page.flows.some(f=>f.name===name))page.createFlow(name,byId[id]);
  for(const flow of page.flows.filter(f=>/^Flow \d+$/.test(f.name)))page.removeFlow(flow);
  penpot.viewport.zoomIntoView([byId.A01]);
  return {pageId:page.id,boards:boards.length,newLinks:linked,flows:page.flows.map(f=>f.name),instances:page.findShapes().filter(n=>n.isComponentCopyInstance()).length};
};

storage.finishSalimThemes=async function(){
  const catalog=penpot.library.local.tokens;
  const light=catalog.sets.find(s=>s.name==='salim/light');
  let selected=light.tokens.find(t=>t.name==='salim.color.selected');if(!selected)selected=light.addToken({type:'color',name:'salim.color.selected',value:'#F2F8FF'});storage.salimColorTokens['#F2F8FF']=selected;
  const dark=catalog.sets.find(s=>s.name==='salim/dark')||catalog.addSet({name:'salim/dark',active:false});
  const palette={selected:'#19324E',ink:'#F2F4F6',body:'#D1D6DB',muted:'#ADB5BD',line:'#454D57',surface:'#252B33',blue:'#79AEFF',deep:'#8FBCFF',weak:'#183354',white:'#101318',warning:'#3B2C18',amber:'#FFD79B',red:'#FF9AA5',redWeak:'#401F28'};
  for(const t of light.tokens){
    const value=t.type==='color'?(palette[t.name.split('.').at(-1)]||t.value):t.value;
    const target=dark.tokens.find(n=>n.name===t.name);
    if(target)target.value=value;else dark.addToken({name:t.name,type:t.type,value});
  }
  for(const [name,set] of [['Light',light],['Dark',dark]]){
    const theme=catalog.themes.find(t=>t.group==='Salim'&&t.name===name)||catalog.addTheme({group:'Salim',name});theme.addSet(set);
  }
  const lightTheme=catalog.themes.find(t=>t.group==='Salim'&&t.name==='Light');if(!lightTheme.active)lightTheme.toggleActive();
  let bindings=0;
  for(const page of penpot.currentFile.pages.filter(p=>['07','08','09'].includes(p.name.slice(0,2)))){
  await penpot.openPage(page);
  const shapes=page.findShapes().filter(n=>!n.name.startsWith('이동 · '));
  for(const [value,token] of Object.entries(storage.salimColorTokens)){
    const fills=shapes.filter(n=>Array.isArray(n.fills)&&n.fills[0]?.fillColor?.toUpperCase()===value);
    if(fills.length){token.applyToShapes(fills);bindings+=fills.length;}
    const strokes=shapes.filter(n=>n.strokes?.[0]?.strokeColor?.toUpperCase()===value);
    if(strokes.length){token.applyToShapes(strokes,['strokeColor']);bindings+=strokes.length;}
  }
  for(const [size,token] of Object.entries(storage.salimFontTokens)){
    const texts=shapes.filter(n=>n.type==='text'&&n.fontSize===size);
    if(texts.length)token.applyToShapes(texts);
  }
  }
  await penpot.openPage(storage.salimLibraryPage);
  // Keep archived masters visible: hiding them also hides their inherited icons in header copies.
  return {bindings,themes:catalog.themes.filter(t=>t.group==='Salim').map(t=>({name:t.name,active:t.active})),tokens:catalog.sets.map(s=>({name:s.name,count:s.tokens.length}))};
};
// Functions are installed in storage; call setupSalimNative after loading the manifest.
storage.bindSalimPage=async function(prefix){
  const page=penpot.currentFile.pages.find(p=>p.name.startsWith(prefix+' ·'));
  await penpot.openPage(page);const shapes=page.findShapes().filter(n=>!n.name.startsWith('이동 · '));let applied=0;
  const fills={},strokes={},fonts={};
  for(const n of shapes){
    const f=n.fills,stroke=n.strokes;
    const color=Array.isArray(f)?f[0]?.fillColor?.toUpperCase():null;
    if(color)(fills[color]??=[]).push(n);
    const outline=stroke?.[0]?.strokeColor?.toUpperCase();if(outline)(strokes[outline]??=[]).push(n);
    if(n.type==='text')(fonts[n.fontSize]??=[]).push(n);
  }
  for(const [value,token] of Object.entries(storage.salimColorTokens)){
    if(fills[value]?.length){token.applyToShapes(fills[value]);applied+=fills[value].length;}
    if(strokes[value]?.length)token.applyToShapes(strokes[value],['strokeColor']);
  }
  for(const [size,token] of Object.entries(storage.salimFontTokens))if(fonts[size]?.length)token.applyToShapes(fonts[size]);
  return {page:page.name,requestedFillBindings:applied};
};
storage.repairSalimDots=async function(){
  await penpot.openPage(storage.salimLibraryPage);
  for(const [key,c] of Object.entries(storage.salimComponents).filter(([key])=>key.startsWith('Icon/more/'))){
    const main=c.mainInstance(),size=main.width;
    for(const child of [...main.children])child.remove();
    // Lucide's three circles (r=1, stroke=2) have filled-disc silhouettes.
    // Native ellipses preserve those silhouettes when SVG circles fail export.
    for(const cx of [5,12,19]){
      const dot=penpot.createEllipse();dot.name='Lucide Ellipsis';dot.resize(size/6,size/6);dot.fills=[{fillColor:'#6B7684',fillOpacity:1}];main.appendChild(dot);dot.x=main.x+(cx-2)*size/24;dot.y=main.y+10*size/24;dot.applyToken(storage.salimColorTokens['#6B7684']);
    }
  }
  const header=storage.salimComponents.Header.mainInstance();
  const icon=header.children.find(n=>n.width===20&&Math.abs(n.x-header.x-308)<1);
  if(icon){icon.swapComponent(storage.salimComponents['Icon/more/20/#6B7684']);icon.resetOverrides();icon.constraintsHorizontal='right';icon.x=header.x+308;icon.y=header.y+15;}
  return {repaired:true};
};

// Keep invisible interaction geometry independent of themed color alpha.
storage.fixTransparentLinks=async function(){
  const lib=penpot.library.local;let opacity;
  for(const name of ['salim/light','salim/dark']){
    const set=lib.tokens.sets.find(s=>s.name===name)||lib.tokens.addSet({name,active:false});let token=set.tokens.find(t=>t.name==='salim.opacity.hotspot');
    if(!token)token=set.addToken({type:'opacity',name:'salim.opacity.hotspot',value:'0'});
    if(name==='salim/light')opacity=token;
  }
  const page=penpot.currentFile.pages.find(p=>p.name.startsWith('07 ·'));await penpot.openPage(page);
  const nodes=page.findShapes().filter(n=>n.name.startsWith('이동 · '));opacity.applyToShapes(nodes);
  return {fixed:nodes.length};
};

storage.repairSalimQuantityIcons=async function(){
  const lib=penpot.library.local,page=penpot.currentFile.pages.find(p=>p.name.startsWith('08 ·'));
  await penpot.openPage(page);const tokens=lib.tokens.sets.find(s=>s.name==='salim/light').tokens;let repaired=0;
  for(const c of lib.components){
    const key=c.getPluginData('salim-component-key');if(!/^Icon\/(plus|minus)\//.test(key||''))continue;
    const main=c.mainInstance(),size=main.width,plus=key.startsWith('Icon/plus/'),color=key.split('/').at(-1);
    const token=tokens.find(t=>t.type==='color'&&t.value.toUpperCase()===color.toUpperCase());
    for(const child of [...main.children])child.remove();
    const bars=[[5,11,14,2],...(plus?[[11,5,2,14]]:[])];
    for(const [x,y,w,h] of bars){const r=penpot.createRectangle();r.name='Lucide '+(plus?'Plus':'Minus');r.resize(w*size/24,h*size/24);r.borderRadius=size/24;r.fills=[{fillColor:color,fillOpacity:1}];main.appendChild(r);r.x=main.x+x*size/24;r.y=main.y+y*size/24;if(token)r.applyToken(token);}
    repaired++;
  }
  return {repaired};
};

storage.repairSalimNarrowHeaders=async function(){
  const page=penpot.currentFile.pages.find(p=>p.name.startsWith('09 ·'));await penpot.openPage(page);let repaired=0;
  for(const b of page.findShapes({type:'board'}).filter(b=>b.getPluginData('salim-screen-id'))){
    const header=b.children.find(n=>n.component?.()?.getPluginData('salim-component-key')==='Header');if(!header)continue;
    for(const icon of header.children.filter(n=>n.component?.()?.getPluginData('salim-component-key')?.startsWith('Icon/more/'))){icon.constraintsHorizontal='right';icon.x=b.x+b.width-82;icon.y=b.y+15;const dots=icon.children.filter(n=>n.type==='ellipse');for(let i=0;i<dots.length;i++){dots[i].x=icon.x+([5,12,19][i]-2)*icon.width/24;dots[i].y=icon.y+10*icon.height/24;}repaired++;}
  }
  return {repaired};
};
// Run in an authenticated LOCAL Penpot MCP execute_code context.
// First set storage.salimManifest to screens.json. Then load this file once.
// Call await storage.importSalimGroup('A') etc.; it never deletes existing work.
storage.importSalimGroup = async function (groupKey) {
  const manifest = storage.salimManifest;
  if (!manifest || manifest.target !== 'http://localhost:9001') throw Error('Missing local Penpot manifest');
  if (!penpot.currentFile) throw Error('Open a local SalimLink design file first');
  const selected = manifest.screens.filter(s => s.group === groupKey);
  if (!selected.length) throw Error('Unknown group');
  const pageName = '살림잇다 v3 · ' + manifest.groups[groupKey];
  const page = penpotUtils.getPageByName(pageName) || penpot.createPage();
  page.name = pageName;
  await penpot.openPage(page);
  const font = penpot.fonts.findByName('Noto Sans KR') || penpot.fonts.findByName('Noto Sans CJK KR');
  if (!font) throw Error('Korean font unavailable; add Noto Sans KR before importing');
  const text = (str,x,y,w,size,color,weight=400,align='left',parent=page.root) => {
    const shape=penpot.createText(str);
    if(!shape)throw Error('Text creation failed');
    const variant=font.variants.find(v=>String(v.fontWeight)===String(weight));
    font.applyToText(shape,variant);
    shape.fontSize=String(size);shape.lineHeight='1.55';shape.align=align;
    shape.fills=[{fillColor:color,fillOpacity:1}];
    shape.resize(w,32);shape.growType='auto-height';
    parent.appendChild(shape);shape.x=x;shape.y=y;
    return shape;
  };
  const created=[],reused=[];
  for(let i=0;i<selected.length;i++){
    const s=selected[i];
    const existing=penpotUtils.findShape(n=>n.type==='board'&&n.getPluginData('salim-screen-id')===s.id,page.root);
    if(existing){reused.push({id:s.id,boardId:existing.id});continue;}
    const ox=(i%4)*486,oy=Math.floor(i/4)*1090+110;
    text(s.id+' · '+s.name,ox,oy-70,390,17,'#191F28',700);
    text(s.status,ox,oy-38,390,13,s.status==='기존 요구사항'||s.status==='누락 상태 보완'?'#1B64DA':'#80530A',500);
    const board=penpot.createBoard();board.name=s.id+' · '+s.name;
    board.resize(s.width,s.height);page.root.appendChild(board);board.x=ox;board.y=oy;
    board.fills=[{fillColor:'#FFFFFF',fillOpacity:1}];board.borderRadius=24;
    board.setPluginData('salim-screen-id',s.id);
    board.setPluginData('salim-source',JSON.stringify({basis:s.basis,issues:s.issues,gaps:s.gaps,status:s.status,date:manifest.date}));
    for(const n of s.nodes){
      let node;
      if(n.type==='rect'){
        // The board already supplies the viewport background.
        if(n.name==='모바일 화면')continue;
        node=penpot.createRectangle();node.resize(n.w,n.h);node.borderRadius=n.r;
        node.fills=[{fillColor:n.color,fillOpacity:1}];
        node.strokes=n.stroke?[{strokeColor:n.stroke,strokeWidth:1.5,strokeStyle:'solid',strokeAlignment:'inner'}]:[];
      }else if(n.type==='text'){
        node=text(n.text,ox+n.x,oy+n.y,n.w,n.size,n.color,n.weight,n.align,board);
        node.name=n.name;continue;
      }else if(n.type==='icon'){
        node=penpot.createShapeFromSvg(n.svg);if(!node)throw Error('SVG import failed: '+n.name);
        node.resize(n.w,n.h);
      }else throw Error('Unexpected primitive');
      node.name=n.name;board.appendChild(node);node.x=ox+n.x;node.y=oy+n.y;
    }
    text('근거 · '+s.basis.join(' / ')+'\n'+s.issues.join(' · ')+'\n'+s.gaps.join(' · '),ox,oy+862,390,12,'#6B7684');
    created.push({id:s.id,boardId:board.id});
  }
  await penpot.waitForLayoutUpdate();
  const overflow=[];
  for(const entry of created){
    const board=penpotUtils.findShapeById(entry.boardId);
    for(const hit of penpotUtils.analyzeDescendants(board,(root,n)=>{
      if(n.type!=='text')return null;
      const b=n.textBounds;
      return b.y+b.height>root.y+root.height+1||b.x+b.width>root.x+root.width+1?'text-outside-board':null;
    }))overflow.push({screen:entry.id,shapeId:hit.shape.id,reason:hit.result});
  }
  return {fileId:penpot.currentFile.id,pageId:page.id,pageName,created,reused,overflow};
};
storage.linkSalimPage = async function(groupKey) {
  const manifest=storage.salimManifest;
  const page=penpotUtils.getPageByName('살림잇다 v3 · '+manifest.groups[groupKey]);
  if(!page)throw Error('Import the page first');
  await penpot.openPage(page);
  const boards=penpotUtils.findShapes(n=>n.type==='board'&&n.getPluginData('salim-screen-id'),page.root);
  const byId=new Map(boards.map(b=>[b.getPluginData('salim-screen-id'),b]));
  let linked=0;
  for(const s of manifest.screens.filter(s=>s.group===groupKey)){
    const board=byId.get(s.id);if(!board)continue;
    for(const link of s.links){
      const target=byId.get(link.target);if(!target)continue;
      const name='이동 · '+link.label;
      if(board.children.some(n=>n.name===name))continue;
      const hotspot=penpot.createRectangle();hotspot.name=name;hotspot.resize(link.w,link.h);
      hotspot.fills=[{fillColor:'#FFFFFF',fillOpacity:0}];board.appendChild(hotspot);
      hotspot.x=board.x+link.x;hotspot.y=board.y+link.y;
      hotspot.addInteraction('click',{type:'navigate-to',destination:target,preserveScrollPosition:false});linked++;
    }
  }
  return {pageId:page.id,linked,note:'Cross-page links are documented in screens.json; no unsupported cross-page prototype was added.'};
};

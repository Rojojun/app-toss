// Run after native import. Read-only coverage and rendered text geometry audit.
const pages=penpot.currentFile.pages;
const main=pages.find(p=>p.name.startsWith('07 ·'));
const accessibility=pages.find(p=>p.name.startsWith('09 ·'));
const boards=main.findShapes({type:'board'}).filter(b=>b.getPluginData('salim-screen-id'));
const byId=Object.fromEntries(boards.map(b=>[b.getPluginData('salim-screen-id'),b]));
const missing=[],wrongLinks=[],overflow=[],empty=[],unmeasured=[];
let links=0,instances=0;
for(const s of storage.salimManifest.screens){
  const board=byId[s.id];if(!board){missing.push(s.id);continue;}
  for(const l of s.links){
    const shape=board.children.find(n=>n.name==='이동 · '+l.label&&Math.abs(n.x-board.x-l.x)<1&&Math.abs(n.y-board.y-l.y)<1);
    const target=shape?.interactions[0]?.action.destination?.id;
    if(target!==byId[l.target]?.id)wrongLinks.push({from:s.id,label:l.label,to:l.target});
  }
}
const audit=(board)=>{
  const walk=n=>{
    if(n.isComponentCopyInstance())instances++;
    links+=n.interactions?.length||0;
    if(n.type==='text'){
      if(!n.characters.trim())empty.push(n.id);
      const t=n.textBounds;
      if(![t.x,t.y,t.width,t.height].every(Number.isFinite)){unmeasured.push({screen:board.getPluginData('salim-screen-id'),shape:n.id});return;}
      if(t.x<board.x-2||t.y<board.y-2||t.x+t.width>board.x+board.width+2||t.y+t.height>board.y+board.height+2)overflow.push({screen:board.getPluginData('salim-screen-id'),text:n.characters.slice(0,50),bounds:t});
    }
    for(const c of n.children||[])walk(c);
  };walk(board);
};
await penpot.openPage(main);
for(const b of boards)audit(b);
const variants=accessibility.findShapes({type:'board'}).filter(b=>b.getPluginData('salim-screen-id'));
await penpot.openPage(accessibility);
for(const b of variants)audit(b);
return {fileId:penpot.currentFile.id,revision:penpot.currentFile.revn,mainPageId:main.id,accessibilityPageId:accessibility.id,mainBoards:boards.length,accessibilityBoards:variants.length,links,instances,missing,wrongLinks,overflow,empty,unmeasured,flows:main.flows.map(f=>({name:f.name,screen:f.startingBoard.getPluginData('salim-screen-id')})),components:penpot.library.local.components.filter(c=>c.getPluginData('salim-component-key')).length,typographies:penpot.library.local.typographies.filter(t=>t.path.replace(/\s*\/\s*/g,'/')==='Salim/Type').length,tokenSets:penpot.library.local.tokens.sets.map(s=>({name:s.name,count:s.tokens.length})),boards:boards.map(b=>({screen:b.getPluginData('salim-screen-id'),id:b.id})),variants:variants.map(b=>({screen:b.getPluginData('salim-screen-id'),id:b.id}))};

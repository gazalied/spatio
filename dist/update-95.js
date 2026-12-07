// Independent reference switches: Main, Map, Satellite and Map + Satellite.
let lastReferenceMode=['osm','satellite','hybrid'].includes(mode)?mode:'satellite';
function referenceSwitchState(current){return {map:current==='osm'||current==='hybrid',satellite:current==='satellite'||current==='hybrid'}}
function toggledReferenceMode(current,which,previous='satellite'){
 const s=referenceSwitchState(current==='map'?previous:current);
 if(current==='map')return which==='osm'?'osm':'satellite';
 if(which==='osm')s.map=!s.map;else s.satellite=!s.satellite;
 return s.map&&s.satellite?'hybrid':s.map?'osm':s.satellite?'satellite':'map';
}
function refreshReferenceSwitches(){
 const s=referenceSwitchState(mode);
 document.querySelectorAll('[data-mode]').forEach(b=>{const active=b.dataset.mode==='map'?mode==='map':b.dataset.mode==='osm'?s.map:s.satellite;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
}
const setMode95Base=setMode;
setMode=function(next){if(['osm','satellite','hybrid'].includes(next))lastReferenceMode=next;setMode95Base(next);refreshReferenceSwitches();};
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode==='map'?'map':toggledReferenceMode(mode,b.dataset.mode,lastReferenceMode)));

// The OSM hybrid overlays roads/footprints on imagery; it never blends an opaque map tile.
const render95Base=render;
render=function(){
 render95Base();refreshReferenceSwitches();
 if(!project||mode!=='hybrid'||referenceProvider==='google'||['pickroad','pickpoint','pickroute'].includes(tool))return;
 existing.eachLayer(group=>{group.eachLayer?.(q=>{if(!q.setStyle)return;const f=q.feature,p=f?.properties||{};if(p.category==='Road'){q.setStyle({color:'#fffdf2',weight:Math.max(2,Math.min(14,(+p.width||5)/mpp())),opacity:.8});if(p.name&&map.getZoom()>=17)q.bindTooltip(esc(p.name),{permanent:true,direction:'center',className:'referenceRoadLabel'});}else q.setStyle({color:'#dde6cf',weight:1,opacity:.65,fillOpacity:0})})});
};

function sourcePickMatches(f,kind){return kind==='pickroad'?f.properties.category==='Road'&&f.geometry.type==='LineString':kind==='pickpoint'?f.geometry.type==='Point':kind==='pickroute'?['Bus route','Rail route'].includes(f.properties.category):false}
function nearestSourceFeature(c,kind){
 const tolerance=Math.max(5,mpp()*24);let best=null;
 for(const f of osmFeatures){
  if(!sourcePickMatches(f,kind)||project?.hiddenOsmIds?.includes(f.properties.osmId))continue;
  let d=Infinity;if(f.geometry.type==='Point')d=map.distance(c,ll(f.geometry.coordinates));
  else for(const line of f.geometry.type==='LineString'?[f.geometry.coordinates]:f.geometry.type==='MultiLineString'?f.geometry.coordinates:[]){const p=nearestOnLine(coords(c),line);if(p)d=Math.min(d,map.distance(c,ll(p.q)))}
  if(d<=tolerance&&(!best||d<best.distance))best={feature:f,distance:d};
 }return best?.feature||null;
}
function beginSourcePick(kind){
 if(!project||stage)return;
 setTool(null);tool=kind;
 if(mode==='map')setMode(lastReferenceMode);
 const title=kind==='pickroad'?'Pick an existing road':kind==='pickpoint'?'Pick an OSM point':'Pick a transit route';
 $('panel').classList.remove('hidden');
 $('panel').innerHTML=panelHead(title)+'<div class="muted">'+(kind==='pickroad'?'Tap a highlighted road to copy its OSM geometry and edit it. Your current reference view stays open.':kind==='pickpoint'?'Tap a stop, entrance or other OSM point. Add it to Main, then edit its name and position.':'Tap a bus or rail route, or choose one below. Routes remain paths; their stops are separate points.')+'</div><div class="sourceBadge">Editable source: OpenStreetMap</div>'+(referenceProvider==='google'?'<div class="muted">Google is the background. Highlighted selectable geometry comes from OSM.</div>':'')+'<div id="sourcePickList"></div><div class="actions"><button id="switchRoadPick">Roads</button><button id="switchPointPick">Points</button><button id="switchRoutePick">Routes</button></div>';
 $('panelClose').onclick=()=>setTool(null);$('switchRoadPick').onclick=()=>beginSourcePick('pickroad');$('switchPointPick').onclick=()=>beginSourcePick('pickpoint');$('switchRoutePick').onclick=()=>beginSourcePick('pickroute');
 $('hint').textContent=kind==='pickroad'?'Tap an OSM road · your background stays the same':kind==='pickpoint'?'Tap an existing OSM point':'Choose a mapped transit route';
 const rows=osmFeatures.filter(f=>sourcePickMatches(f,kind));
 if(kind!=='pickroad'){
  const list=$('sourcePickList');
  for(const f of rows.filter(f=>f.properties.name||f.properties.tags?.ref).slice(0,50)){const b=document.createElement('button');b.className='sourcePickItem';b.textContent=(f.properties.tags?.ref?f.properties.tags.ref+' · ':'')+(f.properties.name||f.properties.category);b.onclick=()=>inspectSource(f);list.appendChild(b)}
  if(!rows.length)list.textContent='No matching OSM features loaded in this envelope. Refresh Sources in project options.';
 }
 render();
}
beginRoadPick=()=>beginSourcePick('pickroad');
const setTool95Base=setTool;
setTool=function(next){
 setTool95Base(next);
 if(next==='point'&&!stage){
  const actions=document.createElement('div');actions.className='actions';actions.innerHTML='<button id="pickExistingPoint" class="primary">Pick OSM point</button><button id="pickExistingRoute">Pick bus / rail route</button>';$('panel').appendChild(actions);
  $('pickExistingPoint').onclick=()=>beginSourcePick('pickpoint');$('pickExistingRoute').onclick=()=>beginSourcePick('pickroute');
 }
 if(next==='path'&&$('pickRoad'))$('pickRoad').textContent='Pick existing road';
};
// Keep original geometry type, source tags, route membership and export behavior.
const inspectSource95Base=inspectSource;
inspectSource=function(f){
 inspectSource95Base(f);
 const note=document.createElement('div');note.className='sourceBadge';note.textContent='Source: OpenStreetMap · '+(f.geometry.type==='Point'?'point':f.properties.category?.endsWith('route')?'route geometry within downloaded area':'editable geometry');$('panel').appendChild(note);
};
refreshReferenceSwitches();

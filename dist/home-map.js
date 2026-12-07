// Main is a vector composition. Reference imagery is never baked into this view.
const MAIN_PALETTE=Object.freeze({ground:'#edede5',sand:'#f1e6ae',water:'#a9c0f6',road:'#ffffff',edge:'#8c8c84',building:'#85bc54',roof:'#9dd56a',shadow:'#cac9c4',hill:'#7a7a72',green:'#c8d9a4',ink:'#41463d'});
const ns='http://www.w3.org/2000/svg';
map.createPane('mainContext');map.getPane('mainContext').style.zIndex=220;
map.createPane('mainGround');map.getPane('mainGround').style.zIndex=230;
map.createPane('mainWater');map.getPane('mainWater').style.zIndex=240;
const contextRenderer=L.svg({pane:'mainContext',padding:1}),groundRenderer=L.svg({pane:'mainGround',padding:1}),waterRenderer=L.svg({pane:'mainWater',padding:1});
const contextLayers=L.layerGroup().addTo(map),mainLabels=L.layerGroup().addTo(map),mainShadows=L.layerGroup().addTo(map);
let contextRows=[],contextKey='',contextGeneration=0,contextLoading=false,bundledContext=[];
let referenceProvider='osm',googleBase=null,googleBaseGeneration=0,googleBaseReady=false,googleDriving=false;
const googleBaseHost=document.createElement('div');googleBaseHost.id='googleBase';document.body.prepend(googleBaseHost);
let desiredProvider='osm';try{desiredProvider=localStorage.getItem('spatio-reference-provider')||'osm'}catch{}
const mainLegend=document.createElement('div');mainLegend.className='mainLegend hidden';mainLegend.innerHTML='<b>MAIN</b><span><i style="background:#85bc54"></i>Buildings</span><span><i style="background:#a9c0f6"></i>Water</span><span><i style="background:#f1e6ae"></i>Working area</span><small id="mainCount"></small>';document.body.append(mainLegend);
const mainCredit='© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · vector context';let mainCreditOn=false;

const mainStyleBase=style;
style=function(f,source=false){
 if(mode!=='map'||source)return mainStyleBase(f,source);
 const p=f.properties||{},category=p.category;
 if(category==='Envelope')return {color:'#b8af7b',weight:1,fillOpacity:0};
 if(category==='Water')return {color:'#9ab1e6',weight:1,fillColor:MAIN_PALETTE.water,fillOpacity:1};
 if(category==='Green space')return {color:'#acc38a',weight:1,fillColor:MAIN_PALETTE.green,fillOpacity:1};
 if(category==='Parking')return {color:'#aaa99f',weight:1,fillColor:'#d9d9ce',fillOpacity:1};
 if(category==='Road'&&f.geometry.type==='Polygon')return {color:MAIN_PALETTE.edge,weight:1,fillColor:MAIN_PALETTE.road,fillOpacity:1};
 if(category==='Gate')return {color:'#6e8d42',weight:1.5,fillColor:MAIN_PALETTE.roof,fillOpacity:1};
 if(f.geometry.type==='Polygon'||f.geometry.type==='MultiPolygon'){const building=['Building','Faculty','Library','Mosque','Student services','Sports'].includes(category)||!!p.tags?.building;return {color:building?'#6b9843':'#b4ad8f',weight:1.3,fillColor:building?MAIN_PALETTE.building:'#e1dcc6',fillOpacity:1};}
 return {...mainStyleBase(f,source),color:'#898b7c'};
};

// Reuse actual project roads and junctions, with a light surface and visible lane paint.
const lightRoadBase=drawProjectFeatures;
drawProjectFeatures=function(){
 lightRoadBase();
 if(mode!=='map')return;
 features.eachLayer(layer=>{if(!layer.eachLayer)return;layer.eachLayer(q=>{if(!q.setStyle)return;const color=q.options.color;if(color==='#303736')q.setStyle({color:MAIN_PALETTE.road});if(color==='#a5ada8')q.setStyle({color:MAIN_PALETTE.edge});if(color==='#b2b4a3')q.setStyle({color:'#d4d1c2'});if(color==='#e7d498')q.setStyle({color:'#d5be47'});if(color==='#e7e6d8')q.setStyle({color:'#92938d'});if(color==='#dfd5b7')q.setStyle({color:'#bfb284'})})});
};

function outsideMainLines(cs){
 if(!project?.envelope||stage)return [cs];
 // Splitting at every envelope edge handles holes and disjoint working areas.
 const rings=polygonParts(project.envelope.geometry.coordinates).flat();
 const parts=[];let current=null;
 for(let i=0;i<cs.length-1;i++){
  const a=cs[i],b=cs[i+1],cuts=[0,1];
  for(const ring of rings)for(let j=0;j<ring.length-1;j++){const t=segmentIntersection(a,b,ring[j],ring[j+1]);if(t!==null)cuts.push(t)}
  const ts=[...new Set(cuts.map(t=>Math.round(t*1e10)/1e10))].sort((a,b)=>a-b),at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  for(let j=0;j<ts.length-1;j++){const a0=at(ts[j]),b0=at(ts[j+1]);if(!inEnvelope(at((ts[j]+ts[j+1])/2),project.envelope.geometry.coordinates)){if(current&&equalCoord(current.at(-1),a0))current.push(b0);else{current=[a0,b0];parts.push(current)}}else current=null}
 }return parts;
}
function contextFeatureRows(){
 const rows=[...bundledContext,...contextRows,...bundledOsm,...osmFeatures],seen=new Set();
 return rows.filter(f=>{const id=f.properties.osmId||f.properties.id;if(seen.has(id))return false;seen.add(id);return true});
}
function labelAt(c,name,className,interactive=false){return L.marker(ll(c),{interactive,icon:L.divIcon({className,html:'<span>'+esc(name)+'</span>',iconSize:[190,22],iconAnchor:[95,11]})})}
function renderMainContext(){
 contextLayers.clearLayers();mainLabels.clearLayers();mainShadows.clearLayers();
 const main=!!project&&mode==='map';document.body.classList.toggle('mainView',main);mainLegend.classList.toggle('hidden',!main||!!stage);
 if(main&&!mainCreditOn){map.attributionControl.addAttribution(mainCredit);mainCreditOn=true}else if(!main&&mainCreditOn){map.attributionControl.removeAttribution(mainCredit);mainCreditOn=false}
 if(!main)return;
 $('mainCount').textContent=project.features.length+' mapped features';
 if(project.envelope)L.geoJSON(project.envelope,{interactive:false,renderer:groundRenderer,style:{stroke:false,fillColor:MAIN_PALETTE.sand,fillOpacity:.52}}).addTo(contextLayers);
 const view=map.getBounds().pad(.3),major=/^(motorway|trunk|primary|secondary|tertiary|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$/;
 const labelled=new Set();
 for(const f of contextFeatureRows()){
  const p=f.properties,t=p.tags||{},g=f.geometry;
  if(f._bounds&&!view.intersects(f._bounds))continue;
  if(g.type==='Polygon'||g.type==='MultiPolygon'){
   if(p.category!=='Water'&&t.natural!=='water'&&p.category!=='Green space')continue;
   L.geoJSON(f,{interactive:false,renderer:waterRenderer,style:{stroke:false,fillColor:p.category==='Green space'?MAIN_PALETTE.green:MAIN_PALETTE.water,fillOpacity:1}}).addTo(contextLayers);
  }else if(g.type==='LineString'){
   if(t.waterway){L.polyline(g.coordinates.map(ll),{interactive:false,renderer:waterRenderer,color:MAIN_PALETTE.water,weight:Math.max(2,Math.min(12,5/mpp())),opacity:.9}).addTo(contextLayers);continue}
   continue; // Outside roads are deliberately omitted from Main.
  }
 }
 for(const f of project.features){
  if(window.SpatioWorkspace&&!window.SpatioWorkspace.visible(f))continue;
  if(f.geometry.type!=='Polygon'||!['Building','Faculty','Library','Mosque','Student services','Sports','Gate'].includes(f.properties.category))continue;
  const shifted=clone(f);shifted.geometry.coordinates=shifted.geometry.coordinates.map(r=>r.map(c=>[c[0]+.000018,c[1]-.000022]));
  L.geoJSON(shifted,{interactive:false,style:{stroke:false,fillColor:MAIN_PALETTE.shadow,fillOpacity:.75}}).addTo(mainShadows);
 }
 // Shadows below project surfaces, above the context.
 mainShadows.eachLayer(l=>l.bringToBack?.());
 if(map.getZoom()>=17)for(const f of project.features){
  if(window.SpatioWorkspace&&!window.SpatioWorkspace.visible(f))continue;
  if(f.geometry.type!=='Polygon'||!f.properties.name||f.properties.category==='Parking')continue;
  const c=polygonLabelPoint(f);if(project.envelope&&!inEnvelope(c,project.envelope.geometry.coordinates))continue;
  const marker=labelAt(c,f.properties.name,'mainFeatureLabel',true).addTo(mainLabels);bindProjectLayer(marker,f);
 }
}

// Clip the detailed SVG paths to the envelope; surrounding context remains visible.
function updateMainClip(){
 const renderer=map._renderer;if(!renderer?._container||!renderer._rootGroup)return;
 let defs=renderer._container.querySelector('defs');if(!defs){defs=document.createElementNS(ns,'defs');renderer._container.prepend(defs)}
 let clip=defs.querySelector('#spatioMainClip');if(!clip){clip=document.createElementNS(ns,'clipPath');clip.id='spatioMainClip';clip.setAttribute('clipPathUnits','userSpaceOnUse');const path=document.createElementNS(ns,'path');path.setAttribute('clip-rule','evenodd');path.setAttribute('fill-rule','evenodd');clip.append(path);defs.append(clip)}
 if(mode!=='map'||!project?.envelope||stage||['envelopeAdd','envelopeSubtract'].includes(tool)){renderer._rootGroup.removeAttribute('clip-path');return}
 const d=polygonParts(project.envelope.geometry.coordinates).flatMap(p=>p.map(r=>maskRingPath(r,c=>map.latLngToLayerPoint(c)))).join(' ');clip.firstChild.setAttribute('d',d);renderer._rootGroup.setAttribute('clip-path','url(#spatioMainClip)');
}

async function fetchContext(bounds,signal){
 const b=[bounds.getSouth(),bounds.getWest(),bounds.getNorth(),bounds.getEast()].join(',');
 const q='[out:json][timeout:18];(way[natural~"^(water|wood|wetland)$"]('+b+');rel[natural~"^(water|wood|wetland)$"][type=multipolygon]('+b+');way[leisure~"^(park|garden|nature_reserve)$"]('+b+');rel[leisure~"^(park|garden|nature_reserve)$"][type=multipolygon]('+b+');way[tourism=zoo]('+b+');rel[tourism=zoo][type=multipolygon]('+b+'););out body geom;';
 let failure;for(const endpoint of ['https://overpass.kumi.systems/api/interpreter','https://overpass-api.de/api/interpreter']){try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({data:q}),signal});if(!r.ok)throw Error('Context unavailable');const d=await r.json();if(d.remark||!Array.isArray(d.elements))throw Error('Incomplete context');return overpassFeatures(d).map(f=>{if(f.properties.tags?.natural!=='water')f.properties.category='Green space';return f})}catch(e){failure=e;if(signal.aborted)throw e}}throw failure;
}
let mainContextAbort=null;
async function ensureMainContext(force=false){
 if(!project||mode!=='map')return;
 const bounds=map.getBounds().pad(.25),south=Math.max(-85,bounds.getSouth()),north=Math.min(85,bounds.getNorth());
 // The global vector tiles handle continental scales; detailed fallback is bounded.
 if(north-south>1||bounds.getEast()-bounds.getWest()>1)return;
 const key='main-context-v95:'+ [south,bounds.getWest(),north,bounds.getEast()].map(v=>Math.round(v*100)/100).join(':');
 if(!force&&key===contextKey)return;
 mainContextAbort?.abort();const controller=mainContextAbort=new AbortController(),generation=++contextGeneration;contextKey=key;contextLoading=true;
 const cached=force?null:await cacheRead(key);if(generation!==contextGeneration)return;
 if(cached){contextRows=cached;contextLoading=false;renderMainContext();return}
 const timer=setTimeout(()=>controller.abort(),25000);
 try{const rows=await fetchContext(bounds,controller.signal);if(generation!==contextGeneration)return;contextRows=rows;await cacheWrite(key,rows);if(project&&mode==='map')renderMainContext()}
 catch{if(generation===contextGeneration)contextKey=''}finally{clearTimeout(timer);if(generation===contextGeneration)contextLoading=false}
}

function updateProviderButtons(){
 const ref=!!project&&mode!=='map';$('referenceSource').classList.toggle('hidden',!ref);
 document.querySelectorAll('[data-provider]').forEach(b=>b.classList.toggle('active',b.dataset.provider===referenceProvider));
 $('modes').querySelector('[data-mode="osm"]').textContent='Map';
 if($('campusOpen'))$('campusOpen').classList.toggle('hidden',!project||!!stage);
 const showGoogle=ref&&referenceProvider==='google'&&googleBaseReady;
 document.body.classList.toggle('googleReferenceActive',showGoogle);googleBaseHost.classList.toggle('visible',showGoogle);
 if(showGoogle){if(map.hasLayer(osm))map.removeLayer(osm);if(map.hasLayer(satellite))map.removeLayer(satellite);const mapType=mode==='hybrid'?'hybrid':mode==='satellite'?'satellite':'roadmap';if(googleBase.getMapTypeId()!==mapType)googleBase.setMapTypeId(mapType);syncGoogleBase()}
}
let googlePreviewFrame=null,googlePreviewActive=false;
function googleCanExplore(){return !stage&&!tool&&!shapeEditing&&!holdActive}
function clearGooglePreview(){
 if(!googlePreviewActive)return;googlePreviewActive=false;const pane=map.getPane('mapPane');L.DomUtil.setPosition(pane,map._getMapPanePos());pane.style.transformOrigin='';maskSvg.style.transform='';
}
function previewGoogleCamera(){
 if(googleDriving||!googleBaseReady||referenceProvider!=='google'||mode==='map'||!googleCanExplore())return;
 if(googlePreviewFrame)return;googlePreviewFrame=requestAnimationFrame(()=>{googlePreviewFrame=null;const c=googleBase.getCenter(),z=googleBase.getZoom();if(!c||!Number.isFinite(z))return;
 const zoom=map.getZoom(),k=map.getZoomScale(z,zoom),size=map.getSize(),base=map.project(map.getCenter(),zoom),target=map.project(L.latLng(c.lat(),c.lng()),zoom),offset=map._getMapPanePos(),dx=size.x/2-k*(target.x-base.x+size.x/2),dy=size.y/2-k*(target.y-base.y+size.y/2);
 const transform='translate('+(offset.x*k+dx)+'px,'+(offset.y*k+dy)+'px) scale('+k+')';const pane=map.getPane('mapPane');pane.style.transformOrigin='0 0';pane.style.transform=transform;maskSvg.style.transformOrigin='0 0';maskSvg.style.transform='translate('+dx+'px,'+dy+'px) scale('+k+')';googlePreviewActive=true;
 });
}
function settleGoogleCamera(){
 if(googleDriving||!googleBaseReady||referenceProvider!=='google'||mode==='map'||!googleCanExplore())return;
 if(googlePreviewFrame){cancelAnimationFrame(googlePreviewFrame);googlePreviewFrame=null}clearGooglePreview();const c=googleBase.getCenter(),z=googleBase.getZoom();if(!c||!Number.isFinite(z))return;
 googleDriving=true;try{map.setView([c.lat(),c.lng()],z,{animate:false})}finally{googleDriving=false}
}
function syncGoogleBase(){
 if(googleDriving||!googleBase||!googleBaseReady||referenceProvider!=='google'||mode==='map'||!project||googlePreviewActive)return;
 const c=map.getCenter(),old=googleBase.getCenter(),z=map.getZoom();if(old&&Math.abs(old.lat()-c.lat)<1e-9&&Math.abs(old.lng()-c.lng)<1e-9&&Math.abs(googleBase.getZoom()-z)<1e-6)return;
 googleBase.moveCamera({center:{lat:c.lat,lng:c.lng},zoom:z,heading:0,tilt:0});
}
async function chooseProvider(provider){
 if(provider==='google'){
  if(!googleDemoKey){googleSettings();toast('Save your browser Maps API key, then select Google.');return}
  const generation=++googleBaseGeneration;
  try{await loadGoogleDemo();if(generation!==googleBaseGeneration)return;
   if(!googleBase){googleBase=new google.maps.Map(googleBaseHost,{center:{lat:map.getCenter().lat,lng:map.getCenter().lng},zoom:map.getZoom(),mapTypeId:mode==='hybrid'?'hybrid':mode==='satellite'?'satellite':'roadmap',disableDefaultUI:true,clickableIcons:false,keyboardShortcuts:false,gestureHandling:'greedy',streetViewControl:false,isFractionalZoomEnabled:true});
    googleBase.addListener('bounds_changed',previewGoogleCamera);
    googleBase.addListener('idle',settleGoogleCamera);
    googleBase.addListener('click',e=>{if(referenceProvider==='google'&&mode!=='map'&&e.latLng){settleGoogleCamera();mapClick(L.latLng(e.latLng.lat(),e.latLng.lng()))}});
   }
   googleBaseReady=true;referenceProvider='google';
   const authFailure=window.gm_authFailure;window.gm_authFailure=()=>{authFailure?.();googleBaseReady=false;referenceProvider='osm';setMode(mode);toast('Google rejected this key. Showing OSM / Esri instead. Check Google connections.');};
  }catch(e){toast(e.message||'Google could not load. Check your API key.');return}
 }else{googleBaseGeneration++;referenceProvider='osm';}
 try{localStorage.setItem('spatio-reference-provider',referenceProvider)}catch{}
 clearGooglePreview();const savedMode=mode;setMode(savedMode);
}
document.querySelectorAll('[data-provider]').forEach(b=>b.onclick=()=>chooseProvider(b.dataset.provider));

const mainRenderBase=render;
render=function(){mainRenderBase();renderMainContext();updateMainClip();updateProviderButtons()};
const mainSetModeBase=setMode;
setMode=function(next){mainSetModeBase(next);updateProviderButtons();if(project?.envelope)ensureMainContext();};
map.on('move zoom resize viewreset',()=>{updateMainClip();syncGoogleBase()});
map.on('zoomanim',e=>{if(googleBaseReady&&referenceProvider==='google'&&mode!=='map')googleBase.moveCamera({center:{lat:e.center.lat,lng:e.center.lng},zoom:e.zoom,heading:0,tilt:0})});
const mainLoadSources=loadOSM;
loadOSM=async function(){await mainLoadSources();renderMainContext()};
fetch('umj-context.geojson').then(r=>r.ok?r.json():null).then(d=>{if(d?.features){bundledContext=d.features.map(normalizeFeature);renderMainContext()}}).catch(()=>{});
window.SpatioCampus.getContext=contextFeatureRows;
window.SpatioCampus.palette=MAIN_PALETTE;
window.SpatioCampus.afterSave=()=>render();
// Existing startup already starts the bundled OSM request; refresh when it settles.
setTimeout(()=>renderMainContext(),1200);
if(desiredProvider==='google'&&googleDemoKey)chooseProvider('google');

window.SpatioCampus.outsideLines=outsideMainLines;
window.SpatioCampus.setMain=()=>setMode('map');

let contextViewTimer;map.on('moveend',()=>{clearTimeout(contextViewTimer);contextViewTimer=setTimeout(()=>ensureMainContext(),650)});

window.spatioGoogleBaseActive=()=>referenceProvider==='google'&&googleBaseReady;

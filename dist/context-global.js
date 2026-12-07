// World-wide, label-free land and water. No road layer is enabled.
let worldContext=null,worldContextReady=false;
const contextInvisible=[];
const WORLD_CONTEXT_STYLES=new Proxy({
 water:{stroke:false,fill:true,fillColor:'#a9c0f6',fillOpacity:1},
 waterway:{color:'#a9c0f6',weight:1.5,opacity:.9,fill:false},
 park:{stroke:false,fill:true,fillColor:'#c8d9a4',fillOpacity:1},
 landcover:(p)=>['wood','forest','grass','wetland','scrub'].includes(p.class)?{stroke:false,fill:true,fillColor:'#c8d9a4',fillOpacity:.65}:[],
 landuse:(p)=>['park','forest','recreation_ground','village_green','zoo'].includes(p.class)||p.subclass==='zoo'?{stroke:false,fill:true,fillColor:'#c8d9a4',fillOpacity:1}:[]
},{get:(target,name)=>name in target?target[name]:contextInvisible});
function toggleWorldContext(){
 const show=!!project&&mode==='map';if(!worldContext)return;
 if(show&&!map.hasLayer(worldContext))worldContext.addTo(map);else if(!show&&map.hasLayer(worldContext))map.removeLayer(worldContext);
}
async function loadWorldContext(){
 if(!L.vectorGrid?.protobuf)return;
 try{
  let metadata;try{const r=await fetch('https://tiles.openfreemap.org/planet');if(!r.ok)throw Error();metadata=await r.json()}catch{const fallback=await fetch('context-source.json');if(!fallback.ok)throw Error('World context unavailable');metadata=await fallback.json()}
  const tile=metadata.tiles?.find(u=>/^https:\/\//.test(u));if(!tile)throw Error('No vector tile source');
  worldContext=L.vectorGrid.protobuf(tile,{pane:'mainWater',interactive:false,maxNativeZoom:metadata.maxzoom||14,maxZoom:20,minZoom:0,keepBuffer:1,vectorTileLayerStyles:WORLD_CONTEXT_STYLES,attribution:'<a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> · © OpenStreetMap contributors'});
  worldContext.on('tileload',()=>{worldContextReady=true});toggleWorldContext();
 }catch{/* Viewport OSM polygons remain the local fallback. */}
}
const worldRenderBase=render;
render=function(){worldRenderBase();toggleWorldContext()};
const worldModeBase=setMode;
setMode=function(next){worldModeBase(next);toggleWorldContext()};
loadWorldContext();

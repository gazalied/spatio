const G=SpatioGeometry;
let shapeEditing=false,editFeatureId=null,operation=null;
const selectionLayer=L.layerGroup().addTo(map);
const extraCategories=['Pedestrian area','Stairs','Ramp','Canopy','Wall','Bench','Tree','Crossing'];
categoryOptions.push(...extraCategories.filter(x=>!categoryOptions.includes(x)));
function projectFeature(id){return project?.features.find(f=>f.properties.id===id)}
function featureVisible(f){return !project?.hiddenFeatureIds?.includes(f.properties.id)}
function featureLocked(f){return !!project?.lockedFeatureIds?.includes(f.properties.id)}
function linkedSurface(f){const s=projectFeature(f.properties.surfaceId);return s&&['Polygon','MultiPolygon'].includes(s.geometry.type)?s:null}
function refreshWorkspace(){render();window.dispatchEvent(new CustomEvent('spatio:scenechange'))}
function commitChange(){scheduleSave();refreshWorkspace()}
const ordered010Base=orderedFeatures;
orderedFeatures=function(){return ordered010Base().filter(f=>featureVisible(f)&&(mode!=='map'||f.geometry.type!=='Point'||!project.envelope||inEnvelope(f.geometry.coordinates,project.envelope.geometry.coordinates)))};

function createRoadSurface(road,replace=false){
 if(road.geometry.type!=='LineString'||road.properties.category!=='Road')return;
 const old=linkedSurface(road);if(old&&!replace){inspect(old.properties.id);return}
 let geometry;try{geometry=G.roadSurface(road)}catch(e){return toast(e.message)}
 if(selfIntersects(geometry.coordinates[0].slice(0,-1)))return toast('This bend folds the estimated surface. Draw a road polygon and link it to this path instead.');
 if(old&&old.properties.manuallyShaped&&!confirm('Replace the road edges you edited with a new width-based surface? Undo can restore them.'))return;
 checkpoint();const surface=old||makeFeature(geometry,'Road',(road.properties.name||'Road')+' · surface');surface.geometry=geometry;
 Object.assign(surface.properties,{networkIds:[...new Set([...(surface.properties.networkIds||[]),road.properties.id])],surfaceRole:'road',surfaceMaterial:surface.properties.surfaceMaterial||'unknown',generatedFromPath:true,manuallyShaped:false,level:road.properties.level??0});
 if(!old)project.features.push(surface);road.properties.surfaceId=surface.properties.id;commitChange();inspect(surface.properties.id);enterShapeEdit();toast('Surface created. Drag its edges to map widening and narrowing.');
}
function linkSurfaceToRoad(surface,road){
 if(surface.properties.category!=='Road'||road.geometry.type!=='LineString'||road.properties.category!=='Road')return toast('Choose a road path.');
 checkpoint();const previous=linkedSurface(road);if(previous&&previous!==surface){previous.properties.networkIds=(previous.properties.networkIds||[]).filter(id=>id!==road.properties.id)}
 surface.properties.networkIds=[...new Set([...(surface.properties.networkIds||[]),road.properties.id])];surface.properties.surfaceRole='road';road.properties.surfaceId=surface.properties.id;operation=null;commitChange();inspect(surface.properties.id);toast('Surface and movement path linked.');
}
function beginOperation(kind,id){
 if(window.SpatioScene?.active())window.SpatioScene.close();shapeEditing=false;handles.clearLayers();operation={kind,id};tool='operation';
 $('panel').classList.remove('hidden');$('panel').innerHTML=panelHead(kind==='linkSurface'?'Choose a movement path':kind==='splitPath'?'Split the path':kind==='mergePolygon'?'Choose a touching area':'Move this object')+'<p class="muted">'+(kind==='linkSurface'?'Tap an existing road path to link it to this surface.':kind==='splitPath'?'Tap along the path, away from its endpoints.':kind==='mergePolygon'?'Tap an overlapping or touching project polygon. The first object’s attributes are retained.':'Tap the new position for the object’s centre. Connections should be reviewed after moving.')+'</p><button id="cancelOperation">Cancel</button>';$('panelClose').onclick=$('cancelOperation').onclick=()=>{operation=null;tool=null;inspect(id)};
}
function operateAt(c){
 const op=operation,f=projectFeature(op?.id);if(!f)return;
 if(op.kind==='linkSurface'){const target=roadNear(coords(c),null,Math.max(5,mpp()*22));if(target)return linkSurfaceToRoad(f,target.f);return toast('Tap a road path already added to Main.')}
 if(op.kind==='splitPath'){
  const q=nearestOnLine(coords(c),f.geometry.coordinates);if(!q||map.distance(c,ll(q.q))>Math.max(5,mpp()*25))return toast('Tap close to the selected path.');
  let parts;try{parts=G.splitPath(f,q.i,q.q,crypto.randomUUID())}catch(e){return toast(e.message)}checkpoint();project.features.splice(project.features.indexOf(f),1,...parts);const s=linkedSurface(parts[0]);if(s)s.properties.networkIds=[...new Set([...(s.properties.networkIds||[]),parts[1].properties.id])];operation=null;tool=null;commitChange();inspect(parts[0].properties.id);return;
 }
 if(op.kind==='mergePolygon'){
  const target=project.features.filter(x=>x!==f&&x.geometry.type==='Polygon'&&featureVisible(x)&&!featureLocked(x)).find(x=>inEnvelope(coords(c),x.geometry.coordinates));if(!target)return toast('Tap another polygon in your project.');
  const result=polygonClipping.union(f.geometry.coordinates,target.geometry.coordinates);if(result.length!==1)return toast('Choose touching or overlapping polygons.');
  checkpoint();f.geometry.coordinates=result[0];f.properties.uses=[...new Set([...(f.properties.uses||[]),...(target.properties.uses||[])])];f.properties.networkIds=[...new Set([...(f.properties.networkIds||[]),...(target.properties.networkIds||[])])];
  for(const x of project.features){if(x.properties.surfaceId===target.properties.id)x.properties.surfaceId=f.properties.id;if(x.properties.buildingId===target.properties.id)x.properties.buildingId=f.properties.id}
  project.features=project.features.filter(x=>x!==target);operation=null;tool=null;commitChange();inspect(f.properties.id);return;
 }
 if(op.kind==='move'){
  const anchor=coords(featureCentre(f)),fr=G.frame(anchor),delta=fr.xy(coords(c));checkpoint();f.geometry=G.transformGeometry(f.geometry,anchor,delta[0],delta[1]);const s=linkedSurface(f);if(s)s.geometry=G.transformGeometry(s.geometry,anchor,delta[0],delta[1]);operation=null;tool=null;commitChange();inspect(f.properties.id);
 }
}

// Render linked road polygons as a continuous surface, with separate movement geometry.
drawProjectFeatures=function(){
 if(!project)return;const all=orderedFeatures(),surfaces=all.filter(f=>f.properties.category==='Road'&&['Polygon','MultiPolygon'].includes(f.geometry.type)),roads=all.filter(f=>f.properties.category==='Road'&&f.geometry.type==='LineString');
 const other=all.filter(f=>!surfaces.includes(f)&&!roads.includes(f)),groundCats=['Parking','Green space','Water','Shared space','Pedestrian area'];for(const f of other.filter(f=>groundCats.includes(f.properties.category)))bindProjectLayer(drawFeature(f,features),f);
 if(mode==='map'&&surfaces.length){
  const groups=new Map();for(const f of surfaces){const key=String(f.properties.level??0);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(f)}
  for(const list of groups.values())try{const union=polygonClipping.union(...list.map(f=>f.geometry.coordinates));L.geoJSON({type:'Feature',properties:{category:'Road'},geometry:{type:'MultiPolygon',coordinates:union}},{interactive:false,style:{color:'#8c8c84',weight:1.1,fillColor:'#fff',fillOpacity:1}}).addTo(features)}catch{for(const f of list)drawFeature(f,features)}
  for(const f of surfaces){const layer=L.geoJSON(f,{style:{opacity:0,fillOpacity:0,weight:0}}).addTo(features);bindProjectLayer(layer,f)}
 }else for(const f of surfaces)bindProjectLayer(drawFeature(f,features),f);
 for(const f of roads){
  const surface=linkedSurface(f),p=roadSettings(f),g=renderedRoad(f);if(!g)continue;
  if(mode==='map'&&!surface){const w=Math.max(2,p.width/mpp());L.geoJSON(g,{interactive:false,style:{color:'#8c8c84',weight:w+1.7,lineCap:'round',lineJoin:'round'}}).addTo(features);const l=L.geoJSON(g,{style:{color:'#fff',weight:w,lineCap:'round',lineJoin:'round'}}).addTo(features);bindProjectLayer(l,f)}
  else if(mode!=='map'){const l=L.geoJSON(f,{style:{color:'#b19b50',weight:3,opacity:.85}}).addTo(features);bindProjectLayer(l,f)}
  if(mode==='map'&&map.getZoom()>=17){
   const paint=(line,color,dash)=>{for(const part of roadPaintParts(f,line)){let pieces=surface?clipLine(part,surface.geometry.coordinates):[part];if(project.envelope)pieces=pieces.flatMap(cs=>clipLine(cs,project.envelope.geometry.coordinates));for(const cs of pieces)L.polyline(cs.map(ll),{interactive:false,color,weight:1,dashArray:dash,lineCap:'butt',lineJoin:'round'}).addTo(features)}};
   if(p.roadUse==='walk')paint(f.geometry.coordinates,'#a9a28b','3 6');else for(let i=1;i<p.lanes;i++){const off=p.width/2-p.width*i/p.lanes;paint(offsetLine(f.geometry.coordinates,off),Math.abs(off)<.01?'#d5be47':'#92938d',Math.abs(off)<.01&&p.direction==='twoway'?'':'7 9')}
  }
 }
 for(const f of other.filter(f=>!groundCats.includes(f.properties.category)))bindProjectLayer(drawFeature(f,features),f);
};

const handles010Base=renderHandles;
renderHandles=function(f){if(f&&(!shapeEditing||featureLocked(f))){handles.clearLayers();return}handles010Base(f)};
function enterShapeEdit(){const f=projectFeature(selected);if(!f)return;if(featureLocked(f))return toast('Unlock this object in Objects before editing.');if(window.SpatioScene?.active())window.SpatioScene.close();shapeEditing=true;editFeatureId=f.properties.id;snapRoads=false;inspect(f.properties.id)}
function field(label,id,value,type='text',extra=''){return '<label>'+esc(label)+'<input id="'+id+'" type="'+type+'" value="'+esc(value??'')+'" '+extra+'></label>'}
function selectField(label,id,value,options){return '<label>'+esc(label)+'<select id="'+id+'">'+options.map(([v,n])=>'<option value="'+esc(v)+'" '+(String(v)===String(value)?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>'}
function objectOptions(filter,empty='Not linked'){return [['',empty],...project.features.filter(filter).map(f=>[f.properties.id,f.properties.name||f.properties.category])]}
function bindProperty(id,p,key,kind='text'){const input=$(id);if(!input)return;input.onchange=e=>{if(featureLocked(projectFeature(p.id)))return;const value=e.target.value;if(kind==='number'&&value!==''&&(!Number.isFinite(Number(value))||(input.min!==''&&Number(value)<Number(input.min))||(input.max!==''&&Number(value)>Number(input.max))))return toast('Enter a value within the displayed range.');checkpoint();p[key]=kind==='number'?(value===''?null:Number(value)):kind==='list'?value.split(',').map(x=>x.trim()).filter(Boolean):value;commitChange();inspect(p.id)}}
function rotateObject(f){const raw=prompt('Rotate clockwise by degrees:', '90');if(raw===null)return;const angle=Number(raw);if(!Number.isFinite(angle))return toast('Enter an angle in degrees.');checkpoint();const anchor=coords(featureCentre(f));f.geometry=G.transformGeometry(f.geometry,anchor,0,0,-angle);const s=linkedSurface(f);if(s)s.geometry=G.transformGeometry(s.geometry,anchor,0,0,-angle);commitChange();inspect(f.properties.id)}
function deleteObject(f){checkpoint();project.features=project.features.filter(x=>x!==f);for(const x of project.features){if(x.properties.networkIds)x.properties.networkIds=x.properties.networkIds.filter(id=>id!==f.properties.id);if(x.properties.surfaceId===f.properties.id)delete x.properties.surfaceId}selected=null;shapeEditing=false;setTool(null);commitChange()}

inspect=function(id){
 const f=projectFeature(id);if(!f)return;if(selected!==id){shapeEditing=false;editingRing=0}selected=id;editFeatureId=id;tool=null;operation=null;draft=[];draftLayer.clearLayers();sourceSelected=null;
 const p=f.properties,poly=f.geometry.type==='Polygon',line=f.geometry.type==='LineString',building=G.building(f),locked=featureLocked(f),surface=linkedSurface(f);
 document.querySelectorAll('[data-tool]').forEach(b=>b.classList.remove('active'));$('panel').classList.remove('hidden');$('hint').textContent=shapeEditing?'Drag corners · tap midpoints · double-tap a corner to remove':'Tap an object to inspect · drag to pan · pinch to zoom';
 $('panel').innerHTML=panelHead(p.name||p.category)+'<div class="objectMeta">'+esc(p.category)+' · '+esc(featureMeasure(f))+'</div><div class="actions"><button id="editObjectShape" class="'+(shapeEditing?'active':'primary')+'">'+(shapeEditing?'Finish shape':'Edit shape')+'</button><button id="inspectStreet">Street View ↗</button></div><div class="fields">'+field('Name','objectName',p.name)+selectField('Type','objectCategory',p.category,categoryOptions.map(x=>[x,x]))+'</div>'+
 (line&&p.category==='Road'?'<div class="surfaceStatus">'+(surface?'Custom road surface linked':'Uniform-width estimate · no mapped edges yet')+'</div><div class="actions"><button id="surfaceButton">'+(surface?'Edit road edges':'Create road surface')+'</button><button id="editPath">Edit connections</button></div><details><summary>Road settings</summary><div class="fields">'+roadFields(f)+'</div><label class="snapToggle"><input id="showPaint" type="checkbox" '+(p.showDirectionArrows?'checked':'')+'> Direction arrows</label><button id="joinNetwork">Join endpoints & crossings</button><button id="widthStations">Widths along path</button>'+(surface?'<button id="rebuildSurface">Rebuild surface from widths</button><p class="muted">Editing width settings does not overwrite mapped edges.</p>':'')+'</details>':'')+
 (poly&&p.category==='Road'?'<div class="surfaceStatus">Mapped road surface · variable width</div><button id="linkMovement" class="wide compact">Link a movement path</button><div class="linkedObjects">'+(p.networkIds||[]).map(id=>'<button data-select-feature="'+esc(id)+'">↳ '+esc(projectFeature(id)?.properties.name||'Movement path')+'</button>').join('')+'</div>':'')+
 (building?'<details open><summary>Building & activities</summary><div class="fields">'+field('Floors','objectFloors',p.floors||p.tags?.['building:levels'],'number','min="1" max="150"')+field('Height · m','objectHeight',p.heightM,'number','min="0.1" max="500" step="0.1"')+selectField('Height basis','heightBasis',p.heightSource||'estimated',[['estimated','Estimated'],['measured','Measured'],['documented','Documented']])+field('Activities · comma separated','objectFunctions',(p.functions||[]).join(', '))+'</div><label>Activities by floor<textarea id="levelUses" rows="2" placeholder="0: lobby, café&#10;1: classrooms">'+esc(p.levelUses||'')+'</textarea></label><button id="addEntrance">Add an entrance on map</button></details>':'')+
 '<details><summary>Use, access & elevation</summary><div class="fields">'+field('Surface material','objectMaterial',p.surfaceMaterial||p.tags?.surface)+field('Uses · comma separated','objectUses',(p.uses||[]).join(', '))+selectField('Access','objectAccess',p.access||'unknown',[['unknown','Not recorded'],['public','Public'],['restricted','Restricted'],['private','Private']])+field('Level','objectLevel',p.level??p.tags?.layer??0)+field('Base elevation · m','objectBase',p.baseM??(p.category==='Canopy'?3.1:0),'number','step="0.1"')+selectField('Wheelchair access','objectWheelchair',p.wheelchair||'unknown',[['unknown','Not recorded'],['yes','Yes'],['no','No'],['limited','Limited']])+
 (f.geometry.type==='Point'?selectField('Linked building','linkedBuilding',p.buildingId||'',objectOptions(G.building))+selectField('Linked path','linkedPath',p.networkId||'',objectOptions(x=>x.geometry.type==='LineString')):'')+
 (['Stairs','Ramp'].includes(p.category)||p.transitionType?field('From level','objectFrom',p.fromLevel??0)+field('To level','objectTo',p.toLevel??1):'')+'</div><p class="muted">Elevation is relative to your project datum. Terrain is flat unless recorded through object elevations.</p>'+(f.geometry.type==='Point'?'<button id="connectEntrance">Connect to linked path</button>':'')+'</details>'+
 (poly&&p.category==='Parking'?'<details><summary>Parking</summary><div class="fields">'+parkingFields(f)+'</div></details>':'')+
 '<details><summary>Geometry</summary><div class="actions"><button id="moveObject">Move</button><button id="rotateObject">Rotate</button>'+(line?'<button id="splitObject">Split</button>':'')+'</div>'+(poly?'<div class="actions"><button id="cutObjectHole">Draw hole</button><button id="repairObject">Repair outline</button><button id="mergeObject">Merge area</button></div>'+(f.geometry.coordinates.length>1?selectField('Edit boundary','objectRing',editingRing,[['0','Outer boundary'],...f.geometry.coordinates.slice(1).map((_,i)=>[String(i+1),'Hole '+(i+1)])])+'<button id="removeObjectHole">Remove selected hole</button>':''):'')+'</details>'+
 '<details><summary>Observation & source</summary>'+field('Observed on','observedOn',p.observedOn,'date')+selectField('Status','observationBasis',p.observationBasis||'unverified',[['unverified','Not checked'],['imagery','Imagery review'],['field','Field observation'],['document','Document']])+'<label>Notes<textarea id="objectNotes" rows="2">'+esc(p.notes||'')+'</textarea></label>'+sourceInformation(f)+'<label>OSM tags<textarea id="rawObjectTags" rows="3">'+esc(JSON.stringify(p.tags||{},null,2))+'</textarea></label><button id="saveRawTags">Save tags</button></details><div class="actions"><button id="removeObject" class="danger">Remove</button><button id="doneObject">Done</button></div>';
 $('panelClose').onclick=$('doneObject').onclick=()=>setTool(null);if($('saveRawTags'))$('saveRawTags').onclick=()=>{try{const tags=JSON.parse($('rawObjectTags').value);if(!tags||Array.isArray(tags)||typeof tags!=='object'||Object.values(tags).some(v=>typeof v!=='string'))throw Error();checkpoint();p.tags=tags;commitChange();inspect(id)}catch{toast('Use a JSON object with text tag values.')}};$('editObjectShape').onclick=()=>{if(shapeEditing){shapeEditing=false;inspect(id)}else enterShapeEdit()};$('inspectStreet').onclick=()=>openStreet(f);
 bindProperty('objectName',p,'name');bindProperty('objectCategory',p,'category');bindProperty('objectFloors',p,'floors','number');bindProperty('objectHeight',p,'heightM','number');bindProperty('heightBasis',p,'heightSource');bindProperty('objectFunctions',p,'functions','list');bindProperty('levelUses',p,'levelUses');
 for(const [input,key,kind] of [['objectMaterial','surfaceMaterial'],['objectUses','uses','list'],['objectAccess','access'],['objectLevel','level'],['objectBase','baseM','number'],['objectWheelchair','wheelchair'],['linkedBuilding','buildingId'],['linkedPath','networkId'],['objectFrom','fromLevel'],['objectTo','toLevel'],['observedOn','observedOn'],['observationBasis','observationBasis'],['objectNotes','notes']])bindProperty(input,p,key,kind);
 $('moveObject').onclick=()=>beginOperation('move',id);$('rotateObject').onclick=()=>rotateObject(f);if(line)$('splitObject').onclick=()=>beginOperation('splitPath',id);$('removeObject').onclick=()=>deleteObject(f);
 if(line&&p.category==='Road'){
  bindRoad(f);$('surfaceButton').onclick=()=>surface?(inspect(surface.properties.id),enterShapeEdit()):createRoadSurface(f);$('editPath').onclick=enterShapeEdit;$('joinNetwork').onclick=()=>{checkpoint();joinRoad(f,true);commitChange();inspect(id)};$('widthStations').onclick=()=>showWidthStations(f);if(surface)$('rebuildSurface').onclick=()=>createRoadSurface(f,true);$('showPaint').onchange=e=>{checkpoint();p.showDirectionArrows=e.target.checked;commitChange()};
 }
 if(poly){if(p.category==='Road')$('linkMovement').onclick=()=>beginOperation('linkSurface',id);$('cutObjectHole').onclick=()=>{shapeEditing=false;beginHole(id)};$('repairObject').onclick=()=>{const ring=f.geometry.coordinates[editingRing]||f.geometry.coordinates[0],fixed=repairedOutline(ring.slice(0,-1));if(!fixed.changes)return toast('No crossings found.');checkpoint();f.geometry.coordinates[editingRing]=fixed.coordinates.concat([clone(fixed.coordinates[0])]);commitChange();inspect(id)};$('mergeObject').onclick=()=>beginOperation('mergePolygon',id);
  if($('objectRing')){$('objectRing').onchange=e=>{editingRing=Number(e.target.value);shapeEditing=true;inspect(id)};$('removeObjectHole').onclick=()=>{if(!editingRing)return toast('Select an inner hole first.');checkpoint();f.geometry.coordinates.splice(editingRing,1);editingRing=0;commitChange();inspect(id)}}
  if(p.category==='Parking')bindParking(f);
 }
 if(building)$('addEntrance').onclick=()=>{if(window.SpatioScene?.active())window.SpatioScene.close();setTool('point');operation={kind:'entrance',id};$('hint').textContent='Tap the building entrance. The point will be linked to this building.'};
 if($('connectEntrance'))$('connectEntrance').onclick=()=>connectEntrance(f);
 document.querySelectorAll('[data-select-feature]').forEach(b=>b.onclick=()=>inspect(b.dataset.selectFeature));
 if(locked){$('editObjectShape').disabled=true;for(const e of $('panel').querySelectorAll('input,select,textarea'))e.disabled=true;for(const id of ['moveObject','rotateObject','splitObject','removeObject','cutObjectHole','repairObject','mergeObject','linkMovement','surfaceButton','rebuildSurface','joinNetwork','widthStations','addEntrance','connectEntrance','saveRawTags'])if($(id))$(id).disabled=true}
 render();bindExitLinks();window.dispatchEvent(new CustomEvent('spatio:selection',{detail:{id}}));
};
function showWidthStations(f){
 const p=G.profile(f);let dist=0;modal('<div class="eyebrow">ROAD SURFACE</div><h2>Widths along the path</h2><p>Left and right are measured from the movement line. Existing custom edges stay unchanged until you choose Rebuild.</p><div class="stationTable">'+p.map((w,i)=>{if(i)dist+=map.distance(ll(f.geometry.coordinates[i-1]),ll(f.geometry.coordinates[i]));return '<div><b>'+Math.round(dist)+' m</b>'+field('Left · m','stationLeft'+i,w.left,'number','min="0.25" max="100" step="0.25"')+field('Right · m','stationRight'+i,w.right,'number','min="0.25" max="100" step="0.25"')+'</div>'}).join('')+'</div><button id="saveStations" class="primary">Save widths</button>');
 $('saveStations').onclick=()=>{const rows=p.map((_,i)=>({left:Number($('stationLeft'+i).value),right:Number($('stationRight'+i).value)}));if(rows.some(w=>!Number.isFinite(w.left)||!Number.isFinite(w.right)||w.left<.25||w.right<.25||w.left>100||w.right>100))return toast('Use widths between 0.25 and 100 metres.');checkpoint();f.properties.widthProfile=rows;commitChange();closeModal();inspect(f.properties.id)};
}
function connectEntrance(f){
 const road=projectFeature(f.properties.networkId);if(!road||road.geometry.type!=='LineString'||road.properties.category!=='Road')return toast('Choose a linked road or pedestrian path first.');const q=nearestOnLine(f.geometry.coordinates,road.geometry.coordinates);if(!q)return;
 checkpoint();const end=insertJunction(road,q.q);if(map.distance(ll(end),ll(f.geometry.coordinates))>.2){const path=makeFeature({type:'LineString',coordinates:[clone(f.geometry.coordinates),end]},'Road',(f.properties.name||'Entrance')+' · access');Object.assign(path.properties,{roadUse:'walk',width:1.5,lanes:1,level:f.properties.level??0,entranceId:f.properties.id,buildingId:f.properties.buildingId});project.features.push(path);f.properties.networkId=path.properties.id}
 else{f.geometry.coordinates=end}commitChange();inspect(f.properties.id);toast('Entrance and path share a connection.');
}

// Source selection has the same pattern for points, paths and polygons.
sourcePickMatches=function(f,kind){return kind==='pickpolygon'?['Polygon','MultiPolygon'].includes(f.geometry.type):kind==='pickroad'?f.properties.category==='Road'&&f.geometry.type==='LineString':kind==='pickpoint'?f.geometry.type==='Point':kind==='pickroute'?['Bus route','Rail route'].includes(f.properties.category):false};
function sourceCandidates(c,kind){return osmFeatures.filter(f=>!project.hiddenOsmIds?.includes(f.properties.osmId)&&sourcePickMatches(f,kind)&&(['Polygon','MultiPolygon'].includes(f.geometry.type)?inEnvelope(coords(c),f.geometry.coordinates):f===nearestSourceFeature(c,kind))).sort((a,b)=>{const area=f=>f.geometry.type==='Polygon'?netArea(f.geometry):Infinity;return area(a)-area(b)})}
const nearest010Base=nearestSourceFeature;
nearestSourceFeature=function(c,kind){if(kind!=='pickpolygon')return nearest010Base(c,kind);return osmFeatures.filter(f=>sourcePickMatches(f,kind)&&!project.hiddenOsmIds?.includes(f.properties.osmId)&&inEnvelope(coords(c),f.geometry.coordinates)).sort((a,b)=>(a.geometry.type==='Polygon'?netArea(a.geometry):Infinity)-(b.geometry.type==='Polygon'?netArea(b.geometry):Infinity))[0]||null};
beginSourcePick=function(kind){
 if(!project||stage)return;if(window.SpatioScene?.active())window.SpatioScene.close();setTool(null);tool=kind;if(mode==='map')setMode(lastReferenceMode);
 const title={pickroad:'Pick an OSM road',pickpoint:'Pick an OSM point',pickroute:'Pick a transit route',pickpolygon:'Pick an OSM area'}[kind];$('panel').classList.remove('hidden');$('panel').innerHTML=panelHead(title)+'<p class="muted">Tap a source object, or search the loaded objects below. Your background stays open.</p><input id="sourceSearch" placeholder="Search names or types" aria-label="Search OSM sources"><div class="sourceBadge">Geometry source: OpenStreetMap</div><div id="sourcePickList"></div><div class="sourceKinds">'+[['pickpoint','Point'],['pickroad','Path'],['pickpolygon','Polygon'],['pickroute','Route']].map(([k,n])=>'<button data-source-kind="'+k+'" class="'+(k===kind?'active':'')+'">'+n+'</button>').join('')+'</div>';
 const list=()=>{const q=$('sourceSearch').value.toLowerCase(),rows=osmFeatures.filter(f=>sourcePickMatches(f,kind)&&!project.hiddenOsmIds?.includes(f.properties.osmId)&&((f.properties.name||'')+' '+f.properties.category+' '+(f.properties.tags?.ref||'')).toLowerCase().includes(q));$('sourcePickList').replaceChildren();for(const f of rows.slice(0,100)){const b=document.createElement('button');b.className='sourcePickItem';b.textContent=(f.properties.name||f.properties.category)+' · '+f.properties.category;b.onclick=()=>inspectSource(f);$('sourcePickList').append(b)}if(!rows.length)$('sourcePickList').textContent='No matching geometry loaded. Refresh OSM in project options, or draw this object.'};$('sourceSearch').oninput=list;list();$('panelClose').onclick=()=>setTool(null);document.querySelectorAll('[data-source-kind]').forEach(b=>b.onclick=()=>beginSourcePick(b.dataset.sourceKind));$('hint').textContent='Tap to choose an existing OSM object';render();
};
beginRoadPick=()=>beginSourcePick('pickroad');
inspectSource=function(f){
 selected=null;shapeEditing=false;sourceSelected=f.properties.osmId;handles.clearLayers();const p=f.properties,copies=project.features.filter(x=>x.properties.osmId===p.osmId),poly=['Polygon','MultiPolygon'].includes(f.geometry.type);$('panel').classList.remove('hidden');$('panel').innerHTML=panelHead(p.name||p.category)+'<div class="objectMeta">'+esc(p.category)+' · '+esc(featureMeasure(f))+'</div><div class="sourceBadge">OpenStreetMap · '+esc(p.osmId||'source geometry')+'</div><p class="muted">'+(copies.length?'This source has already been added to your project.':'Add an editable copy to Main. Your edits are saved in this project.')+'</p><div class="actions"><button id="adoptSource" class="primary">'+(copies.length?'Open project object':'Add to Main')+'</button><button id="sourceStreet010">Street View ↗</button></div>'+sourceInformation(f);
 $('panelClose').onclick=()=>setTool(null);$('sourceStreet010').onclick=()=>openStreet(f);$('adoptSource').onclick=()=>{let target=copies[0];if(!target){checkpoint();const parts=f.geometry.type==='MultiPolygon'?f.geometry.coordinates.map(c=>({type:'Polygon',coordinates:c})):f.geometry.type==='MultiLineString'?f.geometry.coordinates.map(c=>({type:'LineString',coordinates:c})):[f.geometry];const fs=parts.map((g,i)=>normalizeFeature({type:'Feature',geometry:clone(g),properties:{...clone(p),id:crypto.randomUUID(),sourcePart:i,observationBasis:'unverified'}}));project.features.push(...fs);for(const x of fs)if(x.properties.category==='Road'&&x.geometry.type==='LineString')joinRoad(x);target=fs[0];scheduleSave()}tool=null;sourceSelected=null;setMode('map');inspect(target.properties.id)};render();bindExitLinks();
};

const tool010Base=setTool;
setTool=function(next){
 if(stage)return;if(next&&window.SpatioScene?.active())window.SpatioScene.close();shapeEditing=false;operation=null;tool010Base(next);
 if(next==='polygon'){
  const box=document.createElement('div');box.className='actions';box.innerHTML='<button id="pickArea010" class="primary">Pick OSM polygon</button><button id="drawArea010">Draw an area</button>';$('panel').insertBefore(box,$('panel').children[1]||null);$('pickArea010').onclick=()=>beginSourcePick('pickpolygon');$('drawArea010').onclick=()=>{$('hint').textContent='Tap the area corners. Drag them to refine the shape.'};
 }
 refreshWorkspace();
};
const click010Base=mapClick;
mapClick=function(c,source){
 if(!project||holdActive)return;if(operation){if(operation.kind==='entrance'){const id=operation.id;operation=null;checkpoint();const f=makeFeature({type:'Point',coordinates:coords(c)},'Entrance','Entrance');Object.assign(f.properties,{buildingId:id,level:0});project.features.push(f);commitChange();setTool(null);inspect(f.properties.id);return}return operateAt(c)}
 if(tool==='pickpolygon'){
  const candidates=sourceCandidates(c,'pickpolygon');if(source&&!candidates.includes(source))candidates.unshift(source);if(candidates.length>1){$('panel').innerHTML=panelHead('Choose an area')+'<div id="overlapChoices"></div>';for(const f of candidates.slice(0,12)){const b=document.createElement('button');b.className='sourcePickItem';b.textContent=(f.properties.name||f.properties.category)+' · '+featureMeasure(f);b.onclick=()=>inspectSource(f);$('overlapChoices').append(b)}$('panelClose').onclick=()=>setTool(null);return}if(candidates[0])return inspectSource(candidates[0]);return toast('No OSM polygon loaded here. Use the source list or draw the outline.');
 }
 return click010Base(c,source);
};
bindProjectLayer=function(layer,f){layer.on('click',e=>{L.DomEvent.stopPropagation(e.originalEvent||e);const c=e.latlng||featureCentre(f);if(stage||operation||tool?.startsWith('pick')||tool==='hole'||['point','path','polygon','envelopeAdd','envelopeSubtract','connect','street'].includes(tool)){mapClick(c);return}inspect(f.properties.id)})};

const render010Base=render;
render=function(){
 render010Base();selectionLayer.clearLayers();$('workspaceTools').classList.toggle('hidden',!project||!!stage);$('streetPick').classList.add('hidden');
 if($('viewSettings010'))$('viewSettings010').classList.toggle('hidden',mode==='map');if(!project)return;const f=projectFeature(selected);if(f&&featureVisible(f)){L.geoJSON(f,{interactive:false,style:{color:'#c69d35',weight:2.5,fillOpacity:0,dashArray:shapeEditing?'':'5 4'},pointToLayer:(_,c)=>L.circleMarker(c,{radius:10,color:'#c69d35',weight:2,fillOpacity:0})}).addTo(selectionLayer)}
 if(!shapeEditing&&!stage&&!draft.length)handles.clearLayers();if(shapeEditing&&f?.properties.generatedFromPath)f.properties.manuallyShaped=true;
 window.dispatchEvent(new CustomEvent('spatio:scenechange'));
};

function reviewIssues(){const issues=G.connectivityIssues(project.features,(a,b)=>map.distance(ll(a),ll(b)));for(const f of project.features)for(const part of G.polygonGroups(f.geometry))if(part.some(r=>r.length<4||!equalCoord(r[0],r.at(-1))||selfIntersects(r.slice(0,-1))))issues.push({id:f.properties.id,kind:'geometry',message:'Polygon boundary is open or crosses itself. Review its shape.'});return issues}
function focusObject(id){const f=projectFeature(id);if(!f)return;closeModal();map.panTo(featureCentre(f));inspect(id);window.SpatioScene?.focus(f)}
function openReview(){const issues=reviewIssues();modal('<div class="eyebrow">MAPPING REVIEW · 0.10</div><h2>'+issues.length+' items to review</h2><p>These are data checks, not a simulation or a completeness score. Dead ends and estimated heights can be intentional.</p><div id="reviewList"></div>');for(const issue of issues){const b=document.createElement('button');b.className='reviewItem';b.innerHTML='<b>'+esc(projectFeature(issue.id)?.properties.name||projectFeature(issue.id)?.properties.category)+'</b><span>'+esc(issue.message)+'</span>';b.onclick=()=>focusObject(issue.id);$('reviewList').append(b)}if(!issues.length)$('reviewList').textContent='No issues found by these checks. This does not verify survey accuracy or every real-world object.'}
$('reviewButton').onclick=openReview;
$('objectsButton').onclick=()=>{modal('<div class="eyebrow">PROJECT OBJECTS</div><h2>Your mapped place</h2><input id="objectSearch" placeholder="Search name or type"><div id="objectList"></div>');const list=()=>{const q=$('objectSearch').value.toLowerCase();$('objectList').replaceChildren();for(const f of project.features.filter(f=>((f.properties.name||'')+' '+f.properties.category).toLowerCase().includes(q))){const row=document.createElement('div');row.className='objectRow';const name=document.createElement('button');name.textContent=f.properties.name||f.properties.category;name.onclick=()=>focusObject(f.properties.id);const visibility=document.createElement('button');visibility.textContent=featureVisible(f)?'Hide':'Show';visibility.onclick=()=>{project.hiddenFeatureIds=featureVisible(f)?[...(project.hiddenFeatureIds||[]),f.properties.id]:(project.hiddenFeatureIds||[]).filter(id=>id!==f.properties.id);commitChange();list()};const lock=document.createElement('button');lock.textContent=featureLocked(f)?'Unlock':'Lock';lock.onclick=()=>{project.lockedFeatureIds=featureLocked(f)?(project.lockedFeatureIds||[]).filter(id=>id!==f.properties.id):[...(project.lockedFeatureIds||[]),f.properties.id];commitChange();list()};row.append(name,visibility,lock);$('objectList').append(row)}};$('objectSearch').oninput=list;list()};

// The 3D renderer uses this same selection and inspector instead of its own forms.
window.SpatioWorkspace={getProject:()=>project,getSelected:()=>selected,inspect,render:refreshWorkspace,visible:featureVisible,locked:featureLocked,linkedSurface,geometry:G,reviewIssues,
 select:id=>inspect(id),setMain:()=>setMode('map'),getCentre:()=>coords(map.getCenter()),getZoom:()=>map.getZoom(),metresPerPixel:mpp,
 setView:(c,z)=>map.setView(ll(c),z,{animate:false}),getContext:()=>contextFeatureRows(),to2D:()=>window.SpatioScene?.close()};
$('flatView').onclick=()=>window.SpatioScene?.close();$('tiltView').onclick=()=>window.SpatioScene?.open();
const library010Base=library;library=function(){window.SpatioScene?.close();shapeEditing=false;library010Base();$('workspaceTools').classList.add('hidden');selectionLayer.clearLayers()};
function remapFeatureIds(fs){const ids=new Map(fs.map(f=>[f.properties.id,crypto.randomUUID()]));for(const f of fs){const p=f.properties;p.id=ids.get(p.id);for(const key of ['surfaceId','buildingId','networkId','entranceId','accessTo'])if(ids.has(p[key]))p[key]=ids.get(p[key]);if(p.networkIds)p.networkIds=p.networkIds.map(id=>ids.get(id)||id)}return fs}
window.SpatioWorkspace.prepare3D=()=>{if(draft.length){toast('Finish or cancel this outline before switching to 3D.');return false}shapeEditing=false;handles.clearLayers();if(selected)inspect(selected);else if(tool)setTool(null);return true};
window.SpatioSceneData={clipLine,insideEnvelope:inEnvelope};
const mode010Base=setMode;setMode=function(next){if(next!=='map'&&window.SpatioScene?.active())window.SpatioScene.close();mode010Base(next)};
const envelope010Base=beginEnvelope;beginEnvelope=function(kind){window.SpatioScene?.close();envelope010Base(kind)};
const hole010Base=beginHole;beginHole=function(id){window.SpatioScene?.close();hole010Base(id)};
const envelopeOp010Base=beginEnvelopeOperation;beginEnvelopeOperation=function(kind){window.SpatioScene?.close();envelopeOp010Base(kind)};
const viewSettings=document.createElement('button');viewSettings.id='viewSettings010';viewSettings.textContent='⚙';viewSettings.title='Reference map provider';viewSettings.setAttribute('aria-label','Reference map provider');$('modes').append(viewSettings);viewSettings.onclick=()=>$('referenceSource').classList.toggle('viewSettingsOpen');

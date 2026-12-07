/* Spatio 0.11: keep the map first; reveal tools when they are useful. */
let edgeFocus011=false,selectedComplex011=null,roadCache011=null;
const snapPreview011=L.layerGroup().addTo(map);
const visible011Base=featureVisible,locked011Base=featureLocked;
featureVisible=function(f){if(!visible011Base(f))return false;const paths=(f.properties.networkIds||[]).map(projectFeature).filter(Boolean);return !paths.length||paths.some(p=>visible011Base(p))};
featureLocked=function(f){if(locked011Base(f))return true;return (f.properties.networkIds||[]).map(projectFeature).filter(Boolean).some(locked011Base)};
window.SpatioWorkspace.visible=featureVisible;window.SpatioWorkspace.locked=featureLocked;
for(const c of ['Terrace'])if(!categoryOptions.includes(c))categoryOptions.push(c);
const names011={Road:'Jalan',Building:'Gedung',Faculty:'Fakultas',Library:'Perpustakaan',Mosque:'Masjid',Parking:'Parkiran','Green space':'Area hijau','Shared space':'Area bersama','Pedestrian area':'Pelataran',Terrace:'Teras',Water:'Perairan',Entrance:'Pintu masuk',Gate:'Gerbang',Stairs:'Tangga',Ramp:'Ramp',Canopy:'Atap peneduh',Wall:'Dinding',Bench:'Bangku',Tree:'Pohon',Crossing:'Penyeberangan','Bus stop':'Halte',Station:'Stasiun','Station exit':'Pintu stasiun','Bus route':'Rute bus','Rail route':'Jalur kereta',Other:'Lainnya',Envelope:'Batas proyek'};
const words011={
 'Edit shape':'Ubah bentuk','Finish shape':'Selesai mengubah','Street View ↗':'Street View ↗',Name:'Nama',Type:'Jenis',Done:'Selesai',Remove:'Hapus',
 'Road settings':'Lebar dan lalu lintas','Width · m':'Lebar jalan · m','Total lanes':'Jumlah lajur','Traffic direction':'Arah kendaraan',Unverified:'Belum dicatat','Two-way':'Dua arah','One-way →':'Satu arah →','One-way ←':'Satu arah ←','Path use':'Pengguna jalan',Vehicles:'Kendaraan','Walking / cycling':'Jalan kaki / sepeda','Left sidewalk · m':'Trotoar sisi kiri · m','Right sidewalk · m':'Trotoar sisi kanan · m','Direction arrows':'Tampilkan panah arah',
 'Building & activities':'Gedung dan kegiatannya',Floors:'Jumlah lantai','Height · m':'Tinggi gedung · m','Height basis':'Asal angka tinggi',Estimated:'Perkiraan',Measured:'Diukur',Documented:'Dari dokumen','Activities · comma separated':'Kegiatan · pisahkan dengan koma','Activities by floor':'Kegiatan tiap lantai','Add an entrance on map':'Letakkan pintu masuk',
 'Use, access & elevation':'Permukaan, akses, dan ketinggian','Surface material':'Bahan permukaan','Uses · comma separated':'Kegiatan · pisahkan dengan koma',Access:'Akses','Not recorded':'Belum dicatat',Public:'Umum',Restricted:'Terbatas',Private:'Pribadi',Level:'Tingkat',
 'Base elevation · m':'Tinggi lantai dari tanah · m','Wheelchair access':'Akses kursi roda',Yes:'Ya',No:'Tidak',Limited:'Terbatas','Linked building':'Gedung tujuan','Linked path':'Jalan penghubung','From level':'Dari tingkat','To level':'Ke tingkat','Connect to linked path':'Sambungkan ke jalan',
 Geometry:'Lainnya',Move:'Pindahkan',Rotate:'Putar',Split:'Potong jalur','Draw hole':'Buat lubang','Repair outline':'Rapikan batas bersilang','Merge area':'Gabungkan bidang','Edit boundary':'Batas yang diubah','Outer boundary':'Batas luar','Remove selected hole':'Tutup lubang ini',
 'Observation & source':'Catatan', 'Observed on':'Tanggal pengamatan',Status:'Cara memeriksa','Not checked':'Belum diperiksa','Imagery review':'Melihat citra','Field observation':'Melihat langsung',Document:'Dokumen',Notes:'Catatan','OSM tags':'Keterangan asli OSM','Save tags':'Simpan keterangan OSM',
 'Vehicle type':'Kendaraan',Car:'Mobil',Motorcycle:'Motor','Area per vehicle · m²':'Luas per kendaraan · m²','Counted spaces':'Jumlah tempat yang dihitung',
 'Choose an area':'Pilih bidang','Draw an area':'Gambar sendiri','Pick OSM polygon':'Ambil bidang OSM','Pick an OSM road':'Ambil jalan OSM','Pick an OSM point':'Ambil titik OSM','Pick a transit route':'Ambil rute angkutan','Pick an OSM area':'Ambil bidang OSM',Point:'Titik',Path:'Jalur',Polygon:'Bidang',Route:'Rute',
 'Place a point':'Letakkan titik','Map a path':'Tambahkan jalur','Draw a polygon':'Gambar bidang','Pick existing road':'Ambil jalan OSM','Trace missing path':'Gambar jalur sendiri','Finish path':'Selesaikan jalur','Close polygon':'Selesaikan bidang',Clear:'Mulai ulang',
 'Choose your working area':'Tentukan batas proyek','Follow road edge':'Ikuti tepi jalan','Repair crossings':'Rapikan batas bersilang','Snap corners to roads':'Ikuti jalan di dekat sentuhan','Use this envelope ✓':'Gunakan batas ini ✓',Cancel:'Batal','↶ Undo':'↶ Urungkan',
 'Draw an envelope exclusion':'Buat lubang dalam wilayah','Draw a polygon hole':'Buat lubang pada bidang','Cut hole ✓':'Buat lubang ✓','Add to envelope':'Perluas wilayah','Subtract from envelope':'Kurangi wilayah','Add area':'Perluas wilayah','Subtract area':'Kurangi wilayah',
 'No crossings found.':'Tidak ada batas bersilang.', 'Enter an angle in degrees.':'Isi sudut putaran dalam derajat.', 'Corner removed. Undo restores it.':'Titik dihapus. Urungkan untuk mengembalikannya.',
 'Nothing to undo yet.':'Belum ada perubahan untuk diurungkan.','Nothing to undo in this outline yet.':'Belum ada perubahan batas untuk diurungkan.',
 'Hole added. Area excludes it; KML and GeoJSON preserve it.':'Lubang dibuat dan ikut tersimpan dalam ekspor.',
 'Uniform-width estimate · no mapped edges yet':'Lebar masih berupa perkiraan; tepi bisa disesuaikan.', 'Custom road surface linked':'Tepi jalan bisa lo ubah mengikuti tempatnya.',
 'Tap an object to inspect · drag to pan · pinch to zoom':'Ketuk objek untuk membuka · geser peta · cubit untuk zoom',
 'Drag corners · tap midpoints · double-tap a corner to remove':'Geser titik · ketuk titik kecil untuk menambah · ketuk dua kali untuk menghapus',
 'Elevation is relative to your project datum. Terrain is flat unless recorded through object elevations.':'Tanah proyek saat ini datar. Contoh: teras setinggi 3 m dimulai 3 m di atas tanah.',
 'A bus stop, entrance, or note on your map.':'Letakkan halte, pintu masuk, atau titik catatan.',
 'Drag a corner to move it. Tap a faint midpoint to insert another corner.':'Geser titik untuk mengubah bentuk. Ketuk titik kecil di antaranya untuk menambah.',
 'Tap the area corners. Drag them to refine the shape.':'Ketuk sudut bidangnya, lalu geser titik untuk merapikan.',
 'Drag corners directly. Tap a midpoint to insert a corner. Outside the boundary is shaded.':'Geser titik batas. Ketuk titik kecil di antaranya untuk menambah. Wilayah luar diredupkan.',
 'Tap corners inside the polygon. Drag corners to refine. The hole is exported as an inner boundary.':'Gambar bagian dalam yang ingin dilubangi. Lubangnya ikut tersimpan saat diekspor.'
};
function simplify011(root=$('panel')){
 if(!root)return;const visit=n=>{if(n.nodeType===3){const trim=n.textContent.trim(),replacement=words011[trim]??names011[trim];if(replacement)n.textContent=n.textContent.replace(trim,replacement)}else if(n.nodeName!=='TEXTAREA')for(const c of [...n.childNodes])visit(c)};visit(root);
 for(const e of root.querySelectorAll('select#objectCategory option'))e.textContent=names011[e.value]||e.value;
}
const toast011Base=toast;toast=t=>toast011Base(words011[t]||t);
function isRoad011(f){return f.properties.category==='Road'&&f.geometry.type==='LineString'}
function roadGroup011(f){return project.features.filter(r=>isRoad011(r)&&(r===f||(f.properties.roadGroupId&&r.properties.roadGroupId===f.properties.roadGroupId)))}
function ensureSurface011(road){
 if(!isRoad011(road))return null;const p=road.properties,existing=linkedSurface(road);if(existing)return existing;
 let geometry;try{geometry=G.safeRoadSurface(road);if(selfIntersects(geometry.coordinates[0].slice(0,-1)))return null}catch{return null}
 const surface=makeFeature(geometry,'Road',p.name||'Jalan');Object.assign(surface.properties,{networkIds:[p.id],generatedFromPath:true,manuallyShaped:false,surfaceRole:'road',level:G.grade(road).split(':')[0],baseM:p.baseM,structure:G.grade(road).split(':')[1],roadGroupId:p.roadGroupId,complexId:p.complexId,complexName:p.complexName});p.surfaceId=surface.properties.id;project.features.push(surface);return surface;
}
function refreshGeneratedSurfaces011(){
 if(!project)return;for(const road of project.features.filter(isRoad011)){const s=linkedSurface(road);if(!s||s.properties.manuallyShaped||s.properties.networkIds?.length>1)continue;try{s.geometry=G.safeRoadSurface(road);s.properties.level=G.grade(road).split(':')[0];s.properties.baseM=road.properties.baseM;s.properties.structure=G.grade(road).split(':')[1]}catch{}}
 roadCache011=null;
}
joinRoad=function(f,force=false){
 if(!isRoad011(f)||f.properties.disconnect||(!force&&project.autoConnect===false))return;
 const others=projectRoads(f).filter(x=>G.compatible(f,x)),cs=f.geometry.coordinates;
 for(const i of (f.properties.accessTo?[cs.length-1]:[0,cs.length-1])){let best=null;for(const r of others){const q=G.nearest(cs[i],r.geometry.coordinates);if(q&&q.distance<=Math.min(5,Math.max(.6,mpp()*10))&&(!best||q.distance<best.q.distance))best={r,q}}if(best)cs[i]=insertJunction(best.r,best.q.q)}
 for(const other of others){const hits=[];for(let i=0;i<cs.length-1;i++)for(let j=0;j<other.geometry.coordinates.length-1;j++){const t=segmentIntersection(cs[i],cs[i+1],other.geometry.coordinates[j],other.geometry.coordinates[j+1]);if(t!==null)hits.push([cs[i][0]+(cs[i+1][0]-cs[i][0])*t,cs[i][1]+(cs[i+1][1]-cs[i][1])*t])}for(const c of hits)insertJunction(f,insertJunction(other,c))}
 refreshGeneratedSurfaces011();
};
const moveShared011Base=moveSharedJunction;
moveSharedJunction=function(f,from,to){for(const other of projectRoads(f).filter(x=>G.compatible(f,x)))for(let i=0;i<other.geometry.coordinates.length;i++)if(equalCoord(other.geometry.coordinates[i],from))other.geometry.coordinates[i]=clone(to);refreshGeneratedSurfaces011()};
function footprintRows011(){
 if(!project)return [];const roads=project.features.filter(isRoad011),surfaces=project.features.filter(f=>f.properties.category==='Road'&&['Polygon','MultiPolygon'].includes(f.geometry.type)),out=surfaces.filter(featureVisible).map(f=>({feature:f,geometry:f.geometry,grade:G.grade(f)}));
 for(const road of roads.filter(featureVisible))if(!linkedSurface(road))try{out.push({feature:road,geometry:G.safeRoadSurface(road),grade:G.grade(road)})}catch{}
 return out;
}
function roadUnions011(){
 const groups=new Map();for(const row of footprintRows011()){const base=row.feature.properties.baseM,key=row.grade+':'+(base??'auto');if(!groups.has(key))groups.set(key,{grade:row.grade,baseM:base!==undefined&&base!==null?Number(base):Number(row.grade.split(':')[0])*3.3,parts:[]});groups.get(key).parts.push(row.geometry.coordinates)}
 const result=[];for(const {grade,baseM,parts} of groups.values())try{result.push({grade,baseM,geometry:{type:'MultiPolygon',coordinates:polygonClipping.union(...parts)}})}catch{for(const coordinates of parts)result.push({grade,baseM,geometry:{type:'Polygon',coordinates}})}return result;
}
const draw011Base=drawProjectFeatures;
drawProjectFeatures=function(){
 if(!project)return;if(mode!=='map'){draw011Base();return}
 const all=orderedFeatures(),roads=all.filter(isRoad011),other=all.filter(f=>f.properties.category!=='Road'||!['Polygon','MultiPolygon','LineString'].includes(f.geometry.type));
 const ground=f=>['Parking','Green space','Water','Shared space','Pedestrian area','Terrace'].includes(f.properties.category);
 for(const f of other.filter(ground))bindProjectLayer(drawFeature(f,features),f);
 for(const r of roads){const p=roadSettings(r);for(const [key,sign] of [['sidewalkLeft',1],['sidewalkRight',-1]])if(p[key]>0){const line=offsetLine(r.geometry.coordinates,sign*(p.width/2+p[key]/2));try{const g=G.safeRoadSurface({geometry:{type:'LineString',coordinates:line},properties:{width:p[key]}});L.geoJSON(g,{interactive:false,style:{color:'#c4c0b0',weight:.5,fillColor:'#d4d1c2',fillOpacity:1}}).addTo(features)}catch{}}}
 for(const row of roadUnions011())L.geoJSON(row.geometry,{interactive:false,style:{color:MAIN_PALETTE.edge,weight:1.1,fillColor:MAIN_PALETTE.road,fillOpacity:1}}).addTo(features);
 for(const row of footprintRows011()){const l=L.geoJSON(row.geometry,{style:{opacity:0,fillOpacity:0,weight:0}}).addTo(features);bindProjectLayer(l,row.feature)}
 if(map.getZoom()>=17)for(const r of roads)drawRoadDetails(r);
 for(const f of other.filter(f=>!ground(f)))bindProjectLayer(drawFeature(f,features),f);
};
// Choose the actual side by the pointer position. No left/right menu.
function snapRows011(edge){
 const key=[edge,project?.id,project?.updated,project?.features.length,sourceGeneration,osmFeatures.length,holdActive?Date.now():0].join(':');
 if(roadCache011?.key===key)return roadCache011.rows;const rows=[],used=new Set();
 for(const f of [...(project?.features||[]),...osmFeatures]){
  if(!isRoad011(f)||used.has(f.properties.osmId||f.properties.id))continue;used.add(f.properties.osmId||f.properties.id);
  if(edge){const surface=linkedSurface(f);try{const geometry=surface?.geometry||G.safeRoadSurface(f);for(const [i,part] of G.polygonGroups(geometry).entries())rows.push({id:(f.properties.osmId||f.properties.id)+':'+i,line:part[0],closed:true,feature:f,estimate:!surface||!!surface.properties.generatedFromPath&&!surface.properties.manuallyShaped})}catch{}}
  else rows.push({id:f.properties.osmId||f.properties.id,line:f.geometry.coordinates,closed:false,feature:f});
 }
 for(const f of project?.features||[])if(edge&&f.properties.category==='Road'&&['Polygon','MultiPolygon'].includes(f.geometry.type)&&!f.properties.generatedFromPath)for(const [i,part] of G.polygonGroups(f.geometry).entries())rows.unshift({id:f.properties.id+':'+i,line:part[0],closed:true,feature:f,estimate:false});
 let combined=rows;
 if(edge){
  const groups=new Map();for(const row of rows){const grade=G.grade(row.feature);if(!groups.has(grade))groups.set(grade,[]);groups.get(grade).push([row.line])}
  combined=[];for(const [grade,parts] of groups)try{const union=polygonClipping.union(...parts);for(const [i,part] of union.entries())for(const [j,line] of part.entries())combined.push({id:'edge:'+grade+':'+i+':'+j,line,closed:true,estimate:rows.some(r=>G.grade(r.feature)===grade&&r.estimate)})}catch{combined.push(...rows.filter(r=>G.grade(r.feature)===grade))}
 }else{
  combined=[];const pending=rows.slice();while(pending.length){const row=pending.shift(),name=row.feature.properties.name;let line=row.line.slice(),changed=true,ids=[row.id];while(name&&changed){changed=false;for(const side of ['start','end']){const at=side==='start'?line[0]:line.at(-1),matches=pending.filter(r=>r.feature.properties.name===name&&G.compatible(row.feature,r.feature)&&[r.line[0],r.line.at(-1)].some(p=>G.metricDistance(at,p)<.15));if(matches.length!==1)continue;const next=matches[0];pending.splice(pending.indexOf(next),1);const cs=next.line.slice();if(side==='end'){if(G.metricDistance(at,cs.at(-1))<.15)cs.reverse();line.push(...cs.slice(1))}else{if(G.metricDistance(at,cs[0])<.15)cs.reverse();line.unshift(...cs.slice(0,-1))}ids.push(next.id);changed=true}}combined.push({...row,id:ids.sort().join('|'),line})}
 }
 roadCache011={key,rows:combined};return combined;
}
function snapHit011(c,edge=tool!=='path'){
 if(!snapRoads||map.getZoom()<17)return null;let best=null;for(const row of snapRows011(edge)){const q=G.nearest(coords(c),row.line);if(q&&q.distance<=Math.min(12,16*mpp())&&(!best||q.distance<best.distance))best={...row,...q}}return best;
}
snapToRoad=function(c){const q=snapHit011(c,tool!=='path');return q?ll(q.q):c};
function appendDraft011(c){
 const edge=tool!=='path',hit=snapHit011(c,edge),previous=draft.length?snapHit011(draft.at(-1),edge):null;draftHistory.push(draft.map(coords));
 let points=hit?[hit.q]:[coords(c)];if(hit&&previous&&hit.id===previous.id&&map.distance(draft.at(-1),ll(previous.q))<.3){points=G.lineSection(hit.line,previous,hit,hit.closed).slice(1)}
 if(!points.length&&hit)points=[hit.q];for(const q of points)if(!draft.length||map.distance(draft.at(-1),ll(q))>.02)draft.push(ll(q));drawDraft();
 if(hit)$('hint').textContent=edge?'Tepi jalan diikuti'+(hit.estimate?' · tepi perkiraan, cocokkan dengan citra':''):'Lengkungan jalan diikuti';
}
const click011Base=mapClick;
mapClick=function(c,source){if(!project||holdActive)return;if(!operation&&['path','polygon','envelope','envelopeAdd','envelopeSubtract'].includes(tool)){
 if(mode==='map'&&!stage&&!['envelopeAdd','envelopeSubtract'].includes(tool)&&project.envelope&&!inEnvelope(coords(c),project.envelope.geometry.coordinates))return toast('Di luar batas proyek. Perluas wilayah lewat pengaturan.');appendDraft011(c);return}return click011Base(c,source)};
map.on('mousemove',e=>{snapPreview011.clearLayers();if(!project||!['path','polygon','envelope','envelopeAdd','envelopeSubtract'].includes(tool))return;const hit=snapHit011(e.latlng);if(hit)L.circleMarker(ll(hit.q),{interactive:false,radius:5,color:'#6f9847',weight:2,fillColor:'#fff',fillOpacity:.9}).addTo(snapPreview011)});
function drawingHelp011(){
 simplify011();if(!project)return;
 if(['path','polygon','envelope','envelopeAdd','envelopeSubtract'].includes(tool)){$('hint').textContent=tool==='path'?'Ketuk untuk mengikuti jalur jalan · perbesar untuk lebih teliti':'Perbesar, lalu ketuk dekat tepi jalan · lengkungannya ikut';
  if(!$('snapRoads')){const label=document.createElement('label');label.className='snapToggle';label.innerHTML='<input id="snapRoads" type="checkbox" '+(snapRoads?'checked':'')+'> Ikuti jalan di dekat sentuhan';$('panel').insertBefore(label,$('panel').children[1]||null)}$('snapRoads').onchange=e=>{snapRoads=e.target.checked};
 }
}
const tool011Base=setTool;
setTool=function(next){selectedComplex011=null;snapPreview011.clearLayers();tool011Base(next);drawingHelp011()};
const envelope011Base=beginEnvelope;
beginEnvelope=function(kind){envelope011Base(kind);followRoad=false;const b=$('followRoad');if(b)b.remove();$('roadFollowSettings')?.remove();snapRoads=true;$('panel').querySelector('.muted').textContent='Perbesar dan ketuk dekat tepi jalan untuk mengikuti lengkungannya. Geser titik untuk merapikan. Urungkan selalu tersedia.';drawingHelp011();loadEnvelopeRoadSources()};
const envOp011Base=beginEnvelopeOperation;beginEnvelopeOperation=function(kind){envOp011Base(kind);drawingHelp011()};
const hole011Base=beginHole;beginHole=function(id){hole011Base(id);simplify011()};
const undo011Base=undoEdit;undoEdit=function(){snapPreview011.clearLayers();roadCache011=null;undo011Base();drawingHelp011()};
$('undo').onclick=undoEdit;

function addRoadSources011(sources){
 checkpoint();let target=null;const groupId=sources.map(s=>project.features.find(f=>isRoad011(f)&&f.properties.osmId===s.properties.osmId)?.properties.roadGroupId).find(Boolean)||crypto.randomUUID();
 for(const source of sources){let road=project.features.find(f=>isRoad011(f)&&f.properties.osmId===source.properties.osmId);if(!road){road=normalizeFeature({type:'Feature',geometry:clone(source.geometry),properties:{...clone(source.properties),id:crypto.randomUUID(),observationBasis:'unverified'}});project.features.push(road)}road.properties.roadGroupId=groupId;road.properties.widthEstimated=!Number.isFinite(parseFloat(road.properties.tags?.width));target=target||road}
 for(const road of roadGroup011(target)){roadSettings(road);joinRoad(road);ensureSurface011(road)}refreshGeneratedSurfaces011();tool=null;sourceSelected=null;commitChange();setMode('map');inspect(target.properties.id);toast(sources.length+' bagian jalan masuk sebagai satu rangkaian.');
}
const source011Base=inspectSource;
inspectSource=function(f){
 source011Base(f);simplify011();if(!isRoad011(f)){const b=$('adoptSource');if(b)b.textContent=b.textContent.includes('Open')?'Buka objek proyek':'Tambahkan ke Main';return}
 const candidates=G.sourceChain(f,osmFeatures.filter(r=>isRoad011(r)&&(!project.envelope||featureTouches(r,project.envelope.geometry.coordinates))));
 const old=$('adoptSource');old.textContent=candidates.length>1?'Ambil rangkaian · '+candidates.length+' bagian':'Tambahkan jalan';old.onclick=()=>addRoadSources011(candidates);
 if(candidates.length>1){const b=document.createElement('button');b.textContent='Bagian ini saja';b.className='compact wide';b.onclick=()=>addRoadSources011([f]);old.parentElement.after(b)}
 const notes=$('panel').querySelector('p');if(notes)notes.textContent='Sambungan OSM dipertahankan. Permukaan jalan langsung dibuat; tepinya bisa lo sesuaikan.';
};
const sourcePick011Base=beginSourcePick;beginSourcePick=function(kind){sourcePick011Base(kind);simplify011();$('sourceSearch').placeholder='Cari nama atau jenis';$('panel').querySelector('p').textContent='Ketuk objek OSM atau cari di daftar ini.';const badge=$('panel').querySelector('.sourceBadge');if(badge)badge.textContent='Bahan peta: OpenStreetMap';const list=()=>{const q=$('sourceSearch').value.toLowerCase(),rows=osmFeatures.filter(f=>sourcePickMatches(f,kind)&&!project.hiddenOsmIds?.includes(f.properties.osmId)&&((f.properties.name||'')+' '+f.properties.category+' '+(names011[f.properties.category]||'')+' '+(f.properties.tags?.ref||'')).toLowerCase().includes(q));$('sourcePickList').replaceChildren();for(const f of rows.slice(0,100)){const b=document.createElement('button');b.className='sourcePickItem';const category=names011[f.properties.category]||f.properties.category;b.textContent=f.properties.name?f.properties.name+' · '+category:category;b.onclick=()=>inspectSource(f);$('sourcePickList').append(b)}if(!rows.length)$('sourcePickList').textContent='Belum ada objek yang cocok. Muat ulang data OSM atau gambar sendiri.'};$('sourceSearch').oninput=list;list()};beginRoadPick=()=>beginSourcePick('pickroad');

function complexes011(){const rows=new Map();for(const f of project.features)if(f.properties.complexId)rows.set(f.properties.complexId,f.properties.complexName||'Kompleks');return [...rows]}
function assignComplex011(ids,groupId,name){checkpoint();for(const f of project.features.filter(f=>ids.includes(f.properties.id))){if(groupId){f.properties.complexId=groupId;f.properties.complexName=name}else{delete f.properties.complexId;delete f.properties.complexName}if(isRoad011(f)){const s=linkedSurface(f);if(s){if(groupId)Object.assign(s.properties,{complexId:groupId,complexName:name});else{delete s.properties.complexId;delete s.properties.complexName}}}}commitChange()}
function groupDialog011(ids){modal('<div class="eyebrow">KELOMPOK TEMPAT</div><h2>Bagian dari tempat apa?</h2><p>Gedung, parkiran, pelataran, dan tangga tetap bisa diubah satu per satu.</p>'+selectField('Pilih kompleks','complexChoice','',[['','Buat kompleks baru'],...complexes011()])+field('Nama kompleks baru','newComplexName','')+'<button id="saveComplex" class="primary">Kelompokkan '+ids.length+' objek</button>');$('saveComplex').onclick=()=>{let id=$('complexChoice').value,name=complexes011().find(r=>r[0]===id)?.[1];if(!id){name=$('newComplexName').value.trim();if(!name)return toast('Isi nama kompleks.');id=crypto.randomUUID()}assignComplex011(ids,id,name);closeModal();if(ids.length===1)inspect(ids[0]);else openObjects011()}}
function focusComplex011(id){const rows=project.features.filter(f=>f.properties.complexId===id);if(!rows.length)return;closeModal();setTool(null);selectedComplex011=id;const b=L.geoJSON({type:'FeatureCollection',features:rows}).getBounds();if(b.isValid())map.fitBounds(b,{paddingTopLeft:[25,150],paddingBottomRight:[25,200],maxZoom:19});$('panel').classList.remove('hidden');$('panel').innerHTML=panelHead(rows[0].properties.complexName||'Kompleks')+'<p class="muted">'+rows.filter(f=>!f.properties.generatedFromPath).length+' bagian · pilih untuk mengubah satu bagian</p><div id="complexMembers"></div><button id="renameComplex" class="compact">Ganti nama kompleks</button>';
 for(const f of rows.filter(f=>!f.properties.generatedFromPath)){const b=document.createElement('button');b.className='sourcePickItem';b.textContent=f.properties.name||names011[f.properties.category]||f.properties.category;b.onclick=()=>inspect(f.properties.id);$('complexMembers').append(b)}$('panelClose').onclick=()=>setTool(null);$('renameComplex').onclick=()=>{const name=prompt('Nama kompleks:',rows[0].properties.complexName);if(name?.trim()){assignComplex011(rows.map(f=>f.properties.id),id,name.trim());focusComplex011(id)}};render();window.SpatioScene?.focus(rows[0]);
}
function openObjects011(){
 const checked=new Set();modal('<div class="eyebrow">ISI PROYEK</div><h2>Objek dan kompleks</h2><div class="complexChips" id="complexChips"></div><input id="objectSearch" placeholder="Cari nama atau jenis"><div class="actions"><button id="selectShown">Pilih hasil pencarian</button><button id="groupSelected">Kelompokkan</button></div><div id="objectList"></div>');
 for(const [id,name] of complexes011()){const b=document.createElement('button');b.textContent=name;b.onclick=()=>focusComplex011(id);$('complexChips').append(b)}
 const rows=()=>project.features.filter(f=>!f.properties.generatedFromPath&&((f.properties.name||'')+' '+(names011[f.properties.category]||f.properties.category)+' '+(f.properties.complexName||'')).toLowerCase().includes($('objectSearch').value.toLowerCase()));
 const list=()=>{$('objectList').replaceChildren();for(const f of rows()){const row=document.createElement('div');row.className='objectRow';const check=document.createElement('input');check.type='checkbox';check.checked=checked.has(f.properties.id);check.setAttribute('aria-label','Pilih '+(f.properties.name||f.properties.category));check.onchange=()=>{check.checked?checked.add(f.properties.id):checked.delete(f.properties.id)};const name=document.createElement('button');name.textContent=f.properties.name||names011[f.properties.category]||f.properties.category;name.onclick=()=>focusObject(f.properties.id);const show=document.createElement('button');show.textContent=featureVisible(f)?'Sembunyi':'Tampilkan';show.onclick=()=>{checkpoint();const ids=[f.properties.id,...(linkedSurface(f)?[linkedSurface(f).properties.id]:[])];project.hiddenFeatureIds=featureVisible(f)?[...new Set([...(project.hiddenFeatureIds||[]),...ids])]:(project.hiddenFeatureIds||[]).filter(x=>!ids.includes(x));commitChange();list()};const lock=document.createElement('button');lock.textContent=featureLocked(f)?'Buka kunci':'Kunci';lock.onclick=()=>{checkpoint();const ids=[f.properties.id,...(linkedSurface(f)?[linkedSurface(f).properties.id]:[])];project.lockedFeatureIds=featureLocked(f)?(project.lockedFeatureIds||[]).filter(x=>!ids.includes(x)):[...new Set([...(project.lockedFeatureIds||[]),...ids])];commitChange();list()};row.append(check,name,show,lock);$('objectList').append(row)}};
 $('objectSearch').oninput=list;$('selectShown').onclick=()=>{for(const f of rows())checked.add(f.properties.id);list()};$('groupSelected').onclick=()=>checked.size?groupDialog011([...checked]):toast('Centang objek yang ingin dikelompokkan.');list();
}
$('objectsButton').onclick=openObjects011;
function setRoadValue011(f,key,value){
 checkpoint();const rows=$('applyRoadGroup')?.checked?roadGroup011(f):[f];for(const r of rows){r.properties[key]=value;if(key==='structure')r.properties.level=value==='bridge'?1:value==='tunnel'?-1:0;if(key==='width'){delete r.properties.widthProfile;r.properties.widthEstimated=true}if(['level','structure','disconnect'].includes(key)){const s=linkedSurface(r);if(s){s.properties.level=r.properties.level??r.properties.tags?.layer??0;s.properties.structure=G.grade(r).split(':')[1]}}if(!r.properties.disconnect)joinRoad(r);ensureSurface011(r)}refreshGeneratedSurfaces011();commitChange();inspect(f.properties.id);
}
const inspect011Base=inspect;
inspect=function(id){
 let f=projectFeature(id);if(!f)return;selectedComplex011=null;
 if(f.properties.category==='Road'&&f.geometry.type==='Polygon'&&f.properties.networkIds?.length&&!edgeFocus011&&!shapeEditing){const path=projectFeature(f.properties.networkIds[0]);if(path){id=path.properties.id;f=path}}
 if(isRoad011(f))ensureSurface011(f);inspect011Base(id);const meta=$('panel').querySelector('.objectMeta');if(meta)meta.textContent=(names011[f.properties.category]||f.properties.category)+' · '+(f.geometry.type==='LineString'?Math.round(length(f))+' m':f.geometry.type==='Polygon'?Math.round(netArea(f.geometry)).toLocaleString()+' m²':featureMeasure(f));const p=f.properties;const poly=f.geometry.type==='Polygon',road=isRoad011(f);simplify011();
 if($('saveRawTags')){const area=$('rawObjectTags'),label=area?.parentElement,button=$('saveRawTags');if(label){const details=document.createElement('details');details.innerHTML='<summary>Keterangan asli OSM</summary>';label.before(details);details.append(label,button)}}
 const more=[...$('panel').querySelectorAll('details')].find(d=>d.querySelector('summary')?.textContent==='Lainnya');
 if(road){
  $('editObjectShape').textContent=shapeEditing?'Selesai mengubah jalur':'Ubah tepi jalan';$('editObjectShape').onclick=()=>{if(shapeEditing){shapeEditing=false;inspect(id);return}const surface=ensureSurface011(f);if(!surface)return toast('Tikungan ini perlu digambar sebagai bidang jalan.');edgeFocus011=true;try{inspect(surface.properties.id);enterShapeEdit()}finally{edgeFocus011=false}};
  $('surfaceButton')?.remove();const pathButton=$('editPath');if(pathButton){pathButton.textContent='Ubah jalur di tengah jalan';more?.prepend(pathButton)}
  $('joinNetwork').textContent='Sambungkan jalan sekarang';$('joinNetwork').onclick=()=>{checkpoint();joinRoad(f,true);commitChange();inspect(id)};
  $('widthStations')?.remove();$('rebuildSurface')?.remove();
  const status=$('panel').querySelector('.surfaceStatus');status.textContent=linkedSurface(f)?.properties.manuallyShaped?'Tepi sudah disesuaikan sendiri. Mengubah lebar tidak menimpa bentuknya.':p.widthEstimated||!p.tags?.width?'Lebar perkiraan · sesuaikan dengan lokasi':'Lebar dari OSM · bisa lo ubah';
  const settings=$('width').closest('details');if(roadGroup011(f).length>1){const label=document.createElement('label');label.className='snapToggle';label.innerHTML='<input id="applyRoadGroup" type="checkbox" checked> Terapkan ke '+roadGroup011(f).length+' bagian jalan ini';settings.insertBefore(label,settings.children[1]||null)}
  for(const key of ['width','lanes','sidewalkLeft','sidewalkRight'])$(key).onchange=e=>{let n=Number(e.target.value);if(!Number.isFinite(n)||n<(key.startsWith('sidewalk')?0:1)||n>(key==='lanes'?12:key==='width'?60:15))return toast('Isi angka dalam rentang yang tersedia.');if(key==='lanes')n=Math.round(n);setRoadValue011(f,key,n)};
  for(const key of ['direction','roadUse'])$(key).onchange=e=>setRoadValue011(f,key,e.target.value);
  const level=$('objectLevel').parentElement;level.remove();const structureLabel=document.createElement('div');structureLabel.className='fields';structureLabel.innerHTML=selectField('Posisi jalan','roadStructure',p.structure||G.grade(f).split(':')[1],[['ground','Di permukaan tanah'],['bridge','Jalan layang / jembatan'],['tunnel','Terowongan / underpass']]);settings.append(structureLabel);structureLabel.append(level);$('roadStructure').onchange=e=>setRoadValue011(f,'structure',e.target.value);$('objectLevel').type='number';$('objectLevel').min='-10';$('objectLevel').max='50';$('objectLevel').onchange=e=>{const n=Number(e.target.value);if(Number.isFinite(n)&&n>=-10&&n<=50)setRoadValue011(f,'level',n);else toast('Isi tingkat jalan antara -10 dan 50.')};
  const check=document.createElement('label');check.className='snapToggle';check.innerHTML='<input id="disconnectRoad" type="checkbox" '+(p.disconnect?'checked':'')+'> Pisahkan dari sambungan otomatis';settings.append(check);$('disconnectRoad').onchange=e=>setRoadValue011(f,'disconnect',e.target.checked);
  const instruction=settings.querySelector('.span2.muted');if(instruction)instruction.textContent='Lebar mengatur permukaan awal. Marka dibuat dari pengaturan lajur. Kiri/kanan trotoar mengikuti arah jalur.';
 }
 if(poly&&p.category==='Road'){$('linkMovement').textContent='Hubungkan dengan jalur jalan';const back=projectFeature(p.networkIds?.[0]);if(back){const b=document.createElement('button');b.className='wide compact';b.textContent='Kembali ke pengaturan jalan';b.onclick=()=>{shapeEditing=false;inspect(back.properties.id)};$('panel').append(b)}}
 const group=document.createElement('div');group.className='complexAssignment';group.innerHTML=selectField('Bagian dari','objectComplex',p.complexId||'',[['','Belum dikelompokkan'],...complexes011()])+ '<div class="actions"><button id="newComplex">Kelompokkan…</button>'+(p.complexId?'<button id="viewComplex">Lihat kompleks</button>':'')+'</div>';
 $('panel').querySelector('.fields').after(group);$('objectComplex').onchange=e=>{const id=e.target.value;assignComplex011([p.id],id,complexes011().find(r=>r[0]===id)?.[1]);inspect(p.id)};$('newComplex').onclick=()=>groupDialog011([p.id]);if($('viewComplex'))$('viewComplex').onclick=()=>focusComplex011(p.complexId);
 if(poly&&['Parking','Shared space','Pedestrian area','Terrace'].includes(p.category)){const b=document.createElement('button');b.id='connectArea';b.className='wide compact';b.textContent='Buat jalan masuk ke area ini';b.onclick=()=>beginAccess(f);$('panel').append(b)}
 if($('objectCategory')){const old=$('objectCategory').onchange;$('objectCategory').onchange=e=>{old(e);if(isRoad011(f)){checkpoint();joinRoad(f);ensureSurface011(f);refreshGeneratedSurfaces011();commitChange();inspect(id)}}}
 if($('objectFrom'))$('objectFrom').type='number';if($('objectTo'))$('objectTo').type='number';
 if($('objectBase'))$('objectBase').step='.1';
 const technical=[...$('panel').children].filter(e=>e.tagName==='DETAILS'&&['Permukaan, akses, dan ketinggian','Lainnya','Catatan'].includes(e.querySelector('summary')?.textContent));
 if(technical.length){const advanced=document.createElement('details');advanced.className='advanced011';advanced.innerHTML='<summary>Advanced</summary>';$('panel').querySelector('.complexAssignment').after(advanced);for(const detail of technical)advanced.append(detail)}
 if(featureLocked(f)){for(const e of group.querySelectorAll('button,input,select'))e.disabled=true;if($('connectArea'))$('connectArea').disabled=true;if($('disconnectRoad'))$('disconnectRoad').disabled=true;if($('roadStructure'))$('roadStructure').disabled=true;}
};
// Shared APIs hold closures, so update them to the current inspector.
window.SpatioWorkspace.inspect=inspect;window.SpatioWorkspace.select=id=>inspect(id);
window.SpatioWorkspace.roadSurfaces=roadUnions011;
const render011Base=render;
render=function(){render011Base();document.body.classList.toggle('googleDrawing',!!(stage||tool||shapeEditing));$('hint').classList.toggle('hidden',!stage&&!tool&&!shapeEditing);if(project&&selectedComplex011)for(const f of project.features.filter(f=>f.properties.complexId===selectedComplex011&&featureVisible(f)))L.geoJSON(f,{interactive:false,style:{color:'#b39543',weight:2,fillOpacity:0},pointToLayer:(_,c)=>L.circleMarker(c,{radius:8,color:'#b39543',fillOpacity:0})}).addTo(selectionLayer);if(!tool)snapPreview011.clearLayers();simplify011();};
const open011Base=openProject;openProject=function(id){
 open011Base(id);roadCache011=null;if(!project||project.mappingVersion===11)return;
 const roads=project.features.filter(isRoad011);for(const r of roads){if(!r.properties.roadGroupId){const group=G.sourceChain(r,roads),groupId=group.map(x=>x.properties.roadGroupId).find(Boolean)||crypto.randomUUID();for(const x of group)x.properties.roadGroupId=groupId}ensureSurface011(r)}
 project.mappingVersion=11;scheduleSave();render();
};
const remap011Base=remapFeatureIds;remapFeatureIds=function(fs){const groups=new Map();for(const f of fs)for(const key of ['complexId','roadGroupId'])if(f.properties[key]&&!groups.has(f.properties[key]))groups.set(f.properties[key],crypto.randomUUID());remap011Base(fs);for(const f of fs)for(const key of ['complexId','roadGroupId'])if(groups.has(f.properties[key]))f.properties[key]=groups.get(f.properties[key]);return fs};

$('options').onclick=()=>{
 if(stage)return toast('Selesaikan batas proyek dulu.');modal('<div class="eyebrow">PENGATURAN PROYEK · 0.11</div><h2>'+esc(project.name)+'</h2><button id="saveProject" class="primary">Simpan</button><details open><summary>Simpan dan berkas</summary><div class="optionGrid"><button id="rename">Ganti nama</button><button id="import">Masukkan berkas peta</button><button id="exportKml">Unduh untuk Google Earth</button><button id="exportJson">Unduh GeoJSON</button></div><p>Proyek tersimpan otomatis di browser ini. Unduh berkas untuk cadangan atau memindahkannya.</p></details><details><summary>Batas proyek</summary><p>Wilayah tempat lo memetakan secara rinci.</p><div class="optionGrid"><button id="editEnvelope">Ubah batas</button><button id="addEnvelope">Perluas wilayah</button><button id="subtractEnvelope">Kurangi wilayah</button><button id="envelopeHole">Buat lubang dalam wilayah</button></div></details><details><summary>Data OSM dan jalan</summary><p>Data OSM menjadi bahan awal. Perubahan proyek lo tidak mengubah OSM publik.</p><button id="refreshSources">Muat ulang data OSM</button><button id="sourceBuildings">'+(project.hideOsmBuildings?'Tampilkan':'Sembunyikan')+' bangunan OSM</button><label class="snapToggle"><input type="checkbox" id="autoConnect" '+(project.autoConnect!==false?'checked':'')+'> Sambungkan jalan otomatis pada permukaan yang sama</label></details><button id="streetCentre">Street View di lokasi ini ↗</button><details><summary>Hapus dari proyek ini</summary><button id="removeBuildings" class="danger">Hapus semua bangunan proyek</button><button id="deleteProject" class="danger">Hapus proyek</button></details>');
 $('saveProject').onclick=()=>{saveView();if(persist())toast('Proyek dan posisi peta tersimpan di perangkat ini.')};$('rename').onclick=()=>{const name=prompt('Nama proyek:',project.name);if(name?.trim()){checkpoint();project.name=name.trim().slice(0,150);$('title').textContent=project.name;scheduleSave();closeModal()}};
 for(const [id,fn] of [['editEnvelope',()=>beginEnvelope('edit')],['addEnvelope',()=>beginEnvelopeOperation('add')],['subtractEnvelope',()=>beginEnvelopeOperation('subtract')],['envelopeHole',()=>beginHole('envelope')]])$(id).onclick=()=>{closeModal();fn()};
 $('refreshSources').onclick=()=>{closeModal();ensureProjectSources(project,true)};$('sourceBuildings').onclick=()=>{checkpoint();project.hideOsmBuildings=!project.hideOsmBuildings;if(!project.hideOsmBuildings)project.hiddenOsmIds=[];commitChange();closeModal()};$('autoConnect').onchange=e=>{checkpoint();project.autoConnect=e.target.checked;commitChange()};
 $('exportJson').onclick=()=>download(JSON.stringify(exportCollection(),null,2),'geojson','application/geo+json');$('exportKml').onclick=()=>download(toKML(exportCollection().features),'kml','application/vnd.google-earth.kml+xml');$('import').onclick=()=>{importIntent='existing';$('importFile').click()};$('streetCentre').onclick=()=>openStreet({geometry:{type:'Point',coordinates:coords(map.getCenter())}});
 $('removeBuildings').onclick=()=>{const count=project.features.filter(G.building).length;if(count&&confirm('Hapus '+count+' bangunan dari proyek ini? Bisa diurungkan.')){checkpoint();project.features=project.features.filter(f=>!G.building(f));commitChange();closeModal()}};
 $('deleteProject').onclick=()=>{if(confirm('Hapus proyek dari browser ini? Unduh cadangan jika masih diperlukan.')){db.projects=db.projects.filter(p=>p.id!==project.id);project=null;persist();library()}};
};
openReview=function(){const issues=reviewIssues(),text={access:'Periksa pintu masuk dan gedung tujuannya.',height:'Tinggi belum dicatat; tampilan 3D memakai perkiraan.',use:'Kegiatan dalam gedung belum dicatat.',surface:'Tepi jalan masih berupa perkiraan lebar.',network:'Ada ujung jalur yang belum tersambung. Bisa jadi memang jalan buntu.',link:'Periksa hubungan jalan, bidang, atau gedung ini.',geometry:'Batas bidang terbuka atau bersilang. Rapikan bentuknya.'};modal('<div class="eyebrow">CEK PETA · 0.11</div><h2>'+issues.length+' hal untuk diperiksa</h2><p>Catatan bantuan untuk mapping. Ini belum menilai kenyamanan atau menjalankan simulasi.</p><div id="reviewList"></div>');for(const issue of issues){const b=document.createElement('button');b.className='reviewItem';b.innerHTML='<b>'+esc(projectFeature(issue.id)?.properties.name||names011[projectFeature(issue.id)?.properties.category]||'Objek')+'</b><span>'+esc(text[issue.kind]||issue.message)+'</span>';b.onclick=()=>focusObject(issue.id);$('reviewList').append(b)}if(!issues.length)$('reviewList').textContent='Tidak ada masalah yang ditemukan oleh pemeriksaan ini.'};$('reviewButton').onclick=openReview;
$('objectsButton').textContent='Objek';$('reviewButton').textContent='Cek peta';for(const b of $('dock').querySelectorAll('button')){const s=b.querySelector('span');if(s)s.textContent=b.id==='undo'?'Urungkan':{point:'Titik',path:'Jalur',polygon:'Bidang'}[b.dataset.tool]||s.textContent}
const undoDock011=$('undo');$('dock').prepend(undoDock011);$('dock').children[4]?.remove();
$('viewSettings010')?.remove();$('referenceSource').classList.add('alwaysVisible011');
// Exclude generated helper surfaces from names and avoid stacked road labels.
const context011Base=renderMainContext;renderMainContext=function(){context011Base();const seen=new Set();mainLabels.eachLayer(layer=>{const html=layer.options.icon?.options.html||'';const text=html.replace(/<[^>]*>/g,'');if(/· surface/.test(text)||seen.has(text))mainLabels.removeLayer(layer);else seen.add(text)});};
const style011Base=style;style=function(f,source=false){if(f.properties.category==='Road'&&['Polygon','MultiPolygon'].includes(f.geometry.type)&&!source)return mode==='map'?{color:MAIN_PALETTE.edge,weight:1.1,fillColor:MAIN_PALETTE.road,fillOpacity:1}:{color:'#b19b50',weight:1.5,fillColor:'#ffffff',fillOpacity:.12};return style011Base(f,source)};
window.Spatio011={onRoadShapeChange:refreshGeneratedSurfaces011,snapHit:snapHit011,sourceChain:G.sourceChain,roadSurfaces:roadUnions011,assignComplex:assignComplex011,focusComplex:focusComplex011,ensureSurface:ensureSurface011};

const newProject011Base=$('newProject').onclick;$('newProject').onclick=()=>{newProject011Base();$('modal').querySelector('.eyebrow').textContent='PROYEK BARU · 1 / 2';$('modal').querySelector('h2').textContent='Beri nama tempatnya.';$('modal').querySelector('p').textContent='Selanjutnya, gambar batas wilayah yang ingin lo petakan.';$('newName').placeholder='Nama tempat atau proyek';$('chooseArea').textContent='Tentukan wilayah →';const labels=$('modal').querySelectorAll('label');if(labels[0])labels[0].firstChild.textContent='Nama proyek';if(labels[1])labels[1].firstChild.textContent='Mulai dari lokasi';};

const libraryRender011Base=renderLibrary;renderLibrary=function(){libraryRender011Base();for(const card of $('projectList').querySelectorAll('[data-project]')){const p=db.projects.find(p=>p.id===card.dataset.project);if(!p)continue;const caption=card.querySelector('div span');if(caption)caption.textContent=p.features.filter(f=>!f.properties.generatedFromPath).length+' objek · '+(p.envelope?'Batas siap':'Batas belum ditentukan')};const empty=$('projectList').querySelector('.empty');if(empty)empty.textContent='Mulai dengan New Project atau masukkan berkas peta.'};renderLibrary();

// OSM's read API supplies a second path for small envelopes when Overpass is busy.
function osmXmlElements(text){
 const xml=new DOMParser().parseFromString(text,'application/xml');
 if(xml.querySelector('parsererror')||xml.documentElement.localName!=='osm')throw Error('Invalid OSM response');
 const tags=n=>Object.fromEntries(Array.from(n.children).filter(x=>x.localName==='tag').map(x=>[x.getAttribute('k'),x.getAttribute('v')]));
 const rows=[],nodes=new Map(),ways=new Map();
 for(const n of xml.querySelectorAll('osm > node')){const e={type:'node',id:+n.getAttribute('id'),lat:+n.getAttribute('lat'),lon:+n.getAttribute('lon'),tags:tags(n)};nodes.set(String(e.id),e);rows.push(e)}
 for(const n of xml.querySelectorAll('osm > way')){const refs=Array.from(n.children).filter(x=>x.localName==='nd').map(x=>x.getAttribute('ref'));if(!refs.every(r=>nodes.has(r)))continue;const e={type:'way',id:+n.getAttribute('id'),tags:tags(n),geometry:refs.map(r=>({lat:nodes.get(r).lat,lon:nodes.get(r).lon}))};ways.set(String(e.id),e);rows.push(e)}
 for(const n of xml.querySelectorAll('osm > relation')){
  const e={type:'relation',id:+n.getAttribute('id'),tags:tags(n),members:Array.from(n.children).filter(x=>x.localName==='member').map(x=>{const type=x.getAttribute('type'),ref=x.getAttribute('ref');return {type,ref:+ref,role:x.getAttribute('role'),geometry:type==='way'?ways.get(ref)?.geometry:undefined}})};
  if(['route','multipolygon'].includes(e.tags.type))rows.push(e);
 }return rows;
}
async function downloadOsmMap(bbox){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{const response=await fetch('https://api.openstreetmap.org/api/0.6/map?bbox='+bbox.join(','),{signal:controller.signal});if(!response.ok)throw Error('OSM area download unavailable');const text=await response.text();if(text.length>16000000)throw Error('Use a smaller envelope');return overpassFeatures({elements:osmXmlElements(text)})}finally{clearTimeout(timer)}
}

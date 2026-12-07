/* Geographic helpers shared by map editing and the 3D workspace. */
(function(root){
 const G=root.SpatioGeometry,copy=x=>JSON.parse(JSON.stringify(x));
 function grade(f){const p=f.properties||{},t=p.tags||{},structure=p.structure||(t.bridge&&t.bridge!=='no'?'bridge':t.tunnel&&t.tunnel!=='no'?'tunnel':'ground');return [String(p.level??t.layer??(structure==='bridge'?1:structure==='tunnel'?-1:0)),structure].join(':')}
 function compatible(a,b){return grade(a)===grade(b)&&!a.properties.disconnect&&!b.properties.disconnect}
 function nearest(c,line){const fr=G.frame(c),ps=line.map(fr.xy);let hit=null;for(let i=0;i<ps.length-1;i++){const a=ps[i],b=ps[i+1],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,-(a[0]*dx+a[1]*dy)/(dx*dx+dy*dy||1))),q=[a[0]+dx*t,a[1]+dy*t],distance=Math.hypot(...q);if(!hit||distance<hit.distance)hit={q:fr.geo(q),i,t,pos:i+t,distance}}return hit}
 function distance(a,b){return Math.hypot(...G.frame(a).xy(b))}
 function section(line,a,b,closed=false){
  if(a.pos>b.pos)return section(line,b,a,closed).reverse();
  let direct=[a.q,...line.slice(Math.floor(a.pos)+1,Math.floor(b.pos)+1),b.q];
  if(closed){const wrap=[a.q,...line.slice(0,Math.floor(a.pos)+1).reverse(),...line.slice(Math.floor(b.pos)+1,-1).reverse(),b.q],len=cs=>cs.slice(1).reduce((n,c,i)=>n+distance(c,cs[i]),0);if(len(wrap)<len(direct))direct=wrap}
  return direct.filter((p,i)=>!i||distance(p,direct[i-1])>.015).map(copy);
 }
 function chain(seed,roads){
  const name=(seed.properties.name||seed.properties.tags?.ref||'').trim(),result=[seed],seen=new Set([seed.properties.osmId||seed.properties.id]);if(!name)return result;
  for(let cursor=0;cursor<result.length&&result.length<100;cursor++){
   const current=result[cursor],ends=[current.geometry.coordinates[0],current.geometry.coordinates.at(-1)];
   for(const end of ends){const next=roads.filter(r=>!seen.has(r.properties.osmId||r.properties.id)&&r.geometry.type==='LineString'&&r.properties.category==='Road'&&compatible(current,r)&&(r.properties.name||r.properties.tags?.ref||'').trim()===name&&[r.geometry.coordinates[0],r.geometry.coordinates.at(-1)].some(p=>distance(end,p)<.15));
    if(next.length===1){result.push(next[0]);seen.add(next[0].properties.osmId||next[0].properties.id)}
   }
  }return result;
 }
 function safeRoadSurface(road){
  const simple=G.roadSurface(road);if(!root.selfIntersects?.(simple.coordinates[0].slice(0,-1)))return simple;
  // Tight bends and retraced survey points need a union of short strips,
  // rather than a self-crossing miter boundary. Every vertex gets a join.
  const cs=road.geometry.coordinates,widths=G.profile(road),fr=G.frame(cs[0]),ps=cs.map(fr.xy),pieces=[];
  for(let i=0;i<ps.length-1;i++){const a=ps[i],b=ps[i+1],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(len<.001)continue;const nx=-dy/len,ny=dx/len;const ring=[[a[0]+nx*widths[i].left,a[1]+ny*widths[i].left],[b[0]+nx*widths[i+1].left,b[1]+ny*widths[i+1].left],[b[0]-nx*widths[i+1].right,b[1]-ny*widths[i+1].right],[a[0]-nx*widths[i].right,a[1]-ny*widths[i].right]].map(fr.geo);ring.push(copy(ring[0]));pieces.push([ring])}
  for(let i=0;i<ps.length;i++){const r=Math.min(widths[i].left,widths[i].right),ring=Array.from({length:16},(_,n)=>fr.geo([ps[i][0]+Math.cos(n*Math.PI/8)*r,ps[i][1]+Math.sin(n*Math.PI/8)*r]));ring.push(copy(ring[0]));pieces.push([ring])}
  const union=root.polygonClipping.union(...pieces);if(union.length!==1)throw Error('Periksa titik jalan yang terpisah.');return {type:'Polygon',coordinates:union[0]};
 }
 Object.assign(G,{grade,compatible,nearest,metricDistance:distance,lineSection:section,sourceChain:chain,safeRoadSurface});
})(globalThis);

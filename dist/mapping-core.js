(function(root){
 'use strict';
 const copy=x=>JSON.parse(JSON.stringify(x));
 function frame(c){const sx=111320*Math.cos(c[1]*Math.PI/180);return {xy:p=>[(p[0]-c[0])*sx,(p[1]-c[1])*111320],geo:p=>[c[0]+p[0]/sx,c[1]+p[1]/111320]}}
 function profile(road){const cs=road.geometry.coordinates,p=road.properties;return cs.map((_,i)=>{const a=p.widthProfile?.length===cs.length?p.widthProfile[i]:null;return {left:Math.max(.25,Number(a?.left)||Number(p.width)/2||2),right:Math.max(.25,Number(a?.right)||Number(p.width)/2||2)}})}
 function roadSurface(road){
  const cs=road.geometry.coordinates;if(road.geometry.type!=='LineString'||cs.length<2)throw Error('A road needs two distinct points.');
  const f=frame(cs[0]),ps=cs.map(f.xy),widths=profile(road),left=[],right=[];
  const normal=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);return len>1e-7?[-dy/len,dx/len]:null};
  const ns=ps.slice(1).map((p,i)=>normal(ps[i],p));if(!ns.some(Boolean))throw Error('A road needs two distinct points.');
  for(let i=0;i<ps.length;i++){
   const a=ns[Math.max(0,i-1)]||ns.find(Boolean),b=ns[Math.min(i,ns.length-1)]||a;let nx=a[0]+b[0],ny=a[1]+b[1],len=Math.hypot(nx,ny);if(len<1e-6){nx=b[0];ny=b[1];len=1}nx/=len;ny/=len;const factor=1/Math.max(.4,nx*b[0]+ny*b[1]);
   left.push(f.geo([ps[i][0]+nx*widths[i].left*factor,ps[i][1]+ny*widths[i].left*factor]));right.push(f.geo([ps[i][0]-nx*widths[i].right*factor,ps[i][1]-ny*widths[i].right*factor]));
  }
  const ring=[...left,...right.reverse()];ring.push(copy(ring[0]));return {type:'Polygon',coordinates:[ring]};
 }
 function transformGeometry(g,anchor,dx,dy,degrees=0){const f=frame(anchor),a=degrees*Math.PI/180,visit=c=>typeof c[0]==='number'?(()=>{const p=f.xy(c),q=f.geo([p[0]*Math.cos(a)-p[1]*Math.sin(a)+dx,p[0]*Math.sin(a)+p[1]*Math.cos(a)+dy]);return c.length>2?[...q,...c.slice(2)]:q})():c.map(visit);return {...g,coordinates:visit(g.coordinates)}}
 function splitPath(feature,index,q,newId){
  const cs=feature.geometry.coordinates;if(index<0||index>=cs.length-1)throw Error('Choose a segment.');
  const eq=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-10;
  const left=cs.slice(0,index+1),right=cs.slice(index+1);if(!eq(left.at(-1),q))left.push(copy(q));if(!eq(right[0],q))right.unshift(copy(q));
  if(left.length<2||right.length<2||eq(left[0],left.at(-1))||eq(right[0],right.at(-1)))throw Error('Split away from the endpoints.');
  const first=copy(feature),second=copy(feature);first.geometry.coordinates=copy(left);second.geometry.coordinates=copy(right);second.properties.id=newId;second.properties.name=(second.properties.name||second.properties.category)+' · part 2';delete first.properties.widthProfile;delete second.properties.widthProfile;return [first,second];
 }
 function polygonGroups(g){return g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]}
 function building(f){return ['Building','Faculty','Library','Mosque','Student services','Sports'].includes(f.properties.category)||((!f.properties.category||f.properties.category==='Other')&&!!f.properties.tags?.building)}
 function height(p){const h=parseFloat(p.heightM??p.tags?.height);return Number.isFinite(h)&&h>0?h:(Number(p.floors||p.tags?.['building:levels'])||2)*3.3}
 function connectivityIssues(features,distance){
  const issues=[],paths=features.filter(f=>f.geometry.type==='LineString'&&f.properties.category==='Road'),byId=new Map(features.map(f=>[f.properties.id,f]));
  const sameLevel=(a,b)=>String(a.properties.level??a.properties.tags?.layer??0)===String(b.properties.level??b.properties.tags?.layer??0);
  for(const f of features){const p=f.properties;
   if(building(f)){if(!features.some(x=>x.geometry.type==='Point'&&['Entrance','Gate'].includes(x.properties.category)&&x.properties.buildingId===p.id))issues.push({id:p.id,kind:'access',message:'No entrance linked to this building.'});if(!p.heightM&&!p.floors&&!p.tags?.height&&!p.tags?.['building:levels'])issues.push({id:p.id,kind:'height',message:'Building height is not recorded; 3D uses an estimate.'});if(!p.functions?.length)issues.push({id:p.id,kind:'use',message:'Building activities are not recorded.'})}
   if(p.category==='Road'&&f.geometry.type==='LineString'){
    if(!p.surfaceId||!byId.has(p.surfaceId))issues.push({id:p.id,kind:'surface',message:'Road surface still uses a uniform-width estimate.'});
    let ends=0;for(const c of [f.geometry.coordinates[0],f.geometry.coordinates.at(-1)])if(!paths.some(x=>x!==f&&sameLevel(f,x)&&x.geometry.coordinates.some(v=>distance(c,v)<.75)))ends++;
    if(ends)issues.push({id:p.id,kind:'network',message:ends+' endpoint'+(ends>1?'s are':' is')+' not joined to another path. Check whether this is an intended dead end.'});
   }
   if(p.category==='Entrance'&&f.geometry.type==='Point'){
    if(!p.buildingId||!byId.has(p.buildingId))issues.push({id:p.id,kind:'access',message:'Entrance has no linked building.'});if(!paths.some(x=>sameLevel(f,x)&&x.geometry.coordinates.some(v=>distance(f.geometry.coordinates,v)<1)))issues.push({id:p.id,kind:'network',message:'Entrance is not joined to a path vertex.'});
   }
   if(p.category==='Road'&&['Polygon','MultiPolygon'].includes(f.geometry.type)&&!p.networkIds?.length)issues.push({id:p.id,kind:'link',message:'Road surface has no linked movement path.'});
   if(p.networkIds?.some(id=>!byId.has(id)))issues.push({id:p.id,kind:'link',message:'Surface refers to a path that no longer exists.'});
   if(p.buildingId&&!byId.has(p.buildingId))issues.push({id:p.id,kind:'link',message:'Linked building no longer exists.'});
  }return issues;
 }
 root.SpatioGeometry={frame,profile,roadSurface,transformGeometry,splitPath,polygonGroups,building,height,connectivityIssues};
})(globalThis);

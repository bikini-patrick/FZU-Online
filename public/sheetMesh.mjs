// Orthogonal sections in campus metres. Indexed vertices share normals for the
// inverted silhouette. The fill shader calculates a separate normal per facet.
export function facet(name,points,triangles){
 const v=new Float32Array(6*points.length)
 for(let i=0;i<points.length;i++)v.set(points[i],6*i+3)
 for(const [a,b,c] of triangles){
   const p=points[a],u=points[b],w=points[c]
   const x=u[0]-p[0],y=u[1]-p[1],z=u[2]-p[2]
   const X=w[0]-p[0],Y=w[1]-p[1],Z=w[2]-p[2]
   const nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X
   const d=Math.hypot(nx,ny,nz)||1
   for(const i of [6*a,6*b,6*c]){v[i]+=nx/d;v[i+1]+=ny/d;v[i+2]+=nz/d}
 }
 for(let i=0;i<v.length;i+=6){
   const d=Math.hypot(v[i],v[i+1],v[i+2])
   if(d){v[i]/=d;v[i+1]/=d;v[i+2]/=d}else v[i+2]=1
 }
 return {name,material:'sheet',vertices:v,indices:new Uint16Array(triangles.flat())}
}
export function section(name,rows,n=8,{power=1,point,caps=true}={}){
 const vertices=[],faces=[]
 function curve(x){return Math.abs(x)<1e-8?0:Math.sign(x)*Math.abs(x)**power}
 for(let i=0;i<rows.length;i++){
   const [z,rx,ry,ox=0,oy=0]=rows[i]
   for(let j=0;j<n;j++){
     const a=j*Math.PI*2/n,v=[ox+rx*curve(Math.cos(a)),oy+ry*curve(Math.sin(a)),z]
     vertices.push(point?point(i,j,a,v):v)
     const k=i*n+j,l=i*n+(j+1)%n
     if(i)faces.push([k-n,l-n,k],[l-n,l,k])
   }
 }
 if(caps){
   const top=(rows.length-1)*n
   for(let j=1;j<n-1;j++)faces.push([0,j+1,j],[top,top+j,top+j+1])
 }
 return facet(name,vertices,faces)
}

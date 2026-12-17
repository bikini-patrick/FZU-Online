// Shared sun state in mood: daylight, rain, elapsed seconds, quality tier.
// The light atlas stores ground obscurance, practical light spill and roof height.
export const atmosphere=`
uniform vec4 mood;
uniform vec3 sun;
float hash2(vec2 p) {
  highp uvec2 tile = uvec2(ivec2(floor(p*113.)));
  highp uint seed = (tile.x*283u+tile.y*887u+12659u) % 65521u;
  seed = (seed*seed+tile.x*43u+tile.y*31u) % 65521u;
  return float((seed*seed+131u*seed) % 65521u)/65521.;
}
float cloudNoise(vec2 p){
 vec2 a=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash2(a),hash2(a+vec2(1,0)),u.x),mix(hash2(a+vec2(0,1)),hash2(a+1.),u.x),u.y);
}
vec3 horizon(){
 float sunset=1.-smoothstep(.0,.56,sun.z);
 vec3 haze=mix(vec3(.735,.827,.903),vec3(1.,.765,.601),sunset*.83);
 return mix(vec3(.131,.184,.278),mix(haze,vec3(.68,.722,.76),mood.y),mood.x);
}
vec3 skyTint(vec3 sampleColor,vec3 ray){
 float rain=mood.y,day=mood.x;
 vec3 dusk=mix(vec3(1.),vec3(1.12,.796,.67),1.-smoothstep(.05,.65,sun.z));
 vec3 sky=sampleColor*dusk;
 sky=mix(sky,vec3(.44,.49,.566)+sampleColor*.21,rain*.92);
 vec3 night=vec3(.025,.061,.144)+sampleColor*.071+vec3(.047,.078,.112)*exp(-max(0.,ray.z)*4.);
 return mix(night,sky,day);
}
`

// Billboards use the same crown-to-trunk light gradient as nearby trees.
// The colour is already display encoded, so keep this fill subtle in shadow.
export const spriteLook33=`
 p.rgb*=mix(vec3(.32,.418,.537),vec3(1.02-.15*mood.y),mood.x);
 if(mood.w>=1.5){
   float leaf=clamp((p.g-p.b)*7.,0.,1.);
   float tip=1.-smoothstep(.25,.73,uv.y);
   float warm=tip*leaf*mood.x*(1.-mood.y);
   p.rgb*=mix(vec3(.76,.84,.89),vec3(1.03,1.01,.94),tip);
   p.rgb+=vec3(.045,.034,.004)*warm;
 }
`

// Material IDs in world.bin occupy 0..10. Use 16..239 only in the temporary
// upload array, decoding back to ID 5 per vertex. No new buffer or texture.
// This preserves the original per-vertex AO, triangle order and LOD prefixes.
export function stampPanes33(bytes,ao,parts){
 if(!ao||ao.length*10!==bytes.length)return 0
 const xyz=new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)
 let i=0,stamped=0
 for(const [,count,,,,sx,sy,sz] of parts){
   const end=i+3*count
   for(;i<end;i+=3){
     if(bytes[10*i+9]!==5||bytes[10*i+19]!==5||bytes[10*i+29]!==5)continue
     const a=5*i,b=a+5,c=a+10
     const z0=xyz[a+2],z1=xyz[b+2],z2=xyz[c+2]
     const low=Math.min(z0,z1,z2),high=Math.max(z0,z1,z2),h=(high-low)*sz/65535
     if(h<.65||h>26.5||(z0!==z1&&z1!==z2&&z2!==z0))continue
     // One vertical edge and one horizontal edge define both sides of the quad.
     let u,v
     if(xyz[a]===xyz[b]&&xyz[a+1]===xyz[b+1]){u=a;v=c}
     else if(xyz[b]===xyz[c]&&xyz[b+1]===xyz[c+1]){u=b;v=a}
     else if(xyz[c]===xyz[a]&&xyz[c+1]===xyz[a+1]){u=c;v=b}
     else continue
     const dx=(xyz[u]-xyz[v])*sx/65535,dy=(xyz[u+1]-xyz[v+1])*sy/65535
     const w=Math.sqrt(dx*dx+dy*dy)
     if(w<.45||w>19.)continue
     const axis=Math.abs(dx)>Math.abs(dy)?0:1
     const right=Math.max(xyz[u+axis],xyz[v+axis])
     // Three bits for columns, three for rows (at most seven), two for corner.
     const code=4*(Math.min(7,Math.max(0,Math.round(w/1.76)-1))+
        8*Math.min(6,Math.max(0,Math.round(h/3.57)-1)))
     for(let j=0;j<3;j++){
       const k=a+j*5
       bytes[10*(i+j)+9]=16+code+(xyz[k+axis]===right?1:0)+(xyz[k+2]===high?2:0)
     }
     stamped++
   }
 }
 return stamped
}
export const paneVertex33=`
 paneUV33=vec2(-1.);
 if(data.a>.06){
   int code=int(data.a*255.+.5)-16;
   paneUV33=vec2((code&1)*(1+((code>>2)&7)),((code>>1)&1)*(1+(code>>5)));
   color.a=5./255.;
 }
`

export const skyFragment=`
void main(){
 vec3 d=normalize(basis*vec3(uv,1.));vec2 t=sphere(d);
 vec2 dx=dFdx(t),dy=dFdy(t);dx.x-=round(dx.x);dy.x-=round(dy.x);
 vec3 rgb=skyTint(textureGrad(image,t,dx,dy).rgb,d);
 float dry=1.-mood.y,day=mood.x;
 if(mood.w>.5&&d.z>0.){
  vec2 p=d.xy/(d.z+.087)*vec2(1.84,2.84)+vec2(mood.z*.008,mood.z*.003);
  float cloud=.65*cloudNoise(p)+.25*cloudNoise(p*2.55)+.10*cloudNoise(p*6.2);
  float coverage=smoothstep(.53-.14*mood.y,.79,cloud);
  rgb=mix(rgb,mix(vec3(.22,.25,.31),vec3(1.,.989,.95)-.32*mood.y,day),
          coverage*smoothstep(.02,.22,d.z)*.45);
  float stars=hash2(floor(d.xy/max(.24,d.z)*415.));
  rgb+=.66*dry*(1.-day)*smoothstep(.9979,1.,stars)*smoothstep(.1,.58,d.z);
 }
 float cosine=max(0.,dot(d,sun));
 rgb+=vec3(1.,.796,.54)*dry*day*(.16*pow(cosine,12.)+.43*pow(cosine,240.)+smoothstep(.99972,.99990,cosine));
 // Keep the warm horizon and cooler upper sky distinct at low sun.
 float amber=(1.-smoothstep(.12,.54,sun.z))*dry*day;
 float facing=smoothstep(-.3,.97,dot(d.xy,sun.xy));
 rgb=mix(rgb,vec3(1.,.51,.24),amber*facing*.54*exp(-5.4*max(0.,d.z)));
 rgb*=mix(vec3(1.),vec3(.84,.947,1.026),smoothstep(.07,.52,d.z)*dry*day);
 float afterglow=(1.-smoothstep(.18,.4,sun.z))*dry*(1.-abs(day*2.-1.));
 rgb+=afterglow*vec3(.27,.105,.074)*exp(-4.7*abs(d.z-.09))*(.38+.62*facing);
 rgb=mix(horizon(),rgb,smoothstep(-.16,.26,d.z));
 // The solar disc is still above the horizon when the arc reaches the twilight band.
 rgb+=vec3(.24,.095,.035)*amber*smoothstep(.18,1.,facing)*exp(-8.*abs(d.z-.06));
 frag=vec4(rgb*(1.-.035*dot(uv,uv)),1.);
}`

export const details=`
uniform highp sampler2D indirect;
uniform sampler2D reflection;
uniform bool hasMirror;
uniform float campusHour;
uniform mat4 mirror;
// Filter both lips of the joint in metres. Opposing slopes cancel when the
// joint is smaller than a pixel, including at grazing angles on the paving.
float seams(vec2 uv,vec2 period,float gap,float strength,inout vec2 slope){
 vec2 offset=(fract(uv/period+.5)-.5)*period;
 vec2 q=abs(offset),aa=max(fwidth(uv),vec2(.0005));
 vec2 line=(1.-smoothstep(vec2(gap)-aa,vec2(gap)+aa,q))*clamp(vec2(gap*2.)/aa,0.,1.);
 if(strength>0.){
   vec2 width=aa+gap*1.6;
   vec2 lip=1.-smoothstep(vec2(0.),width,abs(q-gap*1.46));
   slope-=strength*lip*clamp(offset/width,-1.,1.)*min(vec2(1.),gap*2./aa);
 }
 return max(line.x,line.y);
}
vec3 windowColor(vec3 pos,vec3 n){
 // Keep only upright facade glazing, skipping skylights and door transoms near ground.
 float night=1.-smoothstep(.05,.73,mood.x);
 if(night<.001||abs(n.z)>.18||pos.z<1.65)return vec3(0.);
 vec2 face=normalize(floor(n.xy*24.+.5));
 float u=dot(pos.xy,vec2(-face.y,face.x));
 float room=hash2(floor(vec2(u/4.26,pos.z/3.65))+floor(abs(dot(pos.xy,face))*.0625));
 // In the student quarter fewer rooms remain lit after lights-out.
 float lifeZone=step(pos.x,-215.)*step(pos.y,-485.);
 float asleep=max(smoothstep(22.,24.,campusHour),1.-smoothstep(5.,6.,campusHour));
 float cut=mix(.48,.27+.59*asleep,lifeZone);
 float on=smoothstep(cut-.027,cut+.027,room);
 float blinds=.84+.16*smoothstep(.24,.37,fract(pos.z/.38));
 vec3 lamp=mix(vec3(1.,.652+.23*room,.327+.25*room),vec3(.74,.845,1.),.63*lifeZone*step(.76,room));
 float silhouette=1.-lifeZone*.37*smoothstep(.2,.36,abs(fract(u/4.26)-.5));
 return night*lamp*on*blinds*(.46+.73*room)*silhouette;
}
`

export const surfaceFragment=`
in vec2 paneUV33;
#ifdef CAMPUS_BAKED29
in vec2 uvBake29;
uniform highp sampler2D lightAtlas29;
#endif
#ifdef CAMPUS_PACK28
uniform highp sampler2D detailAtlas;
uniform float ultra;
// Four periodic physical material fields, each surrounded by wrap-safe mip padding.
// Use pre-fract gradients, otherwise a seam would force a blurry mip level.
vec4 material28(vec2 chart,vec2 dx,vec2 dy,vec2 cell){
 return textureGrad(detailAtlas,(cell+.03125+fract(chart)*.9375)*.5,dx*.46875,dy*.46875);
}
// Dielectric GGX lobe, Schlick Fresnel and Schlick-GGX visibility.
// All radiances are linear; suppress grazing highlights at the terminator.
float lobe28(vec3 n,vec3 v,float r){
 vec3 halfDir=sun+v;
 vec3 h=halfDir*inversesqrt(max(.000001,dot(halfDir,halfDir)));
 float nv=max(.015,dot(n,v)),nl=max(0.,dot(n,sun)),nh=max(.0,dot(n,h));
 float vh=clamp(dot(v,h),.0,1.),a=r*r;
 float m=nh*nh*(a*a-1.)+1.;
 float f=.037+.963*pow(1.-vh,5.);
 float g=(r+1.)*(r+1.)*.125;
 return min(.49,nl*f*a*a/(12.56637*m*m*mix(nv,1.,g)*mix(nl,1.,g)));
}
#endif
#ifdef CAMPUS_FINE
const bool fineMasonry=true;
#else
const bool fineMasonry=false;
#endif
// Input is scene-linear. The daylight curve includes its sRGB encoding.
vec3 develop(vec3 linearRGB){
 vec3 exposed=max(linearRGB,vec3(0.));
 if(!film)return pow(exposed/(.857+.354*exposed),vec3(.4545));
 vec3 q=log2(1.+exposed*mix(85.,96.,mood.x))*.1;
 vec3 c=texture(daylight33,(clamp(q,0.,1.)*32.+.5)/33.).rgb;
 float y=dot(c,vec3(.2126,.7152,.0722));
 // Small print contrast and chroma trim. Leave the blue hour above the black floor.
 return clamp(mix(vec3(y),c,1.095)+(c-.45)*(.057+.028*mood.x)+vec3(.015*(1.-mood.x)),0.,1.);
}
void main(){
 vec3 e=eye-world;float d=length(e);vec3 V=e/max(d,.00001);
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));if(dot(n,V)<0.)n=-n;
 vec3 geometric=n;
 int k=int(.5+255.*color.a);
 float day=mood.x,rain=mood.y,dry=1.-rain,night=1.-day;
 vec3 a=pow(color.rgb,vec3(2.2));
 if(k==9){
  vec3 mountain=mix(color.rgb*(.22+.78*day),horizon(),.27+.2*rain);
  frag=vec4(mountain,1.);return;
 }
 vec2 uv=abs(n.z)>.64?world.xy:vec2(abs(n.x)>abs(n.y)?world.y:world.x,world.z);
 vec2 m=vec2(0);
#ifdef CAMPUS_PACK28
 vec2 chart28=uv,dx28=dFdx(uv),dy28=dFdy(uv);
#endif
 float detail=(1.-smoothstep(21.,91.,d))*step(.5,mood.w);
 float t=mood.z;
 if(k==0&&dial){
   vec2 granite=uv/.39;
   a*=.45+1.24*texture(concrete,granite).g+.55*(texture(road,granite*.66).g-.37);m=(texture(concreteN,granite).xy-.5)*.35;
 }else if(k==11){
   // Procedural vertical fissures follow each trunk and its branch joins.
   vec2 grain=vec2((world.x+.857*world.y)*2.5,world.z*.168);
   float bark=texture(road,grain).r-.40;
#ifdef CAMPUS_PACK28
   if(detail>0.){
     float ribs=texture(concrete,grain*vec2(2.45,1.3)).g-.51;
     float foot=1.-smoothstep(.08,1.37,world.z);
     a*=mix(vec3(1.),vec3(1.28,1.44,1.54)+ribs*1.53-vec3(.52,.39,.38)*foot,detail);
   }
#endif
   a*=clamp(.91+bark*.82,.48,1.21);
   m=(texture(concreteN,grain).xy-.5)*.62;
 }else if(k==2){
   vec3 q=texture(grass,uv/7.4).rgb;
   a*=.42+dot(q,q)*1.69;m=(texture(grassN,uv/7.4).xy-.5)*1.18;
   if(detail>0.){
     vec3 clump=texture(grass,uv.yx/2.82).rgb;
     a*=mix(vec3(1.),vec3(.82,.816,.76)+.62*clump,detail);
#ifdef CAMPUS_PACK28
     // Cool, healthy growth alternates with warm, sparse grass. The long
     // axis of the patches is oblique to the shorter blade texture.
     float bed=texture(grass,mat2(.046,-.051,.036,.073)*uv).g;
     float thatch=smoothstep(.29,.55,bed+.29*clump.g);
     a*=mix(vec3(1.),mix(vec3(.52,.70,.88),vec3(1.15,.97,.86),thatch),detail);
#endif
   }
 }else if(k==3){
   a*=.49+4.2*pow(texture(road,uv/3.8).g,2.2);m=(texture(roadN,uv/3.8).xy-.5)*.78;
   if(detail>0.)a*=1.+detail*(texture(road,uv.yx/1.69).r-.4)*.46;
 }else if(k==4){
   vec3 paving=texture(tile,uv/4.2).rgb;
   a*=.43+1.76*pow(paving.g,2.2);m=(texture(tileN,uv/4.2).xy-.5)*.77;
   if(detail>0.){
     if(fineMasonry){
       // The atlas has irregular flagstones. Use their own worn edges instead
       // of cutting a competing square grid across the stone faces.
       float nearTile=1.-smoothstep(9.,28.,d);
       float joint=1.-smoothstep(.28,.445,paving.g);
       m*=1.+nearTile*(.63+.68*joint);
       a*=1.+nearTile*((paving-vec3(.59,.51,.42))*.21-.10*joint);
     }else a*=1.-.155*detail*seams(uv,vec2(1.05),.004,0.,m);
   }
 }else if(k==8){
   a*=.66+1.25*pow(texture(concrete,uv/5.5).g,2.2);m=(texture(concreteN,uv/5.5).xy-.5)*.33;
   if(detail>0.&&abs(n.z)<.08){
#ifdef CAMPUS_PACK28
    bool clay=color.r>1.36*color.b&&color.r>.43;
#else
    bool clay=a.r>1.85*a.b&&a.r>.16;
#endif
    vec2 grid=clay?vec2(.36,.124):vec2(1.75,.92);
    if(clay)uv.x+=mod(floor(uv.y/grid.y),2.)*.18;
    float edge=fineMasonry?1.-smoothstep(11.,34.,d):0.;
    a*=1.-(clay?.28:.117)*detail*seams(uv,grid,.0045,edge*(clay?.26:.18),m);
    float grain=detail*(hash2(floor(uv/grid))-.5);
    a*=1.+(.036+edge*vec3(.078,.050,.031))*grain;
#if defined(CAMPUS_PACK28) && defined(CAMPUS_FINE)
    // Vertical capillary streaks and warm aggregate stay attached to the wall.
    vec2 stone=texture(road,chart28*vec2(.84,.093)).rg;
    float streak=1.-smoothstep(.19,.37,min(stone.x,stone.y));
    float scuff=1.-smoothstep(.03,.58+.41*streak,world.z);
    float trace=(streak-.25)*(.149+.16*rain)+scuff*.165;
    vec3 chips=vec3(.134,.123,.103)*(grain*.91+stone.x-.4);
    a*=1.+detail*(chips-vec3(1.04,.94,.88)*trace);
#endif
   }
 }else if(k==1){
   vec2 flow=vec2(.031,.016)*t;
   m=(.29+.113*rain)*(texture(grassN,world.xy/vec2(18.,5.2)+flow).xy-.5)+.109*(texture(roadN,world.xy/vec2(13.,2.6)-flow.yx).xy-.5);
   m.y+=.011*sin(dot(world.xy,vec2(1.1,4.2))+t*1.5);
#if defined(CAMPUS_PACK28) && defined(CAMPUS_FINE)
   // Opposing short capillary waves and a slower wind swell. Filter sub-pixel
   // waves before the reflection lookup to avoid sparks on the opposite bank.
   vec2 phase=vec2(dot(world.xy,vec2(1.26,8.72))+2.16*t,dot(world.xy,vec2(-2.4,4.39))-1.2*t);
   vec2 swell=sin(phase)*(1.-smoothstep(vec2(.8),vec2(3.),fwidth(phase)));
   m=m*.80+vec2(.015,.019)*swell;
#endif
 }
#ifdef CAMPUS_PACK28
 // Keep texture axes fixed to world metres; no UV drift during camera movement.
 // 0 includes painted metal details and signage. Select only neutral stone hues.
 bool mineral=k==0&&(dial||(color.r>.40&&abs(color.r-color.g)<.13&&abs(color.g-color.b)<.11));
 bool blade=k==2||k==7;
 bool substrate=k==3||k==4||k==8||mineral||blade;
 float coverage=0.,rough=.78,microAO=1.;
 if(substrate&&d<54.){
   float scale=k==4?1./3.6:k==3?.37:blade?.57:.42;
   float extent=max(length(dx28),length(dy28))*scale;
   float fade=1.-smoothstep(11.+6.*ultra,34.+20.*ultra,d);
   // Keep samples inside the 3.125% repeating border even at oblique angles.
   coverage=fade*(1.-smoothstep(.014,.041,extent));
   vec2 slot=vec2(k==3||blade?1.:0.,k==4||blade?1.:0.);
   vec4 layer=material28(chart28*scale,dx28*scale,dy28*scale,slot);
   rough=clamp(layer.a*(1.-rain*(geometric.z>.64?.34:.1)),.29,.97);
   float relief=layer.b-.50;
   microAO=1.-coverage*.41*max(.0,-relief);
   vec2 slope=(layer.rg-vec2(.498))*(blade?.95:k==3?.57:k==4?.54:.39);
   // Switch both base tint and normals together, avoiding competing joint grids.
   if(k==4){
     vec3 granite=pow(color.rgb,vec3(2.2))*vec3(.946,.928,.917);
     a=mix(a,granite*(1.+clamp(relief*1.63,-.77,.56)),coverage);
     m=mix(m,slope,coverage);
   }else{
     float contrast=blade?1.35:k==3?1.41:1.16;
     a*=1.+clamp(relief*contrast,-.68,.67)*coverage;
     m+=coverage*slope;
     if(blade)a*=mix(vec3(1.),vec3(.84,.954,.96)+vec3(.35,.12,-.06)*relief,coverage);
   }
 }
#endif
 vec3 atlas=texture(indirect,(world.xy+1024.5)*(.00048828125)).rgb;
 float ground=1.-smoothstep(.24,4.5,world.z);
 float vis=visibility(world,n);
 float ao=1.-min(.72,atlas.r*(.92*ground+.17*(1.-abs(n.z))*(1.-smoothstep(.0,6.,world.z))));
 float roofHeight=atlas.b*127.5;
 // Damp indirect sky at the foot of deep courtyard walls. Avoid projecting foliage
 // shadows on the high facade or rooftop.
 ao*=1.-.14*(1.-abs(n.z))*smoothstep(1.,12.,roofHeight-world.z);
 // Sky visibility was measured on the actual mesh. It only attenuates indirect light.
 ao*=mix(1.,skyAccess,.59);
#ifdef CAMPUS_PACK28
 // The mesh's baked sky accessibility attenuates indirect light only.
 ao*=microAO*mix(1.,.77+.23*skyAccess,coverage);
#endif
 float spill=atlas.g*night*ground;
 n=normalize(n+(abs(n.z)>.65?vec3(m,0):abs(n.x)>abs(n.y)?vec3(0,m):vec3(m.x,0,m.y)));
 float nd=dot(n,sun);
 vec3 sunCol=mix(vec3(1.53,.69,.303),vec3(1.39,1.129,.943),smoothstep(.08,.64,sun.z));
 vec3 sunLight=sunCol*day*(1.-.88*rain);
 vec3 ambient=mix(vec3(.048,.078,.149),vec3(.281,.369,.503),day)*(.85+.28*n.z);
 ambient=mix(ambient,vec3(.45,.508,.563),rain*day*.66);
 // Warm diffuse ground bounce below soffits and along vertical stone walls.
 ambient+=vec3(.092,.067,.039)*day*(1.-.69*rain)*max(.0,.75-geometric.z);
#ifdef CAMPUS_BAKED29
 // Alpha stores Cycles ambient accessibility. RGB is neutral-sky irradiance
 // after diffuse bounces only. Neither contains a baked sun or an emissive lamp.
 vec2 dxBake=dFdx(uvBake29),dyBake=dFdy(uvBake29);
 if(uvBake29.x>0.0001&&d<143.){
   float weight=1.-smoothstep(74.,143.,d);
   // Each chart has two HD guard texels, four in Ultra.
   float footprint=max(dot(dxBake,dxBake),dot(dyBake,dyBake));
   // Focus pages can have a different texel density from the material pack.
   float lightMip=textureSize(lightAtlas29,0).x==4096?1.:0.;
   float lod=clamp(.5*log2(max(1.,footprint*4194304.))+lightMip,0.,1.+lightMip);
   vec4 probe=textureLod(lightAtlas29,uvBake29,lod);
   float access=clamp((probe.a*255.-16.)/239.,0.,1.);
   // Replace the vertex estimate only on receiving surfaces.
   float prior=mix(1.,skyAccess,.59)*mix(1.,.77+.23*skyAccess,coverage);
   float correction=clamp((.21+.79*access)/max(.25,prior),.32,1.36);
   ao*=mix(1.,correction,weight);
   ambient+=probe.rgb*probe.rgb*weight*day*vec3(.33,.34,.36)*(1.-.32*rain);
 }
#endif
 vec3 ambience=ambient*ao+spill*vec3(2.12,1.13,.49);
 vec3 lin=a*(ambience+sunLight*max(nd,0.)*vis);
#ifdef CAMPUS_PACK28
 if(coverage>.001&&!blade){
   float diffuseBounce=(1.-max(.0,geometric.z))*(1.-rain*.53)*ao;
   vec3 diffuse=day*a*diffuseBounce*vec3(.057,.036,.024);
   // The roughest materials reflect the sky diffusely. Local lamps replace it at night.
   float rim=pow(1.-clamp(dot(n,V),0.,1.),4.)*(1.-rough);
   vec3 spec=lobe28(n,V,rough)*vis*sunLight;
   lin+=coverage*(spec+diffuse+rim*ambience*.26);
 }
#endif
 if(k==0&&detail>0.&&world.z<1.6&&a.g>1.26*a.r&&a.g>2.*a.b){
    vec3 leaves=texture(grass,uv/.71).rgb;
    lin*=mix(vec3(1.),vec3(.27,.36,.41)+leaves*1.8,detail);
 }
 if(k==7){
   lin=a*(ambient*.89+sunLight*(.29+.58*abs(nd))*(.14+.92*vis));
   float canopy=smoothstep(.04,1.14,world.z);
   lin*=mix(vec3(.42,.58,.57),vec3(.82,.96,.93),canopy);
#ifdef CAMPUS_PACK28
   if(detail>0.){
     // Warm transmission through a thin leaf and cool skylight in the crown.
     float solar=clamp(dot(-V,sun),0.,1.);
     float tr=solar*solar*day*dry*(.26+.74*vis);
     float crown=smoothstep(1.7,7.4,world.z);
     float green=clamp((color.g-color.r)*8.+.44,0.,1.);
     vec3 foliage=mix(vec3(.63,.72,.91),vec3(1.03,.96,.92),crown);
     lin*=mix(vec3(1.),foliage,detail*green);
     lin+=a*detail*tr*vec3(.54,.43,.12);
   }
#endif
   if(detail>0.){
     // World-anchored leaf clusters break up flat hedge faces without alpha sorting.
     vec2 leafUV=(uv+vec2(.23,-.43)*world.z)/.84;
     vec3 tex=texture(grass,leafUV).rgb;
     vec2 veins=texture(grassN,leafUV*2.33).rg-.5;
     float tuft=dot(tex,vec3(.28,1.49,.23))+dot(veins,sun.xy)*.34;
     lin*=mix(vec3(1.),vec3(.44,.49,.65)+clamp(tuft,.12,1.26),detail*(1.-smoothstep(1.45,5.9,world.z)));
   }
 }else if(k==5||k==6||k==1){
  float fres=pow(1.-abs(dot(V,n)),4.);
  vec3 refl=reflect(-V,n);
  vec3 envC=pow(skyTint(textureLod(env,sphere(refl),k==6?4.:1.5).rgb,refl),vec3(2.2));
  envC=mix(vec3(.102,.137,.126)*(.15+.85*day),envC,smoothstep(-.1,.14,refl.z));
  if(k==5){
   vec3 lit=windowColor(world,geometric);
   vec3 glass=lin*.31+envC*(.23+.57*fres)*(.47+.53*vis);
   // Slight blue absorption at grazing angles. Reflections dim under recessed frames.
   glass*=vec3(.89,.972,1.05)*mix(.79,1.,skyAccess);
   if(detail>0.&&abs(geometric.z)<.12){
     vec2 tangent=vec2(-geometric.y,geometric.x);
     float bay=dot(world.xy,tangent);
     vec2 projected=vec2(bay,world.z)-.24*vec2(dot(V.xy,tangent),V.z)/max(.3,abs(dot(V,geometric)));
#if defined(CAMPUS_PACK28) && defined(CAMPUS_FINE)
     if(paneUV33.x>-.5){
       vec2 side=fract(paneUV33)-.5,edge=.5-abs(side);
       vec2 aa=max(fwidth(paneUV33),vec2(.0002));
       vec2 span=clamp(fwidth(chart28)/aa,vec2(.36,.55),vec2(2.9,5.3));
       vec2 scale=aa*span;
       vec2 jamb=(1.-smoothstep(vec2(.009),.038+scale,edge*span))*min(vec2(1.),.046/scale);
       float frame=max(jamb.x,jamb.y);
       float innershade=1.-smoothstep(.01,.115,min(edge.x*span.x,edge.y*span.y));
       // Anchor blind heights to the actual pane centre, even on rotated walls.
       vec2 mid=chart28-side*span;
       float variation=.5+.5*sin(dot(mid,vec2(2.231,4.117)));
       float facing=max(.22,abs(dot(V,geometric)));
       float shift=clamp(.097*V.z/facing,-.13,.18);
       float blind=smoothstep(.11-.42*variation,.17-.42*variation,side.y-shift)*
                   smoothstep(2.6,5.4,mid.y)*smoothstep(.22,.71,variation);
       float slats=1.-smoothstep(.018,.074,scale.y);
       float weave=.84+.16*slats*sin((side.y*span.y-shift)*86.);
       float daylight=day*(.45+.55*skyAccess);
       vec3 cloth=mix(vec3(.115,.111,.087),vec3(.252,.259,.256),variation);
       float sky=smoothstep(-.045,.27,refl.z);
       // Mix the recessed blind behind a cool, angle-dependent sky reflection.
       vec3 inside=cloth*weave*blind*daylight*(1.-.68*fres);
       vec3 outer=envC*(.056+.115*fres)*(.49+.51*sky)*daylight;
       vec3 pane=glass*(vec3(.61,.82,.92)+variation*.18)+inside*.62+outer;
       pane*=1.-.33*innershade;
       vec3 trim=vec3(.032,.045,.061)*(.25+.75*day)+envC*(.038+.17*fres);
       glass=mix(glass,mix(pane,trim,frame),detail);
       lit*=1.-detail*(.83*frame+.41*blind*(1.-frame));
     }else{
#endif
     float floorEdge=smoothstep(.32,.49,abs(fract((projected.y-.46)/3.68)-.5));
     float slat=smoothstep(.39,.49,abs(fract(projected.y/.115)-.5))*(1.-smoothstep(.015,.075,fwidth(projected.y)));
     glass*=1.-detail*(.15*floorEdge+.095*slat);
     // The fallback uses the original deep parallax only with the base material.
     // Detailed materials use pane-local depth and blinds instead.
#ifndef CAMPUS_PACK28
     if(fineMasonry&&d<43.&&world.z>1.65){
       // Recessed rooms behind the glass. Use the dominant world coordinate
       // for stable bay positions, even if the triangle normal is quantized.
       float facing=abs(dot(V,geometric));
       float fade=(1.-smoothstep(19.,43.,d))*smoothstep(.18,.56,facing);
       vec2 panel=vec2(4.26,3.65);
       vec2 cell=uv/panel;
       float tint=hash2(floor(cell));
       // Swept sky bands and trees below the horizon on each glazed bay.
       float edgeOfSky=smoothstep(.008,.099,refl.z);
       float greenery=1.-smoothstep(.01,.095,refl.z-.063*cloudNoise(refl.xy*18.+world.xy*.013));
       vec3 reflected=mix(vec3(.038,.091,.062),envC,1.-greenery);
       glass=mix(glass,reflected*(.28+.46*fres),fade*day*(.53-.28*edgeOfSky));
       glass+=fade*day*vec3(.048,.060,.066)*smoothstep(.61,.92,cloudNoise(refl.xy*6.+.014*t))*(.38+.62*skyAccess);
       vec2 edge=smoothstep(vec2(.454),vec2(.5),abs(fract(cell)-.5));
       float jamb=max(edge.x,edge.y);
       float axis=abs(geometric.x)>abs(geometric.y)?geometric.x:-geometric.y;
       vec2 ray=-vec2(dot(V.xy,tangent)*axis,V.z)/max(.18,facing);
       vec2 atBack=fract(cell)+ray*(1.65+.85*tint)/panel;
       vec2 wall=smoothstep(vec2(.39),vec2(.55),abs(atBack-.5));
       float reveal=max(wall.x,wall.y);
       float ceiling=smoothstep(.55,.94,atBack.y)*(1.-reveal);
       // Neutral returns at the sides, warmer ceiling bounce in occupied rooms.
       glass*=1.+fade*(.13*(tint-.5)-.32*reveal+.105*ceiling-.15*jamb);
       lit*=1.+fade*(.075*ceiling-.34*reveal-.11*slat-.26*jamb);
     }
#endif
#if defined(CAMPUS_PACK28) && defined(CAMPUS_FINE)
     }
#endif
   }
   lin=glass+lit*1.23;
  }
  if(k==1){
   if(hasMirror){
     vec4 pr=mirror*vec4(world,1.);
     vec2 st=.5+.5*pr.xy/max(.01,pr.w)+m*vec2(.073,.184);
     float rim=smoothstep(.43,.5,max(abs(st.x-.5),abs(st.y-.5)));
     vec4 ref=texture(reflection,st);
     envC=mix(envC,pow(ref.rgb,vec3(2.2)),ref.a*(1.-rim));
   }
   float rippleBand=sin(dot(world.xy,vec2(.98,5.7))+t*1.5)*.024;
   vec3 depthTint=vec3(.013,.053,.046)*(.23+.77*day)*(1.-fres);
   lin=lin*vec3(.14,.3,.36)+depthTint+envC*vec3(.66,.85,.92)*(.41+.56*fres+rippleBand);
#ifdef CAMPUS_PACK28
   if(detail>0.){
     float farBank=smoothstep(.68,.98,1.-abs(dot(V,n)));
     float scatter=clamp(.64+3.5*m.y+.27*vis,.16,1.44);
     vec3 jade=vec3(.017,.076,.057)*(.22+.78*day)*scatter;
     vec3 water=jade*(1.-fres)+envC*vec3(.78,.93,.88)*(.16+.64*fres+.11*farBank+rippleBand);
     water+=vec3(.10,.078,.046)*day*dry*max(0.,1.-1.83*sun.z)*(.33+.67*fres);
     lin=mix(lin,water,detail);
   }
#endif
  }
  if(k==6){
   lin+=envC*a*(.25+.42*fres);
#ifdef CAMPUS_PACK28
   lin+=detail*envC*(.044+.086*fres)*(.54+.46*skyAccess);
#endif
  }
  lin+=vec3(1.16,.911,.76)*vis*pow(max(0.,dot(refl,sun)),k==6?66.:262.)*day*dry;
 }else if(k==10){
   lin+=a*(.53+night*1.51);
 }
 // East gate and avenue fixtures have opaque ceramic shades.
 if(night>0.&&atlas.g>.31&&roofHeight<2.&&((world.z>4.74&&world.z<5.30)||(world.z>5.98&&world.z<6.052)||(world.z>7.82&&world.z<7.886))&&a.r>.48&&k!=5)
   lin+=vec3(1.36,.896,.352)*night;
#if !defined(CAMPUS_PACK28) || !defined(CAMPUS_FINE)
 if(rain>.46&&(k==3||k==4||k==8)&&geometric.z>.66){
   float uneven=smoothstep(.32,.57,texture(road,world.xy/15.).g);
   float f=.035+.58*pow(1.-abs(dot(V,n)),3.);
   vec3 r=reflect(-V,n);vec3 wet=pow(skyTint(textureLod(env,sphere(r),3.).rgb,r),vec3(2.2));
   float p=rain*(.3+.7*uneven);
   // Wet highlights vary at the scale of the paving, in world coordinates.
   if(fineMasonry){
     vec2 ripple=texture(roadN,world.xy/2.8+vec2(.013,-.017)*t).rg-.5;
     float shine=pow(max(dot(normalize(r+vec3(ripple*.17,0.)),sun),0.),85.);
     wet+=vec3(.72,.79,.84)*shine*day*vis;
     f*=.87+.64*uneven;
#if !defined(CAMPUS_PACK28) || defined(CAMPUS_DOWNPOUR28)
     if(rain>.93&&world.z<.39&&d<49.){
       float basin=.66*cloudNoise(world.xy*vec2(.31,.67))+.34*cloudNoise(world.yx*1.87);
       float puddle=smoothstep(.556,.638,basin)*(1.-smoothstep(22.,49.,d))*smoothstep(.74,.96,geometric.z);
       if(puddle>.001){
         vec2 grid=world.xy*1.73;
         float key=hash2(floor(grid));
         float age=fract(1.63*t+key);
         float delta=length(fract(grid)-.5)-age*.42;
         float ring=(1.-smoothstep(0.,.052,abs(delta)))*(1.-age);
         vec3 reflected=wet+ring*vec3(.08,.095,.105)*day;
         if(hasMirror){
           vec4 clip=mirror*vec4(world.xy,-.18,1.);
           vec2 st=.5+.5*clip.xy/max(.01,clip.w)+ripple*.008+vec2(0.,ring*.011);
           float rim=smoothstep(.42,.493,max(abs(st.x-.5),abs(st.y-.5)));
           vec4 ref=texture(reflection,st);
           reflected=mix(reflected,pow(ref.rgb,vec3(2.2)),.75*ref.a*(1.-rim));
         }
         wet=mix(wet,reflected,puddle);
         p=mix(p,.95,puddle);f+=puddle*(.085+.22*pow(1.-abs(dot(V,geometric)),2.));
       }
     }
#endif
   }
   lin=mix(lin,lin*.55+wet*f+spill*vec3(.31,.16,.074),p);
 }
#elif defined(CAMPUS_DOWNPOUR28)
 // Wet stone has its own variant. Avoid a second sky and mirror lookup
 // inside the pane-heavy lighting program.
 if((k==3||k==4||k==8)&&geometric.z>.66){
   float wet=smoothstep(.34,.57,texture(road,world.xy/15.).g);
   vec2 ripple=texture(roadN,world.xy/2.4+vec2(.013,-.017)*t).rg-.5;
   vec3 r=reflect(-V,n);
   float shine=pow(max(dot(normalize(r+vec3(ripple*.19,0.)),sun),0.),85.);
   float edge=1.-abs(dot(V,n));
   float gloss=.03+.52*edge*edge*edge;
   vec3 wetSky=mix(vec3(.022,.05,.097),vec3(.45,.5,.562),day);
   vec3 slick=lin*.59+(wetSky+shine*day*vis)*gloss+spill*vec3(.31,.16,.074);
   lin=mix(lin,slick,.28+.63*wet);
 }
#else
 // Overcast light adds a thin diffuse sheen without the rain ripple pass.
 if(rain>.46&&(k==3||k==4||k==8)&&geometric.z>.66)lin=lin*.91+ambient*.026;
#endif
 vec3 rgb=develop(lin);
 frag=vec4(haze(rgb,d),1.);
}`

export const reflectedSurface=`
in vec3 world;flat in vec4 color;out vec4 frag;
void main(){
 int k=int(.5+255.*color.a);
 if(k==1||k==9||world.z<-.09)discard;
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 vec3 c=color.rgb*(mix(vec3(.234,.31,.441),vec3(.66,.72,.782),mood.x)+mood.x*.25*abs(dot(n,sun)));
 if(k==5)c+=windowColor(world,n)*.69;
 frag=vec4(c,1.);
}`

export const lampVertex=`
layout(location=0) in vec3 center;
uniform mat4 vp;
uniform float pixels;
void main(){
 gl_Position=vp*vec4(center,1.);
 gl_Position.z-=.24;
 gl_PointSize=clamp(pixels/max(.16,gl_Position.w),3.,80.);
}`
export const lampFragment=`
uniform float gain;
out vec4 frag;
void main(){
 vec2 d=gl_PointCoord-.5;float r=dot(d,d);
 float glow=exp(-27.*r)*.24+exp(-172.*r)*.64+exp(-520.*r);
 frag=vec4(vec3(1.,.727,.395)*gain*glow,1.);
}`


// A sparse fringe of real, wind-animated grass on walkable clearings. Clusters are
// seeded on the world grid, not on the camera, so riding past cannot slide the grass.
export const grassVertex=` 
layout(location=0) in vec2 base;
uniform mat4 vp;
uniform vec3 eye;
uniform float seconds;
out float windward;
out vec3 point;
void main(){
 int corner=gl_VertexID%3,stem=gl_VertexID/3;
 float seed=fract(dot(base,vec2(81.49,127.17))+float(stem)*.38195);
 float turn=seed*6.28318;
 vec2 offset=vec2(cos(turn),sin(turn));
 float tip=corner==2?1.:0.;
 float scale=1.-smoothstep(9.,14.,distance(base,eye.xy));
 float width=.014*scale;
 vec2 end=base+offset*(.028+tip*.033)+vec2(offset.y,-offset.x)*width*(float(corner)-.5)*(1.-tip);
 float gust=sin(seconds*1.62+dot(base,vec2(.098,.174)));
 end+=tip*vec2(.017*sin(seconds*1.93+base.y+base.x*.4)+gust*.023,.011*gust);
 point=vec3(end,(.058+seed*.081)*scale*tip-.006);
 windward=.54+.35*tip+.19*seed;
 gl_Position=vp*vec4(point,1.);
}`
export const grassFragment=` 
in float windward;
in vec3 point;
void main(){
 float light=visibility(point,vec3(0.,0.,1.));
 vec3 shade=mix(vec3(.17,.245,.101),vec3(.603,.739,.266),(.53+.47*light)*(1.-.33*mood.y));
 frag=vec4(shade*(.27+.73*mood.x)*windward,1.);
}`

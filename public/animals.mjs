// +X is forward. Cats, rods, lines and fish share the actor instance buffers.
const {sin,cos,PI,hypot,atan2,min,max}=Math
const white='#fff6da',dark='#212038',pink='#f28189'
const coats={
 ginger:['#eb8a32','#ae4a20','#628c57','#198776'],
 snow:['#f6f4ed','#afbacd','#5290cc','#f3943f'],
 tux:['#29344b','#131724','#ce9e35','#e24c54']
}
const species={
 gold:['#ff9223','#f04818'],silver:['#a6deed','#4e8ba7'],
 green:['#75c69d','#2c7e6c'],koi:['#fff2d9','#eb5624']
}
const smooth=n=>(n=max(0,min(1,n)),n*n*(3-2*n))
export function earMesh(){
  const vertices=[],indices=[]
  const v=[[1,-1,-1],[1,1,-1],[1,0,1],[-1,-1,-1],[-1,1,-1],[-1,0,1]]
  for(const [i,j,k,n] of [[0,1,2,[1,0,0]],[3,5,4,[-1,0,0]],[1,4,5,[0,2,1]],[1,5,2,[0,2,1]],
      [0,2,3,[0,-2,1]],[2,5,3,[0,-2,1]],[0,3,1,[0,0,-1]],[3,4,1,[0,0,-1]]]){
    for(const a of [i,j,k]){indices.push(indices.length);vertices.push(...n,...v[a])}
  }
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}
}
function between(joint,part,root,a,b,w,color,shine=.04){
 const [x,y,z]=b.map((n,i)=>n-a[i]),len=hypot(x,y,z)
 if(len<.00001)return
 const p=joint(root,...a,-atan2(z,hypot(x,y)),0,atan2(y,x))
 part(p,len*.5,0,0,len+w*.7,w,w,color,w*.5,shine)
}
export function animalRenderer(joint,ball,small,rod,ring,wedge,shadow){
 const mouths=new Map()
 function cat(c,time,eye,quality){
   const d=hypot(c.x-eye[0],c.y-eye[1],c.z-eye[2])
   if(d>47)return
   const near=d<12,part=d<6&&quality?ball:small
   const [fur,stripe,iris,collar]=coats[c.id]||coats.ginger
   const base=joint(null,c.x,c.y,c.z,0,0,c.az||0)
   const t=time+(c.id==='tux'?2:c.id==='snow'?4:0)
   const old=mouths.get(c.id)
   const eating=c.eating?1:0
   const feed=old&&t-old.t<.5?old.f+(eating-old.f)*(1-Math.exp(-max(t-old.t,0)*9)):eating
   mouths.set(c.id,{t,f:feed})
   const nod=.5+.5*cos(t*11.8)
   const breath=.009*sin(t*3.3)
   const yaw=sin(t*1.47)*.14+sin(t*.94)*.09
   const head=joint(base,.159+.21*feed,0,.622+breath-feed*(.268+nod*.025),
      -.052+.042*cos(t*2.26)+(.628+.056*nod)*feed, .078*sin(t*1.64)*(1-feed),yaw*(1-feed))
   const kitty=(p,x,y,z,w,l,h,color,shine=.016)=>part(p,x,y,z,w,l,h,color,-1,shine)
   shadow(base,0,0,.014,1.17,.84,.01,'#182137',0,.44)
   shadow(base,.52,0,.015,.53,.54,.01,'#151632',0,.34)
   // Rounded haunches, upright chest, white bib and paws.
   kitty(base,-.095,0,.291,.566,.451,.507+breath,fur)
   const chest=joint(base,.074+.074*feed,0,.388+breath,.21+feed*.53)
   kitty(chest,0,0,0,.349,.378,.493,fur)
   kitty(chest,.095,0,-.033,.211,.28,.387,white)
   part(chest,0,0,.102,.365,.412,.084,collar,-2)
   kitty(chest,.19,0,.067,.067,.071,.082,'#f8b438',.23)
   for(const s of [-1,1]){
     kitty(base,-.106,s*.174,.189,.396,.196,.331,fur)
     kitty(base,-.006,s*.198,.074,.197,.14,.121,white)
     kitty(base,.159,s*.109,.217,.144,.145,.357,fur)
     kitty(base,.198,s*.111,.074,.193,.147,.136,white)
     if(near)for(const j of [-1,1])kitty(base,.28,s*.11+j*.026,.062,.029,.041,.052,'#eadcc9')
   }
   let tail=[-.246,0,.182]
   const n=near?16:8
   for(let i=1;i<=n;i++){
     const h=i/n,p=[-.246-.29*sin(h*2.58)-h*.107,h*(.258+sin(t*2.4+h*1.9)*.17),.182-.074*sin(h*3.9)+.216*h**3+.071*h*h*sin(t*2)]
     const col=h>.88?white:Math.floor(h*10)%2?fur:stripe
     between(joint,small,base,tail,p,.119-.038*h,col)
     tail=p
   }
   // Ear pinnae and inner ear, slightly asymmetric yaw during a blink.
   kitty(head,0,0,0,.472,.56,.448,fur)
   kitty(head,.094,0,-.072,.345,.469,.303,fur)
   for(const side of [-1,1]){
     const ear=joint(head,-.018,side*.184,.179,-.13,side*(-.238+.076*sin(t*3+side)),side*.22)
     wedge(ear,0,0,0,.132,.208,.258,c.id==='snow'?stripe:fur,0)
     wedge(ear,.066,0,.018,.01,.126,.149,'#ea9095',0)
     if(c.id==='ginger')for(const k of [0,1]) {
       const cheek=joint(head,.136,side*.214,-.015-k*.045,.12,-side*.16,side*.62)
       kitty(cheek,0,0,0,.05,.105,.029,stripe)
     }
   }
   for(const side of [-1,0,1]){
     const p=joint(head,.155,side*.077,.155,.833,side*.14,side*.23)
     kitty(p,0,0,0,.042,.042,.133,side===0&&c.id==='tux'?white:stripe)
   }
   const blink=c.eating||c.happy||Math.abs(sin(t*.89))<.071
   for(const side of [-1,1]){
     const eye=joint(head,.212,side*.105,.012,-.06,0,side*.3)
     if(blink){
       for(const s of [-1,1])part(joint(eye,.012,s*.021,0,0,-s*.38),0,0,0,.022,.054,.019,c.id==='tux'?white:dark,.009)
     }else{
       kitty(eye,0,0,0,.062,.096,.116,dark)
       kitty(eye,.014,0,-.008,.055,.081,.095,iris)
       kitty(eye,.027,0,-.001,.046,.058,.091,'#19182d',.16)
       kitty(eye,.049,-.012,.023,.016,.023,.024,'#ffffff',-.32)
       if(near)kitty(eye,.048,.012,-.021,.013,.012,.012,white)
     }
     kitty(head,.23,side*.046,-.082,.097,.131,.111,white)
     if(near){
       kitty(head,.202,side*.154,-.068,.038,.073,.031,'#f29886')
       for(const s of [-1,1])between(joint,rod,head,[.263,side*.068,-.077],[.236,side*.303,-.09+s*.038],.0057,c.id==='tux'?white:'#6c4b40')
     }
   }
   kitty(head,.21,0,-.128,.106,.151,.086,white)
   wedge(joint(head,.278,0,-.057,0,PI),0,0,0,.029,.067,.047,pink,0)
   if(feed>.45)kitty(head,.27,0,-.134,.046,.056,.045*nod+.009,pink)
   else for(const s of [-1,1]){
     between(joint,rod,head,[.274,0,-.088],[.27,.024*s,-.104],.009,dark)
     between(joint,rod,head,[.27,.024*s,-.104],[.278,.049*s,-.092],.009,dark)
   }
   const dish=joint(base,.54,0,0)
   part(dish,0,0,.064,.318,.318,.124,collar,-2)
   part(dish,0,0,.109,.334,.334,.034,white,-2)
   part(dish,0,0,.123,.268,.268,.018,'#845545',-2)
   if(feed>.025)for(let i=0;i<15;i++){
     const a=2.4*i,r=.025*Math.sqrt(i)
     small(dish,r*cos(a),r*sin(a),.134+.034*(1-r*7),.055,.049,.04,i%3?'#a85c28':'#efbb5a',-1)
   }
   if(c.happy||c.eating){
     const token=joint(base,.012,0,1.095+.039*sin(4*t),0,0,atan2(eye[1]-c.y,eye[0]-c.x)-(c.az||0))
     const size=.198+.013*sin(7*t)
     for(const s of [-1,1])kitty(token,0,s*size*.223,.028,.076,size*.573,size*.556,'#ff3860',-.29)
     wedge(joint(token,0,0,-.034,0,PI),0,0,0,.068,size*.92,.136,'#ff3860',0,-.29)
     kitty(token,.038,-.056,.046,.012,.03,.027,'#fff0d8',-.41)
   }
 }

 function tackle(root,actor,now,firstPerson=false){
   const fishing=actor.fishing
   const [tx,ty,tz]=fishing.target
   const dx=tx-actor.x,dy=ty-actor.y
   const target=[dx*root[0]+dy*root[1],dx*root[3]+dy*root[4],tz-actor.z]
   const t=max(0,(now-fishing.since)*.001)
   const nibble=fishing.phase==='bite',land=fishing.phase==='caught'
   const release=land?smooth((t-2.16)/.6):0
   const cast=!land&&!nibble?1-smooth(t/.54):0
   const jerk=nibble?sin(t*24):0, lift=land?smooth(t/.42)*(1-release):cast*.68
   const hand=[.344-.07*lift,-.177,1.001+.158*lift+.011*sin(now*.003)]
   const pitch=.356+(firstPerson?.625:.702)*lift+.022*sin(now*.003)-.054*jerk
   const bearing=firstPerson?-.106:-.365-.26*lift
   const crank=[hand[0]-.03*cos(pitch),hand[1]+.16,hand[2]-.105+.038*cos(land?t*19:0)]
   const shaft=h=>[hand[0]+h*2.78*cos(pitch)*cos(bearing),hand[1]+h*2.78*cos(pitch)*sin(bearing),
     hand[2]+h*2.78*sin(pitch)-h*h*(.22+.224*lift+(nibble?.15+.056*jerk:0))]
   const bob=land?0:nibble?.04+.08*jerk:.116+.021*sin(t*3.6)
   const tip=shaft(1)
   const pull=land?smooth(t/.92)*(1-release):cast
   const lure=target.map((n,i)=>n+(tip[i]-n)*pull)
   lure[0]+=.131*sin(t*3.9)*pull
   lure[1]+=.193*cos(t*4.1)*pull
   lure[2]=target[2]+bob+pull*(tip[2]-1.28-target[2])+sin(PI*pull)*(release?.51:1.08)
   return {root,t,land,lift,shaft,target,hand,crank,tip,lure,nibble,jerk,release,cast,kind:fishing.kind,size:fishing.size}
 }
 function fishingGear(rig){
   const {t,land,shaft,target,hand,crank,tip,lure,root,nibble,jerk,kind,size,release,cast}=rig
   const carbon='#2e3747',copper='#f1b23c'
   const stick=(a,b,w,color,shine)=>between(joint,rod,root,a,b,w,color,shine)
   stick(shaft(-.137),shaft(.096),.052,'#705036')
   stick(shaft(-.15),shaft(-.141),.065,carbon)
   stick(shaft(.07),shaft(.114),.055,copper)
   for(let i=1;i<15;i++){
     const a=shaft(i/15),b=shaft((i+1)/15)
     stick(a,b,.027-.015*i/15,i%5===0?'#c04024':carbon,.19)
     if(i%4===2)stick(a,shaft((i+.17)/15),.036-i*.0012,copper)
   }
   const reel=joint(root,hand[0],hand[1],hand[2]-.108)
   small(reel,0,0,0,.146,.102,.146,carbon,-2)
   ring(reel,0,.059,0,.137,.022,.137,copper,.011)
   stick([hand[0],hand[1],hand[2]-.103],crank,.027,carbon)
   // The leader slackens between bites and straightens on retrieval.
   let prev=tip
   for(let i=1;i<=8;i++){
     const u=i/8,next=tip.map((n,j)=>n+(lure[j]-n)*u)
     next[2]-=sin(PI*u)*(land?.014:nibble?.05:.24)
     stick(prev,next,.009,'#fbfbdd',-.07)
     prev=next
   }
   const cork=joint(root,...lure,.15+(nibble?.24*jerk:0))
   small(cork,0,0,.012,.098,.098,.163,'#ff4a24',-1,-.14)
   small(cork,0,0,-.015,.101,.101,.043,'#ffefa3',-2,-.12)
   small(cork,0,0,.119,.024,.024,.102,copper,-2)
   if((!land&&cast<.07)||(land&&(t<1||release>.84))){
     const water=joint(root,...target,0,PI/2)
     for(let j=0;j<2;j++){
       const u=(t*(nibble?1.15:.43)+j*.5)%1,w=.23+u*.85
       ring(water,0,.026,0,w,.033,w,'#a6f5fa',.012*(1-u)+.003,-.22)
     }
     if(nibble||land)for(let j=0;j<8;j++){
       const u=(t*1.96+j/8)%1,r=.14+u*.26
       small(water,cos(j*2.4)*r,.017+.19*sin(u*PI),sin(j*2.4)*r,.035,.078,.041,'#d6ffff',-1,-.14)
     }
   }
   if(!land||release>.96)return
   const [scales,fin]=species[kind]||species.gold
   const angle=.29*sin(t*14)
   const scale=min(1.16,max(.60,.45+(size??45)/83))
   const fish=joint(root,lure[0],lure[1],lure[2]-.285*scale-.065,-PI/2+angle,0,PI/2+.4*sin(t*2.1))
   for(let i=0;i<9;i++)fish[i]*=scale
   const tail=joint(fish,-.216,0,0,0,0,.55*sin(t*17))
   ball(fish,0,0,0,.55,.185,.284,scales,-1,.34)
   ball(fish,.047,0,-.051,.444,.184,.195,'#fff1c8',-1,.21)
   ball(fish,.262,0,0,.066,.076,.063,fin,-1)
   ball(fish,-.044,0,.123,.227,.036,.109,fin,-1)
   for(const s of [-1,1]){
     ball(joint(tail,-.08,0,.036*s,s*.53),0,0,0,.204,.049,.102,fin,-1)
     ball(joint(fish,.011,.09*s,-.035,-.35,0,-s*.43),0,0,0,.145,.044,.073,fin,-1)
     ball(fish,.158,s*.076,.034,.047,.03,.047,dark,-1)
     small(fish,.166,s*.092,.041,.013,.008,.014,white,-1)
     if(kind==='koi')for(let i=0;i<2;i++)ball(fish,.072-.17*i,s*.076,.053,.096,.027,.101,fin,-1)
   }
 }
 function wildlife(items,time,eye,quality){
   if(!items?.length)return
   for(const a of items){
     const t=time+a.phase
     if(a.kind==='egret'){
       const wing=.76*sin(t*6.35)*smooth(.64+sin(t*1.42))+.12
       const root=joint(null,a.x,a.y,a.z,-.09*sin(t),.22,a.az)
       small(root,0,0,0,.43,.16,.173,white,-1)
       small(root,.19,0,.072,.19,.12,.117,white,-1)
       small(root,.292,0,.071,.117,.033,.04,'#e6a84c',-1)
       for(const s of [-1,1]){
         const h=joint(root,.02,.063*s,0,0,wing*s)
         small(h,0,.14*s,0,.211,.424,.053,white,-1)
         const outer=joint(h,0,.31*s,0,0,s*(-.45+.26*cos(t*6.35)),s*.24)
         small(outer,0,.18*s,0,.175,.496,.043,'#eceef6',-1)
         if(quality>0)for(let j=0;j<3;j++)small(outer,-.086+j*.043,s*(.25+.038*j),-.009,.067,.179,.032,'#a3adba',-1)
         small(root,-.208,.04*s,-.013,.232,.044,.029,dark,-1)
       }
     }else if(a.kind==='fish'){
       const {jump,index}=a,angle=.55*sin(9.1*t)
       const root=joint(null,a.x,a.y,a.z,jump<.25?-.72*cos(jump*4*PI):0,0,a.az)
       const [body,fin]=species[['koi','gold','silver','green'][index%4]]
       small(root,0,0,0,.422,.11,.148,body,-1,.28)
       small(root,.056,0,.048,.135,.088,.074,fin,-1,.23)
       const tail=joint(root,-.183,0,0,0,0,angle)
       for(const s of [-1,1]){
         small(joint(tail,-.057,0,.019*s,s*.41),0,0,0,.157,.039,.062,fin,-1)
         small(root,.145,s*.038,.036,.031,.026,.032,dark,-1)
       }
       if(jump>.235&&jump<.52){
         const u=(jump-.235)/.285,w=.29+u*.79
         ring(joint(null,a.x,a.y,-.165,0,PI/2),0,0,0,w,.013,w,'#a4d4cb',.013-.009*u,-.055)
       }
     }else if(a.kind==='stray'){
       const root=joint(null,a.x,a.y,a.z,0,0,a.az)
       const fur='#937e70',stripe='#665140',gait=sin(t*8)
       const head=joint(root,.199,0,.376+.015*gait,.063,0,.16*sin(t*2.8))
       shadow(root,0,0,.011,.72,.46,.01,'#182137',0,.43)
       small(root,-.039,0,.277,.526,.198,.238,fur,-1)
       small(head,0,0,0,.212,.243,.214,fur,-1)
       small(head,.082,0,-.046,.089,.125,.076,white,-1)
       for(const s of [-1,1]){
         wedge(head,0,.078*s,.104,.067,.094,.114,stripe,0)
         small(head,.094,.052*s,.017,.023,.025,.031,dark,-1)
         for(const j of [-1,1]){
           const leg=joint(root,-.041+.155*j,s*.063,.218,s*j*.52*gait)
           small(leg,0,0,-.074,.078,.073,.213,fur,-1)
           small(leg,.01,0,-.173,.091,.064,.076,white,-1)
         }
       }
       let prev=[-.245,0,.307]
       for(let j=1;j<=6;j++){
         const next=[-.245-.15*sin(j*.41),.062*sin(t*2.1+j*.4),.307+j*.059]
         between(joint,small,root,prev,next,.057,j===6?white:j%2?fur:stripe)
         prev=next
       }
     }
   }
 }
 return {cat,tackle,fishingGear,wildlife}
}


import {section,facet} from './sheetMesh.mjs'

// One instanced mesh per garment dye and a second for the fixed trim. Pieces
// sharing the same pivot are joined once, never assembled again in a draw loop.
const white='#ffffff',navy='#243758',silver='#cad0db',gold='#edb064'
const minus=(a,b)=>a.map((v,i)=>v-b[i])
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
function pieces(name){
  const vertices=[],indices=[],tint=[]
  function append(shape,ink=1){
    const base=vertices.length/6
    const rgb=typeof ink==='number'?[ink,ink,ink]:[1,3,5].map(i=>parseInt(ink.slice(i,i+2),16)/255)
    vertices.push(...shape.vertices)
    for(const i of shape.indices)indices.push(i+base)
    for(let j=0;j<shape.vertices.length;j+=6)tint.push(...rgb)
  }
  function loop(rows,n=8,power=.65,ink=1){
    append(section(name,rows,n,{power}),ink)
  }
  // Flat cloth appliqués, viewed from a signed principal axis (1 = front).
  function panel(points,ink=1,axis=1){
    const tris=[]
    for(let i=1;i<points.length-1;i++){
      const normal=cross(minus(points[i],points[0]),minus(points[i+1],points[0]))
      const d=normal[Math.abs(axis)-1]*axis
      if(Math.abs(d)>1e-10)tris.push(d>0?[0,i,i+1]:[0,i+1,i])
    }
    if(tris.length)append(facet(name,points,tris),ink)
  }
  // The two long edges wrap both shoulders, then turn under the arms.
  function strap(path,ink=1){
    const pts=[],tris=[]
    for(let i=0;i<path.length;i++){
      const [x,y,z,dx,dy,dz=0]=path[i]
      const dir=minus(path[Math.min(path.length-1,i+1)].slice(0,3),path[Math.max(0,i-1)].slice(0,3))
      const n=cross(dir,[dx,dy,dz]),len=Math.hypot(...n)
      const [nx,ny,nz]=n.map(v=>v*.004/len)
      for(const [s,k] of [[1,1],[-1,1],[-1,-1],[1,-1]])
        pts.push([x+dx*s+nx*k,y+dy*s+ny*k,z+dz*s+nz*k])
      if(i)for(let j=0;j<4;j++){
        const a=(i-1)*4+j,b=(i-1)*4+(j+1)%4
        tris.push([a,b,a+4],[a+4,b,b+4])
      }
    }
    append(facet(name,pts,tris),ink)
  }
  function complete(){
    return {name:'student-wear40-'+name,material:'sheet',vertices:new Float32Array(vertices),
      indices:new Uint16Array(indices),tint:new Float32Array(tint)}
  }
  return {loop,panel,strap,complete}
}

const trunk=[
  [.098,.071,.112],[.125,.094,.15],[.154,.096,.15],[.18,.102,.159],
  [.265,.108,.165],[.337,.116,.178],[.404,.103,.204],[.42,.096,.21],
  [.444,.089,.189],[.463,.074,.125],[.48,.057,.061]]
function chestRadius(z,k){
  const i=Math.max(1,trunk.findIndex(r=>r[0]>=z))
  const a=trunk[i-1],b=trunk[i]
  return a[k]+(b[k]-a[k])*(z-a[0])/(b[0]-a[0])
}
function front(y,z,extra=.002){
  const f=Math.min(1,Math.abs(y)/chestRadius(z,2))
  return [chestRadius(z,1)*(1-f**(2/.74))**(.74/2)+extra,y,z]
}
function blouse(id){
  const a=pieces('top-'+id),b=pieces('trim-'+id)
  a.loop(trunk,12,.74)
  function band(y,w,levels,ink,offset=.003){
    for(let i=1;i<levels.length;i++){
      const l=levels[i-1],h=levels[i]
      b.panel([front(y-w,l,offset),front(y+w,l,offset),front(y+w,h,offset),front(y-w,h,offset)],ink)
    }
  }
  if(id===0||id===3||id===4){
    const knit=id===3,denim=id===4
    const zEnd=knit?.317:.417
    const zTop=knit?.465:.473
    const w=knit?.076:.05
    // Lapels folded out over the V opening. The tinted underside delineates
    // white fabric against white fabric without a texture or transparency.
    for(const s of [-1,1]){
      if(knit){
        let prev=0,start=zEnd
        for(const hi of [.337,.404,.444,zTop]){
          const next=s*w*(hi-zEnd)/(zTop-zEnd)
          b.panel([front(0,start,.007),front(prev,start,.007),front(next,hi,.007),front(0,hi,.007)],white)
          a.panel([front(prev,start,.011),front(prev+s*.013,start,.01),front(next+s*.013,hi,.01),front(next,hi,.011)],.78)
          prev=next;start=hi
        }
      }else{
        b.panel([front(0,zEnd,.009),front(s*(denim?w:.04),zTop,.011),front(0,.479,.009)],'#ffd9c0')
        if(!denim){
          // Standing collar, folded point, and narrow cast shadows on the placket.
          const tip=[.127,.052*s,.386],fold=[.104,.099*s,.449],peak=[.042,.052*s,.499],v=[.117,.003*s,.421]
          a.panel([[.025,.057*s,.481],peak,fold,[.087,.095*s,.453]],.75)
          a.panel([peak,fold,tip,v],.79)
          a.panel([[.048,.052*s,.497],[.108,.095*s,.451],[.129,.052*s,.393],[.121,.005*s,.422]],1.05)
          a.panel([[.048,.052*s,.497],[.121,.005*s,.422],[.098,.022*s,.462]],.87)
          a.panel([front(.026*s,.149),front(.072*s,.206),front(.052*s,.15)],.87)
          a.panel([front(.077*s,.149),front(.097*s,.235),front(.104*s,.165)],.93)
          a.panel([front(.033*s,.349),front(.095*s,.353),front(.055*s,.346)],.9)
        }else{
          a.panel([[.05,s*.048,.478],[.095,s*.097,.445],[.118,s*.051,.385],[.118,s*.003,.422]],.68)
          a.panel([[.053,s*.048,.48],[.097,s*.093,.446],[.121,s*.052,.393],[.121,s*.004,.423]],1.02)
        }
      }
      if(denim){
        a.panel([[.12,s*.028,.344],[.112,s*.106,.344],[.103,s*.106,.28],[.114,s*.068,.265],[.12,s*.028,.28]],.81)
        a.panel([[.123,s*.028,.345],[.115,s*.106,.345],[.114,s*.106,.328],[.125,s*.028,.328]],1.09)
      }
    }
    if(id===0){
      a.loop([[.456,.071,.088],[.474,.069,.076],[.495,.057,.061]],10,.85,.88)
      band(.01,.0011,[.15,.18,.265,.337,.39],'#d4d4df')
    }
    band(-.009,.0016,[.146,.18,.265,.337,zEnd],denim?'#cfb389':knit?'#ab7781':'#c8c9d1')
    for(const z of knit?[.178,.236,.294]:[.183,.245,.307,.369]){
      const r=knit?.009:.0058
      const x=front(0,z,.005)[0]
      b.panel(Array.from({length:6},(_,i)=>[x,r*Math.cos(i*Math.PI/3),z+r*Math.sin(i*Math.PI/3)]),
        denim?gold:knit?'#966451':'#95a1b7')
      if(id===0)b.panel([[x+.002,-.003,z],[x+.002,0,z-.003],[x+.002,.003,z],[x+.002,0,z+.004]],white)
    }
  }else if(id===1){
    a.loop([[.32,.026,.055,-.11],[.371,.06,.14,-.119],[.434,.071,.16,-.105],[.48,.058,.129,-.076],[.495,.045,.108,-.067]],10,.81,.86)
    a.loop([[.446,.091,.125],[.474,.102,.131],[.492,.093,.105]],10,.79,1.04)
    for(const s of [-1,1]){
      band(.042*s,.0038,[.301,.337,.404,.448],white,.008)
      band(.042*s,.005,[.298,.315],gold,.01)
    }
    a.loop([[.151,.009,.095,.096],[.201,.014,.103,.1],[.25,.011,.073,.10],[.253,.008,.067,.1]],8,.5,.88)
  }else if(id===2){
    for(const z of [.174,.233,.292,.351,.41])
      b.loop([z,z+.015].map(h=>[h,chestRadius(h,1)+.002,chestRadius(h,2)+.002]),12,.74,navy)
    b.loop([[.463,.077,.107],[.481,.067,.079]],10,.7,navy)
  }else{
    a.loop([[.447,.087,.11],[.46,.089,.104],[.505,.076,.082],[.512,.07,.08]],10,.72)
    band(0,.004,[.149,.18,.265,.337,.404,.426],white)
    for(const s of [-1,1])b.panel([[.12,s*.006,.325],[.108,s*.13,.37],[.107,s*.13,.385],[.121,s*.006,.34]],white)
    b.panel([[.109,-.007,.383],[.109,.007,.383],[.098,.007,.424],[.098,-.007,.424]],silver)
  }
  return [a.complete(),b.complete()]
}

function ribbon(){
  const b=pieces('bow')
  for(const s of [-1,1]){
    const u=[.137,.008*s,.418],v=[.137,.065*s,.443],w=[.138,.065*s,.393]
    const m=[.151,.039*s,.419],edge=[.147,.071*s,.418]
    b.panel([[.124,.006*s,.416],[.125,.025*s,.417],[.128,.044*s,.337],[.128,.024*s,.329]],'#b61f37')
    b.panel([[.127,.009*s,.41],[.128,.021*s,.408],[.131,.04*s,.34],[.131,.031*s,.337]],'#ef4847')
    b.panel([[.132,.012*s,.403],[.132,.014*s,.406],[.132,.036*s,.343],[.132,.033*s,.342]],'#ffab89')
    b.panel([u,v,m],'#f9524c')
    b.panel([u,m,w],'#9e1e37')
    b.panel([v,m,edge],'#fa6557')
    b.panel([w,m,edge],'#d6313b')
    b.panel([w,edge,v,[.12,.064*s,.435],[.124,.063*s,.4]],'#8e2137',2*s)
    b.panel([[.142,.014*s,.423],[.154,.038*s,.42],[.148,.058*s,.427]],'#be2838')
    b.panel([[.141,.058*s,.437],[.15,.063*s,.418],[.142,.058*s,.398],[.141,.055*s,.4],[.149,.059*s,.418],[.141,.055*s,.435]],'#ffab87')
  }
  b.loop([[.404,.02,.012,.114],[.43,.023,.013,.113]],6,.65,'#a52032')
  b.loop([[.401,.009,.01,.14],[.406,.014,.014,.14],[.427,.015,.015,.14],[.433,.008,.011,.14]],6,.54,'#d82a3e')
  return b.complete()
}

function buckle(){
  const b=pieces('buckle')
  b.panel([[.113,-.023,.115],[.113,.023,.115],[.113,.023,.142],[.113,-.023,.142]],'#c5cedb')
  b.panel([[.115,-.017,.119],[.115,.017,.119],[.115,.017,.138],[.115,-.017,.138]],'#202e46')
  b.panel([[.117,-.018,.126],[.117,.003,.126],[.117,.003,.131],[.117,-.018,.131]],silver)
  return b.complete()
}

function scarf(){
  const a=pieces('scarf')
  a.loop([[.427,.086,.125],[.452,.121,.144],[.484,.119,.144],[.504,.096,.115]],10,.78)
  a.loop([[.216,.011,.031,.147,-.072],[.229,.014,.034,.146,-.072],[.398,.018,.035,.132,-.049],[.469,.016,.032,.107,-.039]],8,.51,.94)
  return a.complete()
}

// Only one dye batch for distant backpacks. Small hardware would flicker
// below a pixel, but keep the same pocket depth and both shoulder straps.
function distantPack(){
  const a=pieces('bag-0-distant')
  a.loop([[.089,.064,.144,-.172],[.125,.081,.15,-.172],
    [.345,.079,.146,-.172],[.424,.051,.1,-.162]],8,.55)
  a.loop([[.12,.024,.112,-.259],[.246,.025,.116,-.259],[.265,.01,.095,-.259]],8,.51,.86)
  for(const s of [-1,1]){
    a.strap([[-.156,.096*s,.406,0,.024],[-.035,.132*s,.467,0,.024],[.045,.13*s,.465,0,.024],
      [.104,.133*s,.415,-.008*s,.023],[.1,.112*s,.265,-.008*s,.021],
      [0,.165*s,.17,0,0,-.016*s],[-.138,.139*s,.131,0,0,-.016*s]])
  }
  return [a.complete()]
}
function pack(id){
  const a=pieces('bag-'+id),b=pieces('bag-trim-'+id)
  if(id===0){
    a.loop([[.089,.052,.126,-.172],[.106,.077,.145,-.172],[.142,.079,.147,-.172],
      [.335,.079,.146,-.172],[.386,.072,.138,-.168],[.421,.054,.112,-.162],[.435,.033,.071,-.155]],12,.55)
    // Reinforced base and separate gussets keep the silhouette round under side lighting.
    a.loop([[.088,.052,.126,-.172],[.106,.079,.147,-.172],[.126,.081,.149,-.172]],12,.55,.69)
    a.loop([[.119,.014,.102,-.259],[.135,.027,.117,-.259],[.239,.027,.119,-.259],
      [.255,.025,.115,-.259],[.265,.01,.095,-.259]],8,.51,.88)
    for(const s of [-1,1]){
      a.loop([[.108,.03,.009,-.171,.139*s],[.126,.052,.022,-.171,.14*s],
        [.235,.047,.021,-.171,.14*s],[.245,.046,.018,-.171,.14*s]],8,.59,.83)
      a.loop([[.231,.05,.023,-.171,.14*s],[.246,.049,.022,-.171,.14*s]],8,.59,.59)
      b.panel([[-.208,.163*s,.193],[-.132,.163*s,.193],[-.132,.163*s,.202],[-.208,.163*s,.202]],'#90aac9',s*2)
      a.strap([[-.159,.095*s,.403,0,.023],[-.122,.107*s,.432,0,.023],
        [-.09,.119*s,.442,0,.023],[-.037,.132*s,.465,0,.024],[.026,.13*s,.465,0,.024],
        [.068,.132*s,.453,-.004*s,.024],[.091,.134*s,.421,-.008*s,.023],
        [.108,.118*s,.344,-.008*s,.021],
        [.093,.112*s,.265,-.008*s,.021],[.066,.143*s,.195,-.006*s,.009,-.017*s],
        [0,.165*s,.17,0,0,-.016*s],[-.138,.139*s,.131,0,0,-.016*s]])
      // Stitched edge, metal adjuster and a short end of webbing on each shoulder strap.
      for(const side of [-1,1]){
        const strip=(dx,y,z)=>[dx-.006*side,(y+side*.017)*s,z]
        b.panel([strip(.099,.134,.421),strip(.115,.118,.344),
          strip(.114,.118-side*.003,.344),strip(.098,.134-side*.003,.421)],'#7087a8')
        b.panel([strip(.115,.118,.344),strip(.101,.112,.27),
          strip(.1,.112-side*.003,.27),strip(.114,.118-side*.003,.344)],'#7087a8')
      }
      b.panel([[.11,s*.088,.247],[.097,s*.134,.247],[.101,s*.134,.278],[.114,s*.088,.278]],navy)
      b.panel([[.113,s*.093,.253],[.102,s*.13,.253],[.104,s*.13,.272],[.116,s*.093,.272]],silver)
      b.panel([[.114,s*.097,.257],[.106,s*.125,.257],[.107,s*.125,.266],[.118,s*.097,.266]],navy)
      b.panel([[.102,s*.1,.247],[.097,s*.126,.247],[.082,s*.149,.2],[.087,s*.133,.196]],'#253554')
      // Upper zip follows the bag's curved perimeter. The gold sliders meet at the crown.
      const curve=[[-.247,.128,.269],[-.246,.126,.336],[-.234,.116,.38],[-.22,.088,.41],[-.218,.049,.416],[-.218,0,.417]]
      for(let i=1;i<curve.length;i++){
        const [x,y,z]=curve[i-1],[xx,yy,zz]=curve[i]
        b.panel([[x,s*y,z],[xx,s*yy,zz],[xx-.001,s*yy*.946,zz-.007],[x-.001,s*y*.946,z-.007]],'#1d304e',-1)
      }
      b.panel([[-.222,.011*s,.417],[-.222,.023*s,.417],[-.245,.036*s,.383],[-.245,.026*s,.381]],gold,-1)
      b.panel([[-.244,.028*s,.388],[-.244,.032*s,.389],[-.24,.028*s,.396]],'#996037',-1)
    }
    a.strap([[-.184,-.049,.412,.015,0],[-.168,-.042,.446,.014,0],[-.166,-.025,.455,.014,0],
      [-.166,.025,.455,.014,0],[-.168,.042,.446,.014,0],[-.184,.049,.412,.015,0]],.82)
    const patch=(x,y,z,w,h,color)=>b.panel([[x,y,z],[x,y+w,z],[x,y+w,z+h],[x,y,z+h]],color,-1)
    // Woven patch with two peaks, visible on the back even at playing distance.
    patch(-.253,-.044,.303,.088,.047,navy)
    patch(-.255,-.04,.307,.08,.039,'#ffedca')
    b.panel([[-.256,.032,.312],[-.256,.011,.34],[-.256,-.013,.312]],'#315587',-1)
    b.panel([[-.257,.007,.312],[-.257,-.011,.332],[-.257,-.032,.312]],'#6487a6',-1)
    patch(-.258,-.029,.332,.008,.008,'#ec7c53')
    patch(-.253,-.102,.279,.204,.009,navy)
    patch(-.254,-.097,.287,.194,.003,'#91abd0')
    // Piping and zip across the front pocket. The right pull carries a small star charm.
    patch(-.288,-.1,.223,.2,.01,'#152642')
    patch(-.289,-.097,.233,.194,.003,'#809fc0')
    patch(-.288,-.093,.143,.186,.004,'#48658f')
    patch(-.29,.068,.223,.016,.012,silver)
    b.panel([[-.291,.076,.227],[-.291,.085,.227],[-.292,.077,.194],[-.292,.068,.195]],gold,-1)
    b.panel([[-.293,-.071,.229],[-.293,-.083,.228],[-.293,-.085,.198],[-.293,-.079,.198]],silver,-1)
    b.loop([[.196,.004,.004,-.295,-.082],[.22,.008,.005,-.29,-.078],[.23,.006,.006,-.286,-.077]],5,.62,silver)
    const center=[-.302,-.083,.184]
    const star=Array.from({length:10},(_,i)=>{
      const r=i%2?.011:.023,a=i*Math.PI/5
      return [-.295,center[1]+r*Math.sin(a),center[2]+r*Math.cos(a)]
    })
    for(let j=0;j<10;j++)b.panel([center,star[j],star[(j+1)%10]],j%2?'#e79540':'#ffdc75',-1)
  }else if(id===1){
    a.loop([[.026,.043,.109,-.137,.218],[.043,.061,.132,-.137,.218],[.287,.05,.146,-.137,.218],[.297,.046,.142,-.137,.218]],8,.5)
    a.strap([[-.149,.107,.282,0,.014],[-.089,.125,.44,0,.014],[.004,.136,.469,0,.014],
      [.097,.125,.43,0,.014],[.113,.129,.335,0,.014],[.06,.175,.278,.014,0],
      [-.067,.264,.265,.01,.012]])
    function mark(y,z,w,h){
      b.panel([[-.204,y,z],[-.204,y+w,z],[-.204,y+w,z+h],[-.204,y,z+h]],navy,-1)
    }
    mark(.284,.11,.01,.079);mark(.246,.18,.044,.01);mark(.254,.145,.038,.01)
    mark(.193,.18,.04,.01);mark(.193,.11,.04,.01)
    b.panel([[-.204,.233,.182],[-.204,.223,.182],[-.204,.193,.118],[-.204,.203,.118]],navy,-1)
    mark(.134,.11,.01,.08);mark(.17,.11,.01,.08);mark(.143,.11,.028,.01)
  }else{
    a.loop([[.069,.034,.087,-.126,-.144],[.08,.055,.106,-.126,-.144],
      [.233,.054,.106,-.126,-.144],[.246,.044,.098,-.126,-.144]],8,.56)
    a.loop([[.156,.009,.084,-.183,-.144],[.236,.013,.096,-.183,-.144]],8,.55,.84)
    b.panel([[-.2,-.167,.168],[-.2,-.121,.168],[-.2,-.121,.192],[-.2,-.167,.192]],gold,-1)
    a.strap([[-.129,.0,.229,0,.014],[-.12,.092,.371,0,.014],[-.047,.135,.456,0,.014],
      [.032,.135,.467,0,.014],[.09,.119,.442,0,.014],[.11,.105,.41,0,.014],[.136,.038,.33,0,.014],
      [.12,-.06,.231,0,.014],[.07,-.146,.175,-.016,0],[-.09,-.186,.165,-.015,0]])
  }
  return [a.complete(),b.complete()]
}

function footwear(id,distant=false){
  const key=distant?id+'-distant':id
  const a=pieces('shoe-'+key),b=pieces('sole-'+key)
  const loafer=id===2,canvas=id===1,outsole=loafer?'#302c3b':'#c9ccd3'
  const z=canvas?-.053:loafer?-.055:-.047
  if(distant){
    b.loop([[-.07,.117,.051,.037],[z,.12,.053,.037]],8,.75,outsole)
    a.loop([[z-.002,.118,.052,.037],[-.02,.108,.05,.031],[.02,.056,.045,-.006]],8,.79)
    return [a.complete(),b.complete()]
  }
  // Ankle origin at 70 mm. The outside of the outsole spans -83..157 mm.
  b.loop([[-.07,.114,.047,.037],[-.064,.12,.053,.037],[z,.12,.053,.037]],12,.75,outsole)
  a.loop([[z-.002,.118,.052,.037],[z+.012,.116,.052,.037],[-.021,.109,.05,.031],
    [.007,.077,.048,.005],[.02,.056,.045,-.006]],12,.79)
  for(const s of [-1,1]){
    b.panel([[-.035,s*.051,-.025],[.012,s*.055,-.041],[.012,s*.055,-.03],[-.038,s*.05,-.015]],
      loafer?'#8e775d':canvas?'#efe5c7':'#7186ac',s*2)
    b.panel([[.012,s*.055,-.041],[.083,s*.051,-.032],[.076,s*.05,-.022],[.012,s*.055,-.03]],
      loafer?'#8e775d':canvas?'#efe5c7':'#7186ac',s*2)
  }
  if(loafer){
    b.panel([[.048,-.033,.014],[.065,-.033,.012],[.065,.033,.012],[.048,.033,.014]],'#af926a',3)
  }else{
    if(canvas)b.loop([[-.057,.033,.042,.12],[-.034,.035,.042,.12],[-.024,.029,.038,.119],[-.017,.011,.027,.111]],8,.71,'#fffaed')
    // The blue tongue follows the slope of the toe cap; each lace crosses
    // over it at a small angle so both remain visible in orthographic views.
    if(!canvas){
      b.loop([[-.048,.12,.053,.037],[-.043,.119,.053,.037]],12,.75,'#7a90ac')
      // Folded heel panel and toe cap use the last of the 24 cm silhouette.
      b.panel([[-.083,-.029,-.044],[-.083,.029,-.044],[-.081,.028,-.021],[-.071,.022,-.006],[-.071,-.022,-.006],[-.081,-.028,-.021]],'#b3c3d8',-1)
      b.panel([[-.083,-.011,-.03],[-.083,.011,-.03],[-.083,.011,-.021],[-.083,-.011,-.021]],'#526891',-1)
      b.panel([[-.083,-.011,-.021],[-.083,.011,-.021],[-.073,.011,.004],[-.073,-.011,.004]],'#526891',-1)
      b.panel([[-.078,-.011,-.008],[-.078,.011,-.008],[-.081,.011,-.014],[-.081,-.011,-.014]],white,-1)
      for(const s of [-1,1]){
        b.panel([[-.068,s*.04,-.036],[-.032,s*.051,-.038],[-.04,s*.051,-.014],[-.062,s*.041,-.007]],'#b3c3d8',s*2)
        b.panel([[.05,s*.046,.007],[.122,s*.04,-.022],[.109,s*.045,-.033],[.046,s*.05,-.003]],'#d4d9e4',2*s)
        b.panel([[.114,s*.042,-.035],[.148,s*.027,-.038],[.134,s*.034,-.026],[.112,s*.043,-.028]],'#becce0',s*2)
      }
      b.panel([[.157,-.024,-.044],[.157,.024,-.044],[.148,.033,-.024],[.148,-.033,-.024]],'#dee4f1')
      b.panel([[.051,-.033,.019],[.083,-.039,.009],[.083,.039,.009],[.051,.033,.019]],'#7a8eaf',3)
      b.panel([[.083,-.039,.009],[.115,-.034,-.008],[.115,.034,-.008],[.083,.039,.009]],'#7a8eaf',3)
    }
    for(let i=0;i<4;i++){
      const x=.055+i*.014
      const z=u=>Math.min(.02,.022-.35*(u-.05)-.18*Math.max(0,u-.083))
      for(const s of [-1,1]){
        const u=x+.01
        b.panel([[x,-.031*s,z(x)],[x+.005,-.031*s,z(x+.005)],[u+.005,.031*s,z(u+.005)],[u,.031*s,z(u)]],s<0?'#d8e1ed':white,3)
      }
    }
  }
  return [a.complete(),b.complete()]
}

export function createStudentWear({joint,mesh}){
  const tops=new Map(),bags=new Map(),shoes=new Map()
  // The 48 cm trunk overlaps the hips. Its tucked tail sits inside the
  // waistband and shares the trouser dye also when the legs separate.
  const tail=mesh(section('student-wear40-tuck',[[0,.031,.056],[.087,.072,.112],[.115,.084,.127]],8,{power:.76}))
  const bow=mesh(ribbon()),wrap=mesh(scarf()),clasp=mesh(buckle())
  function draw(cache,make,id,frame,dye,detail){
    const distant=!detail&&id===0&&(make===pack||make===footwear)
    const key=distant?'distant':id
    if(!cache.has(key)){
      const shapes=distant&&make===pack?distantPack():make(id,distant)
      cache.set(key,shapes.map(shape=>mesh(shape)))
    }
    const [fabric,trim]=cache.get(key)
    fabric(frame,dye,.003)
    if(detail||make===footwear||make===blouse&&id===2)trim(frame,white,.002)
  }
  return {
    torso(chest,dress,female,detail){
      tail(chest,dress.bottomColor,.003)
      draw(tops,blouse,dress.top,chest,dress.topColor,detail)
      if(detail&&dress.bottom<2)clasp(chest,white,.002)
      if(dress.accessory===2)wrap(chest,dress.accColor,.003)
      else if(female&&dress.top===0)bow(chest,white,.002)
    },
    bag(chest,dress,detail){
      draw(bags,pack,dress.bag,chest,dress.bagColor,detail)
      return joint(chest,...[[-.172,0,.26],[-.137,.218,.162],[-.126,-.144,.157]][dress.bag])
    },
    shoe(boot,dress,s,detail){
      draw(shoes,footwear,dress.shoes,boot,dress.shoesColor,detail)
    }
  }
}

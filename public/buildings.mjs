// Additional indoor floors occupy the unused bottom 256 px of the shared atlas.
// The visitor centre, diorama and stacks are illustrative, not measured floor plans.
const {sin,cos,PI}=Math
const brass=0xd8ac64, dark=0x233946, pine=0x135751, parchment=0xf6e7cf
const gateTitle=[0,1248,167,32],gateLabel=[167,1248,133,32]
const signRect=i=>[576+490*i,1792,490,137]
const stripRect=i=>[576+245*(i%6),1929+59*Math.floor(i/6),245,59]
export const studyUp=stripRect(0)
export const floorRect=i=>i<3?[192*i,1792,192,192]:[1536+(i-3)*192,1280,192,192]
const retailMenu=i=>[304+(i%3)*288+Math.floor(i/3)*864,1248,288,32]
const brand=i=>[1536,1472+i*160,512,160]
export const shopStrip=i=>[384*(i%4),1664+64*Math.floor(i/4),384,64]

export function paintVisitorSigns({ctx,panel,rect,dot,path,text}){
  for(const [tile,title,color] of [[gateTitle,'福 州 大 学','#55332b'],[gateLabel,'东  门','#1c3541']]){
    panel(tile,color,()=>{
      ctx.textAlign='center'
      text(title,tile[2]/2,24,21,'#ffe5ad')
    })
  }
  // Painted in the same local atlas as the campus signs; no remote font or image loads.
  for(const i of [0,1])panel(brand(i),i?'#153d63':'#154d40',()=>{
    const fg=i?'#e2faff':'#ffedbc'
    for(const y of [10,148])rect(12,y,488,2,i?'#8edef5':'#e8b46e')
    dot(79,80,51,i?'#fff3ca':'#e6af67')
    if(!i){
      path([[41,82],[67,87],[78,103],[88,75],[117,50],[108,82],[84,104],[81,120],[74,107],[56,100]],'#215746')
      path([[78,79],[59,53],[77,58],[84,69]],'#215746')
    }else{
      rect(52,67,55,40,'#164166')
      rect(61,80,15,27,'#fff6d4')
      for(let j=0;j<5;j++){
        const x=45+j*14,c=j%2?'#e2633d':'#74c0d6'
        rect(x,52,14,16,c)
        dot(x+7,68,7,c)
      }
    }
    ctx.textAlign='center'
    text(i?'校园便利店':'旗 山 茶 铺',311,93,58,fg,800)
    text(i?'ROSE  ·  CAMPUS  MART':'QISHAN  ·  TEA  HOUSE',311,124,16,fg,500)
  })
  ;['↑   2F      旗 山 茶 铺','↑   2F      校 园 便 利 店','1F    紫荆园食堂','1F    玫瑰园食堂',
    '点 单        /        取 茶','收 银        /        结 账','山 野 鲜 茶','零 食    ·    饮 品'].forEach((label,i)=>{
      panel(shopStrip(i),i%2?'#173956':'#135346',()=>{
        ctx.textAlign='center'
        rect(6,8,4,48,i%2?'#7cdeee':'#f2b054')
        text(label,192,45,34,'#fff3ce')
      })
    })
  ;['茉莉奶绿     ¥5','芋泥鲜奶     ¥7','青柠冰茶     ¥4','海苔饭团     ¥4','猫粮两份     ¥3','能量棒       ¥5'].forEach((label,i)=>{
    panel(retailMenu(i),i<3?'#154f43':'#153d63',()=>{
      ctx.textAlign='center'
      text(label,144,25,23,'#fff5da')
    })
  })
  const pale='#ffe5ad'
  for(const [i,title,subtitle,bg] of [
    [0,'福州大学 · 晋江楼','FUZHOU   UNIVERSITY     /     JINJIANG','#145351'],
    [1,'云 上 旗 山','QISHAN     /     CAMPUS   EXHIBITION','#203645'],
    [2,'图书馆  ·  书库','LIBRARY    /    OPEN   STACKS','#653c2c']
  ])panel(signRect(i),bg,()=>{
    ctx.textAlign='center'
    rect(20,17,450,2,'#bc9060');rect(20,118,450,2,'#bc9060')
    for(let j=0;j<4;j++){
      const x=20+450*(j%2),y=j<2?18:119
      dot(x,y,4,pale)
    }
    text(title,245,77,48,pale)
    text(subtitle,245,104,15,pale,500)
  })
  const signs=['↑  2F  书库','2F  校园展厅','1F  迎新门厅','1F  自习室','迎 新 签 到','校园沙盘','自助借阅','图书馆','日晷','晋江楼','A  文学','B  科学']
  signs.forEach((label,i)=>panel(stripRect(i),i===4?'#963c30':i>=10?'#245351':'#1c3541',()=>{
    ctx.textAlign='center'
    text(label,122,43,37,i>=7?'#fce1ad':'#ffefce')
  }))
  // Hand-drawn skyline strip, narrow enough to fit below the 3 floor shadow maps.
  panel([0,1984,576,64],'#b07248',()=>{
    dot(414,29,21,'#ffdfa1')
    for(const [tone,base,scale] of [['#bf9b69',24,1],['#467877',37,2],['#1c575c',49,3]]){
      const ridge=Array.from({length:22},(_,i)=>[i*28,base+sin(i*.82+scale)*7+cos(i*2.13+scale)*5])
      path([[0,65],...ridge,[580,65]],tone)
    }
  })
}

export function buildVisitorFloor(id,{frame,box,sign,face,pot,plant,shadow,desk,books,chair,lamp,monitor,oak,walnut,white}){
  const foyer=id==='foyer',gallery=id==='gallery',stacks=id==='stacks'
  const tea=id==='tea',mart=id==='mart',retail=tea||mart
  const bg=tea?0x1b594c:mart?0x21496c:foyer?pine:gallery?dark:walnut
  const light=0xffedba
  // Four continuous brass inlays in the stone or oak threshold.
  for(const d of [-1,1]){
    for(const q of [2.32,2.42]){
      face(d*q,-.52,.006,[.031,0,0],[0,13.84,0],brass)
    }
  }

  // Call buttons, steel reveal and a warm lift directory on each landing.
  function lift(){
    const x=4.7
    box(x,7.65,2.15,3.5,.62,4.3,bg,1)
    for(let i=-7;i<=7;i++)box(x+i*.215,7.32,2.15,.145,.066,4.3,gallery?0x375466:0x9e6745,1)
    box(x,7.18,1.48,2.48,.26,2.96,brass)
    box(x,7.02,1.425,2.32,.084,2.85,0x2e302d)
    for(const d of [-1,1]){
      box(x+d*.549,6.97,1.393,1.074,.048,2.783,0x9ca7a9)
      box(x+d*.522,6.945,1.39,.028,.008,2.77,0xc4cccb)
      box(x+d*1.199,7.001,1.45,.024,.028,2.9,light,5)
    }
    box(x-1.401,7.17,1.29,.167,.26,.4,dark)
    for(let i=0;i<2;i++)box(x-1.401,7.028,1.218+.151*i,.084,.023,.084,light,5)
    box(x,7.12,3.461,2.33,.18,.655,brass)
    sign(x,7.015,3.46,2.21,retail?.387:.53,retail?shopStrip(mart?3:2):stripRect(foyer?1:gallery?2:3))
    shadow(x,6.81,3.14,1.19,.22)
    face(x,5.55,.011,[1.47,0,0],[0,.78,0],bg)
    const direction=foyer?1:-1
    for(const d of [-1,1])face(x+.16*d,5.55,.015,[.323*d,-.235*direction,0],[0,.115,0],light,5)
  }
  lift()
  // A common central illuminated wall behind each interaction zone.
  box(0,7.655,2.195,5.8,.63,4.39,bg,stacks?1:0)
  for(let i=-19;i<=19;i++){
    const x=i*.148
    box(x,7.314,2.195,.085,.09,4.38,foyer?0x246562:gallery?0x385469:oak,stacks?1:0)
  }
  for(const d of [-1,1]){
    box(d*2.79,7.235,2.19,.09,.16,4.38,brass)
    box(d*2.72,7.218,2.19,.035,.1,4.35,light,5)
  }
  box(0,7.094,2.75,5.16,.22,1.52,brass)
  sign(0,6.964,2.75,5.016,1.405,retail?brand(+mart):signRect(foyer?0:gallery?1:2),retail?9:4)
  box(0,7.004,1.483,5.054,.17,.581,dark)
  sign(0,6.899,1.483,4.99,.546,[0,1984,576,64])
  // Ceiling slot lights illuminate the centre aisle and guide players toward the desk.
  for(const side of [-1,1]){
    box(side*2.39,.2,4.096,.22,13.75,.099,bg)
    box(side*2.39,.2,4.038,.074,13.72,.023,light,5)
  }

  function sofa(side){
    const x=side*5.83
    const jade=0x246966
    shadow(x,-.24,1.52,3.76,.46)
    box(x,-.24,.213,1.064,3.89,.3,walnut,1)
    box(x+side*.434,-.24,.68,.241,3.92,1.16,jade)
    for(let k=-1;k<=1;k++){
      const y=-.24+k*1.18
      box(x-side*.064,y,.426,.98,1.144,.277,0x3f8580)
      box(x+side*.274,y,.836,.172,1.14,.58,0x68a199)
      if(k!==0)box(x+side*.117,y, .78,.22,.539,.45,k*side>0?0xde7742:0xffd078)
    }
    for(const s of [-1,1])box(x,-.24+s*1.857,.516,1.146,.217,.698,jade)
    desk(side*4.19,-.24,1.074,1.87,walnut,.52)
    box(side*4.196,-.063,.566,.39,.55,.08,brass)
    box(side*4.196,-.063,.62,.37,.537,.037,parchment)
    pot(side*4.137,-.828,.52,.152,.114,.203,pine)
    plant(side*4.93,-2.369,1.04)
    plant(side*5.26,1.999,1.279)
  }

  function reception(){
    shadow(0,5.34,5.61,2.18,.46)
    box(0,5.39,.469,4.756,1.224,.923,pine)
    for(let j=-25;j<=25;j++)box(j*.091,4.761,.502,.052,.071,.872,0x397269)
    for(const z of [.104,.965])box(0,4.719,z,4.905,.108,.082,brass)
    box(0,5.338,1.029,4.93,1.477,.135,parchment)
    box(0,4.662,.53,1.576,.16,.44,brass)
    sign(0,4.562,.53,1.512,.366,stripRect(4))
    for(const d of [-1,1]){
      box(d*2.422,5.26,.512,.108,1.283,1.017,brass)
      lamp(d*1.999,5.172,1.098,0xd99a48)
      monitor(d*1.1,5.433,1.098)
    }
    // Open guest book and brass desk pen.
    box(-.217,5.014,1.152,.564,.382,.104,walnut)
    for(const s of [-1,1]){
      face(-.217+s*.129,5.014,1.239,[.259,0,.028*s],[0,.35,0],parchment)
      for(let i=0;i<4;i++){
        face(-.217+s*.124,4.944+i*.048,1.243,[.173,0,.018*s],[0,.005,0],0xb49572)
      }
    }
    frame(-.302,4.926,-.32)
    box(0,0,1.263,.242,.02,.022,dark)
    box(.111,0,1.264,.043,.024,.027,brass)
    frame()
    box(-.217,5.008,1.21,.528,.359,.023,white)
    pot(.297,5.04,1.098,.143,.141,.056,dark)
    pot(.297,5.04,1.154,.123,.048,.087,brass)
    pot(.297,5.04,1.241,.028,.028,.029,dark)
    pot(.297,5.04,1.269,.046,.046,.021,brass)
    for(const s of [-1,1])sofa(s)
    // Staggered pair of suspended halos, kept above the third-person camera.
    for(const [r,z] of [[1.65,3.745],[.97,3.51]]){
      for(let j=0;j<36;j++){
        const a=PI*2*j/36
        frame(r*cos(a),1.49+r*sin(a),a)
        box(0,0,z,.097,r*.181,.107,brass)
        box(0,0,z-.064,.084,r*.181,.022,light,5)
        if(j%9===0)box(0,0,(z+4.4)*.5,.021,.021,4.4-z,dark)
      }
    }
    frame()
    plant(-4.837,7.172,1.213)
    for(let j=0;j<3;j++){
      box(-4.837,7.784,2.563+j*.335,2.151,.12,.3,0x395c56)
      sign(-4.837,7.703,2.563+j*.335,1.212,.289,stripRect([4,2,1][j]))
    }
  }


  // Low-relief model of the library, clock tower, water garden and axial footpath.
  function exhibition(){
    const sand=0xe9cc9a,stone=0xf4dfc9,glass=0x587f8d
    function plinth(x,y,w,d,top){
      shadow(x,y,w+.53,d+.55,.46)
      box(x,y,top*.45,w-.155,d-.155,top*.9,dark)
      box(x,y,.075,w-.116,d-.116,.073,brass)
      box(x,y,top-.094,w-.052,d-.053,.041,light,5)
      box(x,y,top-.043,w,d,.086,sand)
    }
    plinth(0,3.73,3.9,2.318,.861)
    box(0,3.73,.891,3.824,2.264,.06,0x8bad75)
    box(0,3.327,.924,3.585,.73,.016,0x50a3b1)
    box(0,3.517,.944,1.186,1.788,.031,0xeddbaf)
    for(const i of [-1,1]){
      box(i*.335,3.1,.983,.237,.728,.06,0x96a058)
      box(i*.335,3.009,1.02,.177,.292,.024,0xe67850)
      box(i*.335,3.705,.986,.217,.419,.091,stone)
      for(const c of [-1,1])box(i*.335+c*.101,3.7,1.051,.017,.416,.055,dark)
      box(i*.518,4.231,1.204,.656,.693,.559,stone)
      box(i*.518,4.231,1.494,.712,.736,.057,sand)
      for(let j=0;j<5;j++)box(i*(.249+.122*j),3.879,1.23,.079,.016,.417,glass)
      for(let j=0;j<3;j++)box(i*.512,3.871,1.125+j*.112,.608,.022,.017,stone)
      for(let j=0;j<2;j++){
        const x=i*1.394,y=4.161+j*.351
        box(x,y,1.085,.662,.254,.328,0xce8360)
        box(x,y,1.259,.719,.304,.035,stone)
        for(let k=0;k<3;k++){
          box(x,y-.13,1.007+.089*k,.574,.014,.051,glass)
          box(x+.336*i,y,1.007+.089*k,.017,.183,.051,glass)
        }
        for(let k=0;k<6;k++)box(x+.089*k-.216,y-.139,1.089,.018,.018,.261,stone)
      }
      for(let j=0;j<6;j++){
        const x=i*(.641+j*.214)
        pot(x,2.841,.92,.024,.022,.104,walnut,7)
        pot(x,2.841,1.024,.095,.055,.126,j%2?0x486f55:0x75a86b,8)
      }
    }
    box(0,4.231,1.464,.463,.605,.083,dark)
    box(-.343,4.324,1.636,.17,.159,.398,sand)
    box(-.343,4.324,1.853,.219,.188,.047,dark)
    box(-.343,4.234,1.732,.126,.023,.126,white)
    box(-.343,4.217,1.751,.015,.015,.051,dark)
    box(-.326,4.217,1.732,.039,.015,.013,dark)
    for(const s of [-1,1]){
      // Model handrails, paired lamps and a raised crossing over the water.
      box(s*.191,3.319,1.006,.028,.677,.034,brass)
      for(let j=0;j<5;j++)box(s*.191,3.049+j*.131,.979,.017,.019,.073,dark)
      box(s*.127,3.292,.973,.267,.536,.043,parchment)
      for(let j=0;j<6;j++){
        const x=s*(.685+j*.213)
        box(x,3.687,1.064,.017,.017,.211,dark)
        box(x,3.687,1.175,.044,.043,.04,light,5)
      }
      for(let j=0;j<6;j++)box(s*1.306,3.041+j*.116,.938,.634,.023,.011,0x7ab6c1)
    }
    box(0,2.606,.476,1.83,.079,.499,brass)
    sign(0,2.55,.476,1.746,.42,stripRect(5))
    for(const s of [-1,1]){
      const x=s*5.37
      for(const y of [-.901,2.428]){
        plinth(x,y,1.406,1.108,1.178)
        box(x,y-.542,.822,1.04,.067,.277,brass)
        sign(x,y-.592,.822,.992,.237,y>0&&s>0?gateLabel:stripRect(y>0?7:s<0?8:9))
        if(y>0&&s>0){
          box(x,y,1.216,1.339,.967,.078,0x709659)
          box(x,y,1.312,1.123,.326,.138,stone)
          box(x,y,1.594,.965,.283,.47,0x55332b)
          sign(x,y-.148,1.594,.933,.368,gateTitle)
          for(const d of [-1,1]){
            box(x+d*.547,y+.247,1.427,.187,.205,.417,dark)
            box(x+d*.547,y+.247,1.647,.229,.245,.039,brass)
          }
          for(let i=-3;i<=3;i++)pot(x+i*.156,y+.27,1.25,.051,.051,.227,0x4c7453,7)
        }else if(y>0){
          for(const d of [-1,1]){
            box(x+d*.372,y,1.513,.447,.716,.665,stone)
            box(x+d*.372,y,1.873,.51,.763,.082,sand)
            for(let i=0;i<3;i++)box(x+d*(.227+i*.143),y-.359,1.511,.089,.018,.491,glass)
          }
          box(x,y,1.863,.383,.547,.112,dark)
        } else if(s<0){
          pot(x,y,1.184,.426,.404,.084,sand)
          pot(x,y,1.268,.278,.193,.52,0xcfb792)
          pot(x,y,1.787,.575,.576,.066,brass,32)
          for(let i=0;i<24;i++){
            const a=2*PI*i/24
            frame(x+.5*cos(a),y+.5*sin(a),a)
            box(0,0,1.856,i%6===0?.111:.058,.021,.01,dark)
          }
          frame()
          face(x,y,2.218,[.138,0,0],[.337,0,.73],brass)
        } else {
          box(x,y,1.294,1.083,.697,.232,stone)
          box(x,y,1.966,.511,.474,1.154,stone)
          for(let i=0;i<8;i++){
            box(x,y-.237,1.477+.139*i,.423,.015,.061,glass)
            for(let j=-1;j<=1;j++)box(x+j*.11,y-.244,1.476+.139*i,.039,.013,.071,stone)
          }
          box(x,y,2.577,.554,.544,.094,0xb34a37)
        }
        box(x,y,3.971,.43,.319,.138,dark)
        box(x,y,3.889,.38,.273,.031,light,5)
      }
      plant(x,.694,1.04)
    }
    for(const y of [-3.36,-.15,3.06]){
      box(0,y,3.948,13.83,.147,.187,dark)
      for(let i=-2;i<=2;i++) {
        pot(i*2.36,y,3.691,.118,.092,.183,brass)
        box(i*2.36,y,3.679,.162,.164,.021,light,5)
      }
    }
    sign(-4.766,7.874,2.5,2.444,1.191,[768,512,768,384])
  }

  function reading(){
    function rack(index,side){
      shadow(0,0,3.493,1.17)
      box(0,.038,1.366,3.404,.101,2.729,walnut,1)
      for(const d of [-1,1]){
        box(1.689*d,0,1.359,.104,.71,2.718,oak,1)
        box(1.688*d,0,.125,.137,.728,.208,walnut,1)
      }
      box(0,-.003,2.714,3.529,.783,.093,walnut,1)
      for(let i=0;i<=6;i++){
        box(0,0,.144+i*.399,3.314,.68,.058,oak,1)
        if(i<6) {
          const gen=i*11+index*3+side
          books(-1.526,-.186,.174+i*.399,33+(gen+5)%7,gen+8)
          for(let j=0;j<11;j++){
            const x=-1.415+j*.274,h=.282+.012*(j%4)
            box(x,.161,.174+i*.399+h*.5,.263,.206,h,[0x96644f,0x3e807c,brass,0x5f7169][(gen+j+4)%4])
            box(x,.269,.26+i*.399,.211,.008,.029,parchment)
          }
        }
      }
      for(const d of [-1,1])box(0,.327*d,2.665,3.223,.037,.029,light,5)
      box(0,0,2.817,1.402,.175,.393,brass)
      sign(0,-.098,2.817,1.323,.32,stripRect(10+index))
    }
    for(const s of [-1,1]){
      for(const y of [-1.98,1.316]){
        frame(s*4.685,y)
        rack(y>0?1:0,s)
      }
      frame()
    }
    desk(-4.77,5.317,2.37,1.13,walnut)
    for(const x of [-5.325,-4.268]){
      chair(x,4.373,pine)
      lamp(x,5.579,.79,pine)
      box(x,5.112,.822,.576,.37,.064,0xb44636)
      box(x,5.112,.86,.556,.34,.022,parchment)
    }
    plant(-4.824,6.69,1.04)
    desk(0,5.188,4.02,1.023,walnut,1.037)
    box(0,5.104,.507,3.778,.79,.918,oak,1)
    box(0,4.687,.496,1.566,.071,.445,brass)
    sign(0,4.633,.496,1.473,.355,stripRect(6))
    monitor(0,5.196,1.037)
    lamp(-1.53,5.217,1.037,pine)
    books(.752,5.037,1.037,12,8)
    for(let i=-5;i<=5;i++){
      box(i*.37,.76,3.968,.094,11.324,.269,walnut,1)
    }
    for(const y of [-3.738,-.305,3.112]){
      for(const d of [-1,1]){
        const x=d*1.238
        box(x,y,3.733,.022,.022,.527,brass)
        pot(x,y,3.253,.374,.176,.315,0x2c6a54,22)
        box(x,y,3.242,.51,.498,.034,light,5)
      }
    }
  }
  if(retail)shopFloor(id,{frame,box,sign,face,pot,plant,shadow,desk,chair,lamp,monitor,oak,walnut,white})
  if(foyer||gallery){
    // Recessed timber baffles and wall-washers over the vestibule. The narrow
    // gold bands echo the inlaid entrance and the brass edges on the exhibits.
    for(const d of [-1,1]){
      for(let j=0;j<6;j++){
        const x=d*(2.86+.691*j)
        box(x,.021,4.258,.356,13.878,.224,foyer?walnut:dark,foyer?1:0)
        box(x,.021,4.139,.058,13.852,.021,brass)
      }
      for(const y of [-5.815,-2.61,1.275,4.872]){
        const x=d*5.66
        box(x,y,4.088,.479,.49,.33,dark)
        pot(x,y,3.807,.219,.179,.135,brass,12)
        box(x,y,3.796,.246,.241,.024,light,5)
      }
      // Low-lit stone threshold at the edge of the reserved arrival strip.
      for(let i=0;i<3;i++){
        const y=-5.22+i*.284
        face(d*1.004,y,.011,[.41*d,-.167,0],[0,.052,0],brass)
        face(d*1.413,y,.011,[.41*d,.167,0],[0,.052,0],brass)
      }
    }
  }
  if(foyer)reception()
  if(gallery)exhibition()
  if(stacks)reading()
}


// Two distinct, navigable businesses. Shelf footprints match places22.mjs.
// All detail below is emitted once into the floor's single indexed mesh.
function shopFloor(id,{frame,box,sign,face,pot,plant,shadow,desk,chair,lamp,monitor,oak,walnut,white}){
  const tea=id==='tea',accent=tea?0x246355:0x235573,edge=tea?brass:0x47c9c4
  const glow=0xffefbd, shell=tea?0xf2dbc0:0xeaf2e9
  const palette=tea?[0x9fb870,0xb69cc4,0xfed178]:[0xe9604a,0xf1bd4a,0x2d9778,0x77bdd1,0x634e92]
  function drink(x,y,z,j,r=.094){
    const color=palette[j%palette.length]
    pot(x,y,z,.774*r,r,.228,color,12)
    pot(x,y,z+.041,.83*r,.87*r,.027,white,12)
    pot(x,y,z+.228,r*1.08,r*1.08,.021,white,12)
    pot(x,y,z+.249,r*.956,r*.78,.026,tea?0xf3e3ba:edge,12)
    pot(x+r*.42,y,z+.265,.012,.012,.121,accent,7)
    face(x,y-r-.002,z+.133,[r*.9,0,0],[0,0,.074],accent)
  }
  function pendant(x,y,z){
    box(x,y,(4.4+z)/2,.023,.023,4.4-z,dark)
    pot(x,y,z,.262,.079,.253,tea?brass:accent,16)
    pot(x,y,z-.018,.216,.216,.022,white,16)
    box(x,y,z-.032,.224,.223,.025,glow,5)
  }
  // Island counter, pickup bays, warm kick light, register and contactless terminal.
  shadow(0,5.31,6.13,2.11,.47)
  box(0,5.245,.473,5.378,1.246,.936,accent)
  for(let j=-24;j<=24;j++)box(j*.108,4.602,.51,.069,.059,.89,tea?0x397363:0x376a87)
  for(const z of [.104,.933])box(0,4.553,z,5.401,.053,.038,edge)
  box(0,5.249,1.014,5.513,1.394,.132,shell,tea?1:0)
  box(0,4.568,.896,5.41,.039,.029,glow,5)
  box(0,4.501,.571,2.57,.164,.491,edge)
  sign(0,4.407,.571,2.48,.407,shopStrip(tea?4:5),9)
  monitor(1.61,5.317,1.081)
  box(.978,4.91,1.147,.233,.284,.128,dark)
  box(.978,4.88,1.215,.187,.159,.012,0x9ff2cd,5)
  lamp(2.361,5.386,1.081,accent)
  for(const s of [-1,1]){
    box(2.64*s,5.237,.5,.106,1.297,.915,edge)
    pendant(s*1.989,4.919,3.029)
    box(s*4.705,-.137,4.064,3.542,8.92,.193,tea?walnut:white,tea?1:0)
    for(let k=-6;k<=6;k++)box(s*4.705+k*.264,-.137,3.918,.126,8.862,.142,tea?oak:accent,tea?1:0)
    for(const y of [-2.113,1.637])pendant(s*4.756,y,2.992)
  }
  // Three physical samples at the counter. Visible prices match the server catalogue.
  for(let i=0;i<3;i++){
    const x=-2.102+i*.829
    box(x,5.01,1.102,.728,.537,.042,tea?walnut:accent,1)
    if(tea)drink(x,5.005,1.123,i,.117)
    else if(!i){
      for(let k=0;k<6;k++)box(x,5.016,1.147+.041*k,.359-k*.051,.206,.042,k<3?0x173937:white)
    }else if(i===1){
      for(const d of [-1,1]){
        box(x+d*.089,5.01,1.292,.16,.099,.331,palette[i])
        box(x+d*.089,4.952,1.29,.129,.014,.145,white)
        box(x+d*.089,4.938,1.283,.073,.019,.081,accent)
      }
    }else for(let k=-1;k<=1;k++)box(x,5.008,1.207+.055*k,.322,.166,.053,k?palette[4]:palette[0])
    box(x,4.715,1.133,.793,.04,.122,edge)
    sign(x,4.689,1.133,.765,.091,retailMenu(i+(tea?0:3)),9)
  }
  // Lit directory facing the centre aisle and framed by a side wall cabinet.
  box(-4.771,7.259,1.942,3.358,1.112,3.888,tea?walnut:accent,tea?1:0)
  box(-4.771,6.637,2.27,3.14,.152,2.773,edge)
  box(-4.771,6.536,2.27,3.039,.072,2.68,accent)
  sign(-4.771,6.475,3.072,2.968,.483,shopStrip(tea?6:7),9)
  for(let j=0;j<3;j++){
    const z=2.544-.485*j
    sign(-4.771,6.474,z,2.94,.365,retailMenu(j+(tea?0:3)),9)
    box(-4.771,6.455,z-.208,2.691,.022,.009,edge)
  }
  desk(-4.822,5.741,2.487,1.119,tea?oak:white,.914)
  for(let j=0;j<4;j++)drink(-5.381+j*.351,5.638,.915,j)
  plant(-6.1,5.237,.798)
  for(const s of [-1,1]){
    if(tea){
      const x=s*4.836
      // Upholstered window bench with a low divider, brass pedestal and two café tables.
      shadow(x,.16,3.039,6.441,.36)
      box(s*5.99,.16,.231,1.059,5.749,.434,walnut,1)
      box(s*6.441,.16,.794,.174,5.795,1.052,accent)
      for(let k=-2;k<=2;k++){
        const y=.16+1.118*k
        box(s*5.945,y,.52,.979,1.095,.194,0x5e9585)
        box(s*6.259,y,.926,.29,1.092,.632,k%2?0x448172:0x4e907d)
        if(k%2===0)box(s*6.008,y,.817,.219,.514,.448,k?0xe7a869:shell)
      }
      for(const y of [-1.28,1.587]){
        pot(x,y,0,.335,.334,.055,accent)
        pot(x,y,.055,.075,.063,.735,brass)
        pot(x,y,.79,.584,.584,.073,walnut,24)
        pot(x,y,.863,.577,.56,.039,shell,24)
        drink(x,y+.201,.902,s===1?2:0)
        box(x,y-.214,.941,.461,.238,.066,walnut,1)
        box(x,y-.222,.987,.423,.201,.021,white)
        frame(s*3.977,y,-s*PI/2);chair(0,0,accent);frame()
      }
      for(const y of [-2.598,2.966])plant(x,y,.819)
    }else{
      // Low double-sided gondolas leave an open sightline to the checkout.
      for(const y of [-2.16,1.597]){
        const x=s*4.75
        shadow(x,y,3.572,1.577,.47)
        box(x,y,.071,3.117,.955,.141,accent)
        box(x,y,.881,3.069,.048,1.49,white)
        for(const d of [-1,1])box(x+1.528*d,y,.806,.068,.957,1.597,accent)
        for(let i=0;i<5;i++){
          const z=.158+i*.368
          box(x,y,z,3.118,.935,.063,shell)
          for(const d of [-1,1])box(x,y+.468*d,z,3.079,.021,.054,i%2?edge:accent)
          if(i===4)break
          for(let j=-5;j<=5;j++){
            const a=x+.26*j,h=.193+(i+j+6)%3*.028,col=palette[(i*2+Math.floor((j+5)/3)+(s+1))%5]
            for(const d of [-1,1]){
              box(a,y+d*.254,z+.033+h/2,.213,.28,h,col)
              face(a,y+d*.398,z+.037+h*.64,[.151,0,0],[0,0,.056],white)
              face(a,y+d*.481,z,[.125,0,0],[0,0,.027],0xffe286)
            }
          }
        }
      }
    }
  }
}


// Metres in chest, hand and shoe coordinates. Keep contrasting trim independent
// of the dye used by the garment, and reuse the instanced primitives of avatar.
const cream='#fffaf0',ink='#202b46',gold='#f8b053'
const {sin,cos}=Math
export function top40(part,joint,cut,chest,gear,dress,S,H,skin,detail){
  const {top:id,topColor:c,accessory,accColor}=dress
  if(gear)gear.jacket28(chest,c,.017,S,S,H)
  else cut.jacket(chest,c,S,S,H)
  cut.hem(joint(chest,0,0,-.009),c,.144*S,.207*S,.042)
  part(chest,0,0,.543*H,.117,.118,.163,skin,-2)
  if(id===1){
    part(chest,-.112,0,.448,.214,.36,.168,c,-1)
    part(chest,.045,0,.471,.127,.259,.069,c,-1)
    part(chest,.122*S,0,.1,.032,.218*S,.122,c,.016)
    for(const s of [-1,1]){
      part(joint(chest,-.008,.081*s,.486,0,.055*s),0,0,0,.217,.118,.077,c,-1)
      if(!detail)continue
      part(joint(chest,.123*S,.037*s,.398*H,0,.087*s),0,0,0,.015,.012,.156,cream,.006)
      part(chest,.133*S,.044*s,.316*H,.016,.013,.023,gold,.006)
      part(joint(chest,.14*S,.095*s,.11,0,s*.49),0,0,0,.005,.009,.087,'#ad7f56',.004)
    }
  }else if(id===2){
    for(const [z,w,d] of [[.069,.131,.183],[.146,.124,.171],[.223,.13,.177],[.3,.134,.193],[.377,.13,.205],[.454,.114,.209]])
      cut.hem(joint(chest,0,0,z*H),ink,(w+.003)*S,(d+.003)*S,.011)
    part(chest,0,0,.5*H,.178,.213,.044,ink,-2)
  }else if(id===5){
    part(chest,0,0,.502*H,.184,.218,.091,c,-2)
    for(const s of [-1,1]){
      part(joint(chest,.115*S,.078*s,.327*H,0,.297*s,-.32*s),0,0,0,.024,.169,.024,cream,.009)
      part(joint(chest,.104*S,.086*s,.089,0,.502*s,-.38*s),0,0,0,.015,.016,.102,cream,.006)
    }
    if(detail){
      part(chest,.129*S,0,.247*H,.018,.013,.48*H,cream,.005)
      part(chest,.144*S,0,.422*H,.016,.019,.041,gold,.007)
    }
  }else{
    const v=id===3,jeans=id===4
    if(v)part(chest,.096*S,0,.402*H,.086,.184,.176,cream,-1)
    for(const side of [-1,1]){
      const collar=joint(chest,(v?.13:.097)*S,side*.057,.424*H,0,-side*(v?.554:.68))
      part(collar,0,0,0,v?.035:.061,v?.048:.083,v?.209:.133,c,.017)
      if(jeans&&detail){
        part(joint(chest,.114*S,.083*side,.301*H,0,0,.374*side),0,0,0,.021,.104,.099,c,.01)
        part(chest,.129*S,.079*side,.318*H,.009,.009,.01,gold,-1)
      }
    }
    if(detail){
      for(const [z,x,tilt] of [[.047,.137,-.12],[.142,.124,.01],[.238,.13,.07],[.335,.131,-.04],[.43,.116,-.29]]){
        if(v&&z>.33)continue
        const placket=joint(chest,x*S,0,z*H,tilt)
        part(placket,0,0,0,.012,.032,.104*H,c,.005)
        part(placket,.011,0,0,.009,v?.021:.015,v?.021:.015,jeans?gold:v?'#885456':'#b3b3a7',-1)
      }
    }
  }
  if(accessory===2){
    part(chest,0,0,.485,.295,.342,.118,accColor,-2)
    part(joint(chest,.144,-.091,.347,0,-.186),0,0,0,.056,.106,.291,accColor,.023)
    if(detail)part(chest,.174,-.114,.239,.009,.102,.017,cream,.004)
  }
}

export function bag40(part,joint,monogram,chest,dress,stride,phase,breath,S,H,detail){
  const c=dress.bagColor,id=dress.bag,lag=sin(phase-.43)*stride
  // Trace the complete loop from bag to shoulder and back. Adjacent pieces
  // overlap by a strap thickness, so no gap opens during the sway cycle.
  function ribbon(points,width){
    for(let i=1;i<points.length;i++){
      const [x,y,z]=points[i-1],[u,v,w]=points[i]
      const len=Math.hypot(u-x,v-y,w-z)
      const strip=joint(chest,(x+u)/2,(y+v)/2,(z+w)/2,-Math.atan2(w-z,Math.hypot(u-x,v-y)),0,Math.atan2(v-y,u-x))
      part(strip,0,0,0,len+.018,width,.022,c,.009)
    }
  }
  const pack=joint(chest,-.194-.006*stride,.014*lag,.237+.017*stride*cos(phase*2-.56)+.002*breath,-.055-.047*lag,.043*lag)
  if(id===0){
    if(detail)for(const s of [-1,1]){
      const strap=joint(chest,0,s*.127*S,.377*H,.014,-s*.109)
      part(strap,-.022,0,.078,.27,.047,.077,c,.022)
      part(strap,.093,0,-.03,.048,.049,.226,c,.019)
      part(strap,.116,0,-.068,.013,.05,.043,'#738699',.006)
      part(joint(strap,.061,s*.003,-.17,.445),0,0,0,.044,.046,.151,c,.014)
      part(joint(strap,-.007,s*.031,-.247,.89,.354*s),0,0,0,.033,.039,.188,c,.014)
    }
    part(pack,0,0,0,.196,.333,.425,c,.082)
    part(pack,-.098,0,-.054,.063,.297,.237,ink,.029)
    part(pack,-.119,0,-.05,.045,.259,.215,'#ef733d',.022)
    if(detail){
      monogram(part,pack,-.144,-.05,.113)
      part(pack,-.097,0,.092,.026,.233,.014,gold,.006)
      part(pack,-.11,-.091,.061,.019,.017,.058,gold,.008)
      part(pack,-.094,0,.138,.02,.099,.029,cream,.008)
      part(pack,-.072,.16,.065,.029,.028,.127,'#efdac1',.012)
      part(pack,-.072,.168,-.008,.062,.062,.062,gold,-1)
    }
  }else if(id===1){
    // Tuck the tote behind the elbow, with both handles meeting the shoulder.
    const tote=joint(chest,-.19,.234,.103+.012*lag,0,-.06,-.234)
    part(tote,0,0,0,.118,.278,.332,c,.038)
    if(detail){
      const h=.239+.012*lag
      ribbon([[-.215,.131,h],[-.124,.149,.418],[-.048,.136,.482],
        [.066,.129,.474],[.112,.128,.415],[.107,.137,.286],[.066,.151,.242],
        [-.037,.176,.209],[-.166,.276,h]],.039)
      // FZU, viewed from behind, where local +Y runs left.
      const letter=joint(tote,-.059,0,-.01)
      const line=(y,z,w,h,r=0)=>part(joint(letter,0,y,z,0,r),0,0,0,.009,w,h,ink,.002)
      line(.084,0,.012,.083);line(.064,.037,.05,.012);line(.064,.003,.04,.011)
      for(const s of [-1,1])line(0,.036*s,.051,.012)
      line(0,0,.011,.085,.505)
      line(-.047,.004,.012,.078);line(-.084,.004,.012,.078);line(-.066,-.033,.042,.012)
    }
  }else{
    const sling=joint(chest,.129,0,.246,0,-.532)
    part(sling,0,0,0,.029,.04,.554,c,.013)
    part(chest,.124,.128,.092,.137,.226,.171,c,.039)
    if(detail){
      part(chest,.193,.128,.114,.016,.212,.063,c,.008)
      part(chest,.207,.128,.091,.013,.032,.031,gold,.005)
      part(joint(chest,-.119,0,.246,0,-.539),0,0,0,.035,.04,.559,c,.013)
      ribbon([[.133,-.138,.479],[.044,-.133,.491],[-.046,-.135,.487],[-.125,-.137,.467]],.039)
      ribbon([[-.116,.144,.03],[-.007,.187,.031],[.106,.164,.066]],.041)
    }
  }
  return pack
}
export function shoes40(part,joint,boot,s,dress,gear,detail){
  const {shoes:id,shoesColor:c}=dress,sole=id===2?'#2f2430':cream
  if(gear)gear.shoe28(boot,c,.03)
  else part(boot,.043,0,-.038,.275,.137,.116,c,.052)
  part(boot,0,0,.02,.105,.11,.114,cream,-2)
  part(boot,.044,0,-.082,.286,.14,.042,sole,.018)
  if(!detail)return
  if(id===2){
    part(joint(boot,.046,0,.008,.307),0,0,0,.034,.113,.019,c,.009)
    part(boot,.046,0,.018,.023,.042,.008,gold,.003)
    return
  }
  if(id===1)part(boot,.142,0,-.046,.091,.128,.073,cream,-1)
  else part(joint(boot,.02,s*.065,-.03,.35),0,0,0,.104,.012,.021,'#92a0b8',.006)
  part(boot,.032,0,.008,.099,.087,.038,c,-1)
  for(let j=0;j<3;j++)part(joint(boot,.018+.022*j,0,.032-.007*j,0,0,.16*(j%2?1:-1)),0,0,0,.011,.076,.009,sole,.005)
}

export function stamp40(part,joint,point,chest,t){
  const book=joint(chest,.344,0,.277)
  part(book,0,0,0,.177,.244,.024,'#145951',.01)
  part(book,0,0,.014,.159,.224,.01,cream,.004)
  part(book,0,0,.021,.159,.006,.003,'#ceb88e',.001)
  const press=.083*(1+cos(6.2*t)),stamp=joint(book,0,-.049,.042+press)
  part(stamp,0,0,0,.063,.062,.037,'#c44027',.008)
  part(stamp,0,0,.046,.038,.039,.069,'#794438',-2)
  return {1:point(book,0,.1,-.017),'-1':point(stamp,0,0,.057)}
}

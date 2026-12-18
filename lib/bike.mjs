export function bike(p,enabled) {
  p.shortUntil=0
  Object.assign(p,{bike:enabled,steer:0,speed:0,pedal:false,brake:false,moving:false,run:false,input:null})
}

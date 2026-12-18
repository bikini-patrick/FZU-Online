// Use the physical screen for device sizing. Opening a keyboard on a touch
// tablet can shrink its viewport to the height of a landscape phone.
if(matchMedia('(pointer: coarse)').matches && Math.min(screen.width,screen.height)<600){
  document.documentElement.classList.add('phone40')
  const prompt=document.createElement('dialog')
  prompt.id='rotate40'
  prompt.setAttribute('aria-labelledby','rotateTitle40')
  prompt.setAttribute('aria-describedby','rotateNote40')
  prompt.innerHTML=`
    <section>
      <svg viewBox="0 0 152 110" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <g stroke="#12796b" stroke-width="4">
          <rect x="24" y="29" width="104" height="56" rx="10" fill="#e1f5ef"/>
          <path d="M35 50v14"/>
        </g>
        <path fill="#56bdaa" d="M44 76 65 52 77 66 91 56 115 76Z"/>
        <circle cx="102" cy="46" r="7" fill="#ffae47"/>
        <path stroke="#e16b31" stroke-width="4" d="M9 54Q8 11 61 11m-9-8 10 8-10 9m91 36q1 43-52 43m9 8-10-8 10-9"/>
      </svg>
      <h2 id="rotateTitle40">请横屏游玩</h2>
      <p>将手机向左或向右转 90° 即可继续</p>
      <button type="button" class="primary" aria-label="尝试全屏并切换横屏">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/></svg>
        切换横屏
      </button>
      <small id="rotateNote40" role="status">若画面没有转动，请先关闭系统的竖屏锁定。</small>
    </section>`
  document.body.append(prompt)
  const button=prompt.querySelector('button')
  const note=prompt.querySelector('small')
  const root=document.documentElement
  const fullscreen=root.requestFullscreen||root.webkitRequestFullscreen
  const canLock=typeof screen.orientation?.lock==='function'
  if(!fullscreen&&!canLock){
    button.textContent='查看转屏方法'
    button.removeAttribute('aria-label')
  }
  button.onclick=async()=>{
    if(fullscreen&&!document.fullscreenElement&&!document.webkitFullscreenElement){
      try{await fullscreen.call(root)}catch{}
    }
    if(canLock){
      try{await screen.orientation.lock('landscape');return}catch{}
    }
    note.textContent='请在系统控制中心关闭竖屏锁定或开启自动旋转，再横放手机。'
  }
  // A native modal pauses input even over an open wardrobe or passport,
  // without disconnecting or changing the previous dialog's state.
  prompt.oncancel=e=>e.preventDefault()
  const portrait=matchMedia('(orientation: portrait)')
  function sync(){
    if(portrait.matches){
      if(!prompt.open)prompt.showModal()
    }else if(prompt.open)prompt.close()
  }
  portrait.addEventListener('change',sync)
  window.addEventListener('pageshow',sync)
  sync()

  // Some mobile keyboards overlay the layout viewport. Keep the chat input
  // in the visible area without using that height to determine orientation.
  const viewport=window.visualViewport
  if(viewport){
    const modal=document.getElementById('modal')
    function fitChat(){
      modal.style.setProperty('--visible-top',viewport.offsetTop+'px')
      modal.style.setProperty('--visible-height',viewport.height+'px')
    }
    viewport.addEventListener('resize',fitChat)
    viewport.addEventListener('scroll',fitChat)
    fitChat()
  }
}

'use strict'
const $=q=>document.querySelector(q),app=$('#app'),box=$('#popup'),ABC='ABCD'
const display=location.hash==='#screen',hostKey=location.hash.startsWith('#host=')?location.hash.slice(6):''
const remoteMode=false
const core=[1,4,7,16,17,18],others=Array.from({length:18},(_,i)=>i+1).filter(x=>!core.includes(x))
const icons={
 plus:'M12 5v14M5 12h14',minus:'M5 12h14',right:'M4 12h16m-7-7 7 7-7 7',back:'M19 12H5m7-7-7 7 7 7',
 monitor:'M3 4h18v12H3zM8 20h8m-4-4v4',full:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',clock:'M12 7v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
 yes:'M4 12l5 5L20 6',replay:'M3 11a9 9 0 1 1 2 7M3 5v6h6',
 mix:'M3 6h3c6 0 6 12 12 12h3l-3-3m3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3l-3-3m3 3-3 3',
 help:'M12 11v6m0-10v.1M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',phone:'M6 2h12v20H6zM11 19h2',
 gear:'M3 7h9m4 0h5M3 17h3m4 0h11M16 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0'
}
const icon=n=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[n]+'"/></svg>'
const btn=(id,text,cls='',disabled=false)=>'<button type="button" data-act="'+id+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+text+'</button>'
const pad=n=>String(n).padStart(2,'0')
let toastTimer
function toast(msg){const el=$('#toast');el.textContent=msg;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,2600)}
function random(list){const a=list.slice();for(let i=a.length-1;i>0;i--){const k=Math.floor(Math.random()*(i+1));[a[k],a[i]]=[a[i],a[k]]}return a}
function draw(n){
 const ids=n<6?random(core).slice(0,n):core.concat(random(others).slice(0,n-6))
 return ids.sort((a,b)=>a-b)
}
let prefs={voice:true,fx:true,music:false}
let s={ids:core.slice(),i:0,mode:'setup',start:0,stop:0,rev:1},projector=null,joined=false,online=false
let plan=core.slice(),restore=null
const current=()=>bank[s.ids[s.i]-1],full=()=>document.documentElement.requestFullscreen?.().catch(()=>{})
const last=()=>s.i===s.ids.length-1
const playing=()=>s.mode==='ask'||s.mode==='answer'
const msg=()=>s.mode==='ask'?'揭曉答案':s.mode==='answer'?(last()?'完成問答':'下一題'):s.mode==='end'?'返回設定':'開始問答'
const names={setup:'選擇題目',ask:'顯示題目',answer:'公布答案',end:'問答完成'}
function timeText(sec){return Math.floor(sec/60)+' 分 '+pad(sec%60)+' 秒'}
function estimate(ids){
 let seconds=0
 for(const id of ids){
  const q=bank[id-1]
  seconds+=prefs.voice?q.duration:Math.max(6,Math.round(q.values.slice(0,5).join('').length/6))
 }
 return Math.ceil((seconds+ids.length*15+10)/10)*10
}
function save(){try{localStorage.setItem('macau-v3-plan',JSON.stringify({ids:plan,prefs}))}catch{}}
function load(){
 try{
  const a=JSON.parse(localStorage.getItem('macau-v3-plan'))
  if(a&&a.ids.length>=1&&a.ids.length<=18&&a.ids.every((n,i)=>Number.isInteger(n)&&n>=1&&n<=18&&(!i||n>a.ids[i-1]))&&(a.ids.length<6?a.ids.every(n=>core.includes(n)):core.every(n=>a.ids.includes(n)))){
   plan=a.ids.slice()
   for(let k of Object.keys(prefs))if(typeof a.prefs[k]==='boolean')prefs[k]=a.prefs[k]
  }
 }catch{}
}
const nav=()=>'<nav><div class="wrap"><div class="identity"><img class="crest" alt="鄭觀應公立學校校徽" src="assets/crest.png">鄭觀應公立學校</div><div class="tools">'+(remoteMode?btn('pair',icon('phone')+'<span id="ipstate">'+(online?'iPad 已連線':'主持人 iPad')+'</span>','ghost'):'')+btn('help',icon('help')+'操作指南','ghost')+btn('project',icon('monitor')+(joined?'關閉獨立投影':'獨立投影'),'light')+'</div></div></nav>'
const settings=()=>'<div class="settings">'+[['voice','國語旁白'],['fx','揭曉音效'],['music','背景音樂']].map(([k,v])=>'<label><input type="checkbox" data-pref="'+k+'" '+(prefs[k]?'checked':'')+'>'+v+'</label>').join('')+'</div>'
function setup(){
 app.innerHTML=nav()+'<section class="hero"><div class="wrap"><small>12 · 20　澳門回歸紀念日</small><h1>澳門回歸知識問答</h1><p>活動設定　·　版本 3</p></div></section><div class="wrap columns"><section class="card"><div class="head"><h2>選擇題數</h2><small>可選 1 至 18 題</small></div><div class="qty">'+btn('minus',icon('minus'))+'<div><input id="count" aria-label="題數" type="number" min="1" max="18" step="1" inputmode="numeric"><b>題</b></div>'+btn('plus',icon('plus'))+'</div><div class="quick">'+[3,6,10,18].map(n=>btn('n'+n,n+' 題')).join('')+'</div><p id="rule"></p>'+settings()+'<div class="estimate"><div class="head"><span class="timer">'+icon('clock')+'預計時間</span><b id="estimate"></b></div><small id="estimateNote"></small></div><button class="main" id="start" data-act="start">開始問答 '+icon('right')+'</button></section><section class="card" id="preview"><div class="panel-title"><h2>本次題目</h2>'+btn('shuffle',icon('mix')+'重新抽題','link')+'</div><div class="note">按老師原題號排列<span class="badge">指定題</span>1、4、7、16、17、18</div><div class="list"></div><div class="hint">'+icon('help')+'按空白鍵揭曉答案，再按一次進入下一題。</div></section></div>'
 for(const k of ['minus','plus'])$('[data-act='+k+']').setAttribute('aria-label',k==='minus'?'減少一題':'增加一題')
 $('#count').onchange=e=>choose(e.target.value)
 $('#count').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
 renderList()
}
function choose(x,reroll=false){
 const n=Math.min(18,Math.max(1,Math.round(+x||plan.length)))
 if(n!==plan.length||reroll){
  let ids=draw(n)
  for(let k=0;k<25&&String(ids)===String(plan)&&n!==6&&n!==18;k++)ids=draw(n)
  plan=ids;s.rev++;save()
 }
 renderList()
}
function renderList(){
 const n=plan.length
 $('#count').value=n
 $('[data-act=minus]').disabled=n===1;$('[data-act=plus]').disabled=n===18
 $('[data-act=shuffle]').disabled=n===6||n===18
 document.querySelectorAll('.quick button').forEach(b=>{b.classList.toggle('picked',b.dataset.act==='n'+n);b.setAttribute('aria-pressed',b.classList.contains('picked'))})
 $('#rule').textContent=n<6?'從六道指定題隨機抽出 '+n+' 題，同一場不會重複。':n===6?'剛好涵蓋全部六道指定題，適合時間有限的場次。':n===18?'使用原題庫全部 18 題，不包括按鍵練習。':'保留六道指定題，從其餘題目隨機補足 '+(n-6)+' 題。'
 $('#estimate').textContent='約 '+timeText(estimate(plan))
 $('#estimateNote').textContent=(prefs.voice?'含旁白':'含估算閱讀時間')+'、每題 15 秒作答及 10 秒開場。'
 $('.list').innerHTML=plan.map(id=>'<div class="item"><b>'+pad(id)+'</b><p>'+bank[id-1].values[0]+'</p>'+(core.includes(id)?'<span class="badge">指定</span>':'')+'</div>').join('')
}
function stage(){
 const q=current().values,show=s.mode==='answer',cover=!playing()
 const header='<div class="stage-head"><div class="school"><img class="crest" alt="鄭觀應公立學校校徽" src="assets/crest.png">鄭觀應公立學校<i></i><em>澳門回歸知識問答</em></div>'+(cover?'<div class="stamp">12 · 20</div>':'<div class="stamp">第 <strong>'+(s.i+1)+'</strong><span>/ '+s.ids.length+' 題</span></div>')+'</div>'
 const body=cover?'<div class="welcome"><p>12 月 20 日　澳門回歸紀念日</p><h1>'+(s.mode==='end'?'謝謝同學參與！':'澳門回歸知識問答')+'</h1><small>'+(s.mode==='end'?'已完成 '+s.ids.length+' 道題目':'活動即將開始')+'</small></div>':
 '<div class="steps">'+s.ids.map((_,i)=>'<i class="'+(i<s.i||i===s.i&&show?'past':i===s.i?'now':'')+'"></i>').join('')+'</div><h1 class="prompt">'+q[0]+'</h1><div class="options">'+q.slice(1,5).map((x,i)=>'<div class="choice '+(show&&i===q[5]?'yes':'')+'"><b>'+ABC[i]+'</b><span>'+x+'</span>'+(show&&i===q[5]?icon('yes'):'')+'</div>').join('')+'</div>'+(show?'<div class="call">'+icon('yes')+'正確答案　'+ABC[q[5]]+'</div>':'')
 app.innerHTML='<div id="project"><section class="screen '+(cover?'cover':show?'solved':'')+'">'+header+body+'</section></div>'
 if(display){
  if(s.mode==='setup'&&!document.fullscreenElement)$('.screen').insertAdjacentHTML('beforeend','<button id="full" data-act="full">全螢幕</button>')
 }else app.insertAdjacentHTML('beforeend','<div id="bar">'+(playing()?btn('prev',icon('back')+'上一題','',s.i===0)+btn('replay',icon('replay')+'重讀')+btn('options',icon('gear')+'調整')+btn('stop','提早結束'):'')+btn('next',msg()+icon('right'),'go')+'<span class="clock"></span>'+btn('full',icon('full'))+'</div>')
 fit();requestAnimationFrame(fit)
}
function fit(){
 for(const el of document.querySelectorAll('.prompt,.choice span')){
  el.style.fontSize=''
  let max=el.classList.contains('prompt')?el.clientHeight:el.parentNode.clientHeight*.78
  let fs=parseFloat(getComputedStyle(el).fontSize)
  while((el.scrollHeight>max+1||el.scrollWidth>el.clientWidth+2)&&fs>10){fs-=.65;el.style.fontSize=fs+'px'}
 }
}
function changeable(){return s.ids.slice(s.i+1).some(id=>!core.includes(id))}
function desk(){
 const q=current().values
 app.innerHTML=nav()+'<section class="desk"><section class="card"><div class="row"><span class="stamp">'+(playing()?'第 '+(s.i+1)+' / '+s.ids.length+' 題　·　原題 '+s.ids[s.i]:names[s.mode])+'</span><b class="clock"></b></div>'+(playing()?'<h2>'+q[0]+'</h2><div class="grid">'+q.slice(1,5).map((o,i)=>'<div class="'+(q[5]===i?'key':'')+'">'+ABC[i]+'　'+o+'</div>').join('')+'</div><p class="muted">老師專用　·　正確答案 '+ABC[q[5]]+'　｜　大銀幕正在'+(s.mode==='ask'?'顯示題目':'顯示答案')+'</p>':'<h2>已完成 '+s.ids.length+' 題，謝謝同學參與！</h2>')+'<div class="actions">'+(playing()?btn('prev','上一題','',s.i===0)+btn('replay','重讀'):'')+btn('next',msg()+icon('right'),'go')+'</div>'+(playing()?'<div class="actions">'+btn('options','調整題數及聲音')+btn('stop','提早結束','warn')+'</div>':'')+'</section>'+(playing()&&!last()?'<section class="card"><div class="muted">下一題　／　原題 '+s.ids[s.i+1]+'</div><p class="next">'+bank[s.ids[s.i+1]-1].values[0]+'</p></section>':'')+'</section>'
}
let ac,bgm=0,beat=0,voice=null,lastClick=0
function unlock(){try{ac=ac||new AudioContext();ac.resume().catch(()=>{})}catch{}}
function note(hz,delay,gain,len){
 if(!ac)return
 const t=ac.currentTime+delay,o=ac.createOscillator(),g=ac.createGain()
 o.type='sine';o.frequency.value=hz;g.gain.setValueAtTime(.0001,t)
 g.gain.exponentialRampToValueAtTime(gain,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+len)
}
function stopVoice(){if(voice){voice.pause();voice=null}}
function speak(force=false){
 stopVoice();if(!playing()||!prefs.voice&&!force)return
 const audio=new Audio(clips[(s.mode==='ask'?'q':'a')+s.ids[s.i]])
 voice=audio;audio.playbackRate=1.1
 audio.play().catch(()=>{if(voice===audio)toast('請按「重讀」啟動國語旁白')})
}
function sounds(){
 if(!prefs.music||!playing()){clearInterval(bgm);bgm=0}
 else if(!bgm)bgm=setInterval(()=>{const tune=[392,440,523,659,587,523,440,330,392,440,523,784,659,523,440,330];if(!box.open)note(tune[beat++%tune.length],0,voice&&!voice.paused?.003:.012,.49)},390)
}
function paint(){
 if(display){stage();return}
 if(s.mode==='setup')setup()
 else if(joined)desk()
 else stage()
 sync();updateClock();sounds()
}
function go(mode,i=s.i){
 stopVoice();s.mode=mode;s.i=i;s.rev++
 if(mode==='setup'){s.ids=plan.slice();s.i=0;s.start=0;s.stop=0;if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}
 if(mode==='end')s.stop=Date.now()
 paint()
 if(playing())speak()
 if(prefs.fx&&(mode==='answer'||mode==='end'))(mode==='answer'?[659,880,1047]:[523,659,784,1047,1318]).forEach((n,i)=>note(n,.09*i,.041,.33))
}
function updateClock(){
 const elapsed=Math.max(0,Math.floor(((s.stop||Date.now())-s.start)/1000))
 for(const el of document.querySelectorAll('.clock'))el.textContent='已用 '+pad(Math.floor(elapsed/60))+':'+pad(elapsed%60)
}
function dialog(title,body,buttons=''){
 box.innerHTML='<h2>'+title+'</h2>'+body+'<div class="tools">'+btn('cancel',buttons?'取消':'關閉')+buttons+'</div>'
 if(!box.open)box.showModal()
}
function sync(){
 if(joined&&projector&&!projector.closed)projector.postMessage({kind:'lesson',s},'*')
}
function connect(){
 if(projector&&!projector.closed){joined=false;projector.close();projector=null;paint();return}
 projector=window.open(location.href.split('#')[0]+'#screen','handsDisplayV3')
 if(!projector)toast('請允許瀏覽器開啟投影視窗，或直接按開始問答')
}
function opt(){
 const keep=s.ids.slice(s.i+1).filter(x=>core.includes(x))
 dialog('調整這一場',settings()+'<p>已到第 '+(s.i+1)+' 題。'+(keep.length?'尚有 '+keep.length+' 道指定題。':'沒有未問的指定題。')+'</p>'+(changeable()?'<p>若時間不夠，可移除其餘 '+(s.ids.length-s.i-1-keep.length)+' 道非指定題。已問過的題目會保留。</p>':'<p>本場餘下的題目均為指定題。</p>'),changeable()?btn('trim','只留餘下指定題','main'):'')
}
function action(a){
 if(display){if(a==='full')full();return}
 if(a==='cancel'){box.close();return}
 if(a==='help'){dialog('操作指南','<p>1 至 5 題從指定六題中隨機抽出。6 題全選指定題。7 至 18 題先選指定題，再隨機補足。</p><p>投影電腦可直接按「開始問答」。如使用延伸桌面，先按「獨立投影」，把新視窗移到大銀幕、按全螢幕。請勿把老師控制頁投影給學生。</p><p>按空白鍵、Enter 或 → 揭曉答案，再按一次進入下一題。← 返回上一題。R 重讀，F 全螢幕。</p><p>點「調整」可只保留餘下指定題。開始後沒有時間限制。網頁版不提供 iPad 遙控。</p>');return}
 if(a==='pair'){pair();return}
 if(a==='issue'||a==='unlink'){pairing(a);return}
 if(a==='project'){connect();return}
 if(a==='full'){if(document.fullscreenElement)document.exitFullscreen();else full();return}
 if(s.mode==='setup'){
  if(a==='start'){unlock();s.ids=plan.slice();s.start=Date.now();s.stop=0;if(!joined)full();go('ask',0)}
  if(a==='shuffle')choose(plan.length,true)
  if(a==='minus'||a==='plus')choose(plan.length+(a==='plus'?1:-1))
  if(/^n\d+$/.test(a))choose(+a.slice(1))
  return
 }
 if(a==='next'){if(s.mode==='ask')go('answer');else if(s.mode==='end')go('setup');else if(last())go('end');else go('ask',s.i+1);return}
 if(!playing())return
 if(a==='prev'&&s.i)go('ask',s.i-1)
 if(a==='replay'){unlock();speak(true)}
 if(a==='options')opt()
 if(a==='trim'&&changeable()){
  box.close();s.ids=s.ids.filter((id,i)=>i<=s.i||core.includes(id));s.rev++;paint();toast('已縮短至 '+s.ids.length+' 題')
 }
 if(a==='stop')dialog('本題後結束？','<p>保留至第 '+(s.i+1)+' 題。'+(s.mode==='ask'?'先揭曉本題答案，再按「完成問答」。':'確認後顯示結束畫面。')+'</p>',btn('end','確認結束','warn'))
 if(a==='end'){
  if(box.open)box.close()
  s.ids=s.ids.slice(0,s.i+1);go(s.mode==='ask'?'answer':'end')
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');if(!b||b.disabled)return
 const a=b.dataset.act
 if(a==='next'&&performance.now()-lastClick<320)return
 if(a==='next')lastClick=performance.now()
 action(a)
})
document.addEventListener('change',e=>{
 const k=e.target.dataset.pref
 if(!k)return
 prefs[k]=e.target.checked;save()
 if(s.mode==='setup')renderList()
 if(!prefs.voice)stopVoice()
 if(prefs.music)unlock()
 sounds()
})
document.addEventListener('keydown',e=>{
 if(box.open||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,select'))return
 if(e.key.toLowerCase()==='f'){action('full');return}
 if(s.mode==='setup')return
 const a=({' ':'next','Enter':'next','ArrowRight':'next','ArrowLeft':'prev','r':'replay','R':'replay'})[e.key]
 if(!a)return
 e.preventDefault()
 if(e.repeat)return
 if(display)window.opener?.postMessage({kind:'key',a,rev:s.rev},'*')
 else action(a)
})
window.addEventListener('message',e=>{
 if(display&&e.source===window.opener&&e.data?.kind==='lesson'){s=e.data.s;paint()}
 if(!display&&projector&&e.source===projector){
  if(e.data?.kind==='ready'){joined=true;paint()}
  if(e.data?.kind==='key'&&e.data.rev===s.rev&&!box.open&&['next','prev','replay'].includes(e.data.a))action(e.data.a)
 }
})
window.addEventListener('resize',fit)
document.addEventListener('fullscreenchange',()=>{if(display)stage();fit()})
if(display){
 paint();window.opener?.postMessage({kind:'ready'},'*')
}else{
 load();s.ids=plan.slice();paint()
 setInterval(()=>{if(joined&&projector.closed){joined=false;projector=null;paint()}updateClock()},500)
 if(remoteMode)linkPhone()
}

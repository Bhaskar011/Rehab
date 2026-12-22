import {icon} from './icons.js'
import {loadModel,associate,review,grade} from './tracker.js'
import {skeleton,drawWaves,armTrack,table} from './view.js'
import {categories,byId,photoClass,sides,total,dose,cueFor} from './catalog.js'
import {demonstration} from './demo.js'
import {avg,date,limitFor,peaks,timer,buildMessage,composeURL,csv} from './reports.js'
import {library,recordPage,stats} from './pages.js'
const $=id=>document.getElementById(id)
const modal=$('modal'),video=$('camera'),stage=$('stage'),frame=$('frame'),bones=$('bones')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const button=(action,label,symbol,style='')=>'<button class="btn '+style+'" data-action="'+action+'">'+(symbol?icon(symbol):'')+label+'</button>'
const actions=(...a)=>'<div class="dialog-actions">'+a.join('')+'</div>'
const start=()=>button('start','Start session','camera','primary')
const muted='Camera processing, angle estimates and form cues run in your browser. No video is recorded or uploaded.'
function read(k,f){try{return JSON.parse(localStorage.getItem('rehabflow-'+k))??f}catch{return f}}
function save(k,v){try{localStorage.setItem('rehabflow-'+k,JSON.stringify(v));return true}catch{return false}}
const prefs={sound:false,overlay:true,save:true,name:'',goal:150,...read('settings',{})}
let records=read('history',[]),mode='preview',elapsed=13250,lastTick=0,selected=0,people=[],limit=1,paused=true,model=null,stream,runId=0,frameKey,viewKey,reportRows,reportIndex=0,toastID,timeoutID,lastVideoTime,group=false,requesting=false,summaryMessage='',audio
let exercise=byId('shoulder'),plan={},reportHistory=false
const defaults=ex=>({exercise:ex.id,goal:ex.goal,per:ex.reps,side:'Both',hold:ex.hold})
const sessionURL=()=>'session/'+exercise.id
const demo=()=>mode==='preview'||mode==='demo'
const current=()=>people[selected]||{id:1,reps:[],phase:'Ready',cue:exercise.start}
document.querySelectorAll('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i))
drawWaves($('waves'))
function toast(message){
  $('toast').textContent=message
  $('toast').hidden=false
  clearTimeout(toastID)
  toastID=setTimeout(()=>$('toast').hidden=true,3500)
}
function profile(){
  const initials=prefs.name.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase()
  document.querySelector('.avatar').textContent=initials||'RF'
  bones.style.display=prefs.overlay?'':'none'
  document.querySelector('[data-action=pose]').setAttribute('aria-pressed',prefs.overlay)
  const el=document.querySelector('[data-action=sound]')
  el.title= prefs.sound?'Mute rep chimes':'Enable rep chimes'
  el.setAttribute('aria-label',el.title)
  el.innerHTML=icon(prefs.sound?'volume':'mute')
}
function chime(){
  if(!prefs.sound)return
  try{
    audio??=new AudioContext()
    audio.resume()
    const osc=audio.createOscillator(),gain=audio.createGain()
    osc.type='sine';osc.frequency.value=659
    gain.gain.setValueAtTime(.07,audio.currentTime)
    gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.36)
    osc.connect(gain).connect(audio.destination)
    osc.start();osc.stop(audio.currentTime+.37)
  }catch{toast('Audio is unavailable in this browser.')}
}
function fit(){
  const w=stage.clientWidth,h=stage.clientHeight
  if(!w||!h)return
  const ratio=video.hidden?1.5:(video.videoWidth/video.videoHeight||4/3)
  const contain=stage.classList.contains('big')||!video.hidden
  let fw=(w/h>ratio)===contain?h*ratio:w
  frame.style.width=fw+'px'
  frame.style.height=(fw/ratio)+'px'
  frame.style.inset='0'
  // Pin the head to the top edge and keep the extended hand within the viewport.
  if(!contain){
    frame.style.left=(w-fw)*(exercise.id==='shoulder'?($('shot').classList.contains('mirror') ? .86 : .14):.5)+'px'
    frame.style.right='auto'
    frame.style.bottom='auto'
    if(mode==='demo'&&exercise.id!=='shoulder')frame.style.top=(h-fw/ratio)*.5+'px'
  }
}
new ResizeObserver(fit).observe(stage)
function expand(big){
  stage.classList.toggle('big',big)
  let el=document.querySelector('[data-action=expand]')
  el.innerHTML=icon(big?'compress':'expand')
  el.title=big?'Exit expanded view':'Expand view'
  el.setAttribute('aria-label',el.title)
  fit()
}
function controls(){
  const guide=button('guide','Exercise guide','book')
  const play=button('play',mode==='preview'?'Play demo':paused?'Resume demo':'Pause demo',paused?'play':'pause')
  const pause=button('pause',paused?'Resume':'Pause',paused?'play':'pause')
  const end=button('end','End session','stop','danger')
  $('main-actions').innerHTML=mode==='live'?pause+end:guide+start()
  $('stage-actions').innerHTML=demo()?play+(mode==='demo'?button('reset','Reset','repeat'):''):mode==='live'?pause+end:button('reset','Back to demo','repeat')+button('report','View report','file')
  $('status').textContent=mode==='preview'?'Demo preview':mode==='demo'?(paused?'Demo paused':'Demo playing'):mode==='live'?(paused?'Paused':'Live camera'):'Session ended'
  $('status').classList.toggle('paused',paused && mode!=='preview')
  profile()
}
function showData(){
  const p=current(),n=p.reps.length
  $('clock').textContent=timer(elapsed)
  $('angle').textContent=p.value==null?'—':Math.round(p.value)+'°'
  $('phase').textContent=p.phase
  if($('cue').textContent!==p.cue)$('cue').textContent=p.cue
  const caption=n+'/'+total(exercise,plan.per,plan.side)+' reps · '+p.cue
  if($('live-caption').textContent!==caption)$('live-caption').textContent=caption
  let key=[mode,n,people.length,selected].join('/')
  if(viewKey===key)return
  viewKey=key
  const max=total(exercise,plan.per,plan.side)
  $('arms').innerHTML=sides(exercise,plan.side).map((side,i)=>{
    const name=exercise.unit?(side+' '+exercise.unit):'Repetitions'
    return armTrack(name,Math.min(plan.per,Math.max(0,n-i*plan.per)),plan.per)
  }).join('')+(max===plan.per?'<div class="row minor"><span>Target '+plan.goal+'°</span><span>Hold '+plan.hold+' s</span></div>':'')
  $('count').textContent=n
  $('reps').innerHTML=table(p.reps)
  document.querySelector('.log [data-action=report]').disabled=!people.some(x=>x.reps.length)
  $('people').hidden=!group||!people.length
  if(!$('people').hidden){
    $('people').innerHTML='<select id="participant" aria-label="Participant">'+people.map((x,i)=>'<option value="'+i+'" '+(selected===i?'selected':'')+'>Person '+x.id+' · '+x.reps.length+' / '+max+' reps</option>').join('')+'</select>'
  }
}
function heading(){
  $('session-title').textContent=exercise.name
  $('prescription').innerHTML=icon('body')+exercise.area+'<span class="sep"></span>'+icon('repeat')+dose(exercise,plan.per,plan.side)+'<span class="sep"></span>'+icon('camera')+exercise.view+' view'
  $('shot').setAttribute('aria-label',exercise.name+' demonstration')
  $('metric').textContent=exercise.metric
  const nav=document.querySelector('nav a[href^="#session"]')
  nav.href='#'+sessionURL()
}
function renderDemo(){
  const state=demonstration(exercise,elapsed,mode==='preview',prefs.overlay)
  if(people[0]&&people[0].reps.length<state.person.reps.length&&mode==='demo')chime()
  people=[state.person]
  if(frameKey!==state.cls){
    frameKey=state.cls
    $('shot').className=state.cls
    fit()
  }
  if(state.inner)$('shot').innerHTML=state.inner
  else $('shot').replaceChildren()
  if(state.pic){
    const {w,h,svg}=state.pic
    bones.setAttribute('viewBox','0 0 '+w+' '+h)
    bones.innerHTML=svg
  }else bones.innerHTML=''
  showData()
  if(state.done){
    paused=true
    controls()
    $('stage-actions').innerHTML=button('restart','Replay demo','repeat')+button('report','View report','file')
    $('status').textContent='Demo complete'
    expand(false)
    openReport()
  }
}
function reset(){
  release()
  plan=defaults(exercise)
  mode='preview';elapsed=exercise.id==='shoulder'?13250:Math.min(3,exercise.reps-1)*(3800+exercise.hold*1000)+2100
  paused=true;selected=0;people=[];group=false;summaryMessage=''
  frameKey=viewKey=null
  $('shot').hidden=false;video.hidden=true
  heading();expand(false);controls();renderDemo()
}
function setPause(value){
  paused=value
  lastTick=performance.now()
  if(mode==='live'){
    for(const track of stream.getVideoTracks())track.enabled=!paused
    if(!paused) for(const p of people) p.clear()
    activity()
  }
  controls()
}
function activity(){
  clearTimeout(timeoutID)
  if(mode==='live')timeoutID=setTimeout(()=>finish('Stopped after five minutes without a completed rep.'),300000)
}
function release(){
  runId++
  clearTimeout(timeoutID)
  if(stream)stream.getTracks().forEach(track=>track.stop())
  stream=null;video.srcObject=null
  model?.close();model=null
}
function openPanel(title,body,style=''){
  if(!paused && ['live','demo'].includes(mode))setPause(true)
  expand(false)
  modal.className=style
  modal.innerHTML='<div class="panel-head"><h2 id="modal-title">'+title+'</h2><button class="iconbtn" aria-label="Close" data-action="close">'+icon('close')+'</button></div>'+body
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
}
function closePanel(){
  if(requesting){requesting=false;release()}
  modal.close()
}
modal.oncancel=e=>{e.preventDefault();closePanel()}
modal.addEventListener('click',e=>{
  if(e.target===modal){
    const b=modal.getBoundingClientRect()
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closePanel()
  }
})
const checkbox=(id,label,value)=>'<label class="options">'+label+'<input type="checkbox" id="'+id+'" '+(value?'checked':'')+'></label>'
// Warm up the same model that the live session will use. No camera is needed for this check.
let warmup=null,warmTimer
function warmModel(){
  clearTimeout(warmTimer)
  if(!warmup){
    warmup=(async()=>{
      let detector
      try{
        const image=new Image()
        image.src=new URL('assets/shoulder.png',import.meta.url).href
        await image.decode()
        const sample=document.createElement('canvas')
        sample.width=640;sample.height=427
        sample.getContext('2d').drawImage(image,0,0,sample.width,sample.height)
        const verify=()=>!!detector.detectForVideo(sample,performance.now()).landmarks[0]?.[12]
        if(document.createElement('canvas').getContext('webgl2')){
          try{
            detector=await loadModel(1)
            if(verify())return {detector,verified:true}
          }catch{/* A browser may expose WebGL without supporting MediaPipe. */}
          detector?.close()
          detector=null
        }
        const {loadMoveNet}=await import('./movenet.js')
        detector=await loadMoveNet(1)
        return {detector,verified:verify()}
      }catch{
        detector?.close()
        return {}
      }
    })()
  }
  return warmup
}
function checkDevice(){
  const message=$('compatibility')
  const promise=warmModel()
  promise.then(({detector,verified})=>{
    if(promise!==warmup)return
    message.textContent=verified?'Pose tracking ready on this device.':detector?'Model loaded. Check your framing before you begin.':'Pose tracking unavailable. Use a recent version of Chrome, Safari or Firefox, or try the demo.'
    if(!detector){warmup=null;return}
    warmTimer=setTimeout(()=>{
      if(warmup===promise){warmup=null;detector.close()}
    },60000)
  })
}
const selectField=(id,label,choices,value)=>'<label class="field">'+label+'<select id="'+id+'">'+choices.map(([v,title])=>'<option value="'+v+'" '+(v===value?'selected':'')+'>'+title+'</option>').join('')+'</select></label>'
function setup(){
  if(mode==='live'){closePanel();location.hash=sessionURL();return}
  const e=exercise,configured=prefs.plans?.[e.id]||defaults(e)
  if(e.id==='shoulder'&&!prefs.plans?.shoulder&&e.goals.includes(prefs.goal))configured.goal=prefs.goal
  const both=e.view==='Front'?'Both sides':'Both · turn between'
  openPanel('Set up your session','<h3>'+e.name+' · '+e.view+' view</h3><p>'+e.start+'</p>'+
    '<div class="plan-grid">'+
    selectField('capacity','People in frame',Array.from({length:10},(_,i)=>[i+1,i?i+1+' people':'Just me']),1)+
    selectField('goal',e.metric+' target',e.goals.map(n=>[n,n+'°']),configured.goal)+
    selectField('per',e.unit?'Reps per '+e.unit:'Repetitions',[1,2,3,4,5,6,8].map(n=>[n,n]),configured.per)+
    selectField('hold','Hold time',[.2,.3,.5,1,2,3,5,10,15].map(n=>[n,n+' s']),configured.hold)+
    (e.unit?selectField('side','Working side',[['Both',both],['Right','Right only'],['Left','Left only']],configured.side):'')+'</div>'+
    '<p class="note notice">Use only a range approved by your clinician. Stop if you feel pain. This prototype can misread movement.</p>'+
    checkbox('keep','Save reports on this device',prefs.save)+'<p class="minor">'+muted+' Get everyone’s consent before starting.</p><p class="minor" id="compatibility" role="status">Checking pose tracking on a sample image…</p>'+
    actions(button('try','Try demo','play'),button('enable','Enable camera','camera','primary')))
  checkDevice()
}
async function enable(){
  limit=+$('capacity').value
  const requested={exercise:exercise.id,per:+$('per').value,hold:+$('hold').value,goal:+$('goal').value,side:$('side')?.value||'Both'}
  prefs.plans={...prefs.plans,[exercise.id]:requested}
  prefs.save=$('keep').checked
  save('settings',prefs)
  const token=++runId
  requesting=true
  openPanel('Preparing your camera','<p id="prepare">Allow camera access in your browser to begin. No microphone is needed.</p>'+actions(button('close','Cancel')))
  let issue='camera'
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw Error('unavailable')
    const cam=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:'user'},audio:false})
    if(token!==runId){cam.getTracks().forEach(t=>t.stop());return}
    stream=cam
    video.srcObject=stream
    await video.play()
    if(token!==runId)return
    issue='model'
    $('prepare').textContent='Loading the on-device pose model. Your session will begin as soon as it’s ready.'
    const pending=warmModel()
    warmup=null
    const {detector}=await pending
    if(!detector)throw Error('unsupported')
    if(limit!==1){
      try{await detector.setOptions({numPoses:limit})}
      catch(e){detector.close();throw e}
    }
    if(token!==runId){detector.close();return}
    model=detector
    requesting=false
    closePanel()
    location.hash=sessionURL()
    plan=requested
    heading()
    mode='live';summaryMessage='';people=[];selected=0;elapsed=0;group=limit>1;lastVideoTime=-1
    $('shot').hidden=true;video.hidden=false
    bones.innerHTML=''
    bones.setAttribute('viewBox','0 0 '+video.videoWidth+' '+video.videoHeight)
    fit();setPause(false);showData()
    stream.getVideoTracks()[0].onended=()=>{if(mode==='live')finish('The camera disconnected.')}
  }catch(e){
    if(token!==runId)return
    requesting=false;release()
    const msg=issue==='model'?'The pose model could not load. Use a recent browser with WebAssembly SIMD support and check your connection.':
      e.name==='NotAllowedError'?'Allow camera access in the site settings, then try again. If you’re in an embedded browser, open the site in a new tab.':
      'Connect a camera, close other apps using it and open this page over HTTPS. You can also explore the demo without a camera.'
    openPanel(issue==='camera'?'Camera unavailable':'Tracking unavailable','<p>'+msg+'</p>'+actions(button('start','Try again','repeat'),button('try','Play demo','play','primary')))
  }
}
function processFrame(t){
  if(video.readyState<2 || video.currentTime===lastVideoTime)return
  lastVideoTime=video.currentTime
  const result=model.detectForVideo(video,t)
  const w=video.videoWidth,h=video.videoHeight
  const poses=result.landmarks.map(p=>p.map(k=>({x:k.x*w,y:k.y*h,visibility:k.visibility})))
  let svg='',active=associate(people,poses,limit,elapsed,plan.goal,w,plan)
  for(const p of active){
    const rep=p.process(p.points,elapsed)
    if(rep){activity();if(p===current())chime()}
    if(prefs.overlay){
      const pts=p.points.map(k=>({...k,x:w-k.x}))
      svg+=skeleton(pts,w/(group?1050:720),p.left,p.value,p.issue>0,group?p.id:null,exercise.id==='shoulder'?null:p.anchor??12)
    }
  }
  bones.innerHTML=svg
  for(const p of people)if(elapsed-p.lastFrame>850 && !p.done){
    p.clear()
    p.cue='Tracking paused. '+exercise.start
  }
  showData()
  if(people.length===limit && people.every(p=>p.done))finish()
}
function tick(t){
  if(!paused){
    elapsed+=Math.max(0,t-lastTick);lastTick=t
    if(mode==='demo')renderDemo()
    if(mode==='live'){
      try{processFrame(t)}catch{finish('The camera tracker stopped. Try again with fewer people or a different browser.')}
    }
  }
}
setInterval(()=>tick(performance.now()),100)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused)setPause(true)})
window.addEventListener('pagehide',release)
window.addEventListener('pageshow',e=>{if(e.persisted)reset()})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&stage.classList.contains('big'))expand(false)})

function sessions(){
  const stamp=Date.now()
  return people.filter(p=>p.reps.length).map(p=>({
    key:stamp+'-'+p.id,at:stamp,id:p.id,group,demo:demo(),duration:elapsed,
    ...plan,reps:p.reps.slice()
  }))
}
function finish(reason=''){
  const rows=sessions()
  const saved=rows.length&&prefs.save&&save('history',rows.concat(records).slice(0,150))
  if(saved)records=rows.concat(records).slice(0,150)
  summaryMessage=[reason,saved?'Report saved in History on this device.':rows.length?'This report is temporary. Export it before leaving this session.':'No complete reps were recorded.'].filter(Boolean).join(' ')
  release();paused=true;mode='ended';expand(false)
  for(const p of people){
    p.value=null;p.phase=p.done?'Complete':'Finished';p.cue=summaryMessage
  }
  video.hidden=true;$('shot').hidden=false;$('shot').className='shot '+photoClass(exercise);$('shot').replaceChildren();bones.innerHTML=''
  controls();fit();showData()
  if(rows.length)openReport(rows)
  else{
    const msg=summaryMessage
    reset()
    openPanel('Session ended','<p>'+msg+'</p>'+actions(button('close','Close'),start()))
  }
}
function openReport(rows=sessions(),index=-1,fromHistory=false){
  if(!rows.length)return
  reportRows=rows;reportHistory=fromHistory
  reportIndex=index===-1?Math.max(0,rows.findIndex(r=>r.id===current().id)):index
  const s=rows[reportIndex],rs=s.reps,e=byId(s.exercise)
  const pick=rows.length>1?selectField('report-person','Participant',rows.map((r,i)=>[i,'Person '+r.id]),reportIndex):''
  const counts=['Excellent','Good','Needs work','Poor'].map(g=>[g,rs.filter(r=>grade(r.score)===g).length]).filter(([,n])=>n).map(([g,n])=>n+' '+g.toLowerCase()).join(' · ')
  openPanel(s.demo?'Demo report':'Session report',
    '<h3>'+e.name+(s.group?' · Person '+s.id:'')+'</h3><p class="minor">'+
    (s.demo?'Sample data · Demo reps stay out of your history.':date(s.at)+' · '+s.goal+'° target · '+(s.hold??e.hold)+' s hold')+'</p>'+pick+
    stats([['Reps',rs.length+' / '+limitFor(s)],['Time',timer(s.duration)],['Avg. form',avg(rs,'score')+'%']])+
    '<p>Average peak angle · '+peaks(rs)+'</p><p class="minor">'+counts+'</p>'+
    '<div class="scroll">'+table(rs)+'</div><div class="note"><b>Coach feedback</b><br>'+review(rs,e)+'</div>'+
    '<p class="minor">'+(s.exercise?'The form model checks '+e.checks+'. Scores estimate the share of frames without a flagged issue. The model trained on simulated movements, so use these results for practice only.':'This older report scored elbow and torso alignment.')+'</p>'+
    (!s.demo && !fromHistory && summaryMessage?'<p>'+summaryMessage+'</p>':'')+
    actions(...(fromHistory?[button('delete','Delete',null,'danger')]:[]),button('csv','Export CSV','download'),button('print','Print / PDF','printer'),button('email','Email report','mail','primary')),'report')
}
function shareCSV(){
  const s=reportRows[reportIndex]
  const url=URL.createObjectURL(new Blob([csv(s)],{type:'text/csv;charset=utf-8'}))
  const a=document.createElement('a')
  a.href=url;a.download='rehabflow-'+byId(s.exercise).id+'-'+(s.demo?'demo-':'')+s.key+'.csv';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),15000)
}
function sharePanel(){
  const message=buildMessage(reportRows[reportIndex])
  openPanel('Email report','<form id="mail-form">'+
    '<label class="field">Recipient email<input id="recipient" type="email" maxlength="254" autocomplete="off" placeholder="name@example.com" required></label>'+
    '<b>'+esc(message.subject)+'</b><pre class="mailtext" tabindex="0" id="mail-body">'+esc(message.body)+'</pre>'+
    '<p class="minor">Your email provider will open a draft with the report in the message. Review the address and press Send there. The link may leave these details in browser history.</p>'+
    '<div class="mailactions"><button type="submit" value="gmail" class="btn primary">Open Gmail</button><button type="submit" value="outlook" class="btn outlook">Open Outlook</button></div>'+
    '<div class="email-footer"><button type="button" class="textbtn" data-action="copy">'+icon('copy')+'Copy report</button><button class="textbtn" value="work" type="submit">Outlook for work</button></div>'+
    '<div role="status" class="minor" id="mail-status"></div></form>'+actions(button('back-report','Back to report')))
  $('recipient').focus()
  $('mail-form').onsubmit=event=>{
    event.preventDefault()
    const address=$('recipient').value.trim()
    const provider=event.submitter?.value||'gmail'
    let url
    try{url=composeURL(provider,address,message)}catch(error){$('mail-status').textContent=error.message;return}
    // Invoke synchronously from the user's button click so the draft opens as a normal tab.
    const a=document.createElement('a')
    a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer'
    a.click()
    $('mail-status').textContent='If the draft did not open, allow pop-ups or copy the report into your email. RehabFlow cannot confirm delivery.'
  }
}
async function copyReport(){
  const field=$('mail-body')
  const status=$('mail-status')
  try{
    await navigator.clipboard.writeText(field.textContent)
    status.textContent='Report copied. Paste it into a new message.'
  }catch{
    const range=document.createRange()
    range.selectNodeContents(field)
    getSelection().removeAllRanges();getSelection().addRange(range)
    status.textContent='The report is selected. Copy it using your device’s copy command.'
  }
}
function route(){
  const [key,id]=location.hash.slice(1).split('/')
  const page=['session','history','progress'].includes(key)?key:'library'
  const home=page==='session'
  const next=id?byId(id):exercise
  if(home&&next.id!==exercise.id){
    if(mode==='live'){
      location.hash=sessionURL()
      openPanel('A session is in progress','<p>End '+exercise.name+' before switching exercises.</p>'+actions(button('resume','Resume','play'),button('finish','End session','stop','danger')))
      return
    }
    exercise=next
    reset()
  }
  document.title='RehabFlow · '+(home?exercise.name:page==='library'?'Exercise library':page==='progress'?'Progress':'History')
  if(!home&&!paused)setPause(true)
  if(!home)expand(false)
  document.querySelectorAll('nav a').forEach(el=>{if(el.hash.split('/')[0]==='#'+page)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')})
  $('other').hidden=home||page==='library'
  $('library').hidden=page!=='library'
  $('session').hidden=!home
  if(home){heading();fit();return}
  if(page==='library'){library();return}
  recordPage(page,records)
}
window.addEventListener('hashchange',()=>{route();window.scrollTo(0,0)})
$('search').addEventListener('input',()=>library())
function guide(){
  const ex=exercise
  openPanel(ex.name,'<div class="guidephoto"><div class="'+photoClass(ex)+'"></div></div>'+
    '<ol class="guide-steps"><li>'+ex.start+'</li><li>'+cueFor(ex,ex.unit?'Right':'Both')+'</li><li>'+ex.lower+(ex.unit?' Repeat on the other side only if it’s in your plan.':'')+'</li></ol>'+
    '<p class="minor">Checks '+ex.checks+'. <a class="tiny-link" rel="noreferrer" target="_blank" href="'+ex.ref[1]+'">'+ex.ref[0]+'</a></p>'+
    '<div class="note notice">Use only the movement, range and hold time your clinician approved. Stop if you feel pain or dizziness.</div>'+
    (mode==='live'?actions(button('close','Close')):actions(button('try','Play demo','play'),start())))
}
function help(){
  openPanel('Help & privacy',[
    ['How do I start?','Choose a movement in Exercises. The guide shows where to place your camera. Use Start session to choose a target and check device compatibility.'],
    ['How does a rep count?','Begin at rest. Reach your selected angle, hold it for the time you set and return to rest. Only move as far as your clinician recommended. If you choose both sides, complete the right side first. Turn between sets for a side view.'],
    ['What does my score mean?','A pose detector estimates joints. Each exercise uses its own model trained on simulated movements to flag alignment or speed issues. The score is the share of movement frames with no flags. A single camera cannot verify all aspects of a movement. Scores have no clinical validation.'],
    ['Can I track a group?','Select the number of people. Use the same plan, stay in the same order and leave space. Choose a participant to see individual counts. Crossing paths may mix up results. Group size depends on your device.'],
    ['What is stored?',muted+' If saving is on, anyone using this browser profile can see the last 150 participant reports. You can delete a report in History. Saved data stays on the site and device where you recorded it.'],
    ['How do I share a report?','Choose View report, then Email report. Enter one recipient and open Gmail or Outlook. The report is included as message text. If signing in clears the draft, open it again or use Copy report. Nothing is sent until you press Send in your email account.']
  ].map(([q,a])=>'<details><summary>'+q+'</summary><p>'+a+'</p></details>').join('')+actions(button('about','About RehabFlow'),button('close','Close',null,'primary')))
}
function settings(profileOnly){
  openPanel(profileOnly?'Your profile':'Settings',profileOnly?
    '<label class="field">Display name<input id="name" maxlength="48" autocomplete="off" placeholder="Your name" value="'+esc(prefs.name)+'"></label><p>Used for your initials on this device only. Your name stays out of exported reports.</p>'+actions(button('save-profile','Save profile','check','primary')):
    checkbox('pose-setting','Show pose overlay',prefs.overlay)+checkbox('sound-setting','Play a chime after each rep',prefs.sound)+checkbox('store-setting','Save reports on this device',prefs.save)+'<p class="minor">Turning off saving leaves existing reports in History. You can delete them from each report.</p>'+actions(button('save-settings','Save settings','check','primary')))
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-action]')
  if(!el)return
  switch(el.dataset.action){
    case 'filter':library(el.textContent);break
    case 'show-all':library(categories[0]);break
    case 'trend':recordPage('progress',records,el.dataset.id);break
    case 'back-report':openReport(reportRows,reportIndex,reportHistory);break
    case 'copy':copyReport();break
    case 'close':closePanel();break
    case 'help':help();break
    case 'guide':guide();break
    case 'about':openPanel('About RehabFlow','<p>RehabFlow is a browser adaptation of the AI Rehabilitation Coach project at Global Academy of Technology. It tracks nine exercises for individuals and groups.</p><p>MediaPipe or MoveNet estimates joints locally. Each exercise has a form model trained on simulated movement data. The demonstrations use generated images, illustrations and sample scores.</p><div class="note notice">An educational prototype for practice. It has not been clinically validated. Follow your physiotherapist’s instructions.</div>'+actions(button('close','Close')));break
    case 'settings':settings(false);break
    case 'profile':settings(true);break
    case 'save-profile':prefs.name=$('name').value.trim();save('settings',prefs);profile();closePanel();break
    case 'save-settings':prefs.overlay=$('pose-setting').checked;prefs.sound=$('sound-setting').checked;prefs.save=$('store-setting').checked;save('settings',prefs);profile();closePanel();break
    case 'pose':prefs.overlay=!prefs.overlay;save('settings',prefs);profile();if(mode==='demo'&&paused&&current().reps.length<total(exercise))renderDemo();break
    case 'sound':prefs.sound=!prefs.sound;save('settings',prefs);profile();chime();toast('Rep chimes '+(prefs.sound?'on':'off'));break
    case 'expand':expand(!stage.classList.contains('big'));break
    case 'start':setup();break
    case 'enable':enable();break
    case 'try':case 'restart':
      closePanel();location.hash=sessionURL();reset();elapsed=0;people=[];mode='demo';renderDemo();setPause(false);break
    case 'play':
      if(mode==='preview'){elapsed=0;people=[];mode='demo';renderDemo()}
      setPause(!paused);break
    case 'reset':reset();break
    case 'pause':setPause(!paused);break
    case 'end':openPanel('End session?','<p>Tracking is paused. Ending the session stops the camera and keeps only completed reps in the report.</p>'+actions(button('resume','Resume','play'),button('finish','End session','stop','danger')));break
    case 'resume':closePanel();setPause(false);break
    case 'finish':closePanel();finish();break
    case 'report':openReport();break
    case 'old':openReport([records[+el.dataset.index]],0,true);break
    case 'delete':openPanel('Delete this report?','<p>This removes the selected report from History and Progress on this device. This cannot be undone.</p>'+actions(button('close','Cancel'),button('confirm-delete','Delete report',null,'danger')));break
    case 'confirm-delete':{
      const next=records.filter(s=>s.key!==reportRows[reportIndex].key)
      if(save('history',next)){records=next;route();toast('Report deleted')}else toast('Unable to remove report.')
      closePanel();break
    }
    case 'print':window.print();break
    case 'email':sharePanel();break
    case 'csv':shareCSV();break
  }
})
document.addEventListener('change',e=>{
  if(e.target.id==='exercise-filter')recordPage(location.hash.slice(1),records,e.target.value)
  if(e.target.id==='participant'){selected=+e.target.value;viewKey=null;showData()}
  if(e.target.id==='report-person')openReport(reportRows,+e.target.value)
})
library();reset();route()


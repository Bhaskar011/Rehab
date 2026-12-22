import {icon} from './icons.js'
import {loadModel,associate,mean,review,grade} from './tracker.js'
import {demoReps,demoPicture,skeleton,drawWaves,armTrack,table} from './view.js'
const $=id=>document.getElementById(id)
const modal=$('modal'),video=$('camera'),stage=$('stage'),frame=$('frame'),bones=$('bones')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const button=(action,label,symbol,style='')=>'<button class="btn '+style+'" data-action="'+action+'">'+(symbol?icon(symbol):'')+label+'</button>'
const actions=(...a)=>'<div class="dialog-actions">'+a.join('')+'</div>'
const start=()=>button('start','Start session','camera','primary')
const timer=ms=>[Math.floor(ms/60000),Math.floor(ms/1000)%60].map(n=>String(n).padStart(2,'0')).join(':')
const date=t=>new Date(t).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
const muted='Camera processing, angle estimates and form cues run in your browser. No video is recorded or uploaded.'
function read(k,f){try{return JSON.parse(localStorage.getItem('rehabflow-'+k))??f}catch{return f}}
function save(k,v){try{localStorage.setItem('rehabflow-'+k,JSON.stringify(v));return true}catch{return false}}
const prefs={sound:false,overlay:true,save:true,name:'',goal:150,...read('settings',{})}
let records=read('history',[]),mode='preview',elapsed=13250,lastTick=0,selected=0,people=[],limit=1,paused=true,model=null,stream,runId=0,frameKey,viewKey,reportRows,reportIndex=0,toastID,timeoutID,lastVideoTime,group=false,requesting=false,summaryMessage='',audio
const demo=()=>mode==='preview'||mode==='demo'
const current=()=>people[selected]||{id:1,reps:[],phase:'Ready',cue:'Step into view with both arms resting by your sides.'}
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
    frame.style.left=(w-fw)*($('shot').classList.contains('mirror') ? .86 : .14)+'px'
    frame.style.right='auto'
    frame.style.bottom='auto'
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
  let key=[mode,n,people.length,selected].join('/')
  if(viewKey===key)return
  viewKey=key
  $('arms').innerHTML=armTrack('Right',Math.min(n,5))+armTrack('Left',Math.max(n-5,0))
  $('count').textContent=n
  $('reps').innerHTML=table(p.reps)
  document.querySelector('.log [data-action=report]').disabled=!people.some(x=>x.reps.length)
  $('people').hidden=!group||!people.length
  if(!$('people').hidden){
    $('people').innerHTML='<select id="participant" aria-label="Participant">'+people.map((x,i)=>'<option value="'+i+'" '+(selected===i?'selected':'')+'>Person '+x.id+' · '+x.reps.length+' / 10 reps</option>').join('')+'</select>'
  }
}
function renderDemo(){
  const count=Math.min(10,Math.floor(elapsed/4000))
  const part=elapsed%4000
  const key=count===10||part<650?'down':part<1700?'mid':part<2750?'up':part<3800?'mid':'down'
  const left=count>=5
  const angle=key==='mid'?103:key==='up'?demoReps[count].peak:15
  const phase=count>=10?'Complete':key==='down'?'Ready':key==='up'?'Peak':part>2750?'Lowering':'Raising'
  const cue=count===10?'Demo complete. Start a session when you’re ready to use your camera.':
    phase==='Ready'?'Relax your shoulders before lifting your '+(left?'left':'right')+' arm.':
    phase==='Peak'?'Pause briefly at the top. Stay within a comfortable range.':
    phase==='Lowering'?'Lower your arm slowly to your side, keeping your torso steady.':
    'Great control! Keep your elbow straight and your shoulders level as you raise your arm.'
  if(people[0] && people[0].reps.length<count && mode==='demo')chime()
  people=[{id:1,value:angle,phase,cue,reps:demoReps.slice(0,count)}]
  if(frameKey!==[key,left,angle].join()){
    frameKey=[key,left,angle].join()
    $('shot').className='shot '+key+(left?' mirror':'')
    fit()
    const [w,h,svg]=demoPicture(key,left,angle)
    bones.setAttribute('viewBox','0 0 '+w+' '+h)
    bones.innerHTML=svg
  }
  showData()
  if(count===10){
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
  mode='preview';elapsed=13250;paused=true;selected=0;people=[];group=false;summaryMessage=''
  frameKey=viewKey=null
  $('shot').hidden=false;video.hidden=true
  expand(false);controls();renderDemo()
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
function setup(){
  if(mode==='live'){location.hash='session';return}
  openPanel('Set up your session',
    '<p>Face the camera and step back until your hips and hands are visible, even with your arm raised. Start with your right arm.</p>'+
    '<label class="field">People in frame<select id="capacity">'+Array.from({length:10},(_,i)=>'<option value="'+(i+1)+'">'+(i?i+1+' people':'Just me')+'</option>').join('')+'</select></label>'+
    '<label class="field">Shoulder angle target<select id="goal">'+[75,90,105,120,135,150,165].map(n=>'<option value="'+n+'" '+(n===prefs.goal?'selected':'')+'>'+n+'°'+(n===150?' (project default)':'')+'</option>').join('')+'</select></label>'+
    '<p class="note notice">Use only a range approved by your clinician. Stop if you feel pain. This prototype can misread movement.</p>'+
    checkbox('keep','Save reports on this device',prefs.save)+'<p class="minor">'+muted+' Get everyone’s consent before starting.</p><p class="minor" id="compatibility" role="status">Checking pose tracking on a sample image…</p>'+
    actions(button('try','Try demo','play'),button('enable','Enable camera','camera','primary')))
  checkDevice()
}
async function enable(){
  limit=+$('capacity').value
  prefs.goal=+$('goal').value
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
    location.hash='session'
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
  let svg='',active=associate(people,poses,limit,elapsed,prefs.goal,w)
  for(const p of active){
    const rep=p.process(p.points,elapsed)
    if(rep){activity();if(p===current())chime()}
    if(prefs.overlay){
      const pts=p.points.map(k=>({...k,x:w-k.x}))
      svg+=skeleton(pts,w/(group?1050:720),p.left,p.value,p.run?.good<p.run?.frames*.75,group?p.id:null)
    }
  }
  bones.innerHTML=svg
  for(const p of people)if(elapsed-p.lastFrame>850 && !p.done){
    p.clear()
    p.cue='Tracking paused. Keep your hips, shoulders and hands visible, then start with your arms down.'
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
    goal:demo()?150:prefs.goal,reps:p.reps.slice()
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
  video.hidden=true;$('shot').hidden=false;$('shot').className='shot down';bones.innerHTML=''
  controls();fit();showData()
  if(rows.length)openReport(rows)
  else{
    const msg=summaryMessage
    reset()
    openPanel('Session ended','<p>'+msg+'</p>'+actions(button('close','Close'),start()))
  }
}
const avg=(rs,k)=>Math.round(mean(rs.map(r=>r[k])))
const stats=items=>'<div class="statrow">'+items.map(([s,n])=>'<div class="panel"><small>'+s+'</small><strong>'+n+'</strong></div>').join('')+'</div>'
const sideAvg=(rs,side)=>{const reps=rs.filter(r=>r.arm===side);return reps.length?avg(reps,'peak')+'°':'—'}
function openReport(rows=sessions(),index=-1,fromHistory=false){
  if(!rows.length)return
  reportRows=rows
  reportIndex=index===-1?Math.max(0,rows.findIndex(r=>r.id===current().id)):index
  const s=rows[reportIndex],rs=s.reps
  const pick=rows.length>1?'<select id="report-person" class="person-list" aria-label="Participant report">'+rows.map((r,i)=>'<option value="'+i+'" '+(i===reportIndex?'selected':'')+'>Person '+r.id+'</option>').join('')+'</select>':''
  const counts=['Excellent','Good','Needs work','Poor'].map(g=>[g,rs.filter(r=>grade(r.score)===g).length]).filter(([,n])=>n).map(([g,n])=>n+' '+g.toLowerCase()).join(' · ')
  openPanel(s.demo?'Demo report':'Session report',
    '<h3>Shoulder Raises'+(s.group?' · Person '+s.id:'')+'</h3><p class="minor">'+
    (s.demo?'Sample data · Demo reps stay out of your history.':date(s.at)+' · '+s.goal+'° target')+'</p>'+pick+
    stats([['Reps',rs.length+' / 10'],['Time',timer(s.duration)],['Avg. form',avg(rs,'score')+'%']])+
    '<p>Average peak angle · Right '+sideAvg(rs,'Right')+' · Left '+sideAvg(rs,'Left')+'</p><p class="minor">'+counts+'</p>'+
    '<div class="scroll">'+table(rs)+'</div><div class="note"><b>Coach feedback</b><br>'+review(rs)+'</div>'+
    '<p class="minor">Scores estimate how often your elbow stayed straight and torso stayed upright. These camera estimates are for practice only.</p>'+
    (!s.demo && !fromHistory && summaryMessage?'<p>'+summaryMessage+'</p>':'')+
    actions(...(fromHistory?[button('delete','Delete',null,'danger')]:[]),button('csv','Export CSV','download'),button('print','Print / PDF','printer'),button('email','Draft email','mail','primary')),'report')
}
function share(kind){
  const s=reportRows[reportIndex]
  const name=(s.demo?'Demo · ':'')+'Shoulder Raises'+(s.group?' · Person '+s.id:'')
  if(kind==='email'){
    const text=[name,date(s.at),'Duration '+timer(s.duration)+' · '+s.reps.length+'/10 reps','Target '+s.goal+'° · Average score '+avg(s.reps,'score')+'%',
      ...s.reps.map((r,i)=>[i+1,r.arm,r.peak+'° peak',r.rom+'° range',r.duration+'s',r.score+'%',grade(r.score)].join(' · ')),
      review(s.reps),'RehabFlow practice estimates. This is not a clinical assessment.'].join('\n')
    location.href='mailto:?subject='+encodeURIComponent('RehabFlow · '+name)+'&body='+encodeURIComponent(text)
    return
  }
  const content=['Session,Date,Duration (s),Person,Target (deg),Rep,Arm,Peak (deg),Range (deg),Rep duration (s),Form (%),Grade',
    ...s.reps.map((r,i)=>[s.demo?'Demo':'Shoulder Raises',new Date(s.at).toISOString(),Math.round(s.duration/1000),s.id,s.goal,i+1,r.arm,r.peak,r.rom,r.duration,r.score,grade(r.score)].join(','))].join('\r\n')
  const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}))
  const a=document.createElement('a')
  a.href=url;a.download='rehabflow-'+(s.demo?'demo-':'')+s.key+'.csv';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),15000)
}
function route(){
  const page=['history','progress'].includes(location.hash.slice(1))?location.hash.slice(1):'session'
  const home=page==='session'
  document.title='RehabFlow · '+(home?'Shoulder Raises':page==='progress'?'Progress':'History')
  if(!home && !paused)setPause(true)
  if(!home)expand(false)
  document.querySelectorAll('nav a').forEach(el=>{if(el.hash==='#'+page)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')})
  $('other').hidden=home
  $('session').hidden=!home
  if(home){fit();return}
  let html='<div class="pagehead"><div><h1>'+(page==='history'?'Session history':'Progress')+'</h1><p class="subtitle">Shoulder Raises · Saved on this device</p></div><div class="actions">'+(mode==='live'?button('home','Back to session','camera','primary'):start())+'</div></div>'
  if(!records.length){
    html+='<div class="empty panel">'+icon(page==='history'?'history':'chart')+'<h2 style="display:flex;justify-content:center">No saved sessions yet</h2><p>Complete a camera session with saving enabled to see your '+(page==='history'?'rep reports here.':'progress over time.')+' Demo reps are kept separate.</p>'+button('home','View session','camera')+'</div>'
  }else if(page==='history'){
    html+='<section class="panel scroll"><table><thead><tr><th>Session date</th><th>Participant</th><th>Reps</th><th>Time</th><th>Avg. form</th><th>Report</th></tr></thead><tbody>'
    html+=records.map((s,i)=>'<tr><td>'+date(s.at)+'</td><td>'+(s.group?'Person '+s.id:'Solo')+'</td><td>'+s.reps.length+'/10</td><td>'+timer(s.duration)+'</td><td>'+avg(s.reps,'score')+'%</td><td><button class="textbtn" data-action="old" data-index="'+i+'">'+icon('file')+'View report</button></td></tr>').join('')+'</tbody></table></section>'
  }else{
    const solo=records.filter(s=>!s.group),rs=solo.flatMap(s=>s.reps)
    html+=stats([['Solo sessions',solo.length],['Total reps',rs.length],['Average form',rs.length?avg(rs,'score')+'%':'—']])
    html+='<section class="panel chart"><h2>Form score over time</h2><p class="minor">Last 10 solo sessions · Group reports are available in History.</p>'
    html+=solo.slice(0,10).reverse().map(s=>'<div class="row"><span>'+new Date(s.at).toLocaleDateString(undefined,{month:'short',day:'numeric'})+'</span><div class="barline"><i style="width:'+avg(s.reps,'score')+'%"></i></div><b>'+avg(s.reps,'score')+'%</b></div>').join('')
    html+='<p class="note">Average peak angle · Right '+sideAvg(rs,'Right')+' · Left '+sideAvg(rs,'Left')+'</p></section>'
  }
  $('other').innerHTML=html
}
window.addEventListener('hashchange',()=>{route();window.scrollTo(0,0)})
const guide=()=>openPanel('Exercise guide',
  '<div class="steps">'+[
    ['down','Start at rest','Face the camera with both arms by your sides. Keep your hips and hands in frame.'],
    ['mid','Raise to the side','Slowly lift your right arm out to the side. Keep your shoulders level and your elbow relaxed.'],
    ['up','Pause and lower','Pause briefly at your approved target, then lower your arm to your side. Complete five reps before switching arms.']
  ].map(([key,label,detail])=>'<div class="step"><div class="shot '+key+'"></div><div><b>'+label+'</b><p>'+detail+'</p></div></div>').join('')+'</div>'+
  '<div class="note notice">Follow your clinician’s instructions. Use a comfortable range and stop if you feel pain.</div>'+
  (mode==='live'?actions(button('close','Close')):actions(button('try','Play demo','play'),start())))
function help(){
  openPanel('Help & privacy',[
    ['How do I start?','Select Start session, choose your target and enable the camera. Keep the camera in front of you at chest level. Lighting should be even and your arms and hips should stay in view.'],
    ['How does a rep count?','Begin at rest, raise the indicated arm to your selected angle and hold for at least 0.2 seconds. Return to your side. Use only the range your clinician recommended.'],
    ['How is form scored?','The pose model estimates joint positions. The score is the percentage of tracked movement frames with an elbow angle of at least 160° and a torso tilt of at most 12°. Camera perspective and occlusion can affect readings.'],
    ['Can I track a group?','Choose the number of people during setup. Stay in the same order and leave space between people. Use the participant menu to see individual counts. Tracking can mix people up if they cross paths. Performance depends on your device.'],
    ['What is stored?',muted+' When saving is on, the last 150 participant reports are stored in this browser. Anyone using this browser profile could see them. Delete individual reports in History. Group reports are excluded from solo progress.'],
    ['How do I share results?','Open View report to download a CSV, print a PDF or draft an email. Review the recipient and details before sending. No results are sent automatically.']
  ].map(([q,a])=>'<details><summary>'+q+'</summary><p>'+a+'</p></details>').join('')+actions(button('about','About RehabFlow'),button('guide','Exercise guide','book','primary')))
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
    case 'home':location.hash='session';break
    case 'close':closePanel();break
    case 'help':help();break
    case 'guide':guide();break
    case 'about':openPanel('About RehabFlow','<p>RehabFlow is a browser adaptation of the AI Rehabilitation Coach project at Global Academy of Technology. It tracks shoulder raises for individuals and groups.</p><p>MediaPipe or MoveNet estimates joints locally. Movement rules generate the scores and coaching cues. The demo uses staged images and illustrative scores.</p><div class="note notice">An educational prototype for practice. It has not been clinically validated. Follow your physiotherapist’s instructions.</div>'+actions(button('close','Close')));break
    case 'settings':settings(false);break
    case 'profile':settings(true);break
    case 'save-profile':prefs.name=$('name').value.trim();save('settings',prefs);profile();closePanel();break
    case 'save-settings':prefs.overlay=$('pose-setting').checked;prefs.sound=$('sound-setting').checked;prefs.save=$('store-setting').checked;save('settings',prefs);profile();closePanel();break
    case 'pose':prefs.overlay=!prefs.overlay;save('settings',prefs);profile();break
    case 'sound':prefs.sound=!prefs.sound;save('settings',prefs);profile();chime();toast('Rep chimes '+(prefs.sound?'on':'off'));break
    case 'expand':expand(!stage.classList.contains('big'));break
    case 'start':setup();break
    case 'enable':enable();break
    case 'try':case 'restart':
      closePanel();location.hash='session';reset();elapsed=0;people=[];mode='demo';renderDemo();setPause(false);break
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
    case 'email':case 'csv':share(el.dataset.action);break
  }
})
document.addEventListener('change',e=>{
  if(e.target.id==='participant'){selected=+e.target.value;viewKey=null;showData()}
  if(e.target.id==='report-person')openReport(reportRows,+e.target.value)
})
reset();route()


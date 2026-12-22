export const mean = xs => xs.length ? xs.reduce((sum,x)=>sum+x,0)/xs.length : 0
export function grade(score) {
  return score>90 ? 'Excellent' : score>=75 ? 'Good' : score>=60 ? 'Needs work' : 'Poor'
}
export function angle(a,b,c) {
  const x=Math.atan2(a.y-b.y,a.x-b.x), y=Math.atan2(c.y-b.y,c.x-b.x)
  return Math.acos(Math.cos(x-y))*180/Math.PI
}

export class Tracker {
  constructor(id,goal=150) {
    this.id=id
    this.goal=goal
    this.reps=[]
    this.lastSeen=-Infinity
    this.clear()
  }
  get left(){return this.reps.length>=5}
  get done(){return this.reps.length>=10}
  clear(){
    this.armed=false
    this.run=null
    this.value=null
    this.phase=this.done?'Complete':'Ready'
    this.cue='Face the camera with both arms at your sides. Keep your hips and hands in view.'
    this.lastFrame=-Infinity
  }
  sample(value, elbow, tilt, t){
    if(this.done) return
    if(t-this.lastFrame>800) this.clear()
    this.lastFrame=t
    this.value=value
    const rest=Math.min(65,this.goal-30)
    const arm=this.left?'left':'right'
    if(!this.armed) {
      if(value>rest){
        this.cue='Start with your '+arm+' arm resting by your side.'
        return
      }
      this.armed=true
      this.low=value
    }
    if(!this.run) {
      this.low=Math.min(this.low,value)
      this.cue=this.lastTip && t<this.tipUntil ? this.lastTip : 'Slowly lift your '+arm+' arm out to the side. Stay within your comfortable range.'
      if(value<Math.min(40,rest+5) || value<this.low+10) return
      this.run={start:t,low:this.low,peak:value,held:null,met:false,good:0,frames:0,lean:0,bend:0}
    }
    const r=this.run
    r.peak=Math.max(value,r.peak)
    r.frames++
    if(elbow>=160 && tilt<=12) r.good++
    if(tilt>12) r.lean++
    if(elbow<160) r.bend++
    if(value>=this.goal){
      r.held??=t
      if(t-r.held>=200)r.met=true
    }else if(!r.met)r.held=null
    const comingDown=value<r.peak-9
    this.phase=comingDown?'Lowering':value>=this.goal?'Peak':'Raising'
    this.cue=tilt>12?'Keep your torso upright. Avoid leaning to the side.':
      elbow<160?'Keep a gentle, straight line through your elbow. Avoid locking it.':
      comingDown?'Lower your '+arm+' arm slowly, keeping your shoulders level.':
      r.met?'Now lower your arm slowly to your side.':
      this.phase==='Peak'?'Pause briefly if comfortable.':'Keep your shoulders level as you lift your '+arm+' arm.'
    if(value<=rest && comingDown && (r.met || value<Math.min(rest,35))){
      const seconds=(t-r.start)/1000
      if(!r.met || seconds<.65){
        this.clear()
        this.lastFrame=t
        this.lastTip='Rep missed. Check your framing and target. Never force your range.'
        this.tipUntil=t+3000
        this.cue=this.lastTip
        return
      }
      const rep={arm:this.left?'Left':'Right',peak:Math.round(r.peak),rom:Math.round(r.peak-Math.min(r.low,value)),duration:+seconds.toFixed(1), score:Math.round(100*r.good/r.frames),focus:r.lean>r.bend?'posture':'elbow'}
      this.reps.push(rep)
      this.clear()
      this.lastFrame=t
      this.lastTip=this.done?'All 10 reps complete. Rest and review your report.':
        this.reps.length===5?'Right side complete. Rest, then switch to your left arm.':
        this.reps.length%2===0?review(this.reps.slice(-2)):
        'Rep counted. Relax your shoulders before the next raise.'
      this.tipUntil=t+2700
      this.cue=this.lastTip
      return rep
    }
  }
  process(points,t) {
    const [s,e,w,h,other]=this.left?[11,13,15,23,12]:[12,14,16,24,11]
    if(![s,e,w,h,other].every(i=>visible(points[i])))return
    const shoulder=angle(points[e],points[s],points[h])
    const elbow=angle(points[s],points[e],points[w])
    const tilt=Math.abs(Math.atan2(points[s].x-points[h].x,points[h].y-points[s].y)*180/Math.PI)
    return this.sample(shoulder,elbow,tilt,t)
  }
}
export const visible = p => p && (p.visibility??1)>=.5
export function review(reps) {
  if(!reps.length)return 'For a reliable reading, keep both shoulders, elbows and hips visible.'
  const lowest=reps.reduce((a,b)=>a.score<b.score?a:b)
  if(lowest.score<80) return lowest.focus==='posture'?'Some reps showed a sideways lean. Keep your torso steady within a comfortable range.':'Your elbow appeared bent at times. Keep it comfortably straight without locking it.'
  const peaks=reps.map(r=>r.peak)
  if(Math.max(...peaks)-Math.min(...peaks)>14)return 'Your peak angles varied. Aim for the same comfortable range each time.'
  if(mean(reps.map(r=>r.duration))<1.5)return 'Try a slower, more controlled return to your side.'
  return 'Good control. Keep your shoulders level and your elbow comfortably straight.'
}

// Associate each visible person with the nearest previous torso. Never share a track within a frame.
export function associate(people,poses,capacity,t,goal,width) {
  const matches=[]
  const detections=poses.filter(p=>visible(p[11]) && visible(p[12])).map(p=>({
    p, x:(p[11].x+p[12].x)/2, y:(p[11].y+p[12].y)/2
  })).sort((a,b)=>b.x-a.x)
  const pairs=[]
  for(const d of detections)for(const person of people){
    const dist=Math.hypot(person.x-d.x,person.y-d.y)
    if(capacity===1 || dist<width*.21)pairs.push({d,person,dist})
  }
  const assigned=new Set(),taken=new Set()
  function assign(d,person) {
    taken.add(person)
    assigned.add(d)
    person.x=d.x; person.y=d.y
    person.points=d.p.map((p,i)=>{
      const prev=person.points?.[i]
      if(t-person.lastSeen>500 || !visible(prev) || !visible(p))return p
      return {...p,x:p.x*.68+prev.x*.32,y:p.y*.68+prev.y*.32}
    })
    person.lastSeen=t
    matches.push(person)
  }
  for(const {d,person} of pairs.sort((a,b)=>a.dist-b.dist)){
    if(!assigned.has(d) && !taken.has(person))assign(d,person)
  }
  for(const d of detections)if(!assigned.has(d) && people.length<capacity){
    const person=new Tracker(people.length+1,goal)
    people.push(person)
    assign(d,person)
  }
  return matches
}

export async function loadModel(numPoses) {
  const lib=new URL('assets/vision/',import.meta.url).href
  const {FilesetResolver,PoseLandmarker}=await import('./assets/vision/vision_bundle.mjs')
  if(!await FilesetResolver.isSimdSupported())throw Error('unsupported')
  const files=await FilesetResolver.forVisionTasks(lib.slice(0,-1))
  return PoseLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:lib+'pose.task',delegate:'CPU'},
    runningMode:'VIDEO',numPoses,minPoseDetectionConfidence:.5,minTrackingConfidence:.5
  })
}


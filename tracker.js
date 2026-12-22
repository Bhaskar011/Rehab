import {byId,cueFor,sides} from './catalog.js'
import {forests} from './models/forests.js'

export const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:0
export const grade=score=>score>90?'Excellent':score>=75?'Good':score>=60?'Needs work':'Poor'
export const visible=p=>!!p&&(p.visibility??1)>=.5&&Number.isFinite(p.x)&&Number.isFinite(p.y)
const degrees=180/Math.PI
export function angle(a,b,c){
  return Math.acos(Math.cos(Math.atan2(a.y-b.y,a.x-b.x)-Math.atan2(c.y-b.y,c.x-b.x)))*degrees
}
const center=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
const vertical=(upper,lower)=>Math.atan2(upper.x-lower.x,lower.y-upper.y)*degrees
const horizontal=(a,b)=>Math.atan2(a.y-b.y,Math.abs(a.x-b.x))*degrees
const chooseSide=(p,ids)=>ids.reduce((sum,i)=>sum+(p[i]?.visibility||0)-(p[i+1]?.visibility||0),0)>0

// The two nuisance measurements are specific to the exercise, in degrees.
export function measure(ex,p,side){
  const left=side==='Both'?chooseSide(p,[11,23,25,27]):side==='Left'
  const [s,e,w,h,k,a,otherHip,otherKnee,otherAnkle]=left?[11,13,15,23,25,27,24,26,28]:[12,14,16,24,26,28,23,25,27]
  const sign=left?1:-1
  const ok=(...ids)=>ids.every(i=>visible(p[i]))
  const torso=()=>Math.abs(vertical(p[s],p[h]))
  const knee=()=>angle(p[h],p[k],p[a])
  const trunk=()=>vertical(center(p[11],p[12]),center(p[23],p[24]))
  const result=(value,first,second,anchor)=>({value,first:Math.abs(first),second:Math.abs(second),anchor})
  switch(ex.id){
    case 'extension':
      if(ok(s,h,k,a))return result(knee(),torso(),horizontal(p[k],p[h]),k)
      break
    case 'squat':
      if(ok(s,h,k,a)){
        const bend=180-knee()
        const other=ok(otherHip,otherKnee,otherAnkle)?180-angle(p[otherHip],p[otherKnee],p[otherAnkle]):bend
        return result((bend+other)/2,torso(),other-bend,k)
      }
      break
    case 'bridge':
      if(ok(s,h,k,a))return result(angle(p[s],p[h],p[k]),knee()-95,vertical(p[k],p[a]),h)
      break
    case 'shoulder':
      if(ok(s,h,e,w))return result(angle(p[e],p[s],p[h]),ok(11,12,23,24)?trunk():torso(),180-angle(p[s],p[e],p[w]),s)
      break
    case 'bend':
      if(ok(11,12,23,24,e,w))return result(sign*trunk(),horizontal(p[23],p[24]),180-angle(p[s],p[e],p[w]),h)
      break
    case 'neck':
      if(ok(2,5,11,12,0)){
        const eye=center(p[2],p[5]),dx=p[2].x-p[5].x,dy=p[2].y-p[5].y
        const yaw=Math.atan2((p[0].x-eye.x)*dx+(p[0].y-eye.y)*dy,dx*dx+dy*dy)*degrees
        return result(sign*horizontal(p[2],p[5]),horizontal(p[11],p[12]),yaw,0)
      }
      break
    case 'abduction':
      if(ok(11,12,23,24,k,a))return result(-sign*vertical(p[h],p[k]),trunk(),180-knee(),h)
      break
    case 'hip':
      if(ok(s,h,k,a)){
        // In profile a right leg nearest the camera faces image-right before mirroring.
        const dir=ok(0)&&Math.abs(p[0].x-p[s].x)>Math.abs(p[s].y-p[h].y)*.09?Math.sign(p[0].x-p[s].x):-sign
        return result(dir*vertical(p[h],p[k]),torso(),180-knee(),h)
      }
      break
    case 'curl':
      if(ok(s,e,w,h))return result(180-angle(p[s],p[e],p[w]),torso(),angle(p[e],p[s],p[h]),e)
  }
}

export function classify(id,features){
  const scores=[0,0,0,0]
  for(let tree of forests[id]){
    while(Array.isArray(tree[2]))tree=features[tree[0]]<=tree[1]?tree[2]:tree[3]
    tree.forEach((v,i)=>scores[i]+=v)
  }
  return scores.indexOf(Math.max(...scores))
}
export function feedback(ex,code){
  return code===3?'Slow the movement down and return with control.':ex.errors[code-1]
}
export function review(reps,ex=byId('shoulder')){
  if(!reps.length)return ex.start
  const worst=reps.reduce((a,b)=>a.score<b.score?a:b)
  if(worst.score<80)return feedback(ex,Number(worst.focus)||(worst.focus==='posture'?1:2))
  const peaks=reps.map(r=>r.peak)
  if(Math.max(...peaks)-Math.min(...peaks)>Math.max(6,(ex.goal-ex.base)*.18))return 'Your peak angles varied. Use a consistent, comfortable range and avoid forcing the movement.'
  return 'Your movement looked steady. Keep the same controlled pace and rest between sets.'
}
export class Tracker{
  constructor(id,goal,plan={}){
    this.id=id
    this.ex=byId(plan.exercise)
    this.goal=goal??this.ex.goal
    this.per=plan.per??this.ex.reps
    this.hold=plan.hold??this.ex.hold
    this.order=sides(this.ex,plan.side)
    this.reps=[]
    this.lastSeen=-Infinity
    this.clear()
  }
  get side(){return this.order[Math.min(this.order.length-1,Math.floor(this.reps.length/this.per))]}
  get left(){return this.side==='Left'}
  get done(){return this.reps.length>=this.per*this.order.length}
  clear(){
    this.armed=false;this.run=null;this.value=null;this.signed=null;this.speed=0
    this.phase=this.done?'Complete':'Ready'
    this.cue=this.done?'Set complete. Rest and review your report.':this.ex.start
    this.lastFrame=-Infinity
    this.issue=0
  }
  sample(value,elbow,tilt,t){return this.observe(value,tilt,180-elbow,t)}
  observe(value,first,second,t){
    if(this.done)return
    const ex=this.ex,side=this.side
    if(t-this.lastFrame>850)this.clear()
    const previous=this.signed
    const dt=t-this.lastFrame
    const start=ex.rest
    const buffer=Math.min(9,Math.max(2,(this.goal-ex.base)*.12))
    this.speed=previous==null||dt<=0?0:.6*this.speed+.4*Math.abs(value-previous)*1000/dt
    this.lastFrame=t;this.signed=value;this.value=Math.abs(value)
    const atRest=Math.abs(value)<=start
    if(!this.armed){
      if(!atRest){
        this.cue='Return to the starting position. '+ex.start
        return
      }
      this.armed=true
      this.low=Math.max(0,value)
    }
    if(!this.run){
      this.low=Math.min(this.low,Math.max(0,value))
      this.cue=value < -start?'Return to center, then move to your '+side.toLowerCase()+'.':
        this.lastTip && t<this.tipUntil?this.lastTip:cueFor(ex,side)
      if(value<=start || value<this.low+Math.min(6,buffer))return
      this.run={start:t,low:this.low,peak:value,held:null,met:false,frames:0,votes:[0,0,0,0]}
    }
    const r=this.run
    r.peak=Math.max(value,r.peak)
    r.frames++
    this.issue=classify(ex.id,[first,second,this.speed])
    r.votes[this.issue]++
    if(value>=this.goal || (r.held!=null&&value>=this.goal-buffer*.42)){
      r.held??=t
      if(t-r.held>=this.hold*1000)r.met=true
    }else if(!r.met)r.held=null
    const returning=value<r.peak-buffer
    const holding=r.held!=null&&!returning
    this.phase=returning?ex.phases[1]:holding?'Hold':ex.phases[0]
    this.cue=this.issue?feedback(ex,this.issue):returning||r.met?ex.lower:holding?
      'Hold only if comfortable. '+Math.ceil((this.hold*1000-t+r.held)/1000)+' s remaining.':cueFor(ex,side)
    if(atRest && (r.met||returning||value<=this.low+buffer)){
      const duration=(t-r.start)/1000
      const valid=r.met&&duration>=.65&&r.frames>=4
      let rep
      if(valid){
        const errors=r.votes.slice(1)
        rep={arm:side,peak:Math.round(r.peak),rom:Math.round(r.peak-Math.min(r.low,Math.max(0,value))),duration:+duration.toFixed(1),score:Math.round(100*r.votes[0]/r.frames),focus:errors.indexOf(Math.max(...errors))+1}
        this.reps.push(rep)
      }
      this.clear()
      this.lastFrame=t
      this.lastTip=!valid?'Rep not counted. Check your position and hold time. Never force your range.':
        this.done?'Set complete. Rest and review your report.':
        side!==this.side?'Switch to your '+this.side.toLowerCase()+' '+ex.unit+'. '+(ex.view==='Side'?'Turn so that side is closest to the camera.':'Start at rest again.'):
        this.reps.length%2===0?review(this.reps.slice(-2),ex):'Rep counted. '+ex.lower
      this.tipUntil=t+(side!==this.side?5000:2500)
      this.cue=this.lastTip
      return rep
    }
  }
  process(points,t){
    const m=measure(this.ex,points,this.side)
    if(!m||this.done)return
    this.anchor=m.anchor
    return this.observe(m.value,m.first,m.second,t)
  }
}

// Associate each visible person with the nearest previous torso. Never share a track within a frame.
export function associate(people,poses,capacity,t,goal,width,plan={}) {
  const matches=[]
  const detections=poses.filter(p=>visible(p[11])||visible(p[12])).map(p=>{
    const shoulders=[p[11],p[12]].filter(visible)
    return {p,x:mean(shoulders.map(pt=>pt.x)),y:mean(shoulders.map(pt=>pt.y))}
  }).sort((a,b)=>b.x-a.x)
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
    const person=new Tracker(people.length+1,goal,plan)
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


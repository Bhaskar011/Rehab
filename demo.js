import {skeleton,demoReps,demoPicture} from './view.js'
import {cueFor,photoClass,sides,total} from './catalog.js'

// Hand-checked landmarks for the guide photos, on a 768 by 512 canvas.
const anchors=[
 [173,26,[12,258,127,24,287,287,26,429,290,28,566,291,23,305,282,25,441,292,27,423,449]],
 [16,23,[11,460,153,12,359,118,13,458,305,14,293,236,15,465,417,16,272,349,23,414,359,24,312,346]],
 [173,24,[12,219,380,24,415,295,26,590,205,28,617,376]],
 [76,26,[12,318,112,24,265,239,26,365,314,28,302,441,14,374,184,16,446,203]],
 [43,24,[11,440,100,12,352,97,23,419,216,24,360,213,25,397,334,27,388,428,26,284,285,28,209,352]],
 [125,14,[12,241,254,14,258,437,16,348,318]],
 [30,0,[0,351,98,2,368,62,5,326,88,11,490,240,12,290,237]],
 [47,24,[12,377,90,14,409,153,16,444,215,24,360,215,26,273,291,28,184,357,23,379,231,25,364,330,27,355,433]]
]
export function preview(ex){
  if(ex.id==='shoulder'){
    const [w,h,svg]=demoPicture('mid',false,103)
    return {w,h,svg,angle:103,phase:'Raising'}
  }
  const [angle,idx,coords]=anchors[ex.photo],points=[]
  for(let i=0;i<coords.length;i+=3)points[coords[i]]={x:coords[i+1],y:coords[i+2]}
  return {w:768,h:512,angle,phase:'Peak',svg:skeleton(points,1,false,angle,false,null,idx)}
}
const rad=Math.PI/180
const offset=([x,y],a,l)=>[x+Math.sin(rad*a)*l,y+Math.cos(rad*a)*l]
const line=(pts,w,color)=>'<polyline points="'+pts.join(' ')+'" fill="none" stroke="'+color+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"/>'
const disk=([x,y],r,fill)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>'
const ink='#233953',skin='#c88d68',shirt='#018878',wood='#a8825d'
function shape(id,f,left,overlay,value){
  const profile=['extension','hip','curl','squat','bridge'].includes(id)
  let bg='',body='',markers='',face
  function limb(pts,w,col,active=false){
    body+=line(pts,w,col)
    if(active && overlay)markers+=line(pts,3.5,'#41efd3')+pts.map(pt=>disk(pt,7,'white')+disk(pt,5,'#07c1a0')).join('')
  }
  function head(neck,tilt=0){
    const c=offset(neck,180+tilt,37)
    limb([neck,c],22,skin)
    face='<g transform="translate('+c.join(' ')+') rotate('+tilt+')">'+disk([0,0],26,skin)+
      '<path d="M-25 9 Q-37 -30 0 -30 Q23 -30 27 -12 Q5 -16 -17 -4 L-21 9Z" fill="'+ink+'"/>'+
      disk([13,-1],2.5,ink)+(profile?'<path d="M23 -4l9 12-9 2" fill="'+skin+'"/>':disk([-11,-1],2.5,ink))+'</g>'
  }
  function chair(x,y){
    bg+=line([[x-90,y],[x+25,y],[x+25,y-112]],13,wood)+line([[x-77,y],[x-77,450]],11,wood)+line([[x+24,y],[x+24,450]],11,wood)
  }
  if(!profile){
    const d=left?1:-1
    const lean=id==='bend'?d*value:0
    const center=[389,254],neck=offset(center,180-lean,138),headTilt=id==='neck'?-d*value:-lean
    const support=id==='abduction'
    if(support)chair(d===1?252:486,347)
    if(id==='neck'){bg+=line([[317,194],[317,302],[461,302],[461,194]],16,wood)+line([[330,302],[330,446]],13,wood)+line([[448,302],[448,446]],13,wood)}
    for(const k of [-1,1]){
      const hip=[389+k*28,254],a=support&&k===d?d*value:k*3
      const knee=id==='neck'?[389+k*38,293]:offset(hip,a,88),foot=offset(knee,a,id==='neck'?139:92)
      limb([hip,knee,foot],32,ink,support&&k===d)
      if(id==='neck')limb([hip,knee],38,'#304964')
      limb([foot,[foot[0]+k*13,foot[1]+6]],18,'#51667b')
    }
    limb([center,neck],73,shirt,id==='bend')
    head(neck,headTilt)
    if(id==='neck'&&overlay)markers+=line([neck,offset(neck,180+headTilt,48)],4,'#17dcbc')+disk(neck,6,'#ebffff')
    for(const k of [-1,1]){
      const s=offset(neck,k*90+lean,43),a=k*9+lean*.25
      const elbow=offset(s,a,75),wrist=support&&k===-d?[k===1?511:277,235]:offset(elbow,k*4,75)
      limb([s,elbow,wrist],19,skin)
      limb([neck,s,offset(s,a,22)],27,shirt)
    }
  }else if(id==='bridge'){
    bg+=line([[118,441],[669,441]],17,'#8db9b6')
    const s=[230,397],h=offset(s,90+f*24,163)
    const foot=[546,421]
    const len=Math.hypot(foot[0]-h[0],foot[1]-h[1]),lift=Math.sqrt(Math.max(0,149**2-len**2/4))
    const knee=[(foot[0]+h[0])/2+(foot[1]-h[1])/len*lift,(foot[1]+h[1])/2-(foot[0]-h[0])/len*lift]
    limb([s,h],53,shirt);limb([h,knee,foot],36,ink)
    limb([foot,[584,421]],19,'#53697e')
    limb([s,[308,422],[405,422]],21,skin)
    head([193,404],-90)
    if(overlay)markers=line([s,h,knee,foot],4,'#30efd5')+[s,h,knee,foot].map(pt=>disk(pt,7,'#fff')).join('')
  }else{
    const seated=id==='extension',sq=id==='squat',supported=sq||id==='hip'
    let foot=[375,434],knee=offset(foot,sq?180-value*.35:180,96),hip=offset(knee,sq?180+value*.65:180,97)
    if(seated){
      chair(372,360)
      bg='<g transform="translate(650 0) scale(-1 1)">'+bg+'</g>'
      hip=[319,334];knee=[416,334];foot=offset(knee,value-90,98)
      limb([hip,[407,334],[398,432]],29,'#61768a')
      limb([[398,432],[419,434]],18,'#889bab')
    }
    if(supported){
      chair(503,348)
      bg='<g transform="translate(1056 0) scale(-1 1)">'+bg+'</g>'
    }
    if(id==='hip'){
      limb([hip,knee,foot],31,'#61768a')
      knee=offset(hip,-value,97);foot=offset(knee,-value,96)
    }
    const shoulder=offset(hip,180-(sq?f*19:0),127)
    limb([hip,knee,foot],33,ink,seated||sq||id==='hip')
    limb([foot,offset(foot,seated?value:90,23)],19,'#526580')
    limb([hip,shoulder],54,shirt)
    const elbow=offset(shoulder,supported?58:seated?11:0,78)
    const wrist=supported?[528,236]:offset(elbow,id==='curl'?value:seated?14:0,75)
    limb([shoulder,elbow,wrist],21,skin,id==='curl')
    limb([shoulder,offset(shoulder,supported?58:seated?11:0,29)],27,shirt)
    head([shoulder[0],shoulder[1]-19])
  }
  return '<svg viewBox="0 0 768 512" role="img" aria-label="Movement demonstration"><rect width="768" height="512" fill="#dbeee9"/><ellipse cx="384" cy="452" rx="246" ry="13" fill="#15354f" opacity=".08"/><g '+(profile&&left?'transform="translate(768 0) scale(-1 1)"':'')+'>'+bg+body+face+markers+'</g></svg>'
}

export function demonstration(ex,elapsed,isPreview,overlay){
  const period=ex.id==='shoulder'?4000:3800+ex.hold*1000
  const max=total(ex),count=isPreview?Math.min(3,ex.reps-1):Math.min(max,Math.floor(elapsed/period))
  const side=sides(ex)[Number(count>=ex.reps)]||sides(ex).at(-1)
  const left=side==='Left',done=count===max,part=done?0:elapsed%period
  const reps=Array.from({length:count},(_,i)=>{
    const row=demoReps[i]
    if(ex.id==='shoulder')return row
    let peak=ex.goal+[2,1,3,2,0][i%5]
    return {...row,arm:sides(ex)[Number(i>=ex.reps)],peak,rom:peak-ex.base,duration:period/1000}
  })
  let pic,cls='shot '+photoClass(ex),inner='',angle,phase
  if(isPreview){
    pic=preview(ex);angle=pic.angle;phase=pic.phase
  }else if(ex.id==='shoulder'){
    const key=part<650?'down':part<1700?'mid':part<2750?'up':part<3800?'mid':'down'
    cls='shot '+key+(left?' mirror':'')
    angle=key==='mid'?103:key==='up'?demoReps[count].peak:15
    phase=key==='down'?'Ready':key==='up'?'Hold':part>2750?'Lowering':'Raising'
    const [w,h,svg]=demoPicture(key,left,angle)
    pic={w,h,svg}
  }else{
    const progress=Math.max(0,Math.min(1,(part-400)/1500,(period-part-400)/1500))
    const f=(1-Math.cos(Math.PI*progress))/2
    angle=Math.round(ex.base+f*(ex.goal+[2,1,3,2,0][count%5]-ex.base))
    phase=f===0?'Ready':f===1?'Hold':part<1900?ex.phases[0]:ex.phases[1]
    cls='shot diagram'
    inner=shape(ex.id,f,left,overlay,angle)
  }
  const cue=done?'Demo complete. Start a session when you’re ready to use your camera.':
    phase==='Ready'?ex.start:phase==='Hold'?'Pause only if comfortable, then return slowly.':
    phase===ex.phases[1]?ex.lower:cueFor(ex,side)
  return {person:{id:1,side,value:angle,phase:done?'Complete':phase,cue,reps},pic,cls,inner,done}
}

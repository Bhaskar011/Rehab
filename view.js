import {visible,grade} from './tracker.js'
export const demoReps=[
  [168,151,3.8,95],[163,148,4.2,86],[171,156,4,96],[165,150,4.1,93],[167,149,4,89],
  [165,150,4.2,91],[166,151,4,89],[169,154,3.8,94],[164,148,4,86],[170,155,4,96]
].map(([peak,rom,duration,score],i)=>({arm:i<5?'Right':'Left',peak,rom,duration,score}))

// Coordinates in the three exercise photographs, scaled with the image.
const photos={
  down:[1086,724,[448,248],[407,398],[414,569],[474,535],[650,248],[684,398],[684,569],[624,535]],
  mid:[1536,1024,[703,355],[456,333],[218,320],[766,820],[1071,368],[1131,621],[1137,864],[1022,818]],
  up:[1086,724,[460,300],[420,185],[398,80],[489,550],[641,325],[680,453],[685,602],[621,554]]
}
const dot=(p,r,color)=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="'+r+'" fill="'+color+'" stroke="white" stroke-width="'+r*.33+'"/>'
const pill=(x,y,label,k)=>{
  const w=(label.length*8.8+22)*k
  return '<g transform="translate('+x+' '+y+')"><rect x="'+(-w/2)+'" y="'+(-16*k)+'" width="'+w+'" height="'+(32*k)+'" rx="'+9*k+'" fill="#0a3435" fill-opacity=".88"/><text y="'+(5.5*k)+'" font-size="'+16*k+'" font-family="DM, sans-serif" font-weight="700" text-anchor="middle" fill="white">'+label+'</text></g>'
}
export function skeleton(points,k,activeLeft,value,alert=false,who=null,anchor=null){
  const tint=alert?'#ff926a':'#26f3c6'
  const shoulder=points[activeLeft?11:12], elbow=points[activeLeft?13:14], hip=points[activeLeft?23:24]
  let graphic=''
  if(anchor===null && value>25 && visible(shoulder) && visible(elbow) && visible(hip)){
    const {x,y}=shoulder
    const start=Math.atan2(elbow.y-y,elbow.x-x)
    const end=Math.atan2(hip.y-y,hip.x-x)
    const sweep=Math.sin(end-start)>0?1:0
    const diff=Math.atan2(Math.sin(end-start),Math.cos(end-start))
    const radius=Math.hypot(elbow.y-y,elbow.x-x)*.58
    const pos=(a,r)=>[x+r*Math.cos(a),y+r*Math.sin(a)]
    const arc='M'+pos(start,radius)+' A'+radius+' '+radius+' 0 0 '+sweep+' '+pos(end,radius)
    graphic+='<path d="'+arc+' L'+x+' '+y+' Z" fill="'+tint+'" opacity=".29"/><path d="'+arc+'" stroke="'+tint+'" stroke-width="'+k*2.8+'" fill="none"/>'
    graphic+=pill(...pos(start+diff/2,radius+38*k),Math.round(value)+'°',k)
  }
  const pairs=[[16,14],[14,12],[12,11],[11,13],[13,15],[11,23],[23,24],[24,12],[23,25],[25,27],[24,26],[26,28]]
  if(anchor===0)pairs.push([2,5],[7,8])
  const ids=new Set()
  for(const [i,j] of pairs){
    if(!visible(points[i])||!visible(points[j]))continue
    ids.add(i);ids.add(j)
    const a=points[i],b=points[j]
    graphic+='<path d="M'+a.x+' '+a.y+' L'+b.x+' '+b.y+'" fill="none" stroke="'+tint+'" stroke-width="'+(k*3.4)+'" stroke-linecap="round"/>'
  }
  for(const i of ids)graphic+=dot(points[i],(points[i]===shoulder?7.6:6.5)*k,points[i]===shoulder?'#00bda4':'#09d6b1')
  if(anchor!==null && visible(points[anchor]) && Number.isFinite(value)){
    const p=points[anchor]
    graphic+=pill(p.x+(activeLeft?1:-1)*58*k,p.y-31*k,Math.round(value)+'°',k)
  }
  if(who && visible(shoulder))graphic+=pill(shoulder.x,shoulder.y-40*k,'P'+who,k)
  return graphic
}
export function demoPicture(key,left,value){
  const [w,h,...positions]=photos[key]
  const points=[]
  positions.forEach(([x,y],i)=>{points[[12,14,16,24,11,13,15,23][i]]={x:left?w-x:x,y}})
  return [w,h,skeleton(points,w/780,false,value)]
}
export function drawWaves(el){
  for(let n=0;n<19;n++){
    const a=n/18
    el.innerHTML+='<path d="M-15 '+(40+35*a)+' C92 '+(32+98*a)+' 124 '+(116-85*a)+' 236 '+(55+18*a)+' S362 '+(-28+92*a)+' 457 '+(34+20*a)+'" stroke="#27bea6" stroke-opacity="'+(.23+.12*a)+'" stroke-width=".9" fill="none"/>'
  }
}
export const armTrack=(side,num,max)=>'<div class="arm"><div class="row"><span>'+side+'</span><span><b>'+num+'</b> / '+max+' reps</span></div><div class="track">'+Array.from({length:max},(_,i)=>i+1).map(i=>'<span class="'+(i<=num?'on':'')+'"></span>').join('')+'</div></div>'
export function table(reps){
  if(!reps.length)return '<div class="empty"><p>Completed reps will appear here.</p></div>'
  return '<table><thead><tr><th>Rep</th><th>Side</th><th>Peak angle</th><th class="detail">Range of motion</th><th class="detail">Duration</th><th class="detail">Form score</th><th>Grade</th></tr></thead><tbody>'+
   reps.map((r,i)=>'<tr><td>'+String(i+1).padStart(2,'0')+'</td><td>'+r.arm+'</td><td>'+r.peak+'°</td><td class="detail">'+r.rom+'°</td><td class="detail">'+r.duration.toFixed(1)+'s</td><td class="detail">'+r.score+'%</td><td><span class="badge '+(r.score>90?'':r.score>=75?'good':'improve')+'">'+grade(r.score)+'</span></td></tr>').reverse().join('')+'</tbody></table>'
}


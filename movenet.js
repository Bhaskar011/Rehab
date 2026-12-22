// TensorFlow.js + MoveNet MultiPose fallback for browsers without WebGL.
// All scripts and model shards are served from the same origin as the app.
const root=new URL('assets/movenet/',import.meta.url).href
const landmarks=[0,2,5,7,8,11,12,13,14,15,16,23,24,25,26,27,28]
let runtime
function script(file){
  return new Promise((resolve,reject)=>{
    const tag=document.createElement('script')
    tag.src=root+file
    tag.onload=resolve
    tag.onerror=reject
    document.head.append(tag)
  })
}
async function init(){
  await script('tf.min.js')
  await script('tf-backend-wasm.min.js')
  const tf=window.tf
  tf.wasm.setWasmPaths(root)
  if(!await tf.setBackend('wasm'))await tf.setBackend('cpu')
  await tf.ready()
  return tf
}

export function decodePose(row,start=0,span=1){
  const pts=[]
  landmarks.forEach((id,i)=>{
    // MoveNet scores below .3 are low confidence. Map this cutoff to the shared .5 check.
    const score=row[i*3+2]
    pts[id]={x:start+row[i*3+1]*span,y:row[i*3],visibility:Math.min(1,score/.6)}
  })
  return pts
}

export async function loadMoveNet(capacity){
  runtime??=init().catch(err=>{runtime=null;throw err})
  const tf=await runtime
  const model=await tf.loadGraphModel(root+'model.json')
  const canvas=document.createElement('canvas')
  const context=canvas.getContext('2d',{willReadFrequently:true})
  function detect(source,start,span){
    const w=source.videoWidth || source.width
    const h=source.videoHeight || source.height
    const scale=(capacity===1?256:320)/Math.max(w*span,h)
    const width=Math.max(32,Math.round(w*span*scale/32)*32)
    const height=Math.max(32,Math.round(h*scale/32)*32)
    if(canvas.width!==width)canvas.width=width
    if(canvas.height!==height)canvas.height=height
    context.drawImage(source,start*w,0,w*span,h,0,0,width,height)
    const rows=tf.tidy(()=>model.execute(tf.browser.fromPixels(canvas).expandDims()).arraySync()[0])
    return rows.filter(row=>row[55]>.21).map(row=>decodePose(row,start,span))
  }
  return {
    async setOptions({numPoses}){capacity=numPoses},
    detectForVideo(source){
      if(capacity<=6)return {landmarks:detect(source,0,1).slice(0,capacity)}
      // The model handles up to six people per crop. Split larger groups into overlapping halves.
      const middle=pts=>(pts[11].x+pts[12].x)/2
      const left=detect(source,0,.62).filter(pts=>middle(pts)<.5)
      const right=detect(source,.38,.62).filter(pts=>middle(pts)>=.5)
      return {landmarks:left.concat(right).slice(0,capacity)}
    },
    close(){model.dispose()}
  }
}

import test from 'node:test'
import assert from 'node:assert/strict'
import {Tracker,grade,angle,associate} from '../tracker.js'
import {demoPicture} from '../view.js'

const cycle=[12,30,45,90,123,159,163,165,162,145,110,72,52,21,12]
const sequence=(p,seq,time=0,elbow=175)=>seq.forEach((value,i)=>p.sample(value,elbow,5,time+i*100))
test('angle and grade boundaries',()=>{
  assert.equal(angle({x:1,y:0},{x:0,y:0},{x:0,y:1}),90)
  assert.deepEqual([91,90,75,74,60,59].map(grade),['Excellent','Good','Good','Needs work','Needs work','Poor'])
})
test('ten complete cycles switch after five and cap at ten',()=>{
  const p=new Tracker(1)
  // Allow a controlled cadence now that movement speed contributes to form.
  for(let n=0;n<12;n++) cycle.forEach((a,i)=>p.sample(a,175,5,n*4500+i*300))
  assert.equal(p.reps.length,10)
  assert.equal(p.reps[4].arm,'Right')
  assert.equal(p.reps[5].arm,'Left')
  assert.equal(p.reps[0].peak,165)
  assert.equal(p.reps[0].rom,153)
  assert.equal(p.reps[0].score,100)
  assert.equal(p.phase,'Complete')
})
test('reject start overhead, partial, momentary peak, missing return and occluded return',()=>{
  const p=new Tracker(1)
  sequence(p,[180,175,169,161,152,141,90,50,20,60,90,110,130,80,30,10,45,80,90,125,151,135,105,55,20])
  assert.equal(p.reps.length,0)
  sequence(p,cycle.slice(0,9),3000)
  assert.equal(p.reps.length,0)
  sequence(p,[60,50,40,5],5200)
  assert.equal(p.reps.length,0)
})
test('adjustable goal and elbow score',()=>{
  const p=new Tracker(1,90)
  sequence(p,cycle.map(x=>Math.min(x,94)),0,110)
  assert.equal(p.reps.length,1)
  assert.equal(p.reps[0].score,0)
  assert.equal(p.reps[0].peak,94)
})
test('tracking ID does not follow detection order and groups have separate state',()=>{
  const people=[]
  const pose=x=>Array.from({length:33},(_,i)=>({x:x+i,y:50,visibility:1}))
  associate(people,[pose(120),pose(440)],2,1,150,640)
  sequence(people[0],cycle)
  associate(people,[pose(431),pose(115)],2,101,150,640)
  assert.ok(people[0].x>400)
  assert.equal(people[1].reps.length,0)
  assert.equal(people[0].reps.length,1)
})
test('demo overlays are finite on either side',()=>{
  for(const pose of ['up','down','mid'])for(const side of [true,false]){
    const graphic=demoPicture(pose,side,98)[2]
    assert.doesNotMatch(graphic,/NaN|undefined/)
    assert.match(graphic,/circle/)
  }
})


import {decodePose} from '../movenet.js'
test('MoveNet shoulder coordinates map to the same tracker after cropping',()=>{
  const row=Array(56).fill(0)
  row.splice(18,3,.25,.5,.85)
  const pts=decodePose(row,.2,.5)
  assert.equal(pts[12].x,.45)
  assert.equal(pts[12].y,.25)
  assert.equal(pts[12].visibility,1)
  assert.equal(pts[11].visibility,0)
})

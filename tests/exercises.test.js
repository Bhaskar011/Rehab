import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog,byId,sides,total} from '../catalog.js'
import {Tracker,measure,classify,associate} from '../tracker.js'
import {demonstration,preview} from '../demo.js'
import {buildMessage,composeURL,limitFor,csv} from '../reports.js'

const point=(x,y)=>({x,y,visibility:1})
const add=(p,distance,deg)=>point(p.x+distance*Math.sin(deg*Math.PI/180),p.y+distance*Math.cos(deg*Math.PI/180))
function sample(id,value,left=false){
  const p=[]
  p[12]=point(120,100); p[24]=point(120,220)
  p[11]=point(180,100); p[23]=point(180,220)
  p[0]=point(155,55)
  p[14]=point(120,160);p[16]=point(120,220)
  p[26]=point(120,310);p[28]=point(120,400)
  if(id==='shoulder'){
    p[14]=add(p[12],55,-value);p[16]=add(p[14],55,-value)
  }else if(id==='extension'){
    p[26]=point(210,220);p[28]=add(p[26],90,value-90)
  }else if(id==='bend'){
    const center=add(point(150,220),120,180+value)
    p[12]=point(center.x-30,center.y);p[11]=point(center.x+30,center.y)
    p[14]=add(p[12],55,0);p[16]=add(p[14],55,0)
  }else if(id==='squat'){
    p[28]=add(p[26],90,-value)
  }else if(id==='bridge'){
    p[12]=point(30,220)
    p[26]=add(p[24],90,270-value);p[28]=add(p[26],90,0)
  }else if(id==='curl'){
    p[16]=add(p[14],60,value)
  }else if(id==='neck'){
    p[2]=add(point(150,40),20,90+value);p[5]=add(point(150,40),-20,90+value)
  }else{
    p[26]=add(p[24],90,-value);p[28]=add(p[26],90,-value)
  }
  if(left){
    for(const [i,j] of [[2,5],[11,12],[13,14],[15,16],[23,24],[25,26],[27,28]])[p[i],p[j]]=[p[j],p[i]]
    p.forEach(v=>{if(v)v.x=500-v.x})
  }
  return p
}
for(const ex of catalog){
  test(ex.id+' counts the configured set from joint coordinates',()=>{
    const tracker=new Tracker(1,ex.goal,{exercise:ex.id,per:1})
    let t=0
    for(const side of sides(ex)){
      for(const f of [...Array.from({length:21},(_,i)=>i/20),...Array(22).fill(1),...Array.from({length:21},(_,i)=>1-i/20)]){
        const v=ex.base+f*(ex.goal+2-ex.base)
        const pose=sample(ex.id,v,side==='Left')
        const result=measure(ex,pose,side)
        assert.ok(Math.abs(v-result.value)<1e-5,ex.id+' '+side+' expected '+v+' got '+result.value)
        tracker.process(pose,t+=100)
      }
    }
    assert.equal(tracker.done,true)
    assert.deepEqual(tracker.reps.map(r=>r.arm),sides(ex))
    assert.ok(tracker.reps.every(r=>r.peak===ex.goal+2))
  })
  test(ex.id+' ignores partial, wrong side, occluded and interrupted movements',()=>{
    const tracker=new Tracker(1,ex.goal,{exercise:ex.id,per:1,side:'Right'})
    let t=0
    const apply=value=>tracker.process(sample(ex.id,value),t+=100)
    const partial=ex.goal-3
    for(const v of [ex.base,partial,partial,partial,ex.base])apply(v)
    assert.equal(tracker.reps.length,0)
    for(const v of [ex.base,ex.goal,...Array(25).fill(ex.goal+2)])apply(v)
    tracker.process([],t+=1500)
    apply(ex.base)
    assert.equal(tracker.reps.length,0)
    for(let j=0;j<30;j++)tracker.process(sample(ex.id,ex.goal+3,true),t+=100)
    apply(ex.base)
    if(ex.unit)assert.equal(tracker.reps.length,0)
  })
  test(ex.id+' scores alignment and speed and renders the complete demo',()=>{
    assert.equal(classify(ex.id,[2,3,2]),0)
    assert.equal(classify(ex.id,[60,3,2]),1)
    assert.equal(classify(ex.id,[2,60,3]),2)
    assert.equal(classify(ex.id,[2,3,400]),3)
    assert.doesNotMatch(preview(ex).svg,/NaN|undefined/)
    for(const time of [0,900,2400,3400,26000,120000]){
      const d=demonstration(ex,time,false,true)
      assert.doesNotMatch(d.inner+(d.pic?.svg||''),/NaN|undefined/)
      if(time===120000)assert.equal(d.person.reps.length,total(ex))
    }
  })
}
test('a single visible shoulder in profile can start tracking',()=>{
  const pts=sample('extension',90)
  pts[11].visibility=.01
  assert.equal(associate([], [pts],1,0,145,640,{exercise:'extension'}).length,1)
})
test('prior shoulder reports retain the original exercise and ten-rep goal',()=>{
  const old={at:0,goal:150,duration:5000,reps:[{arm:'Right',peak:167,rom:140,duration:4,score:90}]}
  assert.equal(limitFor(old),10)
  assert.match(buildMessage(old).subject,/Shoulder Raises/)
})
test('webmail links encode a single recipient, correct exercise, selected participant and session details',()=>{
  const s={exercise:'neck',at:0,group:true,id:2,side:'Left',per:3,goal:12,hold:2,duration:30000,reps:[{arm:'Left',peak:16,rom:15,duration:5,score:94}]}
  const msg=buildMessage(s)
  const email='test+reports@example.org'
  for(const provider of ['gmail','outlook','work']){
    const url=new URL(composeURL(provider,email,msg))
    assert.equal(url.protocol,'https:')
    assert.equal(url.searchParams.get('to'),email)
    assert.equal(url.searchParams.get(provider==='gmail'?'su':'subject'),msg.subject)
    assert.equal(url.searchParams.get('body'),msg.body)
    assert.match(msg.body,/Person 2/)
    assert.match(msg.body,/1\/3/)
    assert.match(msg.body,/Left/)
    assert.doesNotMatch(msg.body,/Shoulder Raises/)
  }
  assert.match(csv(s),/Seated Neck Tilts/)
  for(const address of ['','example','a@b.c,other@d.e','a@b.c\r\nBcc:v@w.co'])assert.throws(()=>composeURL('gmail',address,msg))
})


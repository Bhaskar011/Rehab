import {byId,total} from './catalog.js'
import {mean,grade,review} from './tracker.js'
export const timer=ms=>[Math.floor(ms/60000),Math.floor(ms/1000)%60].map(n=>String(n).padStart(2,'0')).join(':')
export const date=t=>new Date(t).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
export const avg=(rs,k)=>Math.round(mean(rs.map(r=>r[k])))
export const limitFor=s=>total(byId(s.exercise),s.per,s.side)
export const peaks=rs=>[...new Set(rs.map(r=>r.arm))].map(side=>(side==='Both'?'Overall':side)+' '+avg(rs.filter(r=>r.arm===side),'peak')+'°').join(' · ')
export function buildMessage(s){
  const ex=byId(s.exercise),rs=s.reps
  const name=(s.demo?'Sample - ':'')+ex.name+(s.group?' - Person '+s.id:'')
  const subject='RehabFlow report - '+name
  const body=['RehabFlow | '+name,s.demo?'Demonstration data only':date(s.at),
    'Reps: '+rs.length+'/'+limitFor(s)+' | Session: '+timer(s.duration),
    'Target: '+s.goal+'° | Average form: '+avg(rs,'score')+'%',
    'Average peak: '+peaks(rs),
    '', 'Rep | Side | Peak (deg) | Range (deg) | Time | Form',
    ...rs.map((r,i)=>[i+1,r.arm,r.peak,r.rom,r.duration+'s',r.score+'%'].join(rs.length>10?'|':' | ')),
    '', 'Feedback: '+review(rs,ex),'Practice estimates only. Not a clinical assessment.'].join('\r\n')
  return {subject,body}
}
export function composeURL(provider,email,message){
  if(!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)||email.length>254)throw Error('Enter one complete email address.')
  const {subject,body}=message
  const gmail=provider==='gmail'
  const url=new URL(gmail?'https://mail.google.com/mail/':provider==='work'?'https://outlook.office.com/mail/deeplink/compose':'https://outlook.live.com/mail/0/deeplink/compose')
  const fields=gmail?{view:'cm',fs:'1',to:email,su:subject,body}:{to:email,subject,body}
  url.search=Object.entries(fields).map(([k,v])=>k+'='+encodeURIComponent(v)).join('&')
  return url.href
}
export function csv(s){
  const ex=byId(s.exercise)
  return ['Type,Exercise,Category,Date,Duration (s),Person,Target (deg),Rep goal,Hold (s),Rep,Side,Peak (deg),Range (deg),Rep duration (s),Form (%),Grade',
    ...s.reps.map((r,i)=>[s.demo?'Demo':'Camera',ex.name,ex.area,new Date(s.at).toISOString(),Math.round(s.duration/1000),s.id,s.goal,limitFor(s),s.hold??ex.hold,i+1,r.arm,r.peak,r.rom,r.duration,r.score,grade(r.score)].join(','))].join('\r\n')
}

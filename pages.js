import {catalog,categories,byId,dose,photoClass} from './catalog.js'
import {avg,date,limitFor,peaks,timer} from './reports.js'
import {icon} from './icons.js'

const $=id=>document.getElementById(id)
let area=categories[0]
const filters={history:'all',progress:'all'}
export const stats=items=>'<div class="statrow">'+items.map(([s,n])=>'<div class="panel"><small>'+s+'</small><strong>'+n+'</strong></div>').join('')+'</div>'
export function library(nextArea){
  if(nextArea){
    area=nextArea
    $('search').value=''
  }
  const q=$('search').value.toLowerCase().trim()
  if(!$('filters').children.length)$('filters').innerHTML=categories.map(name=>'<button data-action="filter">'+name+'</button>').join('')
  for(let btn of $('filters').children)btn.setAttribute('aria-pressed',btn.textContent===area)
  const matches=catalog.filter(ex=>(area===categories[0]||ex.area===area)&&
    q.split(/\s+/).every(token=>[ex.name,ex.area,ex.view,'injury rehabilitation exercise physiotherapy'].join(' ').toLowerCase().includes(token)))
  $('cards').innerHTML=matches.map(ex=>
    '<a class="panel tile" href="#session/'+ex.id+'"><div class="cover"><span class="'+photoClass(ex)+'"></span><span class="area">'+ex.area+'</span></div>'+
    '<div class="caption"><div><h2>'+ex.name+'</h2><div class="meta">'+icon('repeat')+dose(ex)+'<span class="sep"></span>'+icon('camera')+ex.view+' view</div></div><span class="jump">'+icon('play')+'</span></div></a>'
  ).join('')||'<div class="empty panel span-all"><h2>No matching exercises</h2><p>Try a different exercise or body area.</p><button class="btn" data-action="show-all">Clear filters</button></div>'
}
export function recordPage(page,records,next){
  if(next)filters[page]=next
  const filter=filters[page]
  const history=page==='history',chosen=byId(filter)
  const selected=records.map((r,index)=>({...r,index})).filter(r=>filter==='all'||byId(r.exercise).id===filter)
  const solo=selected.filter(s=>!s.group),rs=solo.flatMap(s=>s.reps)
  const select='<select id="exercise-filter" aria-label="Filter by exercise"><option value="all">All exercises</option>'+catalog.map(ex=>'<option value="'+ex.id+'" '+(ex.id===filter?'selected':'')+'>'+ex.name+'</option>').join('')+'</select>'
  let html='<div class="pagehead"><div><h1>'+(history?'Session history':'Progress')+'</h1><p class="subtitle">'+(history?'Completed reps saved on this device':'Solo sessions saved on this device')+'</p></div>'+select+'</div>'
  if(!selected.length||(!history&&!rs.length)){
    html+='<div class="empty panel">'+icon(history?'history':'chart')+'<h2 style="display:flex;justify-content:center">'+(records.length?'No matching sessions':'No saved sessions yet')+'</h2><p>Complete a '+(history?'':'solo ')+'camera session with saving enabled to see your '+(history?'rep reports here.':'progress over time.')+' Demo reps are kept separate.</p><a class="btn primary" href="'+(filter==='all'?'#library':'#session/'+chosen.id)+'">'+(filter==='all'?'Browse exercises':chosen.name)+'</a></div>'
  }else if(history){
    html+='<section class="panel scroll"><table><thead><tr><th>Exercise</th><th>Session date</th><th>Participant</th><th>Reps</th><th>Time</th><th>Avg. form</th><th>Report</th></tr></thead><tbody>'
    html+=selected.map(s=>'<tr><td>'+byId(s.exercise).name+'</td><td>'+date(s.at)+'</td><td>'+(s.group?'Person '+s.id:'Solo')+'</td><td>'+s.reps.length+'/'+limitFor(s)+'</td><td>'+timer(s.duration)+'</td><td>'+avg(s.reps,'score')+'%</td><td><button class="textbtn" data-action="old" data-index="'+s.index+'">'+icon('file')+'View report</button></td></tr>').join('')+'</tbody></table></section>'
  }else{
    html+=stats([['Solo sessions',solo.length],['Total reps',rs.length],['Practice time',timer(solo.reduce((acc,r)=>acc+r.duration,0))]])
    if(filter==='all'){
      html+='<section class="panel chart"><h2>Progress by exercise</h2>'+catalog.map(ex=>{
        const sessions=solo.filter(s=>byId(s.exercise).id===ex.id)
        const reps=sessions.flatMap(s=>s.reps)
        if(!reps.length)return ''
        return '<div class="prog"><div><strong>'+ex.name+'</strong><span>'+sessions.length+' sessions · '+reps.length+' reps · '+avg(reps,'score')+'% avg. form</span></div><button class="textbtn" data-action="trend" data-id="'+ex.id+'">'+icon('chart')+'View trend</button></div>'
      }).join('')+'</section>'
    }else{
      const chart=(name,key,max,suffix)=>'<h3>'+name+'</h3>'+solo.slice(0,10).reverse().map(s=>{
        const n=avg(s.reps,key)
        return '<div class="row"><span>'+new Date(s.at).toLocaleDateString(undefined,{month:'short',day:'numeric'})+'</span><div class="barline"><i style="width:'+Math.min(100,n/max*100)+'%"></i></div><b>'+n+suffix+'</b></div>'
      }).join('')
      html+='<section class="panel chart"><h2>'+chosen.name+'</h2><p class="note">Last 10 sessions, oldest first. Average peak across all sessions · '+peaks(rs)+'</p>'+chart('Form score','score',100,'%')+'<br>'+chart('Average peak angle','peak',Math.max(...rs.map(r=>r.peak),chosen.goal),'°')+'<p class="note">Use your clinician’s range. A larger angle does not always mean better movement.</p><a href="#session/'+chosen.id+'" class="btn primary">Practice again</a></section>'
    }
  }
  $('other').innerHTML=html
}


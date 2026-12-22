const strength=['NHS · Strength exercises','https://www.nhs.uk/live-well/exercise/strength-exercises/']
const flexibility=['NHS · Flexibility exercises','https://www.nhs.uk/live-well/exercise/flexibility-exercises/']
const knee=['AAOS · Knee conditioning','https://www.orthoinfo.org/bodypart/kneelower-leg/knee-conditioning-program/']
const back=['AAOS · Spine conditioning','https://www.orthoinfo.org/bodypart/back/spine-conditioning-program/']
// Angles are software detection thresholds, not prescribed rehabilitation goals.
export const catalog=[
  {
    id:'extension',name:'Seated Knee Extensions',area:'Knee',metric:'Knee angle',view:'Side',unit:'leg',photo:0,ref:knee,
    base:90,goals:[115,125,135,145,155,165],goal:145,rest:108,reps:5,hold:1,
    start:'Sit tall on a stable chair with your feet flat. Turn sideways with the working leg nearest the camera. Show your shoulders, hips and both feet.',
    lift:'Slowly straighten your {side} knee while keeping your thigh supported by the seat.',
    lower:'Bend your knee slowly until your foot rests on the floor.',
    errors:['Keep your torso upright and supported.','Rest your thigh on the seat as you extend the knee.'],
    checks:'trunk lean, thigh movement and speed',phases:['Extending','Returning']
  },
  {
    id:'bend',name:'Standing Side Bends',area:'Back',metric:'Trunk tilt',view:'Front',unit:'side',photo:1,ref:flexibility,
    base:0,goals:[8,12,16,20,24],goal:12,rest:5,reps:3,hold:2,
    start:'Stand facing the camera, feet hip-width apart and arms relaxed. Keep your shoulders, hips and hands in view.',
    lift:'Slide your {side} hand down your thigh and gently bend to that side. Keep both feet planted.',
    lower:'Ease back to an upright position with your shoulders relaxed.',
    errors:['Keep your hips level and avoid shifting your weight.','Keep the arm on the bending side relaxed and close to your thigh.'],
    checks:'hip alignment, arm position and speed',phases:['Bending','Returning']
  },
  {
    id:'shoulder',name:'Shoulder Raises',area:'Shoulder',metric:'Shoulder angle',view:'Front',unit:'arm',photo:8,
    ref:['AAOS · Shoulder conditioning','https://orthoinfo.aaos.org/en/recovery/rotator-cuff-and-shoulder-conditioning-program/'],
    base:10,goals:[60,75,90,105,120,135,150,165],goal:150,rest:35,reps:5,hold:.2,
    start:'Face the camera with your arms down. Keep both hips, elbows and hands visible even at the top of the lift.',
    lift:'Lift your {side} arm out to the side. Keep your shoulders relaxed and use a comfortable range.',
    lower:'Slowly lower your arm back to your side.',
    errors:['Keep your torso upright without leaning to the side.','Keep your elbow comfortably straight without locking it.'],
    checks:'trunk lean, elbow bend and speed',phases:['Raising','Lowering']
  },
  {
    id:'abduction',name:'Side Leg Lifts',area:'Hip',metric:'Leg angle',view:'Front',unit:'leg',photo:4,ref:strength,
    base:4,goals:[12,16,20,25,30,35],goal:20,rest:8,reps:5,hold:.5,
    start:'Face the camera with both feet and your shoulders in view. Hold a sturdy chair for balance. Begin with both feet under your hips.',
    lift:'Lift your {side} leg out to the side, keeping your toes forward and torso upright.',
    lower:'Bring your foot back under your hip with control.',
    errors:['Keep your torso upright as your leg moves.','Keep the moving knee comfortably straight.'],
    checks:'trunk lean, knee bend and speed',phases:['Lifting','Lowering']
  },
  {
    id:'squat',name:'Supported Mini Squats',area:'Knee',metric:'Knee bend',view:'Side',photo:3,ref:strength,
    base:5,goals:[20,25,30,35,40,45,50],goal:30,rest:14,reps:5,hold:.3,
    start:'Stand side-on to the camera with your feet hip-width apart. Hold a sturdy chair. Keep your whole body visible.',
    lift:'Bend both knees a little and move your hips back. Keep your heels down and knees facing forward.',
    lower:'Gently straighten your legs to stand tall again.',
    errors:['Stay supported and avoid folding your torso too far forward.','Keep your knees moving together. Check the side view if tracking looks uneven.'],
    checks:'trunk lean, knee symmetry and speed',phases:['Bending','Standing']
  },
  {
    id:'neck',name:'Seated Neck Tilts',area:'Neck',metric:'Head tilt',view:'Front',unit:'side',photo:6,ref:flexibility,
    base:0,goals:[8,12,16,20,24],goal:12,rest:5,reps:3,hold:2,
    start:'Sit tall facing the camera. Keep both eyes, ears and shoulders in view. Keep your shoulders low and relaxed.',
    lift:'Gently tilt your head toward your {side} shoulder without pulling on your head.',
    lower:'Slowly return your head to the middle. Stop for pain or dizziness.',
    errors:['Let both shoulders relax equally.','Keep your face toward the camera. Avoid turning your head.'],
    checks:'shoulder tilt, face alignment and speed',phases:['Tilting','Returning']
  },
  {
    id:'bridge',name:'Hip Bridges',area:'Back',metric:'Hip angle',view:'Side',photo:2,ref:back,
    base:116,goals:[142,148,154,160,166,172],goal:154,rest:135,reps:5,hold:1,
    start:'Place the camera low at your side. Lie on your back with knees bent and feet flat. Show your shoulders, hips, knees and feet.',
    lift:'Gently lift your hips toward a line from shoulders to knees. Keep your neck relaxed and avoid arching your back.',
    lower:'Lower your hips slowly until the pelvis rests on the mat.',
    errors:['Keep your feet planted and knees comfortably bent.','Keep your shins steady and your feet supported.'],
    checks:'knee position, shin alignment and speed',phases:['Lifting','Lowering']
  },
  {
    id:'curl',name:'Elbow Curls',area:'Elbow',metric:'Elbow bend',view:'Side',unit:'arm',photo:5,ref:strength,
    base:5,goals:[45,60,75,90,105,120],goal:90,rest:25,reps:5,hold:.3,
    start:'Sit or stand side-on with the working arm nearest the camera. Keep your hips and hands visible. Start without weights unless advised otherwise.',
    lift:'Bend your {side} elbow and bring your hand toward your shoulder. Keep the upper arm beside your ribs.',
    lower:'Slowly straighten the elbow without locking it.',
    errors:['Keep your torso still. Avoid rocking back.','Keep the upper arm close to your body instead of swinging it.'],
    checks:'trunk lean, upper arm movement and speed',phases:['Curling','Lowering']
  },
  {
    id:'hip',name:'Standing Hip Extensions',area:'Hip',metric:'Leg angle',view:'Side',unit:'leg',photo:7,ref:strength,
    base:3,goals:[10,15,20,25,30],goal:15,rest:7,reps:5,hold:1,
    start:'Stand side-on to the camera with your working leg nearest it. Hold a stable chair, keep both feet visible and face the chair.',
    lift:'Move your {side} leg gently behind you. Keep your body upright and avoid arching your back.',
    lower:'Bring the moving foot back beside your other foot.',
    errors:['Keep your torso still instead of tipping forward.','Keep the working knee comfortably straight.'],
    checks:'trunk lean, knee bend and speed',phases:['Lifting','Returning']
  }
]
export const byId=id=>catalog.find(ex=>ex.id===id)||catalog[2]
export const sides=(ex,side='Both')=>!ex.unit?['Both']:side==='Both'?['Right','Left']:[side]
export const total=(ex,per=ex.reps,side='Both')=>sides(ex,side).length*per
export const dose=(ex,per=ex.reps,side='Both')=>per+' rep'+(per===1?'':'s')+(ex.unit?(side==='Both'?' per '+ex.unit:' · '+side.toLowerCase()+' '+ex.unit):'')
export const cueFor=(ex,side)=>ex.lift.replace('{side}',side.toLowerCase())
export const photoClass=ex=>'photo p'+ex.photo
export const categories=['All exercises','Knee','Back','Hip','Shoulder','Elbow','Neck']


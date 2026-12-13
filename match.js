import {move,W,H,ledges} from './world.js'
export const blank=()=>({x:0,a:0,up:false,down:false,fire:false})
const spawn=[[125,601],[1595,601],[610,241],[1110,241],[460,706],[1260,706]]
function reset(p,n){
 const [x,y]=spawn[n]
 Object.assign(p,{x,y,vx:0,vy:0,a:x>860?Math.PI:0,hp:100,f:100,empty:false,jet:false,g:true,wait:0,safe:1.6,cd:0})
}
export function start(roster){
 let players=roster.map(({id,name,bot})=>{let p={id,name,bot:!!bot,k:0,d:0};reset(p,id);return p})
 return {players,shots:[],time:180,over:false,serial:0,feed:''}
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function ai(p,s){
 const t=s.players.filter(q=>q!==p&&!q.wait).sort((a,b)=>dist(a,p)-dist(b,p))[0]
 if(!t)return blank()
 let dx=t.x-p.x,dy=t.y-p.y,wave=Math.sin(s.time*2+p.id)
 return {x:Math.abs(dx)>250?Math.sign(dx):wave,up:p.y>t.y+28||p.y>320&&wave>.55,down:dy>95,a:Math.atan2(dy,dx)+wave*.19,fire:dist(p,t)<680&&wave<.55}
}
export function tick(s,inputs,dt){
 if(s.over)return
 s.time=Math.max(0,s.time-dt)
 for(let p of s.players){
 if(p.wait){p.wait=Math.max(0,p.wait-dt);if(!p.wait)reset(p,spawn.map(([x,y],n)=>[n,Math.min(...s.players.filter(q=>q!==p).map(q=>dist(q,{x,y})))]).sort((a,b)=>b[1]-a[1])[0][0]);continue}
 let i=p.bot?ai(p,s):inputs[p.id]||blank()
 p.a=i.a;move(p,i,dt)
 p.safe=Math.max(0,p.safe-dt);p.cd-=dt
 if(i.fire&&p.cd<=0){
 p.safe=0;p.cd=p.bot?.32:.16
 const x=Math.cos(i.a),y=Math.sin(i.a)
 s.shots.push({id:++s.serial,from:p.id,x:p.x+x*23,y:p.y+y*23,vx:x*850,vy:y*850,life:1.02})
 }
 }
 s.shots=s.shots.filter(b=>{
 b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt
 if(b.life<=0||b.x<0||b.x>W||b.y<0||b.y>H||ledges.some(([l,t,w])=>b.x>=l&&b.x<=l+w&&b.y>=t&&b.y<t+17))return false
 let q=s.players.find(p=>p.id!==b.from&&!p.safe&&!p.wait&&dist(p,b)<24)
 if(!q)return true
 q.hp-=25
 if(q.hp<=0){q.d++;q.wait=2.5;q.jet=false;let p=s.players.find(p=>p.id===b.from);if(p){p.k++;s.feed=p.name+'  ›  '+q.name}}
 return false
 })
 s.over=!s.time||s.players.some(p=>p.k>=10)||s.players.length<2
}

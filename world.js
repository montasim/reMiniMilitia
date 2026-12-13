export const W=1720,H=930, colors=['#3ce7ce','#ffa835','#ff6179','#a789ff','#86dd49','#53baff']
export const ledges=[[0,868,W],[0,625,285],[1435,625,285],[350,730,275],[1095,730,275],[690,555,340],[205,425,300],[1215,425,300],[530,265,215],[975,265,215],[0,215,130],[1590,215,130]]
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export function move(p,i,dt){
 p.vx+=(i.x*315-p.vx)*Math.min(1,dt*12)
 p.jet=i.up&&p.f>0&&!p.empty
 if(p.jet){p.f=Math.max(0,p.f-dt*35);if(!p.f)p.empty=true}
 else {p.f=Math.min(100,p.f+dt*(p.g?62:16));if(p.f>20)p.empty=false}
 p.vy=clamp(p.vy+(p.jet?-1160:930)*dt,-380,610)
 p.x=clamp(p.x+p.vx*dt,18,W-18)
 let y=p.y+p.vy*dt
 p.g=false
 for(let [l,t,w] of ledges)if((!i.down||t===868)&&p.x>l-9&&p.x<l+w+9&&p.y+24<=t&&y+24>=t){y=t-24;p.vy=0;p.g=true}
 if(y<26)p.vy=0
 p.y=Math.max(26,y)
}

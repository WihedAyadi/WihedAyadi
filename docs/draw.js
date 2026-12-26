/* Draw every exposure from one complete painting. Only the camera moves
   between exposures. Coordinates are in the original 1672 × 941 field. */
(() => {
  "use strict";
  const {PI,sin,cos,hypot,atan2,min,max,abs} = Math;
  const W=1672, H=941;
  const clamp=x=>max(0,min(1,x));
  const ramp=(a,b,t)=>clamp((t-a)/(b-a));
  const mix=(a,b,u)=>a+u*(b-a);
  const ease=(a,b,t)=>{ const u=ramp(a,b,t); return u*u*(3-2*u); };
  const pulse=(a,b,c,d,t)=>ease(a,b,t)*(1-ease(c,d,t));

  // Seconds, exposure, then the guard and the mouth of the scabbard.
  // After clearance, the second point follows the tip of the steel.
  const sheet=[
    [-.480,"openRefined"],[-.278,"gripA"],[-.202,"gripB"],[-.112,"ready"],
    [ .122,"earlyA",    831,699, 695,725],
    [ .203,"halfA",     934,675, 708,723],
    [ .269,"lateA",    1056,675, 712,728],
    [ .327,"armGoal",  1136,565, 672,698],
    [ .380,"release",  1138,545, 563,718],
    [ .427,"earlyB",   1199,528, 531,727],
    [ .474,"halfB",    1259,478, 452,745],
    [ .528,"exitPose", 1340,416, 358,744],
    [ .580,"windLift", 1307,399, 302,721],
    [ .635,"windMid",  1286,291, 204,482],
    [ .687,"windNear", 1246,267, 112,277],
    [ .743,"windMax",  1207,185, 133,  3],
    [ .836,"strikeLevel",1272,275,37,278],
    [ .887,"strikeStart",1237,342,11,557],
    [ .932,"strikeLong",1261,376,53,925],
    [ .992,"ink",       1261,376,53,925]
  ];

  class DrawScene {
    static names=sheet.map(frame=>frame[1]);
    static needsWorld(w,h) { return w/h<1.61; }

    constructor(scene,art,glow,flare) {
      this.w=scene.w;
      this.h=scene.h;
      this.plates=art;
      this.unit=scene.unit;
      this.glow=glow;
      this.flare=flare;
      this.portrait=DrawScene.needsWorld(scene.w,scene.h);
      this.narrow=ease(1.61,.54,scene.w/scene.h);
      this.exposures=art.lite ? sheet : sheet.filter(frame=>art[frame[1]]);
      this.worldPlate=art.world;
      let seed=48;
      const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      this.motes=Array.from({length:131},(_,i)=>{
        const q=random(), u=random(), v=random();
        const birth=i<99 ? .122+random()*.401 : .511+random()*.031;
        let index=4;
        while(sheet[index+1][0]<birth) index++;
        const [,,,,x,y]=sheet[index];
        const velocity=243+q*762;
        const a=(i%2?-1:1)*(.17+1.4*u)-.29+(i%7===0||i>=99?PI:0);
        return {
          q,u,v,x,y,birth,vx:cos(a)*velocity,vy:sin(a)*velocity,
          duration:.107+random()*.169
        };
      });
      const {x,y,angle,scale}=this.camera(1);
      const project=(u,v)=>[
        x+(u*cos(angle)-v*sin(angle))*scale,
        y+(u*sin(angle)+v*cos(angle))*scale
      ];
      this.hilt=project(1261,376);
      this.tip=project(53,925);
      const [gx,gy]=this.hilt, [tx,ty]=this.tip;
      this.angle=atan2(gy-ty,gx-tx);
      this.anchor=[mix(gx,tx,.36),mix(gy,ty,.36)];
      this.guard=hypot(gx-tx,gy-ty)*.36;
    }

    // The close shot descends from the visor to the clasp. Open the frame
    // as the hands separate. In portrait, cant the entire panel to let the
    // sword cut diagonally through a much taller sky and foreground.
    camera(t) {
      const {w,h,narrow:p,portrait}=this;
      const pan=ease(-.515,-.11,t);
      const grip=ease(-.13,.09,t);
      const pull=ease(.075,.542,t);
      const recoil=ease(.55,.792,t);
      const drive=ease(.795,.932,t);
      const roll=-p*(.032+.067*pan+.038*pull-.056*recoil+.15*drive);
      const s=sin(roll), c=cos(roll);
      const start=mix(1038,524,p), tight=mix(888,662,p)-32*grip;
      const final=mix(1667,1642,p);
      const coverage=mix(mix(start,tight,pan),final,pull)-57*(recoil-drive);
      const width=min(coverage,portrait?W:H*w/h);
      const height=min(H,portrait ? mix(mix(814,536,pan),H,pull) : width*h/w);
      const scale=w/(width*c-height*abs(s));
      const shift=6*sin(79*t)*pulse(-.135,-.1,-.065,.04,t);
      const aimX=mix(mix(884,812,pan)+shift,817,pull)-46*(recoil-drive);
      const aimY=mix(mix(347,670,pan)+23*grip-shift,467,pull)-170*(recoil-drive)+drive*(H-height)*.552;
      const cx=min(W-width*.5,max(width*.5,aimX));
      const cy=min(H-height*.5,max(height*.5,aimY));
      return {
        x:w*.5-scale*(cx*c-cy*s), y:h*.5-scale*(cx*s+cy*c),
        angle:roll, scale, top:cy-height*.5, height
      };
    }

    world(c,t) {
      const {w,h,unit,worldPlate:world}=this;
      const drift=ease(-.48,.715,t), rush=ease(.758,.992,t);
      const z=max(w/911,h/1727);
      const near=z*(1+.084*drift+.05*rush), far=z*(1+.025*drift+.041*rush);
      const px=(w-911*far)*(.38+.24*drift), py=min(0,.144*h-255*far);
      const mx=(w-911*near)*(.6-.19*drift);
      const gate=mix(.838,.95,ease(.68,1.61,w/h));
      const my=max(h-1727*near,gate*h-1418*near);
      if(world) {
        // These two different camera speeds meet behind the diagonal panel.
        c.drawImage(world,0,0,911,(h*.51-py)/far,px,py,911*far,h*.51-py);
        c.drawImage(world,0,(h*.49-my)/near,911,h*.51/near,mx,h*.49,911*near,h*.51);
        c.fillStyle="rgba(8,5,3,.23)";
        c.fillRect(0,0,w,h);
      } else {
        c.fillStyle="#100c09"; c.fillRect(0,0,w,h);
        this.glow(c,w*.5,h*.81,h*.47,.68,.37);
        this.glow(c,w*.5,h*.81,h*.66,.73,.01);
        const x=px+451*far, y=py+255*far;
        this.glow(c,x,y,593*far,.97);
        c.beginPath(); c.arc(x,y,147*far,0,2*PI);
        c.fillStyle="#090705"; c.fill();
        c.strokeStyle="#fdb654"; c.lineWidth=2.3*unit; c.stroke();
        c.beginPath(); c.ellipse(x,y,285*far,28*far,-.464,0,2*PI);
        c.strokeStyle="#eca749af"; c.lineWidth=unit; c.stroke();
      }
      const gleam=pulse(-.3,.154,.367,.98,t);
      this.glow(c,px+309*far,py+284*far,163*far,gleam*.53);
      this.glow(c,mx+500*near,my+1418*near,206*near,.23+.56*rush,.52);
      c.save(); c.fillStyle="#ffd083";
      for(const {q,u,v} of this.motes) {
        const y=v*h-(t+.48)*h*(.038+.128*q);
        c.globalAlpha=.47*u*(1+sin(7*t+79*v));
        c.fillRect(q*w,y,(1+u)*unit,(1+u+rush*q*17)*unit);
      }
      c.restore();
    }

    sparks(c,t) {
      c.save(); c.globalCompositeOperation="lighter";
      for(const p of this.motes) {
        const age=t-p.birth;
        if(age<=0 || age>=p.duration) continue;
        // Once a fleck leaves the lip it falls freely, independent of the
        // receding left hand. Its streak follows its instantaneous velocity.
        const u=age/p.duration;
        const x=p.x+p.vx*age, y=p.y+p.vy*age+598*age*age;
        const trail=.004+p.u*.021;
        const dx=p.vx*trail, dy=(p.vy+1196*age)*trail;
        const r=1.08+p.v*1.51;
        c.globalAlpha=(1-u*u)*(.36+p.q*.64);
        c.fillStyle=p.v>.55 ? "#ffe89a":"#ff941a";
        c.beginPath();
        c.moveTo(x-dx,y-dy);
        c.lineTo(x-dy*.081,y+dx*.081);
        c.lineTo(x+dx*.083,y+dy*.083);
        c.lineTo(x+dy*.086,y-dx*.086);
        c.fill();
        if(p.v>.79) this.glow(c,x,y,r*9,.8);
      }
      c.restore();
    }

    sweep(c,t) {
      // Wind peels off the point in fine curved filaments. The moving
      // front follows the four tip positions in the final downswing.
      const weight=pulse(.806,.857,.931,.971,t);
      if(!weight) return;
      c.save();
      c.globalCompositeOperation="lighter";
      const lead=1003*ramp(.802,.951,t)**1.24;
      for(let i=0;i<29;i++) {
        const {q,u,v}=this.motes[i];
        const y=lead-179*q;
        const x=27+q*q*186;
        const r=1.2+5*u*u;
        const h=(111+489*v)*weight;
        const cx=x+(y-436)**2*.00043;
        const tx=x+(y-h-436)**2*.00043;
        const mid=(cx+tx)*.5-h*h*.000215;
        c.globalAlpha=(.12+.65*u*v)*weight;
        c.fillStyle=i%6?"#fe9420":"#fff1a4";
        c.beginPath();
        c.moveTo(cx,y);
        c.quadraticCurveTo(mid-r,y-h*.5,tx,y-h);
        c.quadraticCurveTo(mid+r,y-h*.5,cx,y);
        c.fill();
      }
      c.restore();
    }

    light(c,t,frame) {
      const [,,gx,gy,tx,ty]=frame;
      const pulseAtGuard=pulse(-.205,-.155,-.109,.029,t);
      if(pulseAtGuard) this.flare(c,735,686,21,pulseAtGuard*.83,-.14);
      if(!gx) return;
      if(t<.816) this.sparks(c,t);
      this.sweep(c,t);
      const theta=atan2(gy-ty,gx-tx);
      const spark=pulse(.115,.153,.472,.621,t);
      if(spark) {
        this.glow(c,tx,ty,133,spark,.36);
        this.flare(c,tx,ty,29+23*ease(.45,.563,t),spark,theta);
      }
      const glint=pulse(.203,.329,.748,.855,t);
      if(glint) {
        const f=.61*ease(.203,.435,t)+.39*ease(.496,.761,t);
        const x=mix(gx,tx,f), y=mix(gy,ty,f);
        c.save(); c.translate(x,y); c.rotate(theta);
        this.glow(c,0,-7,267,glint*.7,.054);
        this.flare(c,0,-8,23+17*f,glint);
        c.restore();
      }
    }

    paint(c,t,paper=false) {
      const {w,h,unit,portrait}=this;
      const {x,y,scale,angle,top,height}=this.camera(t);
      const list=this.exposures;
      let i=list.length-1;
      while(i>0 && list[i][0]>t) i--;
      const frame=list[i];
      if(portrait) this.world(c,t);
      c.save();
      c.translate(x,y); c.rotate(angle); c.scale(scale,scale);
      if(portrait) {
        const pad=unit/scale;
        for(const side of [-1,1]) {
          const y=side<0?top:top+height;
          c.fillStyle="#080503"; c.fillRect(-2,y,W+4,side*pad*14);
          c.fillStyle="#deaf66"; c.fillRect(-2,y+side*pad*1,W+4,side*pad*2);
        }
        c.beginPath(); c.rect(0,top,W,height); c.clip();
      }
      const plate=this.plates[frame[1]];
      if(plate) c.drawImage(plate,0,0,W,H);
      else {
        const bank=this.plates.lite;
        const dx=(bank.naturalWidth||bank.width)/4, dy=(bank.naturalHeight||bank.height)/5;
        c.drawImage(bank,i%4*dx,Math.floor(i/4)*dy,dx,dy,0,0,W,H);
      }
      if(!paper) this.light(c,t,frame);
      c.restore();
    }
  }
  globalThis.DrawScene=DrawScene;
})();

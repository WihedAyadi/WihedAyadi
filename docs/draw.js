/* One complete painting per exposure. Move the camera and the reflected
   light between frames. Coordinates use the original 1672 × 941 field. */
(() => {
  "use strict";
  const {PI,sin,cos,hypot,atan2,min,max,abs} = Math;
  const W=1672, H=941;
  const clamp=x=>max(0,min(1,x));
  const ramp=(a,b,t)=>clamp((t-a)/(b-a));
  const mix=(a,b,u)=>a+u*(b-a);
  const ease=(a,b,t)=>{ const u=ramp(a,b,t); return u*u*(3-2*u); };
  const pulse=(a,b,c,d,t)=>ease(a,b,t)*(1-ease(c,d,t));

  // Scene time, exposure, then the guard and the mouth of the scabbard.
  // After clearance the second point follows the tip or the frame edge.
  // On the reverse, register the whole painting to the contact line.
  const strike=[.932,"strikeLong",1261,376,53,925];
  const reverse=ms=>1.014+(ms-1785)/3200;
  const sheet=[
    [-.480,"openRefined"],[-.278,"gripA"],[-.202,"gripB"],[-.112,"ready"],
    [ .122,"earlyA",    831,699, 695,725],
    [ .203,"halfA",     934,675, 708,723],
    [ .269,"lateA",    1055,621, 706,716],
    [ .327,"armGoal",  1136,565, 672,698],
    [ .380,"release",  1138,545, 563,718],
    [ .427,"earlyB",   1199,528, 531,727],
    [ .474,"halfB",    1259,478, 452,745],
    [ .528,"exitPose", 1340,416, 358,744],
    [ .580,"windLift", 1307,399, 302,721],
    [ .627,"windMid",  1286,291, 204,482],
    [ .667,"windNear", 1246,267, 112,277],
    [ .709,"windMax",  1207,185, 133,  3],
    [ .757,"visor"],
    [ .801,"windDeep",1198,116,263,-450],
    [ .848,"windStrike",1203,231,120,-152],
    [ .880,"strikeLevel",1223,273,29,278],
    [ .908,"strikeStart",1264,315,27,582],
    strike,
    [ .992,"ink",       1261,376,53,925],
    // Guard x at the start and end of each exposure, then camera zoom.
    [reverse(1793),"inkDrive", 996,517,17,941,1000,974,1.087],
    [reverse(1827),"inkCross", 679,639, 0,910, 653,627,1.124],
    [reverse(1861),"inkFollow",360,753, 0,917, 343,334,1.133]
  ];

  class DrawScene {
    static sheet=sheet;
    static names=sheet.map(frame=>frame[1]);
    static needsWorld(w,h) { return w/h<1.61; }

    constructor(scene,art,glow,flare,surface) {
      this.w=scene.w;
      this.h=scene.h;
      this.plates=art;
      this.unit=scene.unit;
      this.glow=glow;
      this.flare=flare;
      this.surface=surface;
      this.portrait=DrawScene.needsWorld(scene.w,scene.h);
      this.narrow=ease(1.61,.54,scene.w/scene.h);
      const bank=art.lite;
      this.cell=bank && (bank.naturalWidth||bank.width)/4;
      const rows=bank && Math.round((bank.naturalHeight||bank.height)/(this.cell*9/16));
      // A cached six-row strip ends at 'ink'. Its final tile was blank.
      const count=rows===6 ? 23 : rows*4;
      this.exposures=sheet.filter((frame,i)=>i<count || art[frame[1]]);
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
      this.hilt=project(strike[2],strike[3]);
      this.tip=project(strike[4],strike[5]);
      const [gx,gy]=this.hilt, [tx,ty]=this.tip;
      this.angle=atan2(gy-ty,gx-tx);
      this.anchor=[mix(gx,tx,.36),mix(gy,ty,.36)];
      this.guard=hypot(gx-tx,gy-ty)*.36;
    }

    // Look down along the gauntlet. Follow the sword as it clears, then
    // counter-roll and punch in on the visor. Every camera move transforms
    // the entire painting together, including the clipped portrait panel.
    camera(t) {
      const {w,h,narrow:p,portrait}=this;
      const pan=ease(-.516,-.108,t), grip=ease(-.19,.092,t);
      const lock=pulse(-.219,-.175,-.16,-.073,t);
      const pull=ease(.087,.545,t);
      const wind=ease(.523,.802,t);
      const eye=t>=.757 && t<.801, down=t>=.801;
      const shot=portrait && !eye;
      const field=eye?w:min(w,h*2.076);
      let roll=.065-.117*pan+.052*pull-p*(.102+.068*pull);
      let width=mix(mix(mix(1055,525,p),mix(887,651,p),pan)-48*grip+36*lock,mix(1667,1642,p),pull);
      let height=mix(mix(815,538,pan),H,pull);
      let aimX=mix(mix(890,819,pan)-23*grip+11*lock,838,pull)+69*sin(pull*PI);
      let aimY=mix(mix(337,669,pan)+25*grip+19*lock,466,pull);
      if(eye) {
        const u=ramp(.757,.801,t), drift=1-(1-u)**3, drive=u**7;
        roll=.084-.109*drift-.103*drive;
        width=mix(1494,1120,drift)-265*drive;
        aimX=mix(835,719,drift)-23*drive-p*(369-275*drift);
        aimY=462+34*drift-42*drive;
      } else if(down) {
        const drive=ramp(.801,.932,t)**1.54;
        roll=mix(.009+p*.062,-p*.231,drive)+.066*pulse(.801,.86,.865,.932,t);
        width=mix(1222,mix(1667,1642,p),drive);
        aimX=mix(982,min(817,H*.5*w/h+12),drive);
        aimY=mix(263,467,drive)+drive*.552*(H-min(H,width*h/field));
      } else {
        roll+=wind*(.112+.11*p);
        width-=454*wind;
        aimX+=127*wind;
        aimY-=170*wind;
      }
      const s=sin(roll), c=cos(roll);
      // Constrain the corners of the rotated viewport, not just its centre.
      width=min(width,W);
      const scale=shot ? w/(width*c-height*abs(s))
        : max(field/width,(field*c+h*abs(s))/W,(h*c+field*abs(s))/H);
      if(!shot) {
        width=(field*c+h*abs(s))/scale;
        height=(h*c+field*abs(s))/scale;
      }
      const cx=min(W-width*.5,max(width*.5,aimX));
      const cy=min(H-height*.5,max(height*.5,aimY));
      return {
        x:w*.5-scale*(cx*c-cy*s), y:h*.5-scale*(cx*s+cy*c),
        angle:roll, scale, top:cy-height*.5, height, panel:shot, gutter:(w-field)*.5
      };
    }

    world(c,t,cap) {
      const {w,h,unit,worldPlate:world}=this;
      if(w/h>1.42) {
        c.fillStyle="#080605"; c.fillRect(0,0,w,cap); c.fillRect(0,h-cap,w,cap);
        return;
      }
      const drift=ease(-.48,.715,t), rush=ease(.758,.992,t);
      const z=max(w/911,h/1727);
      const near=z*(1+.084*drift+.05*rush), far=z*(1+.025*drift+.041*rush);
      const px=(w-911*far)*(.38+.24*drift), py=min(0,.144*h-255*far);
      const mx=(w-911*near)*(.6-.19*drift);
      const gate=mix(.838,.95,ease(.68,1.61,w/h));
      const my=max(h-1727*near,gate*h-1418*near);
      if(world) {
        // These two different camera speeds meet behind the diagonal panel.
        c.drawImage(world,0,-py/far,911,cap/far,px,0,911*far,cap);
        c.drawImage(world,0,(h-cap-my)/near,911,cap/near,mx,h-cap,911*near,cap);
        c.fillStyle="rgba(8,5,3,.23)";
        c.fillRect(0,0,w,cap); c.fillRect(0,h-cap,w,cap);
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
        if(y>cap && y<h-cap-unit*23) continue;
        c.globalAlpha=.47*u*(1+sin(7*t+79*v));
        c.fillRect(q*w,y,(1+u)*unit,(1+u+rush*q*17)*unit);
      }
      c.globalAlpha=.684*pulse(.376,.75,.905,.989,t);
      c.fillStyle="#060408";
      c.fillRect(0,0,w,cap); c.fillRect(0,h-cap,w,cap);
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

    visor(c,t) {
      const u=ramp(.757,.801,t);
      const draw=ease(0,.621,u);
      const ignite=pulse(.484,.727,.74,.991,u);
      const charge=pulse(.129,.628,.78,1.13,u);
      const gx=658, gy=481;
      // The blade crosses the narrow, curved opening in the faceplate.
      // Only light reflected inside that opening is visible at first.
      c.save();
      if(!this.shade) {
        const sky=this.surface(c.canvas,256,144);
        const paint=sky.getContext("2d");
        paint.scale(256/W,144/H);
        const mask=paint.createRadialGradient(gx,gy,42,gx,gy,731);
        mask.addColorStop(0,"#07050363");
        mask.addColorStop(.45,"#090408b3");
        mask.addColorStop(1,"#030205ff");
        paint.fillStyle=mask; paint.fillRect(0,0,W,H);
        this.shade=sky.transferToImageBitmap?.() || sky;
      }
      c.globalAlpha=.16+.82*draw;
      c.drawImage(this.shade,0,0,W,H);
      c.globalAlpha=1;
      c.save();
      c.beginPath();
      c.moveTo(311,653);
      c.bezierCurveTo(556,472,714,459,950,331);
      c.lineTo(793,458);
      c.quadraticCurveTo(481,564,311,653);
      c.clip();
      const shineX=350+308*draw, shineY=gy-.402*(shineX-gx)+.000395*(shineX-gx)**2;
      const a=-.374;
      c.translate(shineX,shineY);
      c.rotate(a);
      this.glow(c,0,0,209+112*ignite,.83,.193);
      this.glow(c,-3,-7,328,.82,.042);
      c.transform(1,0,-.574,1,0,0);
      const reflection=c.createLinearGradient(-82,0,104,0);
      for(const [k,v] of [[0,"#7e170000"],[.38,"#ff8c1573"],[.42,"#ffce4c"],
        [.45,"#fffae7"],[.48,"#fff9bf"],[.56,"#ff971578"],[1,"#ff750000"]]) {
        reflection.addColorStop(k,v);
      }
      c.globalAlpha=1-ease(.63,.73,u);
      c.fillStyle=reflection; c.fillRect(-82,-54,186,108);
      c.restore();
      this.glow(c,shineX,shineY,139,.61*(1-ease(.64,.86,u)));
      // Spiral a few threads of gilding and ink back towards the slit.
      c.translate(gx,gy);
      for(let i=0;i<83;i++) {
        const {u:k,q,v}=this.motes[i];
        const dark=i<29, phase=ramp(.211*k,.52+.319*k,u);
        if(phase>=1 || !phase) continue;
        const angle=v*PI*2-.33*phase, s=sin(angle), b=cos(angle);
        const r=25+(dark ? 165 : 0)+(912+395*q)*(1-phase)**1.48;
        const end=r+(dark?979:73+292*q);
        const f=dark ? 30+k*k*142 : .8+3.1*k**3;
        const d=(end-r)*.13;
        c.globalAlpha=(dark ? .6 : .83)*pulse(0,.37,.69,1,phase);
        c.fillStyle=dark?"#030204":i%4 ? "#fdb456":"#fff5de";
        c.beginPath();
        c.moveTo(r*b,r*s);
        c.quadraticCurveTo((r+d*1.5)*b-(d+f)*s,(r+d*1.5)*s+(d+f)*b,
           end*b-(d)*s,end*s+(d)*b);
        c.quadraticCurveTo((r+d*1.5)*b-(d-f)*s,(r+d*1.5)*s+(d-f)*b,r*b,r*s);
        c.fill();
      }
      c.globalAlpha=1;
      c.rotate(a);
      // A single glint spreads along the gilded lip, then narrows to
      // a thread stretched across the lens just before the camera cuts.
      this.glow(c,0,0,288,charge,.3);
      this.glow(c,0,0,861,ignite,.026);
      this.glow(c,0,0,177,ignite);
      c.fillStyle="#fffbe6";
      c.globalAlpha=charge;
      const span=468*charge+391*ignite;
      const width=1.7+3.9*ignite;
      c.beginPath();
      c.moveTo(-span,0); c.lineTo(2,width);
      c.lineTo(span,0); c.lineTo(-2,-width); c.fill();
      if(ignite) {
        c.globalAlpha=ignite;
        c.rotate(.31);
        const reach=229*ignite;
        this.glow(c,0,0,814,ignite,.012);
        c.beginPath();
        for(let j=0;j<4;j++) {
          c.moveTo(-19,0);
          c.quadraticCurveTo(-2,-5,0,j%2?reach*1.78:reach*.65);
          c.quadraticCurveTo(2,-5,19,0); c.rotate(PI*.5);
        }
        c.fill();
      }
      c.restore();
    }

    // The moving edge is always the exact blade on this exposure.
    // Sweep light back towards the guard and point on the previous one.
    // Individual strands peel off the arc, drift and go out after impact.
    wake(c,t,frame) {
      const up=t<.757;
      const [time,,gx,gy,tx,ty]=frame;
      if(t<.627 || t>=.97 || !gx) return;
      const index=sheet.indexOf(frame);
      const [,,hx,hy,px,py]=sheet[index-1];
      const theta=atan2(gy-ty,gx-tx), s=sin(theta), b=cos(theta);
      const length=hypot(gx-tx,gy-ty);
      const f=ramp(time,sheet[index+1][0],t);
      const fall=ease(.932,.97,t);
      const force=up ? .21*pulse(.62,.671,.709,.767,t) : pulse(.808,.898,.934,.97,t);
      const heat=up?force:pulse(.803,.875,.935,.969,t);
      const slide=.07+.887*ramp(.805,.941,t)**1.35;
      c.save();
      if(!up) {
        c.translate(gx,gy); c.rotate(theta);
        this.glow(c,-length*slide,-7,234,heat,.35);
        this.glow(c,-length*slide,-6,561,heat,.046);
        c.rotate(-theta); c.translate(-gx,-gy);
      }
      if(!hx || !force) { c.restore(); return; }
      const shrink=(1-.23*f)*(1-.28*fall);
      const side=up?1:-1;
      // Each contour is parametrised in blade-length and exposure units.
      function at(q,v) {
        const x=mix(gx,tx,q), y=mix(gy,ty,q);
        const X=mix(hx,px,q), Y=mix(hy,py,q);
        const pull=q*(up ? 32 : 76)*v*(v-1);
        const edge=side*min(18,89*(1-q));
        return [mix(x,X,v)+pull-edge*s,mix(y,Y,v)+edge*b];
      }
      c.globalCompositeOperation="lighter";
      const distance=up?208:309*shrink;
      const air=c.createLinearGradient(tx,ty,tx-side*s*distance,ty+side*b*distance);
      for(const [u,color] of [[0,"#ffe69a"],[.04,"#ff9741d2"],[.164,"#f77c25a2"],
        [.37,"#e9440d4a"],[1,"#e5380000"]]) air.addColorStop(u,color);
      c.fillStyle=air;
      const arc=(q,start,end,w=0)=>{
        const [sx,sy]=at(q,start);
        const [ex,ey]=at(q,end);
        const [mx,my]=at(q,(start+end)*.5);
        const cx=2*mx-(sx+ex)*.5, cy=2*my-(sy+ey)*.5;
        const spread=w/max(1,hypot(ey-sy,ex-sx));
        const dx=spread*(ey-sy), dy=spread*(sx-ex);
        c.quadraticCurveTo(cx+dx,cy+dy,ex,ey);
        if(w) c.quadraticCurveTo(cx-dx,cy-dy,sx,sy);
      };
      c.globalAlpha=force*.32;
      for(let i=0;i<3;i++) {
        const depth=1.42+.34*i;
        const k=.975+i*.012;
        const start=.084+.081*i;
        c.beginPath();
        c.moveTo(...at(start,0));
        c.lineTo(...at(.915,0)); c.lineTo(...at(k,0));
        arc(k,0,depth*shrink);
        c.bezierCurveTo(...at(.67-.21*i,(depth-.16)*shrink),...at(.32+.06*i,.14*shrink),...at(start,0));
        c.fill();
      }
      c.globalCompositeOperation="source-over";
      for(let i=0;i<84;i++) {
        const {q,u,v}=this.motes[i];
        const heavy=i<15;
        const edge=i>=49;
        if(i===15)c.globalCompositeOperation="lighter";
        const extent=edge ? 1.017-.181*u*u : .971-.743*u*u;
        const a=(v*v*.892+fall*.39+f*.16)*shrink;
        const z=a+(.11+q*(edge ? 1.85 : 1.13))*shrink;
        const thick=heavy?5+66*v*q : edge ? 1+19*u**3 : 1+7*v**4;
        c.fillStyle=heavy ? "#0a0605":i%4 ? "#ff7c1f":"#ffecab";
        c.globalAlpha=force*(heavy ? .59 : edge ? .69 : .58)*(.18+.82*v);
        c.beginPath();
        c.moveTo(...at(extent,a));
        arc(extent,a,z,thick);
        c.fill();
      }
      for(const k of [.997,.984,.968]) {
        const rim=k>.99;
        c.fillStyle=rim?"#fff7c7":"#ff9d2d";
        c.globalAlpha=force*(rim ? .83 : .36);
        c.beginPath();
        c.moveTo(...at(k,0));
        arc(k,0,(rim?1.89:1.05)*shrink,rim?7:27);
        c.fill();
      }
      // The point is incandescent for only one exposure.
      c.globalAlpha=heat;
      c.translate(gx,gy); c.rotate(theta);
      this.glow(c,-length*.629,side*11,length*.426,1,.068);
      c.fillStyle="#fff3b2";
      c.beginPath();
      c.moveTo(-length,0);
      c.lineTo(-length*.48,side*22);
      c.lineTo(-length*.089,side*12);
      c.lineTo(-length*.63,side*10);
      c.fill();
      c.restore();
    }

    light(c,t,frame) {
      if(frame[1]==="visor") return this.visor(c,t);
      this.wake(c,t,frame);
      if(t>=.801) return;
      const [,,gx,gy,tx,ty]=frame;
      const pulseAtGuard=pulse(-.205,-.155,-.109,.029,t);
      if(pulseAtGuard) this.flare(c,735,686,21,pulseAtGuard*.83,-.14);
      if(!gx) return;
      this.sparks(c,t);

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

    // Keep the point, helmet and crossguard in the same shot on a
    // panoramic monitor. Open the full aperture on the visor insert.
    wings(c,t,pad) {
      const {w,h,unit}=this;
      c.fillStyle="#080605";
      c.fillRect(0,0,pad,h); c.fillRect(w-pad,0,pad,h);
      c.save();
      const shift=(t+.48)*h;
      for(const {u,q,v} of this.motes) {
        const x=(q>.5 ? w-pad : 0)+v*pad;
        const y=h*u-shift*(.036+.138*v);
        c.globalAlpha=.45*v*(1+sin(7*t+79*q));
        c.fillStyle="#ffd083"; c.fillRect(x,y,1.5*unit,1.5*unit);
      }
      c.globalAlpha=.73; c.fillStyle="#e6b572";
      c.fillRect(pad-1.4*unit,0,unit,h); c.fillRect(w-pad+.4*unit,0,unit,h);
      c.restore();
    }

    follow(c,t,frame) {
      const [start,,gx,gy,tx,ty,from,to,zoom]=frame;
      const next=sheet[sheet.indexOf(frame)+1];
      const u=ramp(start,next?.[0] ?? 1.039,t);
      const x=mix(from,to,next ? u : 1-(1-u)**2);
      const [,,ax,ay,bx,by]=strike;
      const y=ay+(x-ax)*(by-ay)/(bx-ax);
      const turn=atan2(ay-by,ax-bx)-atan2(gy-ty,gx-tx);
      c.translate(x,y); c.rotate(turn); c.scale(zoom,zoom); c.translate(-gx,-gy);
    }

    paint(c,t,paper=false) {
      const {unit}=this;
      const {x,y,scale,angle,top,height,panel,gutter}=this.camera(t);
      const list=this.exposures;
      let i=list.length-1;
      while(i>0 && list[i][0]>t+1e-8) i--;
      const frame=list[i];
      if(panel) {
        // The painted panel hides the middle of both backgrounds. Its
        // farthest exposed corner bounds each half of the parallax view.
        const reach=(scale*height-this.w*abs(sin(angle)))/cos(angle);
        const cap=min(this.h*.5,Math.ceil((this.h-reach)*.5)+2);
        if(cap>0) this.world(c,t,cap);
      }
      c.save();
      if(gutter>0) {
        this.wings(c,t,gutter);
        c.beginPath(); c.rect(gutter,0,this.w-2*gutter,this.h); c.clip();
      }
      c.translate(x,y); c.rotate(angle); c.scale(scale,scale);
      if(panel) {
        const pad=unit/scale;
        for(const side of [-1,1]) {
          const y=side<0?top:top+height;
          c.fillStyle="#080503"; c.fillRect(-2,y,W+4,side*pad*14);
          c.fillStyle="#deaf66"; c.fillRect(-2,y+side*pad*1,W+4,side*pad*2);
        }
        c.beginPath(); c.rect(0,top,W,height); c.clip();
      }
      if(frame[6]) this.follow(c,t,frame);
      const plate=this.plates[frame[1]];
      if(plate) c.drawImage(plate,0,0,W,H);
      else {
        const cell=sheet.indexOf(frame), dx=this.cell, dy=dx*9/16;
        c.drawImage(this.plates.lite,cell%4*dx,Math.floor(cell/4)*dy,dx,dy,0,0,W,H);
      }
      if(!paper) this.light(c,t,frame);
      c.restore();
    }
  }
  globalThis.DrawScene=DrawScene;
})();

/* The draw, the ink stroke and the horizon share one screen-space trajectory.
   Time is absolute in seconds. Even a missed frame lands on the audio cue. */
(() => {
  "use strict";
  const { PI, sin, cos, sqrt, hypot, atan2, max, min, abs } = Math;
  const TAU=2*PI, clamp=x=>max(0,min(1,x)), mix=(a,b,t)=>a+(b-a)*t;
  const ramp=(a,b,t)=>clamp((t-a)/(b-a));
  const ease=x=>x*x*(3-2*x);
  const curve=(a,b,t)=>ease(ramp(a,b,t));
  const out=x=>1-(1-x)**3;
  const ink="#080705";
  const end=2.12, fps=60;

  // Original seconds → playback seconds. Let the blade gather speed, give
  // the downswing and follow-through room, preserve the 75 ms black hit.
  const cues=[
    [0,0],[.278,.39],[.602,.88],[1.054,1.68],[1.237,2.14],[1.448,2.45],
    [1.58,2.87],[1.65,3.01],[1.71,3.105],[1.785,3.18],[1.793,3.188],
    [1.827,3.27],[1.861,3.352],[1.865,3.369],[2.110,3.82],[3.35,5.45]
  ];
  const last=cues.length-1, duration=cues[last][1];
  // Monotone cubic Hermite interpolation. Compute all tangents once. The
  // three points around contact share unit speed for an exact 1:1 impact.
  const speed=cues.map(([old,now],i)=>{
    if(old>=1.71 && old<=1.793) return 1;
    if(!i) return cues[1][0]/cues[1][1];
    const left=now-cues[i-1][1], a=(old-cues[i-1][0])/left;
    if(i===last) return a;
    const right=cues[i+1][1]-now, b=(cues[i+1][0]-old)/right;
    return 3*(left+right)/((left+2*right)/a+(2*left+right)/b);
  });
  function clock(seconds) {
    if(seconds<=0) return seconds*speed[0];
    if(seconds>=duration) return cues[last][0]+(seconds-duration)*speed[last];
    let i=0;
    while(seconds>=cues[i+1][1]) i++;
    const a=cues[i], b=cues[i+1], h=b[1]-a[1];
    const u=(seconds-a[1])/h, delta=b[0]-a[0], p=h*speed[i], q=h*speed[i+1];
    return a[0]+u*(p+u*(3*delta-2*p-q+u*(p+q-2*delta)));
  }
  // Invert the same curve when scheduling audio and one-shot UI cues.
  function elapsed(old) {
    if(old<=0) return old/speed[0];
    if(old>=cues[last][0]) return duration+(old-cues[last][0])/speed[last];
    let i=0;
    while(old>cues[i+1][0]) i++;
    if(old===cues[i+1][0]) return cues[i+1][1];
    let lo=cues[i][1], hi=cues[i+1][1];
    for(let k=0;k<42;k++) {
      const mid=(lo+hi)*.5;
      if(clock(mid)<old) lo=mid;
      else hi=mid;
    }
    return (lo+hi)*.5;
  }

  function glow(c,x,y,r,level,flat=1) {
    if (level<=.001 || r<=0) return;
    c.save();
    c.globalAlpha*=min(1,level);
    c.globalCompositeOperation="lighter";
    c.translate(x,y);
    c.scale(1,flat);
    const fill=c.createRadialGradient(0,0,0,0,0,r);
    fill.addColorStop(0,"#ffedac");
    fill.addColorStop(.06,"#ffbb4bda");
    fill.addColorStop(.23,"#ff861887");
    fill.addColorStop(.55,"#dc661429");
    fill.addColorStop(1,"#db510000");
    c.fillStyle=fill;
    c.fillRect(-r,-r,2*r,2*r);
    c.restore();
  }

  function flare(c,x,y,r,level,tilt=0,baked=false) {
    if(level<=.001) return;
    if(!baked) glow(c,x,y,r*3.25,.94*level);
    glow(c,x,y,r*8,.62*level,.025);
    c.save();
    c.globalAlpha*=clamp(level);
    c.translate(x,y);
    c.rotate(tilt);
    c.fillStyle="#ffffed";
    c.beginPath();
    for(let k=0;k<4;k++) {
      c.moveTo(-r*.112,0);
      c.quadraticCurveTo(0,-r*.1,0,-r*(k%2?1.35:.88));
      c.quadraticCurveTo(0,-r*.12,r*.112,0);
      c.rotate(PI/2);
    }
    c.fill();
    c.beginPath(); c.arc(0,0,.14*r,0,TAU); c.fill();
    c.restore();
  }

  function surface(parent,w,h) {
    const a=typeof OffscreenCanvas!=="undefined" ? new OffscreenCanvas(w,h)
      : typeof document!=="undefined" ? document.createElement("canvas") : new parent.constructor(w,h);
    a.width=w;
    a.height=h;
    return a;
  }

  // The live and filmed versions follow the same projection. At the end
  // the dial must meet the interactive Atlas at its actual size and centre.
  function projection(t,source) {
    const {w,h,span,angle,anchor:[ax,ay],dest}=source;
    const point=source.point ??= {};
    const level=curve(1.106,1.51,t), leave=curve(1.41,2.005,t);
    const target=dest.size*.288;
    point.leave=leave;
    point.a=angle*(1-level);
    point.r=span*mix(11,.84,level)*(target/(.84*span))**leave;
    point.x=mix(ax+.048*w*level,dest.x,leave);
    point.y=mix(ay+.042*h*level,dest.y-target,leave);
    return point;
  }

  class Passage {
    static cues=cues;
    static fps=fps;
    static duration=duration;
    static clock=clock;
    static elapsed=elapsed;
    // The last part of the camera move is linear in scene time (t ≥ 1.5).
    static arrivalTime(t) { return elapsed(t+(cues[last][0]-end)); }

    constructor(canvas,art,model,destination) {
      this.canvas=canvas;
      this.c=canvas.getContext("2d");
      this.w=canvas.width;
      this.h=canvas.height;
      this.slowFrames=0;
      this.span=hypot(this.w,this.h);
      this.unit=this.span/1650;
      this.dest=destination;
      this.model=model;
      const {w,h,span:d}=this;
      this.draw=new DrawScene(this,art,glow,flare,surface);
      const {anchor,angle}=this.draw;
      this.anchor=anchor;
      this.angle=angle;
      this.shock=new InkShock(w,h);
      this.rift=new WorldRift(this.canvas);
      this.arrival=new Arrival(this);
      this.seed=813;
      const rnd=()=>this.random();
      // Each droplet keeps its own position, depth and angular velocity.
      this.spray=Array.from({length:64},(_,i)=>{
        const v=rnd(), near=v**5, sign=i%2===0 ? 1 : -1;
        return {
          s:rnd()-.5, k:rnd(), v, offset:sign*(.01+.08*rnd()**2),
          speed:sign*(.02+.18*rnd()+.17*near), spin:(rnd()-.5)*7,
          size:(.35+rnd()*1.8+near*7)*this.unit,
          gold:rnd()<.38
        };
      });
      this.splinters=this.spray.slice(0,22).map((p,i)=>({
        ...p, len:d*(.016+.135*rnd()**2), thick:d*(.004+.038*rnd()**3), side:i%2?-1:1
      }));
      this.stroke=this.makeStroke();
    }

    random() {
      this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
      return this.seed/4294967296;
    }

    // One ink impression. Paint the wet core, then split the edges into
    // broken, individually tapered bristles. Only the leading tip is revealed.
    makeStroke() {
      const d=this.span, w=Math.ceil(d*1.18), h=Math.ceil(d*.24);
      const layer=surface(this.canvas,w,h), c=layer.getContext("2d");
      const rnd=()=>this.random();
      c.translate(w*.5,h*.5);
      const line=(x,y)=>c.lineTo(x*d,y*d);
      const bend=x=>.013*sin(5.5*x)-.008*sin(8*x);
      const pressure=x=>.029*(.79+.5*cos(6*x+.6)+.17*cos(13*x));
      function brush(x0,x1,y,width,drift,alpha,color) {
        const n=20, path=[];
        c.globalAlpha=alpha;
        c.fillStyle=color;
        c.beginPath();
        for(let i=0;i<=n;i++) {
          const q=i/n, x=mix(x0,x1,q), f=pressure(x);
          const a=sin(q*PI);
          const center=y*f+drift*a+bend(x)*abs(y)+width*.4*(rnd()-.5);
          const r=width*(.52+rnd()*.68)*a**.72;
          path.push([x,center-r]);
          line(x,center+r);
        }
        for(let i=n;i>=0;i--) line(...path[i]);
        c.closePath(); c.fill();
      }
      brush(-.57,.575,0,.022,0,1,"#060508");
      for(let i=0;i<220;i++) {
        const side=i%2?1:-1, k=rnd()**1.4;
        const x0=-.63+.91*rnd()**3;
        brush(x0,min(.6,x0+.08+rnd()),side*k*1.6,
          .00019+.0067*(1-k)**3*rnd(),side*(rnd()-.37)*.021,
          .3+.7*rnd(), i%14===0 ? "#77421b" : "#080606");
      }
      for(let i=0;i<800;i++) {
        const x=rnd()-.5, y=(i%2?1:-1)*(.4+rnd()**2*2.2)*pressure(x);
        const r=(.32+3.6*rnd()**4)*this.unit;
        c.globalAlpha=.24+.76*rnd();
        c.fillStyle=i%10 ? "#090602" : "#edb048";
        c.beginPath();
        c.ellipse(x*d,y*d,r*(1+rnd()*4),r,y*3,0,TAU); c.fill();
      }
      for(let i=0;i<50;i++) {
        const x=rnd()-.64;
        brush(x,x+rnd()*.6,(rnd()-.5)*.79,.0002+rnd()*.00078,(rnd()-.5)*.004,.3+.7*rnd(),
          i%3 ? "#efa031" : "#fff7c4");
      }
      return layer.transferToImageBitmap?.() || layer;
    }

    // Real seconds to exposure time. The helmet insert holds for a fifth of a
    // second. Run the blade at full speed and then stretch its last instant
    // into the travelling ink stroke. Preserve the orbital camera's speed.
    time(seconds) {
      const elapsed=clock(seconds);
      if(elapsed<1.237) return elapsed-.48;
      if(elapsed<1.448) return mix(.757,.801,ramp(1.237,1.448,elapsed));
      if(elapsed<1.600) return .801+(elapsed-1.448);
      if(elapsed<1.650) return mix(.953,.976,ramp(1.600,1.650,elapsed));
      if(elapsed<1.710) return mix(.976,.992,ramp(1.650,1.710,elapsed));
      if(elapsed<1.785) return mix(.992,1.014,ramp(1.710,1.785,elapsed));
      if(elapsed<1.865) return mix(1.014,1.039,ramp(1.785,1.865,elapsed));
      if(elapsed<2.110) return mix(1.039,1.2,ramp(1.865,2.110,elapsed));
      const t=1.2+(elapsed-2.110);
      return t-.32*curve(1.26,1.82,t);
    }

    // Keep the original projection and clock. After repeated missed frames,
    // reduce the raster size once while the cut is in motion.
    adjustResolution(t,delta) {
      const {canvas,w,h}=this, budget=1080000;
      if(this.scaled || w*h<=budget || t>=1.51) return;
      this.slowFrames=delta>37 ? this.slowFrames+1 : max(0,this.slowFrames-1);
      if(this.slowFrames<3 || t<.94) return;
      const scale=sqrt(budget/(w*h));
      canvas.width=Math.round(w*scale);
      canvas.height=Math.round(h*scale);
      this.c.scale(canvas.width/w,canvas.height/h);
      this.scaled=true;
    }

    preparePaper() {
      if(this.paper) return;
      const paper=surface(this.canvas,this.w,this.h);
      this.draw.paint(paper.getContext("2d"),1.039,true);
      this.paper=paper.transferToImageBitmap?.() || paper;
    }

    plate(opacity,patch) {
      const c=this.c;
      if(opacity<=0) return;
      this.preparePaper();
      c.save();
      c.globalAlpha*=opacity;
      if(patch) c.drawImage(this.paper,...patch,...patch);
      else c.drawImage(this.paper,0,0);
      c.restore();
    }

    divide(t) {
      const c=this.c, {angle:a,anchor:[ax,ay],span:d,unit:u}=this;
      const part=curve(1.061,1.477,t);
      const size=1.03*d;
      c.save();
      c.translate(ax,ay); c.rotate(a);
      for(const side of [-1,1]) {
        const k=ramp(side===1?1.037:1.076,1.506,t);
        const gap=side*d*(.019*out(clamp(k*5))+.68*k**1.91);
        c.save();
        c.translate(side*part*d*.203,gap);
        c.rotate(-side*.138*part);
        c.beginPath(); c.rect(-size,0,2*size,size*side); c.clip();
        c.save();
        c.rotate(-a); c.translate(-ax,-ay);
        this.plate(1-curve(1.174,1.452,t));
        c.restore();
        const h=d*.078*side;
        const shadows=c.createLinearGradient(0,0,0,h);
        shadows.addColorStop(0,"#050303");
        shadows.addColorStop(.22,"#120c08b8");
        shadows.addColorStop(1,"#00000000");
        // The shadow spreads out from the hairline as the sheet opens.
        c.globalAlpha=.12+.88*curve(1.052,1.076,t);
        c.fillStyle=shadows; c.fillRect(-size,0,size*2,h);
        c.drawImage(this.stroke,-this.stroke.width/2,-this.stroke.height/2);
        c.globalAlpha=1;
        c.fillStyle="#ffca65"; c.fillRect(-size,0,2*size,side*u*2.2);
        c.restore();
      }

      // Give the splinters the colour of the actual patch they detached from.
      const ux=cos(a), uy=sin(a);
      for (const p of this.splinters) {
        const q=ramp(1.046+p.k*.053,1.58+p.v*.23,t);
        if(q<=0 || q>=1) continue;
        const x=d*p.s, y=0;
        const z=.54+p.k*1.4;
        const dx=(.12+p.v*.28)*d*q*z*Math.sign(p.s);
        const dy=p.side*(.23+p.k*.21)*d*q*q*z;
        const f=1+.92*q*z;
        const cx=ax+(x+dx)*ux-dy*uy, cy=ay+(x+dx)*uy+dy*ux;
        const reach=f*(p.len*.72+p.thick)+2*u;
        if(q>=.84 || cx < -reach || cy < -reach || cx>this.w+reach || cy>this.h+reach) continue;
        c.save();
        c.globalAlpha=1-curve(.18,.84,q);
        c.translate(x+dx,dy);
        c.rotate(q*p.spin);
        c.scale(f,max(.03,abs(cos(p.spin*q)))*f);
        c.beginPath(); c.moveTo(-p.len*.5,0); c.lineTo(p.len*.55,0);
        c.lineTo((p.v-.72)*p.len,p.side*p.thick);
        c.closePath();
        c.fillStyle=ink; c.fill();
        c.lineWidth=(.44+p.k)*u; c.strokeStyle="#e9ac4b"; c.stroke();
        c.clip();
        c.translate(-x,-y);
        c.rotate(-a); c.translate(-ax,-ay);
        // Bound each sample around the splinter's original place on the seam.
        const radius=Math.ceil(.72*p.len+p.thick+2);
        this.plate(.9,[Math.floor(ax+x*ux)-radius,Math.floor(ay+x*uy)-radius,2*radius,2*radius]);
        c.restore();
      }
      c.restore();
    }

    droplets(t) {
      const {c,angle:a,anchor:[ax,ay],span:d}=this;
      c.save();
      c.translate(ax,ay); c.rotate(a);
      const ux=cos(a), uy=sin(a);
      for(const v of this.spray) {
        const birth=1.09+.079*abs(v.s-.117)*1.59;
        const age=ramp(birth,birth+.39+.62*v.k,t);
        if(age===0 || age>=1) continue;
        const x=(v.s+age*(v.k-.3)*.415)*d;
        const y=(v.offset+age*v.speed+age**2*.068)*d;
        const s=v.size*(.45+.26*v.k+age*v.v);
        const cx=ax+x*ux-y*uy, cy=ay+x*uy+y*ux;
        const reach=(v.gold && v.k>.9 ? 27 : 9)*s+1;
        if(cx < -reach || cy < -reach || cx>this.w+reach || cy>this.h+reach) continue;
        c.save();
        c.translate(x,y);
        c.rotate(atan2(v.speed,v.k-.3)+v.spin*age);
        c.globalAlpha=(1-curve(.51,1,age))*(.6+.4*v.v);
        c.fillStyle=v.gold ? "#ffc45d" : "#090502";
        if (v.gold && v.k>.9) flare(c,0,0,s*3.3,.9);
        c.beginPath();
        const length=s*(1.2+7*v.k**2);
        c.moveTo(-length,0);
        c.bezierCurveTo(-s*1.4,-s*.32,s*.7,-1.84*s,s*1.72,0);
        c.bezierCurveTo(s*1.44,1.54*s,-s*v.k,s*.54,-length,0);
        c.fill(); c.restore();
      }
      c.restore();
    }

    horizon(t) {
      const {c,w,h,span:d,unit:u,dest}=this;
      const alpha=1-curve(1.528,2.087,t);
      // The original tangent becomes the upper limb of a sphere. Track the
      // same point even while the camera rolls level and retreats into orbit.
      const {x,y,r,a,leave}=projection(t,this);
      const pull=1-curve(1.702,2.023,t);
      const dawn=curve(1.049,1.375,t)*(1-curve(1.416,1.958,t));
      const altitude=dest.size*(.43-.288)*curve(1.583,1.99,t);
      const radius=u*(21+63*dawn), strength=(1-curve(1.852,2.107,t))*.75;
      const sky=t<1.66, orbit=t>=1.508;
      // Only broad, soft colour fields are sampled on a smaller canvas.
      // Keep stars, the moon, cities, the limb and all the ink at native scale.
      const scale=min(1,640/d);
      if(sky && !this.sky) this.sky=surface(this.canvas,Math.ceil(w*scale),Math.ceil(h*scale));
      c.fillStyle="rgba(8,7,5,"+alpha+")";
      c.fillRect(0,0,w,h);
      if(sky) {
        this.rift.starfield(c,t,x,y,r,a);
        const layer=this.sky.getContext("2d");
        layer.setTransform(scale,0,0,scale,0,0);
        layer.clearRect(0,0,this.sky.width/scale,this.sky.height/scale);
        this.rift.background(layer,t,x,y,r,a);
        if(!orbit) {
          layer.save();
          layer.translate(x,y); layer.rotate(a); layer.translate(0,r);
          this.atmosphere(layer,r,pull);
          layer.restore();
          glow(layer,x,y,d*.39,dawn*.39);
          glow(layer,x,y,d*.14,dawn*.83);
          glow(layer,x,y,radius*3.25,.94*strength);
        }
        c.save();
        c.globalCompositeOperation="lighter";
        c.drawImage(this.sky,0,0,this.sky.width/scale,this.sky.height/scale);
        c.restore();
      }
      c.save();
      c.translate(x,y); c.rotate(a); c.translate(0,r);

      // Project the very same 3D land points on the approaching horizon. The
      // planet with all its orbital paths takes over at its native scale.
      const focus=curve(1.59,1.912,t);
      if(dest.points && t>1.211 && focus<1) {
        const length=dest.points.length;
        const m=dest.mat, field=dest.points;
        const view=curve(1.218,1.736,t);
        const spin=(1-leave)*.72;
        const b=cos(spin), e=sin(spin);
        const s=u*(.86+1.87*(1-leave));
        const ux=cos(a), uy=sin(a);
        c.fillStyle="#ffcf82";
        for(let i=0;i<length;i+=3) {
          const l=field[i], v=field[i+1], z=field[i+2];
          const X=l*b+z*e, Z=-l*e+z*b;
          const depth=m[6]*X+m[7]*v+m[8]*Z;
          if(depth<-.036) continue;
          const k=r*(1+.038*depth);
          const px=k*(m[0]*X+m[1]*v+m[2]*Z);
          const py=k*(m[3]*X+m[4]*v+m[5]*Z);
          if(abs(px)>d || abs(py+r)>d || py/r+1>view*2.23) continue;
          const sx=x+px*ux-(py+r)*uy, sy=y+px*uy+(py+r)*ux;
          if(sx < -s || sx > w+s || sy < -s || sy > h+s) continue;
          const f=clamp((view*2.23-py/r-1)*6);
          c.globalAlpha=(.16+.65*(1-depth)**2)*(1-focus)*f;
          c.fillRect(px-s*.5,py-s*.5,s,s);
        }
      }
      if (focus && this.model) {
        const size=r/.288;
        c.globalAlpha=focus;
        c.drawImage(this.model,-size/2,-size/2,size,size);
      }
      c.globalAlpha=pull;
      if(orbit && pull) this.atmosphere(c,r,pull);
      c.lineWidth=u*(2.75-pull);
      c.beginPath(); c.arc(0,0,r,0,TAU);
      c.strokeStyle="#fff8cd"; c.stroke();
      c.restore();
      this.rift.foreground(c,t,x,y,r,a);
      this.arrival.draw(t,x,y+r,r);

      // Once the rings rise in front of the sun, bloom spills across them.
      if(orbit) this.bloom(x,y-altitude,radius,strength,d*.39,dawn*.39,dawn*.83);
      flare(c,x,y-altitude,radius,strength,a,true);
    }

    atmosphere(c,r,pull) {
      const d=this.span;
      c.globalAlpha=pull;
      const shine=min(r*.24,.085*d);
      const g=c.createRadialGradient(0,0,r-shine,0,0,r+shine);
      g.addColorStop(0,"#e4750600"); g.addColorStop(.38,"#b75b142b");
      g.addColorStop(.476,"#ff9707ab"); g.addColorStop(.50,"#fff8ba");
      g.addColorStop(.522,"#ff960a91"); g.addColorStop(.65,"#c568101c");
      g.addColorStop(1,"#bd540000");
      c.fillStyle=g;
      // The atmosphere only reaches the thin shell around the limb.
      c.beginPath();
      c.arc(0,0,r+shine,0,TAU);
      c.arc(0,0,r-shine,0,TAU,true);
      c.fill();
    }

    bloom(x,y,radius,strength,size,wide,narrow=0) {
      if(!strength && !wide) return;
      if(!this.halo) this.halo=surface(this.canvas,288,288);
      const c=this.c, light=this.halo.getContext("2d");
      const r=wide>.001 ? size : radius*3.25;
      light.clearRect(0,0,288,288);
      glow(light,144,144,144,wide);
      glow(light,144,144,144*.14/.39,narrow);
      glow(light,144,144,144*radius*3.25/r,.94*strength);
      c.save();
      c.globalCompositeOperation="lighter";
      c.drawImage(this.halo,x-r,y-r,2*r,2*r);
      c.restore();
    }

    paint(t) {
      const {c,w,h}=this;
      c.clearRect(0,0,w,h);
      // The black hit fills the canvas. On the reverse the shoulder drives
      // the hilt down the cut. Only the last impression breaks into pieces.
      if(t<.992) this.draw.paint(c,t);
      else if(t<1.039) {
        if(t>=1.014) this.draw.paint(c,t,true);
        // Use the black interval to prepare the split if the final cel has
        // decoded. Otherwise leave the strip available until the split.
        else if(this.draw.plates.inkFollow) this.preparePaper();
      } else {
        this.horizon(t);
        if(t<1.51) this.divide(t);
      }
      this.shock.paint(c,t,this.angle,this.anchor,this.draw);
      if (t>1.09 && t<2.061) this.droplets(t);
    }
  }
  globalThis.Passage=Passage;

  if (typeof document==="undefined" || !window.DrawScene || !window.InkShock ||
      !window.WorldRift || !window.Arrival || !window.Path2D) return;
  const screen=document.querySelector(".cut");
  if (!screen?.getContext("2d")) return;

  const quiet=matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
  const save=navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType||"");
  const section=document.querySelector("#work");
  const heading=document.querySelector("#selected");
  const art=document.querySelector(".model");
  let scene=null, trigger, frame=0, then=0, requestedAt=0, moved=false, ended;

  // The browser's video compositor delivers all 327 exposures without
  // redrawing the ink, stars, armillary and planet on the main thread.
  const wide="./assets/passage.mp4", phone="./assets/passage-phone.mp4";
  const tablet="./assets/passage-tablet.mp4";
  const supported=document.createElement("video").canPlayType?.('video/mp4; codecs="avc1.640020"');
  let film=null, failed=false, timeout=0, fallback=0, viewport;
  // A stable scrollbar gutter still narrows the page and fixed layers
  // when overflow is locked, even if the root reports the full viewport.
  function pageWidth() {
    return document.body.clientWidth || document.documentElement.clientWidth;
  }
  function source() {
    if(save || !supported || failed || quiet.matches) return;
    const ratio=pageWidth()/innerHeight;
    // Split near the geometric means of adjacent aspect ratios to limit cropping.
    if(ratio>=1.26 && ratio<=2.35) return wide;
    if(ratio>=.39 && ratio<=.65) return phone;
    if(ratio>.65 && ratio<1.26) return tablet;
  }
  function removeFilm() {
    const {video,layer}=film;
    film=null;
    video.onerror=video.onplaying=video.onended=video.onwaiting=video.onpause=null;
    video.pause();
    video.removeAttribute("src");
    video.load();
    layer.remove();
  }
  function prepareFilm(file) {
    const layer=document.createElement("div");
    const video=document.createElement("video");
    layer.className="passage-film";
    layer.setAttribute("aria-hidden","true");
    layer.hidden=true;
    video.defaultMuted=video.muted=video.playsInline=true;
    video.disablePictureInPicture=video.disableRemotePlayback=true;
    video.preload="auto";
    video.tabIndex=-1;
    bindSkip(layer);
    layer.append(video);
    screen.before(layer);
    film={file,video,layer};
    video.onerror=()=>{
      if(film?.video!==video) return;
      if(ended) return unavailable();
      failed=true;
      removeFilm();
      preload();
    };
    video.src=file;
  }

  // The clipped view is fitted once, then follows the original camera as
  // it recedes. Only the final glint and its line to the HTML are drawn live.
  class Film {
    constructor({video,layer},view) {
      this.video=video;
      this.layer=layer;
      this.view=view;
      const w=video.videoWidth, h=video.videoHeight, span=hypot(w,h);
      const {anchor,angle}=new DrawScene({w,h,unit:span/1650},{});
      const dest=w<h ? {x:w*.5,y:h*.535,size:Math.round(w*.874*.98)}
        : {x:w*.717,y:h*.54,size:Math.round(min(w*.867*.535*1.065,h*.82))};
      this.recording={w,h,span,anchor,angle,dest};
      this.c=screen.getContext("2d");
      this.arrival=new Arrival({w:screen.width,c:this.c,unit:hypot(screen.width,screen.height)/1650});
      this.arrival.fit=(...bounds)=>this.fitTrace(...bounds);
      this.fit();
    }

    // Move a smaller canvas with the glint. The film layer still catches
    // skips over the entire screen. All positions stay in backing pixels.
    fitTrace(left,top,right,bottom) {
      const {view,c}=this, {style}=screen;
      const w=this.arrival.width, h=Math.round(view.h*view.scale);
      const x=max(0,Math.floor(left)-2), y=max(0,Math.floor(top)-2);
      const dx=min(w,Math.ceil(right)+2)-x, dy=min(h,Math.ceil(bottom)+2)-y;
      if(!this.tile || dx>screen.width || dy>screen.height) {
        // Reserve space for the full hairline and the changing trail.
        const wide=this.arrival.rule.phone || h>2*w;
        const width=this.tile ? screen.width : Math.ceil(w*(wide ? 1 : .56));
        const height=this.tile ? screen.height : Math.ceil(h*(w>2*h ? .45 : .4));
        screen.width=dx>width ? w : width;
        screen.height=dy>height ? h : height;
        style.width=100*screen.width/w+"%";
        style.height=100*screen.height/h+"%";
        this.tile=true;
      }
      const ox=min(x,w-screen.width), oy=min(y,h-screen.height);
      style.transform="translate3d("+100*ox/screen.width+"%,"+100*oy/screen.height+"%,0)";
      c.setTransform(1,0,0,1,0,0);
      c.clearRect(0,0,screen.width,screen.height);
      c.translate(-ox,-oy);
    }

    fit() {
      const {view,recording:{w,h}}=this;
      const sx=view.w/w, sy=view.h/h;
      const s=min(max(sx,sy),1.13*min(sx,sy));
      this.start={s,x:(view.w-w*s)/2,y:(view.h-h*s)/2};
      this.place(0);
    }
    place(q) {
      const {start,recording:{dest},view}=this;
      const fit=view.size/dest.size;
      const s=mix(start.s,fit,q);
      const x=mix(start.x,view.x-dest.x*fit,q);
      const y=mix(start.y,view.y-dest.y*fit,q);
      this.video.style.transform="translate3d("+x+"px,"+y+"px,0) scale("+s+")";
      this.s=s;
      this.x=x;
      this.y=y;
    }
    paint(t) {
      if(t<1.508) return;
      const {view}=this;
      if(!this.arrival.ready) {
        const box=art.getBoundingClientRect();
        view.x=box.left+box.width*.5;
        view.y=box.top+box.height*.5;
        view.size=box.width;
      }
      const p=projection(t,this.recording);
      this.place(curve(1.56,1.995,t));
      const {s,x,y}=this;
      const cx=x+p.x*s, cy=y+(p.y+p.r)*s, r=p.r*s;
      if(t>=1.77) {
        // Register the live model under the fading film, even on a
        // revisit after the visitor has rotated the globe.
        art.style.visibility="visible";
        art.style.transform="translate3d("+(cx-view.x)+"px,"+(cy-view.y)+"px,0) scale("+(r/(view.size*.288))+")";
        this.layer.style.opacity=1-curve(1.77,2.087,t);
      }
      const k=this.arrival.width/view.w;
      if(this.tile && t>=2.115) {
        this.c.setTransform(1,0,0,1,0,0);
        this.c.clearRect(0,0,screen.width,screen.height);
      }
      this.arrival.draw(t,cx*k,cy*k,r*k,true);
    }
  }

  // Extreme aspect ratios and browsers without MP4 use the responsive
  // canvas. The small strip provides every pose while close-ups decode.
  const images={}, requested=new Set();
  const keys=["openRefined","ready","strikeLong","ink","exitPose","windMax","armGoal","strikeLevel","visor","windDeep"];
  const constrained=navigator.deviceMemory<=2 || navigator.hardwareConcurrency<=2;
  const closeups=["openRefined","visor","gripA","gripB","ready","strikeLong","inkFollow"];
  const order=[...new Set([...closeups,"torso",...keys,"inkDrive","inkCross",...DrawScene.names])];
  if(!save && !constrained) order.splice(2,0,"brushwork");
  let active=0, next=0, interested=false;
  function load(key) {
    requested.add(key);
    active++;
    const im=new Image();
    im.decoding="async";
    im.fetchPriority=key==="lite" ? "auto" : "low";
    let pending=true;
    const complete=()=>{
      if(!pending) return;
      pending=false;
      if(im.naturalWidth) images[key]=im;
      im.onload=im.onerror=null;
      active--;
      preload();
    };
    const decode=()=>{
      if(im.decode && im.naturalWidth) im.decode().then(complete,complete);
      else complete();
    };
    im.onload=decode;
    im.onerror=complete;
    im.src="./assets/cels/"+key+".webp";
    if(im.complete && pending) decode();
  }
  function preload() {
    if(!ended) {
      const file=source();
      if(film && film.file!==file) removeFilm();
      if(file) {
        if(!film && (interested || document.readyState==="complete")) prepareFilm(file);
        return;
      }
    }
    if(film) return;
    if(quiet.matches) return;
    if(!requested.has("lite")) return load("lite");
    if(!images.lite && active) return;
    if(DrawScene.needsWorld(pageWidth(),innerHeight) &&
        !requested.has("world")) load("world");
    if(save && images.lite) return;
    // Warm the close-ups first. Leave the remaining exposures to visitors
    // approaching Work, and retain just the close-ups and strike on small
    // memory budgets. The strip still supplies every intervening drawing.
    let limit=order.length;
    if(images.lite && constrained) limit=interested ? closeups.length : 1;
    else if(images.lite && !interested) limit=4;
    while(active<(constrained ? 2 : 4) && next<limit) load(order[next++]);
  }
  function anticipate() {
    interested=true;
    preload();
  }
  for(const link of document.querySelectorAll('.hero a[href="#work"]')) {
    link.addEventListener("pointerenter",anticipate,{once:true});
    link.addEventListener("focus",anticipate,{once:true});
  }
  quiet.addEventListener("change",preload);
  window.addEventListener("load",preload,{once:true});
  window.addEventListener("resize",()=>{
    if(!ended) return preload();
    if(!viewport) return;
    const w=pageWidth(), h=innerHeight;
    if(w===viewport.w && h===viewport.h) return;
    // Mobile browser controls can retract when the cut scrolls to Work.
    // Keep the active clip through height-only changes, but reselect the
    // recording after a rotation or a major change to the page layout.
    if(!film || w!==viewport.w || abs(h-viewport.h)>.25*viewport.h) return finish();
    viewport.h=h;
    screen.height=Math.round(h*viewport.scale);
    if(scene) scene.tile=false;
    if(scene && !scene.arrival.ready) scene.fit();
  });
  preload();
  function land() {
    if (moved) return;
    moved=true;
    if(location.hash!=="#work") {
      try { history.pushState(null,"","#work"); } catch { location.hash="work"; }
    }
    window.scrollTo({top:section.offsetTop,behavior:"instant"});
    heading.focus({preventScroll:true});
  }
  function finish(natural=false) {
    if(!ended) return;
    const done=ended;
    ended=null;
    if(scene?.video?.cancelVideoFrameCallback) scene.video.cancelVideoFrameCallback(frame);
    else cancelAnimationFrame(frame);
    clearTimeout(timeout);
    clearTimeout(fallback);
    try { land(); } finally {
      scene?.arrival?.finish(natural===true);
      if(natural!==true && scene && !scene.waiting) window.portfolioSound?.cancelSlash?.();
      if(film) {
        const {video,layer}=film;
        video.onplaying=video.onended=video.onwaiting=video.onpause=null;
        layer.hidden=true;
        layer.style.opacity="";
        screen.style.width=screen.style.height=screen.style.transform="";
        art.style.transform=art.style.visibility="";
        video.pause();
        if(video.readyState && !video.error) video.currentTime=0;
      }
      scene=viewport=null;
      screen.hidden=true;
      screen.width=screen.height=1;
      if(trigger) trigger.inert=false;
      document.body.classList.remove("preparing","cutting","arrived");
      window.projectArt?.reveal();
      done();
      if(film && source()!==film.file) preload();
    }
  }
  let lastFrame=0;
  function queue() {
    const video=scene.video;
    frame=video?.requestVideoFrameCallback ? video.requestVideoFrameCallback(render) : requestAnimationFrame(render);
  }
  function render(now,decoded) {
    if(!scene) return;
    if(scene.waiting) return queue();
    try {
      const elapsed=scene.video ? (decoded ? decoded.mediaTime+.5/fps : scene.video.currentTime)
        : max(0,(now-then)/1000);
      const t=Passage.prototype.time(elapsed);
      if(t>=end) return finish(true);
      scene.adjustResolution?.(t,now-lastFrame);
      lastFrame=now;
      if(t>=1.039) land();
      if(t>=1.612 && !document.body.classList.contains("arrived")) document.body.classList.add("arrived");
      scene.paint(t);
      queue();
    } catch { finish(); }
  }
  function prepare() {
    const model=window.projectArt?.prepare();
    const w=pageWidth(), h=window.innerHeight;
    const scale=min(devicePixelRatio||1,2,sqrt(1750000/(w*h)));
    const box=art.getBoundingClientRect();
    const x=box.left+box.width*.5, y=box.top-section.getBoundingClientRect().top+box.height*.5;
    if(!box.width || !model) return;
    screen.width=Math.round(w*scale);
    screen.height=Math.round(h*scale);
    return viewport={x,y,w,h,size:box.width,scale,model};
  }
  function begin() {
    document.body.classList.replace("preparing","cutting");
    window.portfolioSound?.play("slash",scene.video?.currentTime || 0);
    lastFrame=then=performance.now();
    queue();
  }
  function unavailable(permanent=true) {
    failed=permanent;
    if(scene) return finish();
    clearTimeout(timeout);
    clearTimeout(fallback);
    removeFilm();
    preload();
    waitForCels();
  }
  function playFilm() {
    const {video,layer}=film;
    layer.hidden=false;
    const view=prepare();
    if(!view) return finish();
    const done=ended;
    const active=()=>ended===done && film?.video===video;
    const fail=()=>{if(active()) unavailable();};
    // Do projection work and fit the first frame while the film is still
    // transparent. Keep play() in this click, and audio on the media clock.
    const height=view.h;
    let staged;
    if(video.videoWidth && video.videoHeight) {
      try { staged=new Film(film,view); } catch { return fail(); }
    }
    // Wait for an actual lack of progress, not a wall-clock deadline.
    // Decoders under load can signal waiting even for fully local files.
    function watch() {
      clearTimeout(timeout);
      const last=video.currentTime;
      timeout=setTimeout(()=>{
        if(!active()) return;
        if(video.ended || video.currentTime>=duration) return finish(true);
        if(video.currentTime<=last) return finish();
        if(scene.waiting && video.readyState>=3) resume();
        watch();
      },2500);
    }
    function resume() {
      scene.waiting=false;
      window.portfolioSound?.play("slash",video.currentTime);
      for(const animation of scene.arrival.animations) animation.play?.();
    }
    video.onplaying=()=>{
      clearTimeout(fallback);
      if(!video.videoWidth || !video.videoHeight) return fail();
      watch();
      if(scene) {
        if(scene.waiting) resume();
        return;
      }
      try {
        scene=staged || new Film(film,view);
        if(staged && height!==view.h) scene.fit();
        begin();
      } catch { fail(); }
    };
    video.onended=()=>finish(true);
    // An interrupted stream must never leave the sound running ahead or
    // trap focus behind an inert hero.
    video.onpause=()=>{if(video.paused && !video.ended && scene) finish();};
    video.onwaiting=()=>{
      if(!scene || scene.waiting || video.readyState>=3) return;
      scene.waiting=true;
      window.portfolioSound?.cancelSlash?.();
      for(const animation of scene.arrival.animations) animation.pause?.();
      watch();
    };
    // Avoid competing with the decoder for CPU and bandwidth on fast
    // starts. On a slow connection warm the strip while the film loads.
    if(video.readyState<3 && !requested.has("lite")) {
      fallback=setTimeout(()=>{if(active() && !scene) load("lite");},450);
    }
    timeout=setTimeout(()=>{if(active()) unavailable(false);},2250);
    // Invoke play in the original click. Audio starts on "playing" only,
    // after the decoder actually has frames to present.
    try { video.play()?.catch(fail); } catch { fail(); }
  }
  function waitForCels() {
    const done=ended;
    function ready(now) {
      if(ended!==done) return;
      try {
        if(images.lite || keys.every(k=>images[k])) {
          const view=prepare();
          if(!view) return finish();
          const {x,y,size,scale,model}=view;
          const dest={x:x*scale,y:y*scale,size:size*scale,points:model.xyz,mat:model.mat};
          scene=new Passage(screen,images,art,dest);
          scene.paint(scene.time(0));
          begin();
        } else if(active && now-requestedAt<1250) frame=requestAnimationFrame(ready);
        else finish();
      } catch { finish(); }
    }
    ready(performance.now());
  }
  function start(done) {
    if (ended) return;
    moved=false;
    try {
      requestedAt=performance.now();
      anticipate();
      ended=done;
      document.body.classList.add("preparing");
      trigger=document.querySelector("#home");
      trigger.inert=true;
      screen.hidden=false;
      if(film) playFilm();
      else waitForCels();
    } catch { ended=done; finish(); }
  }
  document.addEventListener("keydown",event=>{
    if (!ended) return;
    if(event.key==="Escape" || event.key==="Tab" || (event.key==="Enter" && !event.repeat)) {
      event.preventDefault(); finish();
    }
  });
  document.addEventListener("visibilitychange",()=>{ if(document.hidden) finish(); });
  window.addEventListener("pagehide",finish);
  function skipPointer(event) {
    // Cancel the compatibility mousedown to keep focus on the heading.
    // A touchstart can still target the overlay after pointerdown hides it.
    // Cancel that too, before the browser sends a click to the page below.
    if(!ended && event.type!=="touchstart") return;
    event.preventDefault();
    finish();
  }
  function bindSkip(overlay) {
    overlay.addEventListener("pointerdown",skipPointer);
    overlay.addEventListener("touchstart",skipPointer,{passive:false});
  }
  bindSkip(screen);
  window.swordCut={start,finish};
})();

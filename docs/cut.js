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
  const end=2.12;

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

  class Passage {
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
      this.draw=new DrawScene(this,art,glow,flare);
      const {anchor,angle}=this.draw;
      this.anchor=anchor;
      this.angle=angle;
      this.shock=new InkShock(w,h);
      this.rift=new WorldRift(this.canvas);
      this.arrival=new Arrival(this);
      this.seed=813;
      const rnd=()=>this.random();
      // Each droplet keeps its own position, depth and angular velocity.
      this.spray=Array.from({length:205},(_,i)=>{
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
      return layer;
    }

    // The horizon is on screen for an extra .32 seconds. The tangent of
    // this clock at either end is one, so the attack and arrival run in sync.
    time(elapsed) {
      const t=elapsed-.48;
      // A cubic Hermite curve with an even, nearly stationary midpoint.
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

    plate(opacity,patch) {
      const c=this.c;
      if(opacity<=0) return;
      if(!this.paper) {
        this.paper=surface(this.canvas,this.w,this.h);
        this.draw.paint(this.paper.getContext("2d"),1.025,true);
      }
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
        c.fillStyle=shadows; c.fillRect(-size,0,size*2,h);
        c.drawImage(this.stroke,-this.stroke.width/2,-this.stroke.height/2);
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

    line(t) {
      const {c,angle:a,anchor:[ax,ay],span:d,unit:u}=this;
      const show=1-curve(1.051,1.186,t);
      const x=mix(-this.draw.guard,d*.67,curve(.953,1.039,t));
      c.save();
      c.translate(ax,ay); c.rotate(a);
      // Write from the guard toward the tip, down and to the left. The
      // return stroke above the guard only appears as the page tears.
      c.scale(-1,1);
      c.globalAlpha*=show;
      const back=mix(-this.draw.guard*.933,-.72*d,curve(1.023,1.039,t));
      c.beginPath();
      c.rect(back,-d,d*1.55,d*2); c.clip();
      c.beginPath();
      c.moveTo(-.72*d,-.16*d);
      // Rake the edge of the impression into the point of the blade.
      for (let i=-40;i<=40;i++) {
        const v=abs(i/40);
        c.lineTo(x-(.31*v+.047*abs(sin(i*2.3))*sqrt(v))*d,i*d*.004);
      }
      c.lineTo(-.72*d,.16*d); c.closePath(); c.clip();
      if(t>.987 && t<1.039) {
        c.save(); c.globalAlpha*=curve(.987,1.016,t);
        c.scale(-1,1);
        c.drawImage(this.stroke,-this.stroke.width*.5,-this.stroke.height*.5);
        c.restore();
      }
      c.globalCompositeOperation="lighter";
      const strength=1-curve(.988,1.096,t);
      const thick=u*(1.4+10*strength);
      const streak=c.createLinearGradient(0,-thick*4.5,0,thick*4.5);
      for(const [s,h] of [[0,"#e06d0000"],[.342,"#f794195e"],[.45,"#ffc430fc"],
        [.477,"#ffffe3"],[.525,"#ffffef"],[.55,"#ffcc29ff"],[.658,"#ff74017d"],[1,"#e0820100"]]) {
        streak.addColorStop(s,h);
      }
      c.fillStyle=streak;
      c.fillRect(-d,-4.5*thick,d*2,9*thick);
      c.restore();
      const pulse=curve(.966,1.02,t)*(1-curve(1.026,1.211,t));
      const radius=u*(29+95*pulse);
      this.bloom(ax,ay,radius,pulse,d*.48,pulse*.62);
      flare(c,ax,ay,radius,pulse,a,true);
    }

    droplets(t) {
      const {c,angle:a,anchor:[ax,ay],span:d}=this;
      c.save();
      c.translate(ax,ay); c.rotate(a);
      const ux=cos(a), uy=sin(a);
      for(const v of this.spray) {
        const birth=.977+.079*abs(v.s-.117)*1.59;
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
      const {c,w,h,angle,anchor:[ax,ay],span:d,unit:u,dest}=this;
      const level=curve(1.106,1.51,t);
      const leave=curve(1.41,2.005,t);
      const alpha=1-curve(1.528,2.087,t);
      // The original tangent becomes the upper limb of a sphere. Track the
      // same point even while the camera rolls level and retreats into orbit.
      const target=dest.size*.288;
      const a=angle*(1-level);
      const r=d*mix(11,.84,level)*(target/(.84*d))**leave;
      const x=mix(ax+.048*w*level,dest.x,leave);
      const y=mix(ay+.042*h*level,dest.y-target,leave);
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
      if(t<1.039) this.draw.paint(c,t);
      else {
        this.horizon(t);
        if(t<1.51) this.divide(t);
      }
      this.shock.paint(c,t,this.angle,this.anchor);
      if (t>=.953 && t<1.186) this.line(t);
      if (t>.977 && t<2.061) this.droplets(t);
    }
  }
  globalThis.Passage=Passage;

  if (typeof document==="undefined" || !window.DrawScene || !window.InkShock ||
      !window.WorldRift || !window.Arrival || !window.Path2D) return;
  const screen=document.querySelector(".cut");
  if (!screen?.getContext("2d")) return;

  // A single compact strip contains the complete performance. It becomes
  // usable before a bank of large images could finish decoding. Keep it as
  // the fallback for any exposure still in flight when the visitor clicks.
  const quiet=matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
  const save=navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType||"");
  const images={}, requested=new Set();
  const keys=["openRefined","ready","strikeLong","ink","exitPose","windMax","armGoal","strikeLevel"];
  const constrained=navigator.deviceMemory<=2 || navigator.hardwareConcurrency<=2;
  const closeups=["openRefined","gripA","gripB","ready","strikeLong","ink"];
  const order=[...new Set([...closeups,...keys,...DrawScene.names])];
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
    if(quiet.matches) return;
    if(!requested.has("lite")) return load("lite");
    if(!images.lite && active) return;
    if(DrawScene.needsWorld(document.documentElement.clientWidth,innerHeight) &&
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
  for(const link of document.querySelectorAll('a[href="#work"]:not(.skip)')) {
    link.addEventListener("pointerenter",anticipate,{once:true});
    link.addEventListener("focus",anticipate,{once:true});
  }
  quiet.addEventListener("change",preload);
  window.addEventListener("resize",preload);
  preload();

  const section=document.querySelector("#work");
  const heading=document.querySelector("#selected");
  const art=document.querySelector(".model");
  let scene=null, trigger, frame=0, then=0, moved=false, ended;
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
    cancelAnimationFrame(frame);
    try { land(); } finally {
      scene?.arrival?.finish(natural===true);
      if(natural!==true && scene) window.portfolioSound?.cancelSlash?.();
      scene=null;
      screen.hidden=true;
      screen.width=screen.height=1;
      if(trigger) trigger.inert=false;
      document.body.classList.remove("preparing","cutting","arrived");
      window.projectArt?.reveal();
      done();
    }
  }
  let lastFrame=0;
  function render(now) {
    const t=scene.time(max(0,(now-then)/1000));
    try {
      if(t>=end) return finish(true);
      scene.adjustResolution(t,now-lastFrame);
      lastFrame=now;
      if(t>=1.039) land();
      if(t>=1.612) document.body.classList.add("arrived");
      scene.paint(t);
      frame=requestAnimationFrame(render);
    } catch { finish(); }
  }
  function start(done) {
    if (ended) return;
    ended=done;
    moved=false;
    try {
      anticipate();
      document.body.classList.add("preparing");
      trigger=document.querySelector("#home");
      trigger.inert=true;
      screen.hidden=false;
      const since=performance.now();
      function ready(now) {
        if(ended!==done) return;
        try {
          if(images.lite || keys.every(k=>images[k])) play(images);
          else if(active && now-since<1250) frame=requestAnimationFrame(ready);
          else finish();
        } catch { finish(); }
      }
      ready(since);
    } catch { finish(); }
  }
  function play(cels) {
    try {
      document.body.classList.replace("preparing","cutting");
      const model=window.projectArt?.prepare();
      const w=document.documentElement.clientWidth, h=window.innerHeight;
      const scale=min(devicePixelRatio||1,2,sqrt(1750000/(w*h)));
      const box=art.getBoundingClientRect();
      const y=box.top-section.getBoundingClientRect().top+box.height*.5;
      const dest={
        x:(box.left+box.width*.5)*scale, y:y*scale, size:box.width*scale,
        points:model?.xyz, mat:model?.mat
      };
      if (!dest.size || !model) return finish();
      screen.width=Math.round(w*scale);
      screen.height=Math.round(h*scale);
      scene=new Passage(screen,cels,art,dest);
      scene.paint(scene.time(0));
      window.portfolioSound?.play("slash");
      lastFrame=then=performance.now();
      frame=requestAnimationFrame(render);
    } catch { finish(); }
  }
  document.addEventListener("keydown",event=>{
    if (!ended) return;
    if(event.key==="Escape" || event.key==="Tab" || (event.key==="Enter" && !event.repeat)) {
      event.preventDefault(); finish();
    }
  });
  document.addEventListener("visibilitychange",()=>{ if(document.hidden) finish(); });
  window.addEventListener("resize",finish);
  screen.addEventListener("pointerdown",finish);
  window.swordCut={start,finish};
})();

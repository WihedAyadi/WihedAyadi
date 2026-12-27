/* The armillary is made to the dimensions of Atlas. Its limbs fold into the
   two satellite paths. The outer dial becomes the chart's 430-unit frame. */
(() => {
  "use strict";
  const { PI, sin, cos, asin, acos, sqrt, min, max, atan2 } = Math;
  const TAU=PI*2;
  const ramp=(a,b,t)=>max(0,min(1,(t-a)/(b-a)));
  function ease(a,b,t) {
    const f=ramp(a,b,t);
    return f*f*(3-2*f);
  }

  // Local axes are the hinge, its perpendicular and the face normal. The
  // projection becomes orthographic as the camera pulls back to the chart.
  function band(radius,tilt,angle,lens,width) {
    const s=sin(tilt), c=cos(tilt);
    function project(a,r=radius,h=0) {
      const b=r*sin(a);
      const z=b*s+h*c;
      const q=1/(1-lens*z);
      return [r*cos(a)*q,(b*c-h*s)*q];
    }
    // The projection of a circular rim is an off-centre ellipse. Split it
    // exactly at the hinge to sort all the far faces behind the opaque globe.
    function rim(ctx,front,r,h,reverse) {
      const k=1-lens*h*c, m=lens*r*s, d=k*k-m*m;
      const y=(r*c*m-h*s*k)/d, ry=(r*c*k-h*s*m)/d;
      const a=asin(-m/k);
      const low=front===(s>0);
      const start=low?a:PI-a, end=low?PI-a:TAU+a;
      ctx.ellipse(0,y,r/sqrt(d),ry,0,reverse?end:start,reverse?start:end,reverse);
    }
    return {radius,angle,width,project,rim,tilt};
  }

  function gold(c,light) {
    const g=c.createLinearGradient(-1.85,-.3,1.85,.3);
    g.addColorStop(0,"#81502b");
    g.addColorStop(.12,"#ffdd92");
    g.addColorStop(.17,"#a7652f");
    g.addColorStop(light-.12,"#361605");
    g.addColorStop(light-.023,"#f9ad40");
    g.addColorStop(light,"#fffbd3");
    g.addColorStop(light+.04,"#ffc15c");
    g.addColorStop(light+.12,"#59300d");
    g.addColorStop(.82,"#e8a447");
    g.addColorStop(1,"#321405");
    return g;
  }

  function engraving(c,arc,front,phase,metal,scale) {
    const {project,radius:r,width,tilt}=arc;
    const low=front===(tilt>0);
    const delta=TAU/180;
    const thickness=max(.002,1/scale);
    c.beginPath();
    // Mark every two degrees, then chase a deeper notch every ten.
    for(let i=0;i<180;i++) {
      const a=i*delta+phase;
      if ((sin(a)>=0)!==low) continue;
      c.moveTo(...project(a,r-width*.34));
      c.lineTo(...project(a,r+width*(i%5?.016:.33)));
    }
    c.lineWidth=thickness;
    c.strokeStyle=metal;
    c.stroke();
    if(scale*width>9) {
      c.beginPath();
      for(let i=0;i<180;i++) {
        const a=(i+.5)*delta+phase;
        if ((sin(a)>=0)!==low) continue;
        c.moveTo(...project(a,r-width*.34));
        c.lineTo(...project(a,r-width*.19));
      }
      c.lineWidth=thickness*.7;
      c.strokeStyle="#e6a94e"; c.stroke();
    }
    for(let i=0;i<12;i++) {
      const a=i*TAU/12+phase;
      if ((sin(a)>=0)!==low) continue;
      const L=width*(i%3?.63:1.88);
      // The four main spires have chased shoulders, with two smaller
      // lozenges between them. All are mounted in the plane of the dial.
      if(i%3===0) {
        for(const side of [-1,1]) {
          c.beginPath();
          c.moveTo(...project(a,r+L));
          c.quadraticCurveTo(...project(a+side*.02,r),...project(a+side*.1,r));
          c.quadraticCurveTo(...project(a+side*.02,r),...project(a,r-L*.72));
          c.fillStyle="#291708"; c.fill();
          c.lineWidth=thickness*1.4; c.strokeStyle=metal; c.stroke();
        }
      }
      const points=[
        project(a,r+L*1.45), project(a+.017,r), project(a,r-L),
        project(a-.017,r), project(a,r)
      ];
      c.beginPath();
      for(let j=0;j<4;j++) c.lineTo(...points[j]);
      c.closePath();
      c.fillStyle="#1b0c04"; c.fill();
      c.lineWidth=thickness*1.35; c.strokeStyle=metal; c.stroke();
      c.beginPath(); c.moveTo(...points[0]); c.lineTo(...points[1]);
      c.lineTo(...points[4]); c.lineTo(...points[3]); c.lineTo(...points[2]);
      c.lineTo(...points[4]); c.closePath();
      c.fillStyle=i%3?metal:"#ffda81"; c.fill();
      c.beginPath();
      c.moveTo(...points[0]); c.lineTo(...points[4]); c.lineTo(...points[2]);
      c.lineWidth=thickness*.72; c.strokeStyle="#fff2af"; c.stroke();
    }
  }

  function half(c,arc,front,phase,light,scale,dial) {
    const {radius:r,width:w,angle,rim}=arc;
    const depth=w*.58;
    const rail=max(.0018,.8/scale);
    c.save();
    c.rotate(angle);
    const metal=gold(c,light);
    function strip(a,b,d,e,color) {
      c.beginPath();
      rim(c,front,a,d,false);
      rim(c,front,b,e,true);
      c.closePath();
      c.fillStyle=color; c.fill();
    }
    // The near side shows the outer bevel. Across the hinge we can see
    // through to the inner bevel instead.
    const side=r+w*(front?.5:-.5);
    strip(side,side,0,-depth,"#321704");
    strip(side,side,-depth*.7,-depth,metal);
    strip(r+w*.5,r-w*.5,0,0,metal);
    if(w>rail*3.5) {
      strip(r+w*.33,r-w*.36,0,0,dial?"#211309":"#98561a");
      strip(r+w*.35,r+w*.31,0,0,"#ffdf8f");
      if(dial) strip(r-w*.43,r-w*.45,0,0,"#fbc165");
    }
    if(!dial) strip(r+w*.53,r+w*.36,0,0,"#ffe4a0");
    if(dial && w>rail*4) engraving(c,arc,front,phase,metal,scale);
    c.restore();
  }

  function spark(c,x,y,r,opacity) {
    c.save();
    c.translate(x,y);
    c.scale(r,r);
    c.globalAlpha*=opacity;
    c.globalCompositeOperation="lighter";
    const glow=c.createRadialGradient(0,0,0,0,0,4);
    glow.addColorStop(0,"#ffdf8f");
    glow.addColorStop(.085,"#ffb32dcf");
    glow.addColorStop(.29,"#fe830575");
    glow.addColorStop(1,"#b64c0000");
    c.fillStyle=glow; c.fillRect(-4,-4,8,8);
    c.scale(2.25,.11); c.fillRect(-4,-4,8,8);
    c.scale(1/2.25,1/.11);
    c.beginPath();
    for(let k=0;k<4;k++) {
      c.moveTo(0,0);
      c.lineTo(0,-(k%2 ? 1.38 : 1));
      c.quadraticCurveTo(.036,-.04,1,0);
      c.closePath(); c.rotate(PI*.5);
    }
    c.fillStyle="#ffffec"; c.fill();
    c.restore();
  }

  function armillary(c,t,x,y,r) {
    const face=ease(1.51,1.912,t), orbit=ease(1.54,1.983,t);
    const lens=.184*(1-face);
    const g=1-ease(1.66,1.963,t);
    const dial=band(430/288,-1.47*(1-face),-.71*(1-face),lens,.065*g+.006);
    const large=band(407/288,.54+orbit*(acos(105/407)-.54),.71-1.24*orbit,lens,.03*g+.004);
    const small=band(381/288,1.48+orbit*(acos(105/381)-1.48),-.88+.47*orbit,lens,.011*g+.004);
    const weight=ease(1.508,1.646,t)*(1-ease(1.797,2.032,t));
    const phase=-.24*(1-face);
    if(!c || !weight) return {dial,phase};
    const light=.395+.211*face;
    c.save();
    c.translate(x,y); c.scale(r,r);
    for(const front of [false,true]) {
      c.save();
      if(!front) {
        c.beginPath();
        c.rect(-3,-3,6,6);
        c.moveTo(1,0);
        c.arc(0,0,1,0,TAU,true);
        c.clip("evenodd");
        c.globalAlpha=.74*weight;
        half(c,dial,false,phase,light,r,true);
      }
      c.globalAlpha=weight*ease(1.545,1.71,t)*(front?.91:.58);
      if(front) half(c,small,true,phase,1-light,r,false);
      half(c,large,front,phase,light,r,false);
      if(!front) half(c,small,false,phase,1-light,r,false);
      if(front) {
        c.globalAlpha=weight;
        half(c,dial,true,phase,light,r,true);
      }
      c.restore();
    }
    c.restore();
    return {dial,phase};
  }

  // Leave the moving dial on its tangent. The final part of the trajectory
  // writes the actual hairline above the open project, even in the one-column
  // layout where the illustration sits underneath the project title.
  function illuminate(c,t,x,y,r,{dial,phase},rule,unit,fit) {
    if(!rule || t<1.677 || t>=2.115) return;
    const {width,phone}=rule;
    const right=rule.x+width, top=rule.y;
    const start=-PI/2+phase;
    const end=phone?-.95:min(-2.13,max(-3.03,atan2(min(-1,top-y),right-x)));
    const depart=phone?1.812:1.85;
    const ca=cos(dial.angle), sa=sin(dial.angle);
    function path(time) {
      if(time>=1.94) {
        const f=ramp(1.94,2.105,time);
        return [right-width*f*(1.64-.64*f),top];
      }
      const sweep=ease(1.716,phone?1.829:1.881,time);
      const [u,v]=dial.project(start+(end-start)*sweep);
      const ox=x+r*(u*ca-v*sa), oy=y+r*(u*sa+v*ca);
      if(time<=depart) return [ox,oy];
      const q=ramp(depart,1.94,time), p=1-q;
      const dx=phone?.048*width:.128*width;
      return [
        p*p*(ox*(1+2*q)+(phone?3*q*(right+dx-ox):0)) + q*q*(right*(1+2*p)+3*p*dx),
        oy*p*p*(1+2*q)+top*q*q*(1+2*p)
      ];
    }
    const [hx,hy]=path(t), [tx,ty]=path(t-.105);
    const radius=unit*(21-10*ease(1.868,2.06,t));
    const bright=ease(1.677,1.75,t)*(1-ease(2.035,2.115,t));
    const points=[];
    for(let i=1;i<=24;i++) points.push(path(t-.105*(1-i/24)));
    if(fit) {
      // Include both axes of the glow, the rule and all possible joins
      // of the 15-unit stroke (the canvas miter limit is 10).
      let left=tx, top=ty, rightEdge=tx, bottom=ty;
      for(const [x,y] of points) {
        left=min(left,x); rightEdge=max(rightEdge,x);
        top=min(top,y); bottom=max(bottom,y);
      }
      if(t>1.94) rightEdge=max(rightEdge,right);
      const pad=75*unit;
      fit(min(left-pad,hx-radius*9),min(top-pad,hy-radius*4),
          max(rightEdge+pad,hx+radius*9),max(bottom+pad,hy+radius*4));
    }
    c.save();
    c.globalCompositeOperation="lighter";
    c.globalAlpha=bright;
    c.beginPath();
    c.moveTo(tx,ty);
    for(const p of points) c.lineTo(...p);
    const g=c.createLinearGradient(tx,ty,hx,hy);
    g.addColorStop(0,"#ffa63200");
    g.addColorStop(.55,"#ff9c21ac");
    g.addColorStop(1,"#fff3be");
    c.strokeStyle=g;
    for(const width of [15,6,1.45]) {
      c.lineWidth=unit*width;
      c.globalAlpha=bright*(width===15?.067:width===6?.17:1);
      c.stroke();
    }
    if(t>1.94) {
      c.globalAlpha=bright*.76; c.strokeStyle="#f0c66f";
      c.lineWidth=unit;
      c.beginPath(); c.moveTo(hx,hy); c.lineTo(right,top); c.stroke();
    }
    c.restore();
    spark(c,hx,hy,radius,bright);
  }

  let tail=null;
  class Arrival {
    constructor(scene) {
      tail?.();
      this.c=scene.c;
      this.width=scene.w;
      this.unit=scene.unit;
      this.animations=[];
      this.tail=0;
      this.ready=false;
    }

    // Read layout once, after scroll has landed. All subsequent movement is
    // composited on the existing HTML. No clones, text splitting or reflow.
    reveal(t) {
      const open=document.querySelector(".projects details[open]");
      if(!open) return;
      const box=open.getBoundingClientRect();
      const scale=this.width/(document.body.clientWidth || document.documentElement.clientWidth);
      if(box.width) this.rule={
        x:box.left*scale, y:(box.top+.5)*scale, width:box.width*scale,
        phone:!!open.querySelector(".gallery")
      };
      if(!open.animate) return;
      this.motion=matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
      if(this.motion.matches) return;
      const at=globalThis.Passage?.arrivalTime || (time=>time);
      const now=at(t);
      const animate=(el,keys,start,duration)=>{
        if(!el || t>=start+duration) return;
        const begin=at(start), end=at(start+duration);
        this.tail=max(this.tail,end-(globalThis.Passage?.duration ?? 2.12));
        const timing={
          delay:1000*(begin-now), duration:1000*(end-begin), fill:"backwards",
          easing:"cubic-bezier(.24,.68,.19,1)"
        };
        this.animations.push(el.animate(keys,timing));
      };
      const lift=(el,start,px,duration=.428)=>{
        animate(el,{opacity:[0,1],transform:["translateY("+px+"px)","translateY(0)"]},start,duration);
      };
      animate(document.querySelector("#selected"),{
        opacity:[0,1], color:["#ffc867","#fff8ea"],
        transform:["translateY(.34em)","translateY(0)"]
      },1.771,.501);
      animate(open,{borderTopColor:["transparent","#e9be75ac"]},2.04,.099);
      lift(open.querySelector("summary"),1.872,17);
      lift(open.querySelector(".project-content p"),1.938,13);
      lift(open.querySelector(".project-content ul"),1.974,11);
      lift(open.querySelector(".case-links, .repo"),2.004,10);
      document.querySelectorAll(".projects details:not([open])").forEach((item,i)=>{
        lift(item,2.035+i*.045,14);
      });
      lift(document.querySelector("#model-help"),2.024,9);
      lift(document.querySelector(".mast-inner"),1.848,-8);
      for(const el of document.querySelectorAll(".motion button,.player button")) {
        lift(el,1.988,7);
      }
    }

    draw(t,x,y,r,traceOnly=false) {
      if(t<1.508 || t>=2.115) return;
      if(!this.ready && typeof document!=="undefined") {
        this.ready=true;
        this.reveal(t);
      }
      // Film already includes the metalwork. Reuse its projection to
      // trace a path to the actual open project in the visitor's layout.
      if(traceOnly && t<1.677) return;
      const frame=armillary(traceOnly ? null : this.c,t,x,y,r);
      illuminate(this.c,t,x,y,r,frame,this.rule,this.unit,this.fit);
    }

    finish(natural) {
      if(!this.animations.length) return;
      const cancel=()=>this.animations.splice(0).forEach(animation=>animation.cancel());
      if(!natural || this.motion.matches) return cancel();
      // Once the canvas has gone the gallery is live immediately. Even the
      // last few hundred milliseconds of lettering yield to the first input.
      const events=["pointerdown","wheel","keydown","resize","visibilitychange","pagehide"];
      const stop=()=>{
        clearTimeout(timer);
        events.forEach(type=>window.removeEventListener(type,stop,true));
        this.motion.removeEventListener("change",stop);
        cancel();
        tail=null;
      };
      const timer=setTimeout(stop,1000*this.tail+60);
      events.forEach(type=>window.addEventListener(type,stop,{capture:true,passive:true}));
      this.motion.addEventListener("change",stop);
      tail=stop;
    }
  }
  globalThis.Arrival=Arrival;
})();

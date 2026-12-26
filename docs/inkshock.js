/* Pigment thrown clear of the cut. Positions in the paper's own coordinate
   system, with 1600 units along the screen diagonal and y away from the edge. */
(() => {
  "use strict";
  const {min,max,sin,cos,PI} = Math;
  const clamp = x => min(1,max(0,x));
  const ramp = (a,b,x) => clamp((x-a)/(b-a));
  const ease = (a,b,x) => {const u=ramp(a,b,x);return u*u*(3-2*u)};
  const push = x => 1-(1-x)**3;
  const ink = "#090707", dark = "#120e0d", chalk = "#fff6df", gilt = "#ffca60";

  function paper(w,h,canvas) {
    if(typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w,h);
    if(typeof document !== "undefined") {
      const a=document.createElement("canvas");
      a.width=w; a.height=h;
      return a;
    }
    return new canvas.constructor(w,h);
  }

  // All the fibres of a loaded brush follow one spine, but separate at
  // the end as the pressure lifts. The third ordinate is half the width.
  function stroke(c,random,path,strength=1) {
    const [x0,y0,w0,x1,y1,w1,x2,y2,w2,x3,y3,w3]=path;
    const phase=random()*9, phase2=random()*7;
    const bristle=(a,b,lift,drift,size,alpha,tint,n=11,rough=.15)=>{
      const backward=[];
      c.globalAlpha=alpha; c.fillStyle=tint;
      c.beginPath();
      for(let i=0;i<=n;i++) {
        const t=i/n, q=a+(b-a)*t, u=1-q, v=3*q*u;
        const x=x0*u*u*u+v*(u*x1+q*x2)+x3*q*q*q;
        const y=y0*u*u*u+v*(u*y1+q*y2)+y3*q*q*q;
        const w=(w0*u*u*u+v*(u*w1+q*w2)+w3*q*q*q)*
          (1+.095*sin(23*q+phase)+.038*sin(52*q+phase2));
        const p=y+w*(lift+drift*t+.025*sin(39*q+phase2))+(random()-.5)*rough*3;
        const r=size*w*(1+rough*(random()-.58))*Math.pow(sin(PI*t),size>.55 ? .25 : .65);
        c.lineTo(x,p+r);
        backward.push(x,p-r);
      }
      for(let i=backward.length-2;i>=0;i-=2) c.lineTo(backward[i],backward[i+1]);
      c.fill();
    };
    bristle(0,1,0,0,1.19,.34,"#34241b",68,.35);
    bristle(0,1,0,0,.96,1,ink,76,.21);
    const n=Math.ceil(44*strength);
    for(let i=0;i<n;i++) {
      const sign=i%2?-1:1, q=random();
      const a=.02+random()**1.6*.62;
      bristle(a,min(1,a+.065+random()**2),sign*(.57+q*.74),sign*(random()-.27)*.53,
        (.013+.178*random()**2)*(1.22-q*.71),.35+.65*random(),i%6?ink:dark,14,.42);
    }
    // Broken white of the paper shows through the loaded stroke.
    c.globalCompositeOperation="destination-out";
    for(let i=0;i<n*.78;i++) {
      const a=random()*.93, q=random()**.55, sign=i%2?1:-1;
      bristle(a,min(1,a+.028+random()**3*.53),q*sign,sign*(random()-.4)*.52,
        .006+random()**3*.073,.36+.64*random(),ink,8,.28);
    }
    c.globalCompositeOperation="source-over";
    for(let i=0;i<n*.25;i++) {
      const a=random()*.82;
      bristle(a,min(1,a+.04+random()**2*.55),random()*2-1,(random()-.42)*.5,
        .006+.03*random()**2,.37+.63*random(),i%4? "#b57b39" : chalk,10,.16);
    }
    // Dense pigment at the edge breaks into irregular spits and pinholes.
    for(let i=0;i<120*strength;i++){
      const q=.12+.84*random(),u=1-q,v=3*q*u;
      const x=x0*u*u*u+v*(u*x1+q*x2)+x3*q*q*q;
      const w=w0*u*u*u+v*(u*w1+q*w2)+w3*q*q*q;
      const y=y0*u*u*u+v*(u*y1+q*y2)+y3*q*q*q;
      const k=(i%2?1:-1)*(.78+random()**2*1.36);
      const r=.36+random()**4*min(5,w*.21);
      const tilt=Math.atan2((y1-y0)*u*u+(y2-y1)*2*u*q+(y3-y2)*q*q,
        (x1-x0)*u*u+(x2-x1)*2*u*q+(x3-x2)*q*q);
      c.globalAlpha=.34+random()*.66;
      c.fillStyle=i%23===0?gilt:ink;
      c.beginPath();
      c.ellipse(x,y+w*k,r*(1+random()**2*4),r,tilt+k*.14,0,2*PI);
      c.fill();
    }
    c.globalAlpha=1;
  }

  // Two crescents leave the cut at different speeds. Their hairlines
  // swell where the imaginary nib presses into the ink.
  function crescent(c,r,a,b,width,tint) {
    const step=(b-a)/30;
    c.fillStyle=tint;
    c.beginPath();
    c.arc(0,0,r,a,b);
    for(let i=30;i>=0;i--){
      const h=a+i*step;
      const s=r+width*sin(i*PI/30)*(1.24-i/60);
      c.lineTo(cos(h)*s,sin(h)*s);
    }
    c.fill();
  }

  function wave(c,t,opacity) {
    if(t<1.006 || t>1.192) return;
    const roll=push(ramp(1.008,1.249,t));
    const r=26+roll*534;
    const peak=ease(1.009,1.034,t)*(1-ease(1.054,1.192,t));
    const a=roll*.59;
    c.globalAlpha=opacity*peak;
    crescent(c,r,.035,.76+a,9.2,ink);
    crescent(c,r-1,.006,.48+a,4, chalk);
    crescent(c,r*1.037,.19,.8+a,1.8,ink);
    crescent(c,r,1.02+a,2.76+.31*a,1.7,ink);
    crescent(c,r,2.32+a,3.13,7.4,ink);
    crescent(c,r,2.47+a,3.14,2.5,gilt);
    crescent(c,r*.966,2.43,3.12,1.4,chalk);
    crescent(c,r*.82,.009,.58,2.6,gilt);
    crescent(c,r*.82,.38,.71+a,1.4,ink);
  }

  // A few hand-placed jets carry smaller droplets in their wake.
  // Each jet specifies direction, reach, initial tail length, width and foil.
  function flight(random) {
    const flights=[];
    for(const [angle,r,length,size,metal] of [
      [.12,870,315,3,1],[.155,522,214,8,1],[.298,678,430,11,1],
      [.58,780,334,6],[.89,465,172,8],[1.12,614,218,4],
      [1.48,328,165,4,1],[1.565,635,314,7],[1.82,382,99,5],
      [2.41,634,230,6],[2.57,405,172,14],[2.76,696,269,8,1],
      [2.83,758,126,7],[3.07,903,450,6,1]
    ]){
      const heading=angle+(random()-.5)*.15;
      const lift=random()*.023;
      const count=2+Math.floor(4*random());
      for(let i=0;i<count;i++) {
        const pin=i===0, z=pin?1:.24+random();
        const theta=pin?heading:heading+(random()-.5)*.136;
        flights.push({theta,r:r*z*(.83+.35*random()),length:length*(pin?1:random()**3*.53+.04),
          size:size*(pin?1:random()**2*.57+.12), bend:(random()-.5)*.065,
          birth:1.004+lift+random()*.016, pin, metal,
          lifetime:.122+.158*random(), spin:(random()-.54)*.32});
      }
    }
    return flights;
  }

  function sparks(c,t,plumes,opacity) {
    for(const p of plumes) {
      const q=ramp(p.birth,p.birth+p.lifetime,t);
      if(!q || q===1) continue;
      const u=push(q);
      const d=p.r*(u*.73+q*.33);
      const a=max(.018,min(3.118,p.theta+p.spin*q));
      const base=max(2,d-p.length*(1-u)**.73);
      const w=p.size*(1-.89*q*q)*(p.metal ? .92 : 1.09);
      const ca=cos(a),sa=sin(a);
      const x=d*ca,y=d*sa;
      const sx=base*cos(a-p.bend),sy=base*sin(a-p.bend);
      const dx=x-sx,dy=y-sy;
      const m=w*sa,n=w*ca;
      const curve=p.bend*2.73;
      c.globalAlpha=opacity*ease(0,.14,q)*(1-ease(.48,1,q));
      c.fillStyle=p.metal ? (p.pin ? chalk : gilt) : ink;
      c.beginPath();
      c.moveTo(sx,sy);
      c.quadraticCurveTo(x-dx*.37-m*.3+curve*dy,y-dy*.37+n*.3-curve*dx,x-m,y+n);
      if(p.metal || (p.pin && p.length>160)) {
        c.lineTo(x+n*1.65,y+m*1.65);
        c.lineTo(x+m*.56-dx*.12,y-n*.56-dy*.12);
      } else {
        c.bezierCurveTo(x-m+n*2.2,y+n+m*2.2,x+m+n,y-n+m,x+m*.75,y-n*.75);
      }
      c.quadraticCurveTo(x-dx*.49+m*.31+curve*dy,y-dy*.49-n*.31-curve*dx,sx,sy);
      c.fill();
      if(p.pin && (p.metal || p.size>6)) {
        c.fillStyle=p.metal?gilt:chalk;
        c.beginPath();
        c.moveTo(x-dx*.68+curve*dy*.46, y-dy*.68-curve*dx*.46);
        c.lineTo(x-m*.8,y+n*.8);
        c.lineTo(x-dx*.16-m*.39,y-dy*.16+n*.39);
        c.fill();
      }
    }
  }

  function stamp(c,image,x,y,opacity,dx) {
    if(opacity<=.002 || y<=.002) return;
    const {source,left,width,height}=image;
    c.globalAlpha=opacity;
    c.drawImage(source,dx+left*x,1.8,width*x,height*y);
  }

  // Keep just the most recent set of impressions for replays. None of
  // these textures contains a frame of the film or a reference to it.
  let last;
  class InkShock {
    constructor(width,height,dpr=1) {
      this.unit=Math.hypot(width,height)*dpr/1600;
      this.scale=min(1.26,max(.8,this.unit));
      if(last?.scale===this.scale) this.material=last;
      else if(typeof OffscreenCanvas!=="undefined" || typeof document!=="undefined")
        this.prepare();
    }
    prepare(canvas) {
      const {scale}=this;
      let seed=409;
      const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      const print=(left,width,height,...tracks)=>{
        const source=paper(Math.ceil(width*scale),Math.ceil(height*scale),canvas);
        const c=source.getContext("2d");
        c.scale(scale,scale);c.translate(-left,0);
        for(const [path,strength] of tracks) stroke(c,random,path,strength);
        return {source:source.transferToImageBitmap?.() || source,left,width,height};
      };
      const glow=paper(192,192,canvas);
      const brush=glow.getContext("2d");
      const light=brush.createRadialGradient(96,96,2,96,96,96);
      light.addColorStop(0,"#fffff5");
      light.addColorStop(.43,"#fff6dfc9");
      light.addColorStop(1,"#fff0cb00");
      brush.fillStyle=light;
      brush.fillRect(0,0,192,192);
      const banks=[-1,1].map(side=>{
        const rise=side<0?1:.78;
        const wing=print(-241,991,side<0?424:333,
          [[-143,5,0,193,60,69,474,50,6,741,167,0],.67],
          [[89,48,0,320,86,32,530,134,14,655,side<0?160:258,0],.58],
          [[-232,4,0,245,33,126,side<0?311:424,158*rise,19,side<0?621:484,417*rise,0],1.48]);
        const crest=print(-645,715,side<0?278:222,
          [[63,4,0,-231,23,55,-419,29,8,-639,81,0],.74],
          [[7,15,0,-81,47,52,-294,side<0?77:163,16,side<0?-401:-584,269*rise,0],.93]);
        return {side,wing,crest,plumes:flight(random)};
      });
      this.material=last={scale,banks,glow:glow.transferToImageBitmap?.() || glow};
    }

    paint(c,t,angle,anchor) {
      if(t<.94 || t>=1.33) return;
      if(!this.material) this.prepare(c.canvas);
      const charge=ease(.964,1.035,t);
      const lift=push(ramp(.988,1.084,t));
      const drive=push(ramp(1.013,1.107,t));
      const open=ease(1.061,1.477,t), age=ramp(1.039,1.355,t);
      c.save();
      c.translate(anchor[0],anchor[1]);
      c.scale(this.unit,this.unit);
      const alpha=c.globalAlpha;
      const flash=ease(1.011,1.036,t)*(1-ease(1.045,1.103,t));
      if(flash>0) {
        c.globalAlpha=alpha*flash*.89;
        c.drawImage(this.material.glow,-830,-830,1660,1660);
      }
      c.rotate(angle);
      // Match Passage.divide exactly until the wet edges leave the shot.
      for(const {side,wing,crest,plumes} of this.material.banks) {
        const k=ramp(side===1?1.037:1.076,1.506,t);
        const gap=1600*(.019*push(clamp(k*5))+.68*k**1.91);
        c.save();
        c.translate(side*open*324.8,side*gap);
        c.rotate(-side*.138*open);
        c.scale(-side,side);
        stamp(c,crest,.61+charge*.38+age*.62,.38*charge+.62*lift+.75*age,
          alpha*charge*(1-ease(1.121,1.272,t)),-age*age*651);
        stamp(c,wing,.22+lift*.55+.21*drive+age*.85,.11*charge+.89*drive+age*.31,
          alpha*charge*(1-ease(1.143,1.29,t)),age*age*860);
        wave(c,t,alpha);
        sparks(c,t,plumes,alpha);
        c.restore();
      }
      c.restore();
    }
  }

  globalThis.InkShock=InkShock;
  if(typeof module!=="undefined" && module.exports) module.exports=InkShock;
})();

/* An eclipse seen through the blade cut. Coordinates are measured from the
   moving tangent of the globe, with the screen diagonal held at 1650 units. */
((root, create) => {
  const WorldRift = create();
  if (typeof module === "object" && module.exports) module.exports = WorldRift;
  root.WorldRift = WorldRift;
})(globalThis, () => {
  "use strict";
  const { abs, min, max, floor, PI, cos, sin, sqrt, hypot, atan2 } = Math;
  const TAU = 2 * PI;
  const clamp = t => min(1, max(0, t));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const curve = (a, b, t) => ease(clamp((t - a) / (b - a)));
  const envelope = (a, b, c, d, t) => curve(a,b,t) * (1 - curve(c,d,t));
  function source(seed) {
    return () => (seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296;
  }

  function surface(parent, w, h) {
    const canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w,h) :
      typeof document !== "undefined" ? document.createElement("canvas") : new parent.constructor(w,h);
    canvas.width=w;
    canvas.height=h;
    return canvas.getContext("2d");
  }

  function sparkle(c, x, y, sprite, size, alpha) {
    c.globalAlpha=clamp(alpha);
    c.drawImage(sprite, x-size, y-size, size*2, size*2);
  }

  // Sample one tile of turbulent dust. The two wisps in the sky and the
  // reflected clouds below have different velocities and share this palette.
  let materials;
  function makeMaterials(parent) {
    const rnd=source(791);
    const lattice=Float32Array.from({length:4096}, () => rnd()-.5);
    function noise(x,y) {
      const i=floor(x), j=floor(y);
      const u=i&63, v=(i+1)&63, a=(j&63)*64, b=((j+1)&63)*64;
      const f=ease(x-i);
      return mix(mix(lattice[u+a],lattice[v+a],f),mix(lattice[u+b],lattice[v+b],f),ease(y-j));
    }
    const w=344, h=112, gas=surface(parent,w,h);
    const fog=gas.createImageData(w,h);
    const px=fog.data;
    for(let j=0,k=0;j<h;j++) {
      for(let i=0;i<w;i++,k+=4) {
        const x=i/48, y=j/28;
        const warp=noise(x*1.3,y*.9)+noise(x*5,y*4)*.37+noise(x*21,y*16)*.09;
        const l=y-2-.65*warp+.26*noise(x,2);
        const f=noise(x+warp*1.2,l*3)+.63*noise(x*4,l*7+warp)+.35*noise(x*12,l*14)+.21*noise(x*56,l*26);
        const streak=1/(1+26*(l+.34*warp)**2);
        const edge=clamp((1-abs(2*i/w-1))*7)*clamp((1-abs(2*j/h-1))*3);
        const m=clamp((.41+f*.79+.15*streak)*(.74+rnd()*.37));
        const brightness=m*m*(.86+.48*streak)*edge/(1+1.8*l*l);
        px[k]=235;
        px[k+1]=151+71*m;
        px[k+2]=88+96*m;
        px[k+3]=brightness*252;
      }
    }
    gas.putImageData(fog,0,0);
    gas.fillStyle="#fff2bd";
    for(let i=0;i<1900;i++) {
      const d=.12+.8*rnd()**5;
      gas.globalAlpha=.11+rnd()*.84;
      gas.fillRect(rnd()*w,h*(.5+(rnd()-.5)*rnd()*.76),d,d);
    }

    const star=surface(parent,144,144);
    star.translate(72,72);
    const glare=star.createRadialGradient(0,0,0,0,0,72);
    glare.addColorStop(0,"#ffffee");
    glare.addColorStop(.068,"#ffe7a5");
    glare.addColorStop(.21,"#ffa01fa0");
    glare.addColorStop(.52,"#ef761c26");
    glare.addColorStop(1,"#ea620700");
    star.fillStyle=glare;
    star.fillRect(-72,-72,144,144);
    star.fillStyle="#ffffe0";
    star.beginPath();
    for(let j=0;j<4;j++) {
      const z=j%2?66:47;
      star.moveTo(-4,0);
      star.quadraticCurveTo(-1,0,0,-z);
      star.quadraticCurveTo(1,0,4,0);
      star.rotate(PI*.5);
    }
    star.fill();

    // The moon's normal map is lit by the rising sun. Keep the dark part
    // opaque, so it actually occludes the pinpoints behind it.
    const moon=surface(parent,144,144);
    const rock=moon.createImageData(144,144);
    for(let j=0,k=0;j<144;j++) {
      for(let i=0;i<144;i++,k+=4) {
        const x=(i-72)/54,y=(j-72)/54,r=x*x+y*y;
        if (r>1.7) continue;
        const z=sqrt(max(0,1-r));
        const relief=noise(9*x,9*y)+noise(23*x,23*y)*.57+.43*(rnd()-.5);
        const sun=max(0,.7*x-.76*z+.1*relief);
        const rim=(.07+.93*max(0,x)) / (1+16500*(1-r)**2);
        const m=(.42+sun*.98+relief*.56)*(sun*1.2+.06*(1-z));
        const glow=max(0,x)*(1+relief*.4)/(1+200*(1-r)**2);
        rock.data[k]=9+m*300+rim*290+glow*92;
        rock.data[k+1]=7+m*182+rim*244+glow*48;
        rock.data[k+2]=6+m*91+rim*155+glow*22;
        rock.data[k+3]=r<1?255:255*clamp(1-(r-1)*2.2);
      }
    }
    moon.putImageData(rock,0,0);
    const dawn=surface(parent,384,192);
    dawn.translate(192,192);
    const shafts=dawn.createRadialGradient(0,0,0,0,0,190);
    shafts.addColorStop(0,"#fffde2");
    shafts.addColorStop(.21,"#ffeb9f79");
    shafts.addColorStop(.53,"#ffba5d22");
    shafts.addColorStop(1,"#f5981800");
    dawn.fillStyle=shafts;
    for(let i=0;i<144;i++) {
      const a=(rnd()-.5)*PI*.95;
      const x=sin(a)*198,y=-cos(a)*198;
      const w=.002+.062*rnd()**3;
      dawn.globalAlpha=.13+.64*rnd();
      dawn.beginPath();
      dawn.moveTo(0,0); dawn.lineTo(x,y); dawn.lineTo(x+y*w,y-x*w);
      dawn.fill();
    }
    // Seen at a grazing angle, the pinpricks gathered around the route
    // terminals form irregular bands of reflected light on the ground.
    const cities=surface(parent,320,4*176);
    cities.fillStyle="#ffd683";
    for(let variant=0;variant<4;variant++) {
      const towns=[[160,88]];
      for(let i=0;i<48;i++) {
        const [u,v]=towns[floor(rnd()*towns.length)];
        const angle=rnd()*TAU;
        const cx=max(31,min(289,u+cos(angle)*rnd()*103));
        const cy=max(31,min(144,v+sin(angle)*rnd()*59));
        towns.push([cx,cy]);
        const d=13+rnd()*19;
        cities.globalAlpha=.34;
        cities.drawImage(star.canvas,cx-d,cy-d+variant*176,2*d,2*d);
        cities.globalAlpha=.91;
        for(let j=0;j<24;j++) {
          const offset=(rnd()-.5)*d*1.67, w=.38+1.61*rnd()**3;
          cities.fillRect(cx+offset,cy+(rnd()-.5)*d*1.6+variant*176,w,w);
        }
      }
    }
    return {gas:gas.canvas,star:star.canvas,moon:moon.canvas,dawn:dawn.canvas,cities:cities.canvas};
  }

  // Share the small procedural textures across visits. A click before
  // the first browser idle slot still gets a complete, synchronous scene.
  if (typeof requestIdleCallback==="function" && typeof document!=="undefined") {
    requestIdleCallback(() => {
      if(!materials && !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
        materials=makeMaterials();
      }
    });
  }

  // Start and end along the seam, arc height, endpoint depths, cue times.
  const routes=[
    [-867,126,249,110,153,1.19,1.55],
    [5,743,231,18,234,1.212,1.534],
    [-729,-136,129,304,119,1.253,1.551],
    [474,-287,202,114,388,1.25,1.57]
  ];

  class WorldRift {
    constructor(canvas) {
      this.unit=hypot(canvas.width,canvas.height)/1650;
      this.width=canvas.width;
      this.height=canvas.height;
      this.narrow=clamp((1.09-canvas.width/canvas.height)*1.6);
      const rnd=source(23819);
      this.stars=Array.from({length:810}, () => ({
        x:rnd()*2450-1420,y:-rnd()*962+85,z:rnd(),br:rnd()**3
      }));
      this.mats=materials || (materials=makeMaterials(canvas));
    }

    background(c,t,x,y,r,a) {
      const alpha=envelope(1.073,1.275,1.508,1.66,t);
      if (alpha<.002) return;
      const {unit,mats:{gas,dawn}}=this;
      const R=r/unit;
      const orbit=curve(1.11,1.73,t);
      c.save();
      c.translate(x,y);
      c.rotate(a);
      c.scale(unit,unit);
      c.save();
      c.beginPath();
      c.rect(-1200,-1200,2400,2400);
      c.arc(0,R,R,0,TAU,true);
      c.clip("evenodd");
      c.globalCompositeOperation="lighter";
      c.save();
      c.rotate(-.52+.08*orbit);
      c.globalAlpha=alpha*.71;
      c.drawImage(gas,-246+155*orbit,-259-91*orbit,989,442);
      c.restore();
      c.save();
      c.rotate(.042-.12*orbit);
      c.globalAlpha=alpha*.46;
      c.drawImage(gas,-1234+244*orbit,-300+82*orbit,1080,412);
      c.restore();
      // Light through the low atmosphere. Vary the width of adjacent shafts
      // so the luminous fan reads as a single moving volume.
      c.globalCompositeOperation="lighter";
      c.globalAlpha=alpha*(1-orbit*.72)*.83;
      c.rotate(.13*(orbit-.5));
      c.drawImage(dawn,-515,-515,1030,515);
      c.restore();

      c.save();
      c.beginPath(); c.arc(0,R,R,0,TAU); c.clip();
      c.globalCompositeOperation="lighter";
      c.globalAlpha=alpha*.39;
      const s=1-.27*orbit;
      c.drawImage(gas,-1410*s+118*orbit,-40,2070*s,249*s);
      c.restore();
      c.restore();
    }

    starfield(c,t,x,y,r,a) {
      const alpha=envelope(1.073,1.275,1.508,1.66,t);
      if (alpha<.002) return;
      const {unit,narrow:p,mats:{star,moon}}=this;
      const R=r/unit;
      const orbit=curve(1.11,1.73,t);
      const rise=curve(1.147,1.54,t);
      c.save();
      c.translate(x,y);
      c.rotate(a);
      c.scale(unit,unit);
      c.beginPath();
      c.rect(-1200,-1200,2400,2400);
      c.arc(0,R,R,0,TAU,true);
      c.clip("evenodd");
      c.globalCompositeOperation="lighter";
      c.fillStyle="#ffe9bf";
      const ca=cos(a)*unit, sa=sin(a)*unit;
      for(const s of this.stars) {
        const scale=1/(.86+.51*s.z+.68*orbit*s.z*s.z);
        const u=s.x*scale,v=s.y*scale;
        const sx=x+ca*u-sa*v, sy=y+sa*u+ca*v;
        if(sx < -30 || sx>this.width+30 || sy < -30 || sy>this.height+30) continue;
        const size=(.73+s.br*1.79)*scale;
        const level=alpha*(.25+.75*s.br)*(.82+.18*cos(s.x+11*orbit));
        if(s.br>.934) sparkle(c,u,v,star,9+19*s.z,level);
        c.globalAlpha=level;
        c.fillRect(u,v,size,size);
      }

      const mx=mix(-442,-224,p)+46*orbit;
      const my=37-rise*(301+127*p);
      const size=(98-12*p)*(1-.24*orbit);
      const theta=atan2(-my,-mx);
      c.globalCompositeOperation="source-over";
      c.save();
      c.translate(mx,my); c.rotate(theta);
      c.globalAlpha=alpha;
      c.drawImage(moon,-size,-size,size*2,size*2);
      c.drawImage(moon,size*.87,size*.81,size*.34,size*.34);
      c.globalCompositeOperation="lighter";
      sparkle(c,.736*size,-.145*size,star,27,alpha*.71);
      c.restore();

      c.restore();
    }

    foreground(c,t,x,y,r,a) {
      const alpha=envelope(1.17,1.36,1.492,1.595,t);
      if(alpha<.002) return;
      const {unit,mats:{star,cities},narrow}=this;
      const R=r/unit, pull=curve(1.194,1.75,t);
      const span=(1-.3*pull)*(1-.39*narrow);
      c.save();
      c.translate(x,y);
      c.rotate(a);
      c.scale(unit,unit);
      c.globalCompositeOperation="lighter";
      // Convert a point on the projected surface to its unit normal. The
      // interpolation follows the great circle between each pair of towns.
      const surfacePoint=(x,depth) => {
        const phi=(x-70*pull)*span/R;
        const k=clamp(1-depth*(1-.36*pull)/R);
        return [k*sin(phi),k*cos(phi),sqrt(1-k*k)];
      };
      for(const [route,[from,to,lift,z0,z1,start,end]] of routes.entries()) {
        const q=clamp((t-start)/(end-start));
        if(q<=0) continue;
        const reach=1-(1-q)**2;
        const A=surfacePoint(from,z0), B=surfacePoint(to,z1);
        const shape=u => {
          const x=mix(A[0],B[0],u), y=mix(A[1],B[1],u), z=mix(A[2],B[2],u);
          const scale=(R+sin(u*PI)*lift*(1-.29*pull))/sqrt(x*x+y*y+z*z);
          return [scale*x,R-scale*y];
        };
        const [ax,ay]=shape(0), [bx,by]=shape(reach);
        // Each terminal stays attached to its place on the rotating surface.
        for(const side of [0,1]) {
          const light=side ? curve(.31,.85,q) : curve(0,.24,q);
          if(!light) continue;
          const [x,y]=shape(side);
          const k=(1-.54*pull)*(.94-.15*narrow);
          c.save();
          c.translate(x,y);
          c.rotate(atan2(x,R-y));
          c.globalAlpha=alpha*light*.75;
          const sy=k*(side ? B[2] : A[2])*1.39;
          if(side) c.scale(-1,1);
          const variant=(route+side*3)%4;
          c.drawImage(cities,0,176*variant,320,176,-160*k,-88*sy,320*k,176*sy);
          c.restore();
        }
        const path=c.createLinearGradient(ax,ay,bx,by);
        path.addColorStop(0,"#c8791c00"); path.addColorStop(.46,"#feb34d74");
        path.addColorStop(.82,"#ffd98ac4"); path.addColorStop(1,"#fffad2");
        c.beginPath();
        for(let i=0;i<=36;i++) c.lineTo(...shape(i*reach/36));
        c.strokeStyle=path;
        c.lineWidth=1.39;
        c.globalAlpha=alpha*.96; c.stroke();
        if(q>.21) {
          c.beginPath();
          for(let i=0;i<51*reach;i++) {
            const u=i/51;
            const [x,y]=shape(u);
            const j=sin(u*PI);
            c.rect(x+j*3*sin(i*7),y+j*6*cos(i*5),1.6,1.6);
          }
          c.globalAlpha=.69*alpha*curve(.21,.5,q);
          c.fillStyle="#ffcc84";
          c.fill();
        }
        sparkle(c,bx,by,star,33,alpha*(1-.38*q));
      }
      c.restore();
    }
  }
  return WorldRift;
});

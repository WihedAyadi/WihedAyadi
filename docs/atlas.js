// A single field of points folds into three different models. All coordinates
// are in a unit-radius scene. Only the projection knows about display pixels.
(() => {
  "use strict";
  const {sin, cos, sqrt, atan2, PI, abs, max, min, floor, hypot} = Math;
  const TAU = 2 * PI, DEG = PI / 180;
  const clamp = x => min(1, max(0, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const point = (lon, lat) => [sin(lon) * cos(lat), -sin(lat), cos(lon) * cos(lat)];
  const latitudePoint = ([lon, lat]) => point(lon * DEG, lat * DEG);

  // Repeatable sampling keeps the constellations identical after a reload.
  function randomSource(seed) {
    return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  }

  function earth() {
    const bytes = atob(globalThis.landMask);
    const pts = [];
    let k = 0;
    for (let lat = -88; lat <= 88; lat++) {
      const n = Math.round(360 * cos(lat * DEG));
      for (let x = 0; x < n; x++, k++) {
        if ((bytes.charCodeAt(k >> 3) >> (k & 7)) & 1) {
          pts.push(...point(TAU * (x + .5 * (lat & 1)) / n - PI, lat * DEG));
        }
      }
    }
    return new Float32Array(pts);
  }

  // Each route represents one synthetic evaluation question. Routes are
  // illustrative, not locations of real users, facilities, or aircraft.
  const routes = [
    [[-74,41], [8,50]], [[-123,49], [-4,40]], [[31,30], [77,28]], [[-17,15],[37,-1]],
    [[-59,-35],[-46,-23]], [[139,35],[151,-34]], [[2,48],[55,25]], [[-43,-22],[10,37]],
    [[-100,20],[-73,41]], [[-1,51],[23,38]], [[18,-34],[51,35]], [[-7,34],[-76,-12]],
    [[12,42],[104,1]], [[77,28],[116,40]], [[37,56],[139,35]], [[-117,34],[-74,41]],
    [[151,-34],[174,-36]], [[-157,21],[139,35]], [[25,60],[-22,64]], [[-47,-16],[-73,41]],
    [[116,40],[100,13]], [[39,9],[18,-34]], [[-117,34],[-155,21]], [[-64,-17],[-77,-12]],
    [[55,25],[137,-24]], [[-3,6],[10,37]]
  ].map(([a,b], i) => {
    const u = latitudePoint(a), v = latitudePoint(b);
    const short = i % 7 === 3;
    const lift = .14 + hypot(...u.map((val,n) => val - v[n])) * .19;
    const trajectory = t => {
      const x=mix(u[0],v[0],t), y=mix(u[1],v[1],t), z=mix(u[2],v[2],t);
      const a = (1 + lift * sin(t * PI)) / hypot(x,y,z);
      return [x*a, y*a, z*a];
    };
    const limit = short ? .68 : 1;
    return {short, limit, trajectory, points: Array.from({length: 53}, (_,j) => trajectory(j * limit / 52))};
  });

  const graticule = [];
  for (let i=-4; i<=4; i++) {
    graticule.push(Array.from({length: 97}, (_,j)=> point(TAU*j/96, i*18*DEG)));
  }
  for (let i=0; i<10; i++) {
    graticule.push(Array.from({length: 97}, (_,j)=> point(PI*i/10, TAU*j/96)));
  }

  // A nine-lobed field with bundled flux lines, one lobe per canvas category.
  function current(i, t, a=0, b=0) {
    const spin = TAU*i/9, v = TAU*t;
    const theta = spin + .41*sin(v) + .24*sin(2*v) + a * sin(v*.5);
    const r = .035 + (1.03 + .06*sin(spin*3)) * sin(v/2) ** 2;
    return [
      r*cos(theta), r*sin(theta),
      .31 * sin(v+spin*2) * sin(v/2) + b * cos(v*2) * sin(v/2)
    ];
  }

  // Cache the curve samples. Only their orientation changes as the camera moves.
  const petals = Array.from({length:9},(_,i) =>
    Array.from({length:14},(_,j) => {
      const k = TAU*j/14+i;
      const a=.106*cos(k), b=.135*sin(k);
      return Array.from({length:72},(_,s) => current(i,s/71,a,b));
    })
  );
  const cubeSize = .508;
  const vertex = (x,y,z) => [(x-1.5)*cubeSize, (y-1.5)*cubeSize, (z-1.5)*cubeSize];
  const grid = [];
  for (let i=0; i<64; i++) {
    const ijk = [i & 3, i>>2 & 3, i>>4];
    for (let j=0; j<3; j++) {
      if (ijk[j] !== 3) {
        const end = ijk.slice();
        end[j]++;
        const edge = ijk.filter((v,k) => k!==j && (v===0 || v===3)).length === 2;
        grid.push({a: vertex(...ijk), b: vertex(...end), edge});
      }
    }
  }

  function makeModels() {
    const random = randomSource(7291);
    const globe = earth();
    const N = globe.length / 3;
    const flower = new Float32Array(globe.length), cube = flower.slice(), rest = flower.slice();
    const luminosity = new Float32Array(N);
    for (let i=0; i<N; i++) {
      // Mixing latitudes avoids bands as one model becomes another.
      const k = floor(random() * (i+1));
      for(let j=0; j<3; j++) {
        const u=3*k+j, v=3*i+j;
        const a=globe[u]; globe[u]=globe[v]; globe[v]=a;
      }
      const blur = .35 * random() ** 2.5;
      flower.set(current(i%9, random(), blur*(random()-.5), blur*(random()-.5)), i*3);
      const line = grid[i%grid.length], f = random();
      for (let a=0; a<3; a++) {
        cube[i*3+a] = mix(line.a[a], line.b[a], f) + blur*.28*(random()-.5);
      }
      const theta = random()*TAU;
      const phi = random()*TAU;
      const radius = .86 + .21*cos(phi*3 + theta*7);
      rest.set([radius*cos(theta), radius*sin(theta), .23*sin(phi*3 + theta*7)], i*3);
      luminosity[i] = .02+.98*random()**2;
    }
    return { positions: [globe, flower, cube, rest], luminosity };
  }

  const light = (r,g,b,a) => 'rgba(' + r + ',' + g + ',' + b + ',' + clamp(a) + ')';
  const gold = a => light(245,184,90,a);

  class Atlas {
    constructor(canvas) {
      this.canvas = canvas;
      this.c = canvas.getContext("2d", {alpha: true});
      const { positions, luminosity } = makeModels();
      this.models = positions;
      this.luminosity = luminosity;
      this.start = positions[0].slice();
      this.xyz = positions[0].slice();
      this.random = randomSource(145);
      this.stars = Array.from({length: 920}, () => {
        const angle = TAU*this.random(), r = .3 + this.random() * 1.37;
        return [cos(angle)*r, sin(angle)*r, this.random()**3, angle];
      });
      this.mode = 0;
      this.delta = 1;
      this.time = 0;
      this.yaw = -.31;
      this.pitch = .27;
      this.tilt = -.16;
      this.gripX = 0;
      this.gripY = 0;
      this.offset = [0,0,0];
      this.setCamera();
    }

    select(mode, instant = false) {
      if(mode === this.mode) return;
      this.mode = mode;
      this.start.set(this.xyz);
      this.delta = instant ? 1 : 0;
      this.time = 0;
      this.from = [this.yaw, this.pitch, this.tilt];
      this.gripX = this.gripY = 0;
      this.dragged = false;
      if (instant) this.xyz.set(this.models[mode]);
      this.setCamera();
    }

    setCamera() {
      const t=this.time, s=this.mode, u=ease(this.delta);
      const y = [-.31-.043*t, .12+.33*sin(t*.24), -.64+.128*t, .25*sin(t*.24)][s];
      const p = [.27+.08*sin(t*.21), -.39+.23*sin(t*.4), .45+.14*sin(t*.4), -.18][s];
      const r = [-.16, -.16+.068*t, -.12*sin(t*.31), .036*t][s];
      // Use the shortest turn after a user drag.
      const angle = (a,b) => b+(1-u)*atan2(sin(a-b),cos(a-b));
      this.yaw = (this.from ? angle(this.from[0], y) : y) + this.gripX;
      this.pitch = (this.from ? angle(this.from[1], p) : p) + this.gripY;
      this.tilt = this.from ? angle(this.from[2], r) : r;
      const a = cos(this.yaw), b=sin(this.yaw), c=cos(this.pitch), d=sin(this.pitch);
      const e = cos(this.tilt), f=sin(this.tilt);
      this.mat = [
        a*e + d*b*f, -c*f, b*e-d*a*f,
        a*f - d*b*e, c*e, b*f+d*a*e,
        -c*b, -d, a*c
      ];
    }

    // Resolve an interrupted morph without advancing the animation clock.
    settle() {
      this.delta=1;
      this.xyz.set(this.models[this.mode]);
      this.setCamera();
    }

    step(dt) {
      this.time += dt;
      if (this.delta < 1) {
        this.delta = min(1,this.delta + dt*1.08);
        const t = ease(this.delta);
        const destination=this.models[this.mode];
        const burst = sin(t*PI);
        for (let i=0; i<this.xyz.length; i+=3) {
          const s=this.luminosity[i/3];
          const f=clamp(t + burst * (s-.46)*.37);
          const expand = 1 + burst*(.52 + .34*s);
          for (let j=i; j<i+3; j++) this.xyz[j] = mix(this.start[j],destination[j],f)*expand;
        }
      }
      this.setCamera();
    }

    project([x,y,z]) {
      const m=this.mat;
      const depth=m[6]*x+m[7]*y+m[8]*z;
      const scale = this.radius * (1+.038*depth);
      return [scale*(m[0]*x+m[1]*y+m[2]*z), scale*(m[3]*x+m[4]*y+m[5]*z), depth];
    }

    glow(x, y, radius, amount, color = [242,149,40]) {
      const c=this.c, g=c.createRadialGradient(x,y,0,x,y,radius);
      g.addColorStop(0, light(...color,amount));
      g.addColorStop(.22, light(...color,.51*amount));
      g.addColorStop(.57, light(...color,.124*amount));
      g.addColorStop(1, light(...color,0));
      c.fillStyle=g;
      c.fillRect(x-radius,y-radius,radius*2,radius*2);
    }

    surface(size) {
      let canvas;
      if (typeof OffscreenCanvas !== "undefined") canvas=new OffscreenCanvas(size,size);
      else if (typeof document !== "undefined") canvas=document.createElement("canvas");
      else canvas=new this.canvas.constructor(size,size);
      canvas.width=canvas.height=size;
      return canvas.getContext("2d");
    }

    star(x,y,size,alpha) {
      if(alpha<.02) return;
      const c=this.c;
      if(!this.flare) {
        this.c=this.surface(128);
        this.paintStar(64,64,23,1);
        this.flare=this.c.canvas;
        this.c=c;
      }
      c.globalAlpha=clamp(alpha);
      const r=size*64/23;
      c.drawImage(this.flare,x-r,y-r,r*2,r*2);
      c.globalAlpha=1;
    }

    paintStar(x,y,size,alpha) {
      if (alpha < .02) return;
      const c=this.c;
      this.glow(x,y,size*2.7,.35*alpha);
      this.glow(x,y,size*.85,.86*alpha, [255,181,57]);
      c.beginPath();
      c.moveTo(x,y-size*1.24);
      c.quadraticCurveTo(x+size*.04,y-.05*size,x+size,y);
      c.quadraticCurveTo(x+.04*size,y+.05*size,x,y+size*1.24);
      c.quadraticCurveTo(x-size*.04,y+.05*size,x-size,y);
      c.quadraticCurveTo(x-size*.04,y-size*.05,x,y-size*1.24);
      c.fillStyle=light(255,238,179,alpha);
      c.fill();
    }

    ring(x,y,r,color,width) {
      const c=this.c;
      c.beginPath(); c.arc(x,y,r,0,TAU); c.strokeStyle=color; c.lineWidth=width; c.stroke();
    }

    path(points, color, width, clipGlobe = false) {
      const c=this.c;
      c.beginPath();
      let pen=false;
      for (const v of points) {
        const [x,y,z]=this.project(v);
        if (clipGlobe && z<0 && x*x+y*y < this.radius*this.radius) pen=false;
        else {
          if (!pen) c.moveTo(x,y);
          else c.lineTo(x,y);
          pen=true;
        }
      }
      c.strokeStyle=color; c.lineWidth=width; c.stroke();
    }

    // Dimensions refer to a 1000-unit artboard, independent of device scale.
    draw(quality=1) {
      const c=this.c, size=this.canvas.width, unit=size/1000;
      const t=this.time;
      this.radius = [288,326,281,302][this.mode];
      c.setTransform(unit,0,0,unit,size*.5,size*.5);
      c.clearRect(-500,-500,1000,1000);
      c.globalCompositeOperation="lighter";
      const R=this.radius;
      this.glow(5,20,490,.083);
      c.fillStyle=gold(1);
      for(const [x,y,b,a] of this.stars) {
        const s=.66+b*1.53;
        const rad=clamp((1.7-hypot(x,y))*4);
        c.globalAlpha=b*rad*(.46+.245*sin(t+a*55+y))+.03;
        c.fillRect(x*R+3*sin(t*.31+a), y*R-2*cos(t*.3+y),s,s);
      }
      c.globalAlpha=1;
      this.frame();
      const fade = ease(clamp((this.delta-.45)*1.82));
      if(this.mode===0) this.globeBack(fade);
      if(this.mode===1) this.galaxy(fade,quality);
      if(this.mode===2) this.machine(fade);
      this.cloud(quality);
      if(this.mode===0) this.globeFront(fade);
      c.globalCompositeOperation="source-over";
    }

    frame() {
      const c=this.c, t=this.time;
      this.ring(0,0,427,gold(.18),1);
      this.ring(0,0,431,gold(.14),.9);
      for(let i=0;i<4;i++) {
        const x=430*cos(i*PI/2), y=430*sin(i*PI/2);
        c.beginPath();
        c.moveTo(x*.927,y*.927); c.lineTo(x*1.078,y*1.078);
        c.strokeStyle=gold(.55); c.lineWidth=1; c.stroke();
        this.ring(x,y,8,gold(.67),1);
        this.star(x,y,i%2?13:10,.82);
      }
      c.save();
      c.rotate(.01*t);
      c.beginPath();
      for (let i=0;i<180;i++) {
        const a=i*TAU/180, r=(i%5===0)?407:416;
        c.moveTo(cos(a)*422,sin(a)*422); c.lineTo(cos(a)*r,sin(a)*r);
      }
      c.strokeStyle=gold(.34); c.lineWidth=1; c.stroke();
      c.restore();
      for(let i=0; i<6; i++) {
        const a=TAU*i/6+.13*t;
        c.beginPath(); c.arc(0,0,445,a,a+.08);
        c.strokeStyle=gold(.54); c.lineWidth=1.15; c.stroke();
      }
    }

    cloud(quality) {
      const c = this.c, N=this.luminosity.length, data=this.xyz, m=this.mat;
      const globe=this.mode===0, t = this.time, r=this.radius, changing=1-this.delta;
      const stride=quality===1?1:2;
      // Rasterize the point field in a single batch. Subpixel footprint coverage
      // keeps dots stable without thousands of renderer state changes per frame.
      const width=this.canvas.width;
      if(!this.plane || this.plane.canvas.width!==width) {
        this.plane=this.surface(width);
        this.pixels=this.plane.createImageData(width,width);
      }
      const rgba=this.pixels.data;
      rgba.fill(0);
      const px=width/1000;
      for(let i=0;i<N;i+=stride) {
        const x=data[3*i], y=data[3*i+1], z=data[3*i+2];
        const depth=m[6]*x+m[7]*y+m[8]*z;
        if (globe && !changing && depth<-.04) continue;
        const scale = r*(1+.038*depth);
        const X = (m[0]*x + m[1]*y + m[2]*z)*scale;
        const Y = (m[3]*x + m[4]*y + m[5]*z)*scale;
        const b=this.luminosity[i];
        const edge=globe?(1-clamp(depth)):0;
        const level=clamp(.6*b+.19*sin(t*1.2+Y*.017+X*.021)+.17+edge*.34);
        const s=(globe?1.59+b*1.16:.81+b*1.5)*(1+.19*depth)*(stride>1?1.14:1);
        let alpha=clamp((globe?.29+.62*b:.11+.5*b)*(.68+.38*depth)+edge*.12);
        if (this.mode===1) alpha*=clamp((X*X+Y*Y)*.00017);
        const span=max(.89,px*s);
        const left=(X+500)*px - span*.5;
        const top=(Y+500)*px - span*.5;
        const right=left+span, bottom=top+span;
        if (left<0 || top<0 || right>width || bottom>width) continue;
        const hue=level*71+158;
        for(let y=floor(top);y<bottom;y++) {
          const line=(min(bottom,y+1)-max(y,top))*alpha*255;
          for(let x=floor(left);x<right;x++) {
            const off=(y*width+x)*4;
            rgba[off]=255;
            rgba[off+1]=hue;
            rgba[off+2]=60+level*140;
            rgba[off+3]+=line*(min(right,x+1)-max(x,left));
          }
        }
      }
      this.plane.putImageData(this.pixels,0,0);
      c.drawImage(this.plane.canvas,-500,-500,1000,1000);
    }

    globeBack(f) {
      const c=this.c, R=this.radius;
      const rim=c.createRadialGradient(0,0,R*.5,0,0,R*1.19);
      rim.addColorStop(0,gold(.01*f));
      rim.addColorStop(.58,gold(.08*f));
      rim.addColorStop(.713,gold(.24*f));
      rim.addColorStop(.732,gold(.055*f));
      rim.addColorStop(1,gold(0));
      c.fillStyle=rim; c.fillRect(-355,-355,710,710);
      this.ring(0,0,R,gold(.86*f),1.6);
      this.ring(0,0,R+3,gold(.24*f),1);
      for (const line of graticule) this.path(line, gold(.19*f), 1.05, true);
      this.glow(-.44*R,-.85*R,173,.19*f);
      this.glow(.89*R,.5*R,123,.1*f);
    }

    globeFront(f) {
      const c=this.c, R=this.radius, t=this.time;
      routes.forEach(({points, limit, trajectory, short}, i) => {
        const phase=(i*.416 + t*(.19+.024*(i%5)))%1;
        c.setLineDash(short ? [3,5] : []);
        this.path(points, gold((short?.52:.47)*f),1.15,true);
        c.setLineDash([]);
        const tail=Array.from({length:11}, (_,n) => trajectory(limit*max(0,phase-.15+n*.015)));
        this.path(tail, light(255,217,134,.88*f), 1.38, true);
        const [x,y,z]=this.project(tail[10]);
        if (z>0 || x*x+y*y > R*R) this.star(x,y,8,f*sin(phase*PI)**.3);
        const [ax,ay,az]=this.project(points[0]);
        if (az>0) {
          this.star(ax,ay,7+(i%3)*2,.83*f);
          this.ring(ax,ay,6,gold(.76*f),1);
        }
        if (short) {
          const [bx,by,bz]=this.project(points[52]);
          if (bz>0 || bx*bx+by*by>R*R) this.ring(bx,by,8.1,gold(.99*f),2.05);
        }
      });
      c.save();
      c.rotate(-.45);
      for(const [r,offset] of [[407,-.08],[381,.04]]) {
        const a=.25+t*.3+offset*25;
        c.beginPath(); c.ellipse(0,0,r,105,offset,0,PI);
        c.lineWidth=1.3; c.strokeStyle=gold(.7*f); c.stroke();
        const x=r*cos(a), y=105*sin(a);
        if(y>0 || x*x+y*y>R*R) this.star(x*cos(offset)-y*sin(offset),x*sin(offset)+y*cos(offset),16,f);
      }
      c.restore();
    }

    galaxy(f,quality) {
      const t=this.time;
      for (let i=0; i<9; i++) {
        const vote = floor(t / 3) % 9;
        for (let j=0;j<14;j+=(quality===1?1:2)) {
          const k = TAU*j/14 + i;
          const a = .106*cos(k), b=.135*sin(k);
          const points=petals[i][j];
          this.path(points, gold(f*(.15+.065*sin(k+t*1.3))*(quality===1?1:1.74)), 1);
          if ((j%6)===0 && i!==vote) {
            const v=(t*.145+j*.06+i*.25)%1;
            const [x,y]=this.project(current(i,v,a,b));
            this.star(x,y,6, f);
          }
        }
        if (i === vote) {
          const phase = clamp((t%3) / 2.2);
          for (let j=-1;j<=1;j++) {
            const pos = current(i,.5*phase, j*.16*(1-phase), j*.2);
            const [vx,vy]=this.project(pos);
            this.star(vx,vy,9, f*sin(phase*PI));
          }
        }
        const [x,y,z]=this.project(current(i,.5));
        this.star(x,y,(i===vote ? 23 : 16)+3*z,f);
        this.ring(x,y,11,gold(.69*f),1);
        this.ring(x,y,18,gold(.3*f),1);
      }
      this.star(0,0,31,f);
    }

    machine(f) {
      const c=this.c, t=this.time;
      const scan=.77*cos(t*1.09);
      for(const {a,b,edge} of grid) {
        const [x1,y1,z1]=this.project(a),[x2,y2,z2]=this.project(b);
        const depth = clamp(.61+.22*(z1+z2));
        c.beginPath();
        c.moveTo(x1,y1); c.lineTo(x2,y2);
        c.strokeStyle=gold(f*depth*(edge?.86:.44)); c.lineWidth=edge?1.7:.93;
        c.stroke();
      }
      for(let i=0;i<64;i++) {
        const v=vertex(i & 3,i>>2 & 3,i>>4);
        const [x,y,z]=this.project(v);
        const brightness=clamp((.26+.45*z)+.46);
        const dist=(v[1]-scan);
        const flash=clamp(1-abs(dist)*((dist*sin(t*1.09)>0)?2.8:7));
        this.star(x,y,6+flash*12, f*brightness);
        c.fillStyle=gold(.65*f);
        c.fillRect(x-2,y-2,4,4);
      }
      const polygon=[[-.855,-.855],[.855,-.855],[.855,.855],[-.855,.855],[-.855,-.855]];
      const plane=polygon.map(([x,z])=>[x,scan,z]);
      this.path(plane,light(255,227,157,.93*f),1.8);
      c.fillStyle=gold(.051*f); c.fill();
      for(let i=0;i<25;i++) {
        const p=mix(-.855,.855,i/24);
        this.path([[p,scan,-.855],[p,scan,.855]],gold(.28*f),.97);
      }
      for (const v of plane.slice(1)) {
        const [x,y]=this.project(v);
        this.star(x,y,15,f);
      }
    }
  }

  globalThis.Atlas = Atlas;
})();

/* The cutting edge is the x-axis here, running out from the guard.
   All distances are relative to a screen diagonal of 1600. */
(() => {
  "use strict";
  const { PI, sin, cos, abs, min, max, sqrt, hypot } = Math;
  const clamp=x=>min(1,max(0,x));
  const ramp=(a,b,t)=>clamp((t-a)/(b-a));
  const ease=(a,b,t)=>{const q=ramp(a,b,t);return q*q*(3-2*q)};
  const release=q=>1-(1-q)**3;
  const black="#060609", chalk="#fffaf0", foil="#ffbd54";

  function paper(width,height,canvas) {
    if(typeof OffscreenCanvas!=="undefined") return new OffscreenCanvas(width,height);
    if(typeof document!=="undefined") {
      const sheet=document.createElement("canvas");
      sheet.width=width; sheet.height=height;
      return sheet;
    }
    return new canvas.constructor(width,height);
  }

  function material(scale,canvas) {
    let seed=741071;
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const picture=(w,h,draw,s=scale)=>{
      const sheet=paper(Math.ceil(w*s),Math.ceil(h*s),canvas);
      const c=sheet.getContext("2d");
      c.scale(s,s);
      c.translate(0,h*.5);
      draw(c);
      return sheet.transferToImageBitmap?.()||sheet;
    };

    // Bézier path in x,y,pressure. Bristles leave the spine as the nib
    // lifts. The same scratch marks stay with the paint throughout a shot.
    function gouge(c,track,tint,weight=1,bristles=31) {
      const [x0,y0,w0,x1,y1,w1,x2,y2,w2,x3,y3,w3]=track;
      const phase=6*random(), jiggle=15*random();
      function run(a,b,lift,drift,size,rough,alpha,color,n) {
        c.fillStyle=color;c.globalAlpha=weight*alpha;
        const reverse=[];
        c.beginPath();
        for(let i=0;i<=n;i++) {
          const p=i/n,q=a+(b-a)*p,u=1-q,k=3*q*u;
          const x=u*u*u*x0+k*(u*x1+q*x2)+q*q*q*x3;
          const y=u*u*u*y0+k*(u*y1+q*y2)+q*q*q*y3;
          const w=(u*u*u*w0+k*(u*w1+q*w2)+q*q*q*w3)*
            (1+.049*sin(33*q+phase)+.027*cos(69*q+jiggle));
          const d=y+w*(lift+drift*p+.023*sin(53*q+jiggle));
          const r=w*size*(1+rough*(random()-.68))*sin(PI*p)**.47;
          const cut=d+rough*(random()-.5)*3;
          c.lineTo(x,cut+r);
          reverse.push(x,cut-r);
        }
        for(let i=reverse.length-2;i>=0;i-=2)c.lineTo(reverse[i],reverse[i+1]);
        c.fill();
      }
      run(0,1,0,0,1,.17,1,tint,72);
      for(let i=0;i<bristles;i++) {
        const a=random()**1.21*.94,b=min(1,a+.04+random()**2*.72);
        const s=i%2?1:-1;
        run(a,b,s*(.53+random()*.79),s*(random()-.62)*.85,
          .017+.16*random()**3,.48,.42+random()*.58,tint,10);
      }
      c.globalAlpha=1;
    }

    // Tip first, widening into an incandescent wake. Paint the dark
    // interior last so the emissive edges don't bleach it out.
    const dart=picture(1600,400,c=>{
      gouge(c,[2,-8,2, 365,-7,82, 1380,-46,156, 1595,0,2],"#bc761775",1,54);
      gouge(c,[12,-4,2, 384,-4,73, 1430,-22,125, 1599,0,0],black,1,77);
      gouge(c,[268,-14,2, 515,-10,35, 1183,-126,36, 1490,-42,1],"#10090b",.95,37);
      gouge(c,[231,17,2, 745,5,43, 1060,107,55, 1460,39,0],black,.85,48);
      gouge(c,[45,0,0, 619,-7,38, 1325,-48,108, 1560,-2,0],"#c4770d",1,66);
      gouge(c,[19,0,1, 482,18,55, 1414,9,93, 1531,0,1],"#ffa825",.96,74);
      gouge(c,[121,-2,1, 771,-3,33, 1304,-28,96, 1515,-3,1],"#ffeb99",1,52);
      gouge(c,[103,0,0, 507,1,33, 1364,-12,59, 1510,0,1],chalk,1,57);
      gouge(c,[581,-9,1, 1079,-12,12, 1236,-128,39, 1448,-46,0],"#f0ad3c",1,34);
      gouge(c,[686,-18,0, 950,-31,8, 1233,-101,7, 1432,-55,0],chalk,1,17);
      gouge(c,[45,-1,0, 735,-1,18, 1369,-38,40, 1457,0,0],black,1,72);
      gouge(c,[325,13,0, 845,18,9, 1146,68,25, 1408,45,1],black,.93,42);
      gouge(c,[441,33,0, 937,16,6, 1147,86,11, 1311,56,1],"#ffe994",.9,17);
      gouge(c,[562,7,0, 876,7,2, 1295,-11,3, 1427,-4,0],"#ffb331",1,13);
      for(let i=0;i<179;i++) {
        const x=167+1234*random(), s=i%2?1:-1;
        const y=(.24+sin(x*.00194))*(.36+random()**2*1.51)*s*(29+.065*x);
        const r=.38+3*random()**4;
        c.fillStyle=i%4?"#ffca66":chalk;
        c.globalAlpha=.24+.75*random();
        c.beginPath();c.ellipse(x,y,r*(1+random()**3*46),r,y*.00046,0,2*PI);c.fill();
      }
    });

    // A late tongue of ink curls out of the shear layer, trailing a few
    // isolated gilded hairs. The wake travels slower than the point.
    const whip=picture(1440,520,c=>{
      c.translate(0,-216);
      const tape=(points,color,alpha=1,n=47)=>gouge(c,points,color,alpha,n);
      tape([17,0,0, 558,138,53, 1039,73,178, 1364,452,3],"#5b190f",.53);
      tape([24,4,0, 529,96,7, 963,67,118, 1437,313,2],"#ad631e",.94);
      tape([52,3,0, 709,81,37, 1142,163,98, 1439,244,0],black,1,87);
      tape([145,7,0, 473,139,35, 969,37,164, 1364,451,1],black,1,87);
      tape([715,102,0, 827,139,44, 1050,87,13, 1404,29,2],black);
      tape([236,13,4, 812,131,14, 1028,45,39, 1424,321,0],"#fab445");
      tape([86,16,0, 847,128,3, 1249,136,37, 1378,280,0],"#ffae32");
      tape([471,64,1, 663,77,3, 1099,65,15, 1374,278,0],chalk);
      tape([155,15,0, 704,84,7, 1032,27,13, 1365,2,0],"#ffedaa",.86,17);
      tape([416,51,0, 856,177,14, 1083,206,3, 1374,364,0],"#ffc345",.7,16);
      tape([234,53,0, 649,184,24, 904,98,36, 1239,425,0],black,1,56);
      for(let i=0;i<382;i++) {
        const x=random()*1334+66, y=.054*x+.000052*x*x;
        const k=random()**1.4, diameter=.54+6*random()**5;
        const v=k*x*(i%2?.184:-.086);
        c.globalAlpha=.21+.79*random();
        c.fillStyle=i%9>1?black:foil;
        c.beginPath();
        c.ellipse(x,y+v,diameter*(1+random()**4*22),diameter,.08+.00047*v+.11*random(),0,PI*2);
        c.fill();
      }
    });

    const brush=picture(1960,280,c=>{
      gouge(c,[0,-14,91, 555,5,41, 1311,-3,26, 1960,16,164],black,1,135);
      gouge(c,[0,-86,22, 740,-17,8, 1191,-22,4, 1960,-98,3],black,1,55);
      gouge(c,[0,74,55, 679,2,14, 1193,14,45, 1960,66,19],black,1,59);
      for(let i=0;i<196;i++) {
        const s=i%2?1:-1,y=s*(26+112*random()**3),x=1002+(random()-.5)*677*random()**1.5;
        c.fillStyle=black;
        c.beginPath();
        c.moveTo(x-29*random(),s*12);
        c.lineTo(x+14*random(),s*16);
        c.lineTo(x+(random()-.26)*228,y);
        c.fill();
      }
      c.globalCompositeOperation="destination-out";
      for(let i=0;i<46;i++) {
        const x=random()*1870,y=(i%2?1:-1)*(9+random()**2*53);
        c.globalAlpha=.26+.74*random();
        c.beginPath();c.ellipse(x,y,11+167*random()**2,.37+random()**2*2.6,-y*.00056,0,2*PI);c.fill();
      }
    });
    const ivory=picture(1960,280,c=>{
      c.drawImage(brush,0,-140,1960,280);
      c.globalCompositeOperation="source-in";
      c.fillStyle=chalk; c.fillRect(0,-140,1960,280);
    });

    const glow=picture(256,256,c=>{
      const fill=c.createRadialGradient(128,0,0,128,0,128);
      for(const [k,value] of [[0,"#fffff9"],[.082,"#fff4b6"],[.23,"#ffb01fee"],
        [.42,"#ff830497"],[.67,"#ff65002c"],[1,"#d8530000"]])fill.addColorStop(k,value);
      c.fillStyle=fill;c.fillRect(0,-128,256,256);
    },1);

    const beam=picture(1970,216,c=>{
      const g=c.createLinearGradient(0,-105,0,105);
      for(const [q,color] of [[0,"#ff9c1100"],[.21,"#e89c285b"],[.35,"#ffb42fc0"],[.41,"#fff09f"],
        [.49,"#fffff0"],[.54,"#fffcde"],[.62,"#ffcb52df"],[.69,"#f89723ae"],[1,"#ff720700"]])
        g.addColorStop(q,color);
      gouge(c,[0,0,25, 620,-7,65, 1431,-5,122, 1970,0,0],g,1,76);
      gouge(c,[0,0,3, 661,1,16, 1441,0,29, 1950,0,0],"#fffef0",1,68);
      gouge(c,[195,-27,0, 661,-21,8, 1388,-18,6, 1950,-15,0],chalk,1,29);
      gouge(c,[135,14,0, 661,23,8, 1388,24,6, 1920,44,0],foil,1,23);
      for(let i=0;i<104;i++) {
        const x=random()*1676,y=(i%2?1:-1)*(21+random()**1.4*73);
        c.globalAlpha=.32+.68*random();
        c.fillStyle=i%7?chalk:foil;
        c.beginPath();
        c.moveTo(x,y);
        c.lineTo(x+34+335*random(),y+random()*6-3);
        c.lineTo(x+17,y+.32+random()**2*2.7);
        c.fill();
      }
    });

    // Each tuft has its own mix of distances and dry split ends.
    const rays=[];
    for(const [theta,n,length,size] of [
      [.17,6,.96,7],[.42,4,.62,4],[.59,3,.94,11],[.94,2,.56,3],
      [1.27,5,.74,3],[1.74,2,.47,3],[1.98,8,1.06,13],[2.42,4,.6,5],
      [2.65,2,1,4],[2.77,6,1.19,8],[2.97,5,.65,2],[3.31,5,.98,5],
      [3.71,8,.79,7],[3.99,3,.92,8],[4.19,6,.98,3],[4.33,2,.7,9],
      [4.93,2,.71,4],[5.39,6,.86,5],[5.84,4,.87,12],[6.04,6,.59,3]
    ]) {
      const spread=.017+random()**1.4*.23;
      for(let j=0;j<n;j++) {
        const a=theta+spread*(j/n)**1.36+.01*random();
        rays.push({x:cos(a),y:sin(a),length:length*(j?.49+random()*.62:1),
          r:j?.57+4.5*random()**2:size,offset:random(),bend:(random()-.47)*.026});
      }
    }
    return {scale,dart,glow,whip,beam,brush,ivory,rays};
  }

  // Speed lines travel relative to the edge of the frame. This preserves
  // the same inward movement on very tall phones and wide monitors.
  function lines(c,m,t,angle,origin,view,negative) {
    const collapse=ramp(.992,1.014,t), away=ramp(1.014,1.050,t);
    const offset=(collapse-.87)*106;
    const ca=cos(angle),sa=sin(angle);
    const ax=origin[0]/view.unit-ca*offset,ay=origin[1]/view.unit-sa*offset;
    c.fillStyle=negative?chalk:black;
    c.beginPath();
    for(const {x,y,r,length,offset:delay,bend} of m.rays) {
      const u=-ca*x-sa*y,v=-sa*x+ca*y;
      const far=min((u>0?view.width-ax:-ax)/u,(v>0?view.height-ay:-ay)/v);
      const a=max(26,far*(1-length*(.32+.5*collapse-delayed(away,delay))));
      if(a>=far)continue;
      const b=far+62, w=r*(.45+length)*(.39+far/1300);
      const split=bend*(b-a);
      const mid=a+(b-a)*(.42+.39*delay);
      c.moveTo(offset+a*x,a*y);
      c.lineTo(offset+mid*x-y*(split+w*.41),mid*y+x*(split+w*.41));
      c.lineTo(offset+b*x-y*w,b*y+x*w);
      c.lineTo(offset+b*x+y*w,b*y-x*w);
      c.lineTo(offset+mid*x-y*(split-w*.27),mid*y+x*(split-w*.27));
      if(w>2.7) {
        const tip=a+(b-a)*delay*.56;
        c.moveTo(offset+tip*x,tip*y);
        c.lineTo(offset+b*x+y*w*1.33,b*y-x*w*1.33);
        c.lineTo(offset+b*x+y*w*1.5,b*y-x*w*1.5);
      }
    }
    c.fill();
  }
  function delayed(q,d) {return max(0,q*1.4-d*.31)}

  function fire(c,glow,x,y,w,h,alpha) {
    if(alpha<=.001) return;
    c.globalCompositeOperation="lighter";
    c.globalAlpha=alpha;
    c.drawImage(glow,x-w,y-h,w*2,h*2);
    c.globalAlpha=1;
    c.globalCompositeOperation="source-over";
  }

  function lash(c,m,side,left,length,spread,opacity) {
    if(opacity<=.004)return;
    c.save();
    c.scale(1,side);
    c.globalAlpha=opacity;
    c.drawImage(m.whip,left,-.083*spread,length,spread);
    c.restore();
  }

  function launch(c,m,t,guard) {
    const charge=ease(.936,.956,t);
    const a=ramp(.951,.992,t)**.65,rush=a*a;
    const s=guard*.0025;
    const lift=ramp(.969,.992,t)**1.49;
    const left=-.932*guard-1321*lift;
    const lead=-guard+guard*(.13+2.12*a+3.48*rush);
    const reach=lead-left;
    const width=7+s*(15+205*a+603*rush*a)+1564*lift;
    const hot=lead-reach*.22;
    const power=charge*(1-lift);
    fire(c,m.glow,-.915*guard,0,(143+200*a)*s,178*s,power);
    fire(c,m.glow,hot,0,max(278,reach),min(572,width*1.44),charge*.88);
    fire(c,m.glow,hot,0,max(390,reach*.8),13+width*.081,power);
    const follow=ease(.957,.969,t);
    lash(c,m,-1,left+.12*reach,reach*.78,width*.89,follow);
    lash(c,m,1,left+.047*reach,reach*.94,width*.48,follow);
    c.globalAlpha=charge;
    c.drawImage(m.dart,left,-width*.5,reach,width);
    c.globalAlpha=1;
    fire(c,m.glow,lead-reach*.086,0,86+145*a,34+205*a,power*.95);
    fire(c,m.glow,hot,-width*.126,reach*.24,width*.22,rush*.88);
  }

  function impact(c,m,t,angle,anchor,view) {
    const negative=t<1.014, age=ramp(.992,1.014,t),invert=ramp(1.014,1.039,t);
    c.fillStyle=negative?black:chalk;
    c.globalAlpha=negative?1:.86*(1-ease(1.014,1.044,t));
    c.fillRect(-1000,-1000,2000,2000);
    c.globalAlpha=1;
    lines(c,m,t,angle,anchor,view,negative);
    const dx=99*age-111+69*invert;
    const height=negative?139+59*age:229-16*invert;
    c.drawImage(negative?m.ivory:m.brush,-1246+dx,-height*.5,2492,height);
  }

  // The two fans stay stuck to opposite faces of the cut until the
  // bristles leave the frame. Translation matches Passage.divide.
  function cast(c,m,t) {
    const open=ease(1.061,1.477,t);
    for(const side of [-1,1]) {
      const near=side<0;
      const k=ramp(near?1.076:1.037,1.506,t);
      const gap=1600*(.019*release(clamp(k*5))+.68*k**1.91);
      const age=ramp(near?1.032:1.041,near?1.239:1.269,t);
      const a=release(ramp(0,.7,age));
      const x=(near?-.17:-.08)*1600+age*age*1520;
      const size=(near?995:1148)*(.49+.7*a+.66*age);
      const spread=(near?1303:751)*(.076+.618*a+age*.82);
      c.save();
      c.translate(-side*open*324.8,side*gap);
      c.rotate(side*.138*open);
      c.scale(-side,side);
      lash(c,m,1,x,size,spread,1-ease(.59,1,age));
      c.restore();
    }
  }

  function rupture(c,m,t) {
    const charge=ramp(1.022,1.065,t), peak=ease(1.033,1.059,t);
    const pass=ramp(1.034,1.179,t);
    const decay=1-ease(1.071,1.174,t);
    const drive=ramp(1.025,1.130,t);
    const height=231+211*peak-136*pass;
    if(pass>=1)return;
    if(t>=1.039) {
      c.globalAlpha=1-ease(1.068,1.126,t);
      c.drawImage(m.brush,-1206+371*pass,-height*.5,2492,height);
      c.globalAlpha=1;
    }
    const spread=(3+131*peak)*decay+2;
    if(charge>0) {
      const reach=min(2060,2435*release(charge));
      const x=-976+331*pass;
      fire(c,m.glow,x+reach*.59,0,reach*.67,98+244*peak,decay*charge*.87);
      c.globalAlpha=decay;
      c.drawImage(m.beam,x,-spread,reach,spread*2);
      c.globalAlpha=1;
      fire(c,m.glow,x+reach*.55,0,reach*.84,spread*.49,decay*charge*.81);
      fire(c,m.glow,x+reach*.72,0,221+213*peak,168,charge*decay*.74);
    }
  }

  let cached;
  class InkShock {
    constructor(width,height,dpr=1) {
      this.unit=hypot(width,height)*dpr/1600;
      this.width=width*dpr/this.unit;
      this.height=height*dpr/this.unit;
      this.scale=min(1.14,max(.75,this.unit));
      if(cached?.scale===this.scale)this.m=cached;
      else if(typeof OffscreenCanvas!=="undefined" || typeof document!=="undefined")
        this.m=cached=material(this.scale);
    }

    paint(c,t,angle,anchor,draw) {
      if(t<.936 || t>=1.269)return;
      const m=this.m||(this.m=cached=material(this.scale,c.canvas));
      const guard=(draw?.guard||this.unit*392)/this.unit;
      c.save();
      c.translate(anchor[0],anchor[1]);
      c.rotate(angle);
      c.scale(-this.unit,this.unit);
      if(t<.992)launch(c,m,t,guard);
      else {
        if(t<1.039)impact(c,m,t,angle,anchor,this);
        if(t>=1.039)cast(c,m,t);
        if(t>1.022)rupture(c,m,t);
      }
      c.restore();
    }
  }

  globalThis.InkShock=InkShock;
  if(typeof module!=="undefined" && module.exports) module.exports=InkShock;
})();

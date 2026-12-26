/* The cutting edge is the x-axis here, running out from the guard.
   All distances are relative to a screen diagonal of 1600. */
(() => {
  "use strict";
  const { PI, sin, cos, min, max, hypot } = Math;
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

  function randomStream(seed) {
    return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  }

  // Pre-rendered ink for quick startup. Each entry is a source rectangle
  // on brushwork.webp, with a two-pixel gutter between impressions.
  function impressions(atlas) {
    return {
      dart:[atlas,0,0,1600,840], whip:[atlas,0,842,1440,520],
      brush:[atlas,0,1364,1960,280], ivory:[atlas,0,1646,1960,280],
      beam:[atlas,0,1928,1970,216]
    };
  }

  // If the sheet hasn't decoded, mix the same inks locally. Split the
  // drawing between early exposures so the sword never waits on a brush.
  function* mixBrushes(scale,canvas) {
    const random=randomStream(741071);
    function* picture(w,h,draw,sy=scale) {
      const sheet=paper(Math.ceil(w*scale),Math.ceil(h*sy),canvas);
      const c=sheet.getContext("2d",{willReadFrequently:!sheet.transferToImageBitmap});
      c.scale(scale,sy);
      c.translate(0,h*.5);
      for(const step of draw(c)) {
        // Flush a software surface before scheduling the next batch.
        if(!sheet.transferToImageBitmap)c.getImageData(0,0,1,1);
        yield step;
      }
      if(!sheet.transferToImageBitmap)c.getImageData(0,0,1,1);
      const source=sheet.transferToImageBitmap?.()||sheet;
      yield;
      return [source];
    }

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
    const dart=yield* picture(1600,400,function*(c) {
      gouge(c,[2,-8,2, 365,-7,82, 1380,-46,156, 1595,0,2],"#bc761775",1,54);
      gouge(c,[12,-4,2, 384,-4,73, 1430,-22,125, 1599,0,0],black,1,77);
      yield;
      gouge(c,[268,-14,2, 515,-10,35, 1183,-126,36, 1490,-42,1],"#10090b",.95,37);
      gouge(c,[231,17,2, 745,5,43, 1060,107,55, 1460,39,0],black,.85,48);
      gouge(c,[45,0,0, 619,-7,38, 1325,-48,108, 1560,-2,0],"#c4770d",1,66);
      gouge(c,[19,0,1, 482,18,55, 1414,9,93, 1531,0,1],"#ffa825",.96,74);
      yield;
      gouge(c,[121,-2,1, 771,-3,33, 1304,-28,96, 1515,-3,1],"#ffeb99",1,52);
      gouge(c,[103,0,0, 507,1,33, 1364,-12,59, 1510,0,1],chalk,1,57);
      yield;
      gouge(c,[581,-9,1, 1079,-12,12, 1236,-128,39, 1448,-46,0],"#f0ad3c",1,34);
      gouge(c,[686,-18,0, 950,-31,8, 1233,-101,7, 1432,-55,0],chalk,1,17);
      yield;
      for(const [x,y,w,h] of [[613,15,531,66],[970,-31,535,71],[1241,43,388,56]]) {
        c.save();
        c.translate(x,y);
        c.scale(w,h);
        c.globalCompositeOperation="lighter";
        const g=c.createRadialGradient(0,0,0,0,0,1);
        g.addColorStop(0,"#fff4ad8b");g.addColorStop(.29,"#fff19666");g.addColorStop(1,"#ff991100");
        c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
      }
      yield;
      gouge(c,[45,-1,0, 735,-1,18, 1369,-38,40, 1457,0,0],black,1,72);
      gouge(c,[325,13,0, 845,18,9, 1146,68,25, 1408,45,1],black,.93,42);
      gouge(c,[441,33,0, 937,16,6, 1147,86,11, 1311,56,1],"#ffe994",.9,17);
      gouge(c,[562,7,0, 876,7,2, 1295,-11,3, 1427,-4,0],"#ffb331",1,13);
      for(let i=0;i<179;i++) {
        const x=167+1234*random(), s=i%2?1:-1;
        const y=(.24+sin(x*.00194))*(.36+random()**2*1.51)*s*(29+.065*x);
        const r=.11+1.29*random()**4;
        c.fillStyle=i%4?"#ffca66":chalk;
        c.globalAlpha=.24+.75*random();
        c.beginPath();c.ellipse(x,y,r*(1+random()**3*46),r,y*.00046,0,2*PI);c.fill();
      }
    },scale*2.1);

    // A late tongue of ink curls out of the shear layer, trailing a few
    // isolated gilded hairs. The wake travels slower than the point.
    const whip=yield* picture(1440,520,function*(c) {
      c.translate(0,-216);
      const tape=(points,color,alpha=1,n=47)=>gouge(c,points,color,alpha,n);
      tape([17,0,0, 558,138,53, 1039,73,178, 1364,452,3],"#5b190f",.53);
      tape([24,4,0, 529,96,7, 963,67,118, 1437,313,2],"#ad631e",.94);
      tape([52,3,0, 709,81,37, 1142,163,98, 1439,244,0],black,1,87);
      yield;
      tape([145,7,0, 473,139,35, 969,37,164, 1364,451,1],black,1,87);
      tape([715,102,0, 827,139,44, 1050,87,13, 1404,29,2],black);
      yield;
      tape([236,13,4, 812,131,14, 1028,45,39, 1424,321,0],"#fab445");
      tape([86,16,0, 847,128,3, 1249,136,37, 1378,280,0],"#ffae32");
      tape([471,64,1, 663,77,3, 1099,65,15, 1374,278,0],chalk);
      yield;
      tape([155,15,0, 704,84,7, 1032,27,13, 1365,2,0],"#ffedaa",.86,17);
      tape([416,51,0, 856,177,14, 1083,206,3, 1374,364,0],"#ffc345",.7,16);
      tape([234,53,0, 649,184,24, 904,98,36, 1239,425,0],black,1,56);
      yield;
      for(let i=0;i<382;i++) {
        const x=random()*1334+66, y=.054*x+.000052*x*x;
        const k=random()**1.4, diameter=.31+3*random()**5;
        const v=k*x*(i%2?.184:-.086);
        c.globalAlpha=.21+.79*random();
        c.fillStyle=i%9>1?black:foil;
        c.beginPath();
        c.ellipse(x,y+v,diameter*(1+random()**4*22),diameter,.08+.00047*v+.11*random(),0,PI*2);
        c.fill();
      }
    });

    const brush=yield* picture(1960,280,function*(c) {
      gouge(c,[0,-14,91, 555,5,41, 1311,-3,26, 1960,16,164],black,1,135);
      gouge(c,[0,-86,22, 740,-17,8, 1191,-22,4, 1960,-98,3],black,1,55);
      gouge(c,[0,74,55, 679,2,14, 1193,14,45, 1960,66,19],black,1,59);
      yield;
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
    const ivory=yield* picture(1960,280,function*(c) {
      c.drawImage(...brush,0,-140,1960,280);
      c.globalCompositeOperation="source-in";
      c.fillStyle=chalk; c.fillRect(0,-140,1960,280);
    });

    const beam=yield* picture(1970,216,function*(c) {
      const g=c.createLinearGradient(0,-105,0,105);
      for(const [q,color] of [[0,"#ff9c1100"],[.21,"#e89c285b"],[.35,"#ffb42fc0"],[.41,"#fff09f"],
        [.49,"#fffff0"],[.54,"#fffcde"],[.62,"#ffcb52df"],[.69,"#f89723ae"],[1,"#ff720700"]])
        g.addColorStop(q,color);
      gouge(c,[0,0,25, 620,-7,65, 1431,-5,122, 1970,0,0],g,1,76);
      yield;
      gouge(c,[0,0,3, 661,1,16, 1441,0,29, 1950,0,0],"#fffef0",1,68);
      yield;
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

    return {dart,whip,brush,ivory,beam};
  }

  function details(canvas) {
    const random=randomStream(2156083930);
    const lamp=paper(256,256,canvas);
    const c=lamp.getContext("2d");
    c.translate(0,128);
    const fill=c.createRadialGradient(128,0,0,128,0,128);
    for(const [k,value] of [[0,"#fffff9"],[.082,"#fff4b6"],[.23,"#ffb01fee"],
        [.42,"#ff830497"],[.67,"#ff65002c"],[1,"#d8530000"]])fill.addColorStop(k,value);
    c.fillStyle=fill;c.fillRect(0,-128,256,256);
    const glow=lamp.transferToImageBitmap?.()||lamp;

    const stream=[];
    for(let i=0;i<62;i++) {
      const side=i%3?-1:1;
      stream.push({side,
        x:random(), y:random()**1.7,
        speed:.68+.76*random(),
        r:.32+random()**3*(i%4===0?4.1:1.54),
        length:34+random()**3*392,
        tint:i%13<4?black:i%5?chalk:foil,
        curve:(random()-.4)*.04});
    }

    // Group the fine scratches by ink to fill each colour in one pass.
    stream.sort((a,b)=>a.tint<b.tint?-1:a.tint>b.tint?1:0);
    const jets=[];
    for(const [angle,x,len,size] of [
      [.18,-290,892,12],[.74,-42,660,8],[1.26,36,518,5],[2.18,-132,534,5],
      [2.41,-171,762,9],[2.74,-291,778,19],[3.37,-212,740,8],[3.78,-66,511,7],
      [4.5,148,382,3],[4.94,352,617,14],[5.15,176,801,11],[5.39,255,843,16],
      [5.91,-196,1080,17],[6.16,-362,1081,7]
    ]) {
      for(let i=0;i<4;i++) {
        jets.push({angle:angle+(random()-.5)*(i?.16:.05),x:x+(random()-.5)*131,
          len:len*(i?.32+.87*random():1),r:size*(i?.07+.38*random()**2:1),
          delay:.018*random(),speed:.076+.069*random(),curve:(random()-.46)*.136,
          tint:i>1?chalk:i?foil:black});
      }
    }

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
    return {glow,rays,stream,jets};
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
    c.drawImage(...m.whip,left,-.083*spread,length,spread);
    c.restore();
  }

  // During the close pass these marks move independently of the loaded
  // brush. Nearer whiskers outrun the body and stretch farther.
  function streaks(c,m,q,span,thick,level) {
    if(level<=.001)return;
    c.globalAlpha=level;
    let previous;
    for(const fleck of m.stream) {
      const u=(fleck.x+q*fleck.speed)%1;
      const x=span*(1.4*u-.58);
      const y=fleck.side*thick*(.048+fleck.y*.31)*(.81+x/span*.65);
      const w=fleck.r*min(2.4,.2+thick*.0025);
      const len=fleck.length*fleck.speed;
      const lift=len*(y*.79/span+fleck.curve);
      if(previous!==fleck.tint) {
        if(previous)c.fill();
        previous=fleck.tint;
        c.fillStyle=previous;
        c.beginPath();
      }
      c.moveTo(x-len,y-lift);
      c.lineTo(x-len*.15,y-lift*.15-w*.56);
      c.lineTo(x,y);
      c.lineTo(x-len*.23,y-lift*.23+w);
    }
    c.fill();
    c.globalAlpha=1;
  }

  function splinter(c,m,t) {
    for(const p of m.jets) {
      const age=ramp(p.delay,p.delay+p.speed,t-1.043);
      if(!age||age===1)continue;
      const a=release(age);
      const head=p.len*(.62*a+.47*age);
      const tail=max(0,head-94-p.len*(1-age)*.62);
      const theta=p.angle+.73*p.curve*a;
      const dx=cos(theta),dy=sin(theta);
      const turn=p.curve*p.len*a;
      const r=p.r*(1-.75*age);
      const x=p.x+dx*head,y=dy*head;
      const x0=p.x+dx*tail,y0=dy*tail;
      const mx=(x+x0)*.5,my=(y+y0)*.5;
      c.globalAlpha=ease(0,.121,age)*(1-ease(.48,1,age));
      c.fillStyle=p.tint;
      c.beginPath();
      c.moveTo(x0,y0);
      c.quadraticCurveTo(mx-dy*(turn+r),my+dx*(turn+r),x,y);
      c.quadraticCurveTo(mx-dy*(turn-r),my+dx*(turn-r),x0,y0);
      c.fill();
    }
    c.globalAlpha=1;
  }

  function launch(c,m,t,guard) {
    const charge=ease(.936,.956,t);
    const a=ramp(.951,.992,t)**.65,rush=a*a;
    const s=guard*.0025;
    const lift=ramp(.967,.992,t)**1.41;
    const left=-.932*guard-1542*lift;
    const lead=-guard+guard*(.13+2.12*a+3.48*rush);
    const reach=lead-left;
    const width=7+s*(15+205*a+603*rush*a)+1962*lift;
    const hot=lead-reach*.22;
    const power=charge*(1-lift);
    fire(c,m.glow,-.915*guard,0,(143+200*a)*s,178*s,power*(1-ease(.969,.978,t)));
    fire(c,m.glow,hot,0,min(930,max(278,reach*.8)),min(328,width*1.44),charge*.88*(1-ease(.968,.979,t)));
    fire(c,m.glow,hot,0,max(379,reach*.68),13+width*.081,power*(1-ease(.967,.976,t)));
    const follow=ease(.957,.969,t);
    lash(c,m,-1,left+.12*reach,reach*.78,width*.77,follow*(1-ease(.983,.992,t)));
    lash(c,m,1,left+.047*reach,reach*.94,width*.45,follow*(1-ease(.975,.986,t)));
    c.globalAlpha=charge;
    c.drawImage(...m.dart,left,-width*.5,reach,width);
    c.globalAlpha=1;
    fire(c,m.glow,lead-reach*.086,0,86+145*a,34+205*a,power*.95);
    fire(c,m.glow,hot,-width*.126,reach*.18,width*.086,rush*.89);
    streaks(c,m,rush*.73,1710,width,ease(.965,.984,t));
  }

  function impact(c,m,t,angle,anchor,view) {
    const negative=t<1.014, age=ramp(.992,1.014,t),invert=ramp(1.014,1.039,t);
    c.fillStyle=negative?black:chalk;
    c.globalAlpha=negative?1:.86*(1-ease(1.014,1.024,t));
    c.fillRect(-1000,-1000,2000,2000);
    c.globalAlpha=1;
    lines(c,m,t,angle,anchor,view,negative);
    const dx=99*age-111+69*invert;
    // The ink tightens to a line as the gauntlet passes along the stroke.
    const thin=ease(1.014,1.020,t);
    const height=negative?139+59*age:229-16*invert-136*thin;
    c.globalAlpha=1-.83*thin;
    c.drawImage(...(negative?m.ivory:m.brush),-1246+dx,-height*.5,2492,height);
    c.globalAlpha=1;
  }

  // The ink lifts off the two moving faces of Passage.divide. Although
  // they shed pigment at different rates, both jets follow the point.
  function cast(c,m,t) {
    const open=ease(1.061,1.477,t);
    for(const side of [-1,1]) {
      const upper=side<0;
      const k=ramp(upper?1.076:1.037,1.506,t);
      const gap=1600*(.019*release(clamp(k*5))+.68*k**1.91);
      const age=ramp(upper?1.035:1.048,upper?1.216:1.184,t);
      const a=release(ramp(0,.74,age));
      const x=(upper?-162:-496)+age*age*2025;
      const size=(upper?946:1307)*(.41+.57*a+.48*age);
      const spread=(upper?973:465)*(.09+.71*a+.88*age);
      c.save();
      c.translate(-side*open*324.8,side*gap);
      c.rotate(side*(.138*open+.22*age));
      lash(c,m,side,x,size,spread,ease(0,.09,age)*(1-ease(.52,.89,age)));
      c.restore();
    }
    // The edge sheds a thin ribbon of liquid. Its two skins accelerate
    // independently, exposing the bright side as the ribbon rolls.
    const a=ramp(1.044,1.183,t);
    if(a>0 && a<1) {
      const q=release(a), lift=q*(325+653*a);
      c.save();
      c.translate(104+581*a*a,-lift*.08);
      c.rotate(-.32*a);
      c.globalAlpha=(1-ease(.53,.91,a))*ease(.01,.15,a);
      c.fillStyle=black;
      c.beginPath();
      c.moveTo(-400+280*a,0);
      c.bezierCurveTo(98,0,462,-lift*.33,523,-lift*.85);
      c.bezierCurveTo(482,-lift*.39,297,-lift*.2,272,-lift*.23);
      c.lineTo(378,-lift*.41);
      c.bezierCurveTo(159,-lift*.12,84,-lift*.12,-400+280*a,0);
      c.fill();
      c.fillStyle=foil;
      c.beginPath();
      c.moveTo(97,-lift*.1);
      c.bezierCurveTo(363,-lift*.22,501,-lift*.54,556,-lift*.93);
      c.bezierCurveTo(500,-lift*.57,391,-lift*.22,97,-lift*.1);
      c.fill();
      c.restore();
    }
  }

  function rupture(c,m,t) {
    const charge=ramp(1.022,1.065,t), peak=ease(1.053,1.077,t);
    const pass=ramp(1.034,1.179,t);
    const decay=1-ease(1.071,1.174,t);
    const drive=ramp(1.025,1.130,t);
    const height=77+276*peak-177*pass;
    if(!decay)return;
    if(t>=1.039 && t<1.126) {
      c.globalAlpha=(.17+.83*peak)*(1-ease(1.068,1.126,t));
      c.drawImage(...m.brush,-1206+371*pass,-height*.5,2492,height);
      c.globalAlpha=1;
    }
    const spread=(3+152*peak)*decay+2;
    const reach=min(2060,2435*release(charge));
    const x=-1016+384*pass;
    fire(c,m.glow,x+reach*.59,0,reach*.47,91+121*peak,decay*charge*.63);
    c.globalAlpha=decay;
    c.drawImage(...m.beam,x,-spread,reach,spread*2);
    c.globalAlpha=1;
    streaks(c,m,pass*.84,1480,spread*1.68,peak*decay*.81);
    fire(c,m.glow,-746+2129*drive,0,257+109*peak,143,charge*decay*.8);
  }

  // Cache only one fallback set, and drop it if the atlas arrives.
  let local,particles;
  class InkShock {
    constructor(width,height,dpr=1) {
      this.unit=hypot(width,height)*dpr/1600;
      this.width=width*dpr/this.unit;
      this.height=height*dpr/this.unit;
      this.scale=min(.87,max(.64,this.unit));
    }

    prepare(canvas,t,atlas) {
      particles ||= details(canvas);
      if(atlas && (atlas.naturalWidth||atlas.width)===1970 && (atlas.naturalHeight||atlas.height)===2146) {
        this.m={...particles,...impressions(atlas)};
        this.layers=null;
        local=null;
        return;
      }
      if(local?.scale===this.scale) {
        this.m=local;
        return;
      }
      this.layers ||= mixBrushes(this.scale,canvas);
      do {
        const layer=this.layers.next();
        if(layer.done) {
          this.m=local={scale:this.scale,...particles,...layer.value};
          this.layers=null;
          break;
        }
      } while(t>=.936);
    }

    paint(c,t,angle,anchor,draw) {
      if(t<-.257 || t>=1.208)return;
      const atlas=draw?.plates?.brushwork;
      if(!this.m || (atlas && this.m===local && t<.936))this.prepare(c.canvas,t,atlas);
      if(t<.936)return;
      const m=this.m;
      const guard=(draw?.guard||this.unit*392)/this.unit;
      c.save();
      c.translate(anchor[0],anchor[1]);
      c.rotate(angle);
      c.scale(-this.unit,this.unit);
      if(t<.992)launch(c,m,t,guard);
      else {
        if(t<1.039)impact(c,m,t,angle,anchor,this);
        else cast(c,m,t);
        if(t>1.043)splinter(c,m,t);
        if(t>1.022)rupture(c,m,t);
      }
      c.restore();
    }
  }

  globalThis.InkShock=InkShock;
  if(typeof module!=="undefined" && module.exports) module.exports=InkShock;
})();

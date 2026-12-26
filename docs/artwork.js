(() => {
  "use strict";

  // AeroRAG's evaluation/cases.py defines Q14 and Q26. Both use the same
  // synthetic panel from evaluation/corpus.py. Show the reference verdicts.
  function installCases() {
    const toggle = document.querySelector(".case-toggle");
    const project = toggle.closest("details");
    const intro = project.querySelector(".case-intro");
    const panel = project.querySelector("#aero-case");
    const question = panel.querySelector("h3");
    const record = panel.querySelector("#case-record");
    const verdict = panel.querySelector("#case-verdict");
    const answer = panel.querySelector(".case-answer");
    const withhold = panel.querySelector(".case-withhold");
    const next = panel.querySelector(".case-next");
    let mass;

    function focus(target) {
      target.focus({preventScroll:true});
      panel.parentElement.scrollIntoView({block:"nearest", behavior:"instant"});
    }

    function ask(isMass) {
      mass = isMass;
      panel.hidden = false;
      intro.setAttribute("aria-hidden", "true");
      toggle.setAttribute("aria-expanded", "true");
      toggle.querySelector("span").textContent = "Back";
      panel.querySelector("#case-file span").textContent = mass ? "Q14" : "Q26";
      question.textContent = mass ? "What is the mass of panel PN-360?" : "What is the price of panel PN-360?";
      record.hidden = answer.hidden = withhold.hidden = false;
      verdict.hidden = next.hidden = true;
      focus(question);
    }

    function showResult(choseAnswer) {
      const correct = choseAnswer === mass;
      verdict.textContent = mass
        ? (correct ? "Correct. The mass is 48 g." : "You can answer with 48 g.")
        : (correct ? "Correct. No price is listed." : "Withhold. No price is listed.");
      verdict.dataset.symbol = mass ? "star" : "ring";
      next.querySelector("span").textContent = mass ? "Ask about price" : "Ask about mass";
      record.hidden = answer.hidden = withhold.hidden = true;
      verdict.hidden = next.hidden = false;
      focus(verdict);
    }

    function reset() {
      if (panel.hidden) return;
      panel.hidden = true;
      intro.removeAttribute("aria-hidden");
      toggle.setAttribute("aria-expanded", "false");
      toggle.querySelector("span").textContent = "Try a case";
    }

    toggle.hidden = false;
    toggle.addEventListener("click", () => {
      if (panel.hidden) ask(true);
      else { reset(); focus(toggle); }
    });
    answer.addEventListener("click", () => showResult(true));
    withhold.addEventListener("click", () => showResult(false));
    next.addEventListener("click", () => ask(!mass));
    project.addEventListener("toggle", () => { if (!project.open) reset(); });
    project.addEventListener("keydown", event => {
      if (event.key !== "Escape" || panel.hidden) return;
      event.preventDefault();
      reset();
      focus(toggle);
    });
    return reset;
  }

  const resetCases = installCases();
  const frame = document.querySelector(".gallery");
  const canvas = frame.querySelector("canvas");
  if (!window.Atlas || !window.landMask || !canvas.getContext("2d")) return;

  const projects = [...document.querySelectorAll(".projects details")];
  // Short, wide phones have room for the gallery beside the catalog.
  const small = matchMedia("(max-width: 705px) and (min-height: 461px), (max-width: 529px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const forced = matchMedia("(forced-colors: active)");
  const key = frame.querySelector(".model-key");
  const descriptions = [
    [canvas.getAttribute("aria-label"), key.textContent],
    ["Nine clusters of light, one per Business Model Canvas category. Three examples vote together.",
      "Three votes pick one of nine categories"],
    ["Light sweeps across a decorative grid of stars. The agent checks for tests, declared dependencies and Docker configuration.",
      "A scan for tests, dependencies and Docker"],
    ["An orbit of stars. Select a project to reveal its model.",
      "Select a project to reveal its model"]
  ];
  let model, paused=false, visible=false, moving=false;
  let mode=0, handle=0, last=null, quality=1, pressure=0, dirty=true, needsFit=true;
  let grip=null, momentum=0;
  const rack=document.querySelector(".work-inner");

  function fitCanvas() {
    if (!needsFit) return;
    needsFit=false;
    const width=canvas.clientWidth;
    if (!width) return;
    const target=Math.min(quality===1 ? 1152 : 640, Math.round(width*Math.min(2,window.devicePixelRatio || 1)));
    if (canvas.width !== target) {
      canvas.width=canvas.height=target;
      dirty=true;
    }
  }

  function ensureModel() {
    if(!model) model=new Atlas(canvas);
    if(model.mode!==mode) model.select(mode,true);
  }

  function drawStill() {
    fitCanvas();
    ensureModel();
    if(model.delta < 1) {
      model.settle();
      dirty=true;
    }
    if (!dirty) return;
    model.draw(quality);
    dirty=false;
  }

  function isStill() {
    return paused || reduced.matches || moving;
  }

  function canDraw() {
    return visible && !moving && !document.hidden && !forced.matches;
  }

  function animate(now) {
    handle=requestAnimationFrame(animate);
    const dt=last===null ? 0 : Math.min(.065,(now-last)/1000);
    last=now;
    fitCanvas();
    ensureModel();
    if(!grip && Math.abs(momentum)>.002) {
      const decay=Math.exp(-dt*6);
      model.gripX+=momentum*(1-decay)/6;
      momentum*=decay;
    }
    const start=performance.now();
    model.step(grip ? 0 : dt);
    model.draw(quality);
    dirty=false;

    // Keep presenting on every refresh. Reduce the work only after repeated
    // misses, and require sustained headroom before restoring fine detail.
    const cost=performance.now()-start;
    if (quality===1) pressure=cost>13 || dt>.021 ? pressure+3 : Math.max(0,pressure-1);
    else pressure=cost<6 && dt<.019 ? pressure+1 : 0;
    if (pressure >= (quality===1 ? 18 : 180)) {
      quality=quality===1 ? .5 : 1;
      pressure=0;
      needsFit=true;
    }
  }

  function resize() {
    needsFit=true;
    if (canDraw() && isStill()) drawStill();
  }

  function sync() {
    cancelAnimationFrame(handle);
    last=null;
    pressure=0;
    if (!canDraw()) return;
    needsFit=true;
    if (isStill()) {
      momentum=0;
      drawStill();
    } else handle=requestAnimationFrame(animate);
  }

  function place() {
    if(small.matches && mode<projects.length) {
      projects[mode].querySelector(".project-content").prepend(frame);
    } else rack.append(frame);
    frame.hidden = forced.matches || (small.matches && mode===3);
    resize();
  }

  // Keep every disclosure readable as plain HTML when scripts are unavailable.
  let changedByVisitor = false;
  function update() {
    const index = projects.findIndex(project => project.open);
    const next = index<0 ? 3 : index;
    if (mode===next) return;
    mode=next;
    dirty=true;
    grip=null;
    momentum=0;
    if(model) model.select(mode,isStill() || !visible);
    const [label, caption] = descriptions[mode];
    canvas.setAttribute("aria-label",label);
    key.textContent=caption;
    if (small.matches) place();
    else resize();
    if (changedByVisitor) {
      window.portfolioSound?.play("select");
      if (index>=0) {
        const top=projects[index].getBoundingClientRect().top;
        const clearance=document.querySelector(".mast-inner").offsetHeight+12;
        if (top < clearance) {
          window.scrollBy({top: top-clearance, behavior: "instant"});
        }
      }
    }
    changedByVisitor=false;
  }

  for (const project of projects) {
    project.querySelector("summary").addEventListener("click", () => {
      changedByVisitor=true;
      if (!project.open) {
        projects.forEach(other => { if (other!==project) other.open=false; });
      }
      requestAnimationFrame(update);
    });
    project.addEventListener("toggle",update);
  }

  function rotate(dx,dy) {
    if(!model || moving) return;
    model.gripX += dx;
    model.gripY = Math.min(1.35,Math.max(-1.35,model.gripY+dy));
    model.setCamera();
    dirty=true;
    if (canDraw() && isStill()) drawStill();
  }

  canvas.addEventListener("pointerdown",event => {
    if(moving || !event.isPrimary || event.button!==0) return;
    canvas.setPointerCapture(event.pointerId);
    grip={ x:event.clientX, y:event.clientY, time:event.timeStamp, id:event.pointerId };
    momentum=0;
    canvas.classList.add("grabbing");
  });
  canvas.addEventListener("pointermove",event => {
    if (!grip || grip.id!==event.pointerId) return;
    const dx=(event.clientX-grip.x)*6.28/canvas.clientWidth;
    const dy=(event.clientY-grip.y)*3.14/canvas.clientHeight;
    momentum=.56*momentum+.44*Math.max(-4,Math.min(4,1000*dx/Math.max(12,event.timeStamp-grip.time)));
    rotate(dx, event.pointerType==="touch" ? 0 : dy);
    grip.x=event.clientX;
    grip.y=event.clientY;
    grip.time=event.timeStamp;
  });
  function release(event) {
    if (!grip || grip.id!==event.pointerId) return;
    if (event.type==="pointercancel" || event.timeStamp-grip.time>80) momentum=0;
    grip=null;
    canvas.classList.remove("grabbing");
  }
  for(const type of ["pointerup","pointercancel","lostpointercapture"]) canvas.addEventListener(type,release);
  canvas.addEventListener("keydown",event => {
    if (moving) return;
    const deltas={ArrowLeft:[-.23,0],ArrowRight:[.23,0],ArrowUp:[0,-.16],ArrowDown:[0,.16]};
    const delta=deltas[event.key];
    if (delta) {
      event.preventDefault();
      rotate(...delta);
    } else if (event.key==="Home" && model) {
      event.preventDefault();
      model.time=model.gripX=model.gripY=momentum=0;
      rotate(0,0);
    }
  });

  update();
  place();
  small.addEventListener("change",place);
  reduced.addEventListener("change",sync);
  forced.addEventListener("change",() => {place();sync();});
  document.addEventListener("visibilitychange",sync);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener("resize",resize);

  if (window.IntersectionObserver) {
    new IntersectionObserver(([entry]) => {
      visible=entry.isIntersecting;
      sync();
    }).observe(canvas);
  } else { visible=true; sync(); }

  window.projectArt={
    setPaused(value) { paused=value; sync(); },
    prepare() {
      moving=true;
      sync();
      momentum=0;
      resetCases();
      const previous=changedByVisitor;
      changedByVisitor=false;
      if(!projects[0].open) {
        projects.slice(1).forEach(project => project.open=false);
        projects[0].open=true;
        update();
      }
      changedByVisitor=previous;
      // The cut samples this canvas through the entire landing. Keep the
      // backing store unchanged until reveal(), even when observers fire.
      needsFit=true;
      drawStill();
      return model;
    },
    reveal() { moving=false; sync(); }
  };
})();

window.DragonBuilder = window.DragonBuilder || {};

// GLOBAL CLEAR LAYER
DragonBuilder.clearLayer = function (layerName) {
  const ctx = DragonBuilder.ctx[layerName];
  const canvas = DragonBuilder.canvases[layerName];
  if (ctx && canvas) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
};

// REDRAW SCHEDULER
DragonBuilder.createRedrawScheduler = function (run) {
  const pending = new Set();
  let scheduled = false;
  let running = false;

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(flush);
  }

  async function flush() {
    scheduled = false;
    if (running || pending.size === 0) return;

    const names = [...pending];
    pending.clear();
    running = true;

    try {
      await run(names);
    } catch (err) {
      console.error("Redraw failed:", err);
    } finally {
      running = false;
      if (pending.size) schedule(); // pick up anything that arrived mid-redraw
    }
  }

  return function request(inputName) {
    pending.add(inputName);
    schedule();
  };
};

// AUTO WIRE INPUTS
DragonBuilder.autoWireInputs = function () {
  const inputs = DragonBuilder.inputs;
  const affects = DragonBuilder.inputAffects;

  if (!inputs || !affects) {
    console.warn("autoWireInputs failed: inputs or inputAffects missing");
    return;
  }

  // One shared scheduler for ALL inputs
  const requestRedraw = DragonBuilder.createRedrawScheduler(async names => {
    names.forEach(name => DragonBuilder.applyInputRules(name));
    await DragonBuilder.redrawFromInputs(names);
  });

  // History is saved after the user pauses, not on every event
  const saveHistorySoon = DragonBuilder.debounce(() => {
    DragonBuilder.pushHistory();
  }, 400);

  Object.keys(affects).forEach(inputName => {
    const el = inputs[inputName];

    if (!el) {
      console.warn(`No input element found for "${inputName}"`);
      return;
    }

    if (el.dataset.wired === "true") return;
    el.dataset.wired = "true";

    const isColor = el.type === "color";
    const isDiscrete = el.tagName === "SELECT" || el.type === "checkbox";

    if (isDiscrete) {
      // One event per user action: redraw and record right away
      el.addEventListener("change", () => {
        requestRedraw(inputName);
        DragonBuilder.pushHistory();
      });
    } else if (isColor) {
      // Live preview while scrubbing (coalesced), history only on commit
      el.addEventListener("input", () => requestRedraw(inputName));
      el.addEventListener("change", () => {
        requestRedraw(inputName);
        DragonBuilder.pushHistory();
      });
    } else {
      // Text / range inputs: live preview, history after a pause
      el.addEventListener("input", () => {
        requestRedraw(inputName);
        saveHistorySoon();
      });
    }
  });

  DragonBuilder.applyInputRules();

  console.log("Auto-wired inputs successfully");
};


// INPUT LISTENERS
DragonBuilder.initListeners = function () {

  DragonBuilder.autoWireInputs();

  const $ = id => document.getElementById(id);

  // --- PRESET UI ---
  const presetSelect = $("presetSelect");
  const loadButton = $("loadpresetButton");

  if (presetSelect && loadButton) {

    presetSelect.addEventListener("change", () => {
      loadButton.disabled = !presetSelect.value;
    });

    loadButton.addEventListener("click", () => {
      const selectedPreset = presetSelect.value;

      if (!selectedPreset) {
        console.warn("No preset selected.");
        return;
      }

      DragonBuilder.loadPreset(selectedPreset);
    });
    }

  const randomizeSelect = $("randomizeSelect");
  const randomizeButton = $("randomizeButton");

  if (randomizeSelect && randomizeButton) {

    randomizeSelect.addEventListener("change", () => {
      randomizeButton.disabled = !randomizeSelect.value;
    });

    randomizeButton.addEventListener("click", () => {
      const selectedMode = randomizeSelect.value;

      if (!selectedMode) {
        console.warn("No randomize mode selected.");
        return;
      }

      DragonBuilder.randomize(selectedMode);
    });
    }

  $("downloadPNGButton")?.addEventListener("click", () =>
    DragonBuilder.downloadImage?.()
  );

  $("exportJSONButton")?.addEventListener("click", () =>
    DragonBuilder.exportJSON?.()
  );

  $("undoButton")?.addEventListener("click", () =>
    DragonBuilder.undo?.()
  );

  $("redoButton")?.addEventListener("click", () =>
    DragonBuilder.redo?.()
  );

  $("resetButton")?.addEventListener("click", () =>
    DragonBuilder.loadPreset?.("default")
  );
  
  $("redrawButton")?.addEventListener("click", () =>
    DragonBuilder.initialRender?.()
  );

  $("clearAccButton")?.addEventListener("click", () =>
    DragonBuilder.clearAccessories?.()
  );  

  $("clearMarkingsButton")?.addEventListener("click", () =>
    DragonBuilder.clearMarkings?.()
  );

  $("importJSON")?.addEventListener("change", function () {
    const file = this.files?.[0];
    if (!file) return;

    DragonBuilder.importJSON?.(file);
    this.value = "";
  });

};
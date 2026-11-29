// LOAD PRESET INCLUDING RESET TO DEFAULT

DragonBuilder.loadPreset = async function (presetName) {
  const confirmed = await DragonBuilder.confirm(
    "This action will replace your current dragon. Continue?"
  );
  if (!confirmed) return;
  DragonBuilder.showLoadingScreen();
  await new Promise(requestAnimationFrame);
  await new Promise(resolve => setTimeout(resolve, 0));
  try {
    const url = `/proj/dragonbuilder/presets/${presetName}.json`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error status: ${response.status}`);
    }
    const preset = await response.json();
    await DragonBuilder.applyState(preset);
  } catch (err) {
    console.error("Failed to load preset:", err);
    alert("Failed to load preset.");
  }
  DragonBuilder.hideLoadingScreen();
};


// CONFIRMATION MODAL

DragonBuilder.confirm = function (message) {
  return new Promise(resolve => {
    const modal = document.getElementById("confirmModal");
    const msg = document.getElementById("confirmMessage");
    const yesBtn = document.getElementById("confirmYes");
    const noBtn = document.getElementById("confirmNo");
    if (!modal || !msg || !yesBtn || !noBtn) {
      console.warn("Confirm modal missing, falling back to native confirm.");
      resolve(window.confirm(message));
      return;
    }
    msg.textContent = message;
    modal.style.display = "flex";
    const cleanup = () => {
      modal.style.display = "none";
      yesBtn.onclick = null;
      noBtn.onclick = null;
    };
    yesBtn.onclick = () => {
      cleanup();
      resolve(true);
    };
    noBtn.onclick = () => {
      cleanup();
      resolve(false);
    };
  });
};





// CACHE PRESETS

DragonBuilder.presetCache = {};

async function fetchPreset(name) {
  if (DragonBuilder.presetCache[name]) {
    return DragonBuilder.presetCache[name];
  }
  const res = await fetch(`/presets/${name}.json`);
  const data = await res.json();
  DragonBuilder.presetCache[name] = data;
  return data;
};

// APPLY STATE  (the ONLY definition; delete the other one)

DragonBuilder.applyState = async function (state, options = {}) {
  const {
    pushHistory = true,
    redraw = true
  } = options;

  const inputs = DragonBuilder.inputs;
  const changedInputs = [];

  // Dragon name lives outside the registered inputs
  if ("dragonname" in state) {
    const nameEl = document.getElementById("dragonname");
    if (nameEl) nameEl.value = DragonBuilder.sanitizeDragonName(state.dragonname);
  }

  // Set all values first
  for (const [key, value] of Object.entries(state)) {
    if (key === "dragonname") continue;

    const input = inputs[key];
    if (!input) continue; // e.g. "...Hex" keys with no matching input

    const current = input.type === "checkbox" ? input.checked : input.value;
    if (current === value) continue;

    if (input.type === "checkbox") {
      input.checked = value;
    } else {
      input.value = value;
    }

    changedInputs.push(key);
  }

  // Then run the input rules once, with every new value in place
  DragonBuilder.applyInputRules?.();

  // Same redraw path the live listeners use
  if (redraw && changedInputs.length) {
    await DragonBuilder.redrawFromInputs(changedInputs);
  }

  if (pushHistory && changedInputs.length) {
    DragonBuilder.pushHistory?.();
  }
};
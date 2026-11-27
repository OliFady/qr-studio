(function () {
  "use strict";

  const STORAGE_KEY = "qr-studio:settings:v1";
  const LOGO_STORAGE_KEY = "qr-studio:logo:v1";
  const DEFAULT_URL = "https://behindthereels.co";
  const PREVIEW_SIZE = 640;
  const PNG_SIZE = 2048;
  const SVG_SIZE = 1024;
  const RENDER_DEBOUNCE_MS = 120;
  const MIN_CONTRAST = 4;
  const LARGE_LOGO_PERCENT = 35;

  const PRESETS = [
    { name: "Forest", dot: "#00463c", gradientOn: false, gradient: "#0b7a5c", corner: "#00463c", bg: "#ffffff" },
    { name: "Lime", dot: "#00463c", gradientOn: false, gradient: "#2f6b2a", corner: "#00352e", bg: "#e6f5c8" },
    { name: "Ink & coral", dot: "#16202e", gradientOn: false, gradient: "#16202e", corner: "#e4513b", bg: "#ffffff" },
    { name: "Dusk", dot: "#1e3a8a", gradientOn: true, gradient: "#6d28d9", corner: "#1e3a8a", bg: "#ffffff" },
    { name: "Reel", dot: "#111111", gradientOn: true, gradient: "#7a2e1f", corner: "#111111", bg: "#fff7ef" },
  ];

  const DEFAULT_SETTINGS = {
    url: DEFAULT_URL,
    dot: PRESETS[0].dot,
    gradientOn: PRESETS[0].gradientOn,
    gradient: PRESETS[0].gradient,
    corner: PRESETS[0].corner,
    bg: PRESETS[0].bg,
    dotStyle: "rounded",
    cornerFrame: "extra-rounded",
    cornerCentre: "dot",
    marginPercent: 4,
    logoSize: 25,
  };

  const elements = {
    url: document.getElementById("url"),
    urlHint: document.getElementById("url-hint"),
    chips: document.querySelectorAll(".chip[data-url]"),
    presets: document.getElementById("presets"),
    dotColor: document.getElementById("dot-color"),
    cornerColor: document.getElementById("corner-color"),
    bgColor: document.getElementById("bg-color"),
    gradientOn: document.getElementById("gradient-on"),
    gradientColor: document.getElementById("gradient-color"),
    dotStyle: document.getElementById("dot-style"),
    cornerFrame: document.getElementById("corner-frame"),
    cornerCentre: document.getElementById("corner-centre"),
    margin: document.getElementById("margin"),
    marginOut: document.getElementById("margin-out"),
    logo: document.getElementById("logo"),
    logoLabel: document.getElementById("logo-label"),
    logoRemove: document.getElementById("logo-remove"),
    logoSize: document.getElementById("logo-size"),
    logoSizeOut: document.getElementById("logo-size-out"),
    eclOut: document.getElementById("ecl-out"),
    canvas: document.getElementById("qr-canvas"),
    caption: document.getElementById("qr-caption"),
    warnings: document.getElementById("warnings"),
    downloadPng: document.getElementById("download-png"),
    downloadSvg: document.getElementById("download-svg"),
    copySvg: document.getElementById("copy-svg"),
    exportStatus: document.getElementById("export-status"),
  };

  let settings = loadSettings();
  let logoDataUrl = loadLogo();
  let logoFileName = logoDataUrl ? "Saved logo" : "";
  let renderTimer = null;

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function readStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      if (value === null) {
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, value);
      }
    } catch (error) {
      return;
    }
  }

  function loadSettings() {
    try {
      const stored = JSON.parse(readStorage(STORAGE_KEY) || "{}");
      return Object.assign({}, DEFAULT_SETTINGS, stored);
    } catch (error) {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }

  function saveSettings() {
    writeStorage(STORAGE_KEY, JSON.stringify(settings));
  }

  function loadLogo() {
    const stored = readStorage(LOGO_STORAGE_KEY);
    return stored && stored.startsWith("data:image/") ? stored : null;
  }

  function hexToRgb(hex) {
    const normalized = hex.replace("#", "");
    const value = parseInt(normalized, 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  }

  function relativeLuminance(hex) {
    const [r, g, b] = hexToRgb(hex).map(function (channel) {
      const srgb = channel / 255;
      return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrastRatio(hexA, hexB) {
    const lumA = relativeLuminance(hexA);
    const lumB = relativeLuminance(hexB);
    return (Math.max(lumA, lumB) + 0.05) / (Math.min(lumA, lumB) + 0.05);
  }

  function encodedUrl() {
    return settings.url.trim() || DEFAULT_URL;
  }

  function parseUrl(text) {
    try {
      return new URL(text);
    } catch (error) {
      return null;
    }
  }

  function fileBaseName() {
    const parsed = parseUrl(encodedUrl());
    const host = parsed ? parsed.hostname.replace(/^www\./, "") : "code";
    const slug = host.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return "qr-" + (slug || "code");
  }

  function errorCorrectionLevel() {
    return logoDataUrl ? "H" : "Q";
  }

  function buildOptions(size, type) {
    const dotsOptions = { type: settings.dotStyle, color: settings.dot };
    if (settings.gradientOn) {
      dotsOptions.gradient = {
        type: "linear",
        rotation: Math.PI / 4,
        colorStops: [
          { offset: 0, color: settings.dot },
          { offset: 1, color: settings.gradient },
        ],
      };
    }

    const options = {
      width: size,
      height: size,
      type: type,
      data: encodedUrl(),
      margin: Math.round((size * settings.marginPercent) / 100),
      qrOptions: { errorCorrectionLevel: errorCorrectionLevel() },
      dotsOptions: dotsOptions,
      backgroundOptions: { color: settings.bg },
      cornersSquareOptions: { type: settings.cornerFrame, color: settings.corner },
      cornersDotOptions: { type: settings.cornerCentre, color: settings.corner },
      imageOptions: {
        hideBackgroundDots: true,
        imageSize: settings.logoSize / 100,
        margin: Math.round(size / 160),
        crossOrigin: "anonymous",
      },
    };

    if (logoDataUrl) {
      options.image = logoDataUrl;
    }
    return options;
  }

  let previewQr = null;
  let previewLogo = null;

  function renderPreview() {
    const options = buildOptions(PREVIEW_SIZE, "svg");
    // update() deep-merges options, so a removed logo would linger without a fresh instance
    if (!previewQr || previewLogo !== logoDataUrl) {
      elements.canvas.replaceChildren();
      previewQr = new QRCodeStyling(options);
      previewQr.append(elements.canvas);
      previewLogo = logoDataUrl;
      return;
    }
    previewQr.update(options);
  }

  function collectWarnings() {
    const warnings = [];
    const dotColours = settings.gradientOn ? [settings.dot, settings.gradient] : [settings.dot];
    const weakestContrast = Math.min.apply(
      null,
      dotColours.map(function (colour) {
        return contrastRatio(colour, settings.bg);
      })
    );

    if (weakestContrast < MIN_CONTRAST) {
      warnings.push(
        "Low contrast between dots and background (" +
          weakestContrast.toFixed(1) +
          ":1). Aim for at least 4:1 so every camera can read it."
      );
    }

    const darkestDot = Math.min.apply(null, dotColours.map(relativeLuminance));
    if (darkestDot > relativeLuminance(settings.bg)) {
      warnings.push("Light dots on a dark background. Some scanner apps cannot read inverted codes.");
    }

    if (logoDataUrl && settings.logoSize > LARGE_LOGO_PERCENT) {
      warnings.push(
        "The logo covers " +
          settings.logoSize +
          "% of the code. Above 35% scans get unreliable, so test with two phones."
      );
    }

    return warnings;
  }

  function renderWarnings() {
    const warnings = collectWarnings();
    elements.warnings.innerHTML = warnings
      .map(function (message) {
        return "<li>" + escapeHtml(message) + "</li>";
      })
      .join("");
  }

  function renderUrlHint() {
    const raw = settings.url.trim();
    const hint = elements.urlHint;
    let message = "";
    let isWarning = false;

    if (!raw) {
      message = "Empty, so the preview shows " + DEFAULT_URL + ".";
    } else if (!/^https:\/\//i.test(raw)) {
      message = "This link does not start with https://. Many phones flag plain http links as unsafe.";
      isWarning = true;
    } else if (!parseUrl(raw)) {
      message = "This does not look like a valid web address.";
      isWarning = true;
    }

    hint.textContent = message;
    hint.classList.toggle("hint--warn", isWarning);
    elements.url.setAttribute("aria-invalid", isWarning ? "true" : "false");

    elements.chips.forEach(function (chip) {
      chip.setAttribute("aria-pressed", chip.dataset.url === raw ? "true" : "false");
    });
  }

  function renderPresetSelection() {
    elements.presets.querySelectorAll(".preset").forEach(function (button, index) {
      const preset = PRESETS[index];
      const matches =
        preset.dot === settings.dot &&
        preset.corner === settings.corner &&
        preset.bg === settings.bg &&
        preset.gradientOn === settings.gradientOn &&
        (!preset.gradientOn || preset.gradient === settings.gradient);
      button.setAttribute("aria-pressed", matches ? "true" : "false");
    });
  }

  function renderLogoState() {
    elements.logoRemove.hidden = !logoDataUrl;
    elements.logoLabel.textContent = logoDataUrl ? "Replace: " + logoFileName : "Upload logo or photo";
    elements.logoSize.disabled = !logoDataUrl;
    elements.eclOut.textContent = errorCorrectionLevel() === "H" ? "H (30%, logo present)" : "Q (25%)";
  }

  function renderOutputs() {
    elements.marginOut.textContent = settings.marginPercent + "%";
    elements.logoSizeOut.textContent = settings.logoSize + "%";
    elements.gradientColor.disabled = !settings.gradientOn;
    elements.caption.textContent = encodedUrl().replace(/^https?:\/\//i, "");
  }

  function render() {
    renderPreview();
    renderUrlHint();
    renderPresetSelection();
    renderLogoState();
    renderOutputs();
    renderWarnings();
    saveSettings();
  }

  function scheduleRender() {
    window.clearTimeout(renderTimer);
    renderTimer = window.setTimeout(render, RENDER_DEBOUNCE_MS);
  }

  function syncInputsFromSettings() {
    elements.url.value = settings.url;
    elements.dotColor.value = settings.dot;
    elements.cornerColor.value = settings.corner;
    elements.bgColor.value = settings.bg;
    elements.gradientOn.checked = settings.gradientOn;
    elements.gradientColor.value = settings.gradient;
    elements.dotStyle.value = settings.dotStyle;
    elements.cornerFrame.value = settings.cornerFrame;
    elements.cornerCentre.value = settings.cornerCentre;
    elements.margin.value = settings.marginPercent;
    elements.logoSize.value = settings.logoSize;
  }

  function buildPresetButtons() {
    elements.presets.innerHTML = PRESETS.map(function (preset, index) {
      const dotFill = preset.gradientOn
        ? "linear-gradient(135deg, " + preset.dot + ", " + preset.gradient + ")"
        : preset.dot;
      return (
        '<button type="button" class="preset" data-index="' +
        index +
        '" aria-pressed="false">' +
        '<span class="preset__swatch" style="background:' +
        escapeHtml(preset.bg) +
        '"><i style="background:' +
        escapeHtml(dotFill) +
        ";box-shadow:0 0 0 3px " +
        escapeHtml(preset.corner) +
        '"></i></span>' +
        escapeHtml(preset.name) +
        "</button>"
      );
    }).join("");

    elements.presets.addEventListener("click", function (event) {
      const button = event.target.closest(".preset");
      if (!button) {
        return;
      }
      const preset = PRESETS[Number(button.dataset.index)];
      Object.assign(settings, {
        dot: preset.dot,
        gradientOn: preset.gradientOn,
        gradient: preset.gradient,
        corner: preset.corner,
        bg: preset.bg,
      });
      syncInputsFromSettings();
      scheduleRender();
    });
  }

  function bindSetting(element, key, eventName, parse) {
    element.addEventListener(eventName, function () {
      settings[key] = parse ? parse(element) : element.value;
      scheduleRender();
    });
  }

  function readLogoFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      setStatus("Please choose an image file.");
      return;
    }
    const reader = new FileReader();
    reader.addEventListener("load", function () {
      logoDataUrl = reader.result;
      logoFileName = file.name;
      writeStorage(LOGO_STORAGE_KEY, logoDataUrl);
      scheduleRender();
    });
    reader.addEventListener("error", function () {
      setStatus("Could not read that image.");
    });
    reader.readAsDataURL(file);
  }

  function setStatus(message) {
    elements.exportStatus.textContent = message;
  }

  function triggerDownload(blob, fileName) {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
      URL.revokeObjectURL(objectUrl);
    }, 1000);
  }

  async function exportBlob(size, type, extension) {
    const exporter = new QRCodeStyling(buildOptions(size, type));
    return exporter.getRawData(extension);
  }

  async function svgText() {
    const blob = await exportBlob(SVG_SIZE, "svg", "svg");
    return blob.text();
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    textarea.remove();
    if (!copied) {
      throw new Error("copy failed");
    }
  }

  async function withBusyButton(button, task) {
    button.disabled = true;
    try {
      await task();
    } catch (error) {
      setStatus("Something went wrong: " + error.message);
    } finally {
      button.disabled = false;
    }
  }

  function bindExports() {
    elements.downloadPng.addEventListener("click", function () {
      withBusyButton(elements.downloadPng, async function () {
        setStatus("Rendering 2048 × 2048 PNG…");
        const blob = await exportBlob(PNG_SIZE, "canvas", "png");
        const fileName = fileBaseName() + ".png";
        triggerDownload(blob, fileName);
        setStatus("Saved " + fileName);
      });
    });

    elements.downloadSvg.addEventListener("click", function () {
      withBusyButton(elements.downloadSvg, async function () {
        const text = await svgText();
        const fileName = fileBaseName() + ".svg";
        triggerDownload(new Blob([text], { type: "image/svg+xml" }), fileName);
        setStatus("Saved " + fileName);
      });
    });

    elements.copySvg.addEventListener("click", function () {
      withBusyButton(elements.copySvg, async function () {
        await copyText(await svgText());
        setStatus("SVG copied to the clipboard.");
      });
    });
  }

  function bindControls() {
    bindSetting(elements.url, "url", "input");
    bindSetting(elements.dotColor, "dot", "input");
    bindSetting(elements.cornerColor, "corner", "input");
    bindSetting(elements.bgColor, "bg", "input");
    bindSetting(elements.gradientColor, "gradient", "input");
    bindSetting(elements.gradientOn, "gradientOn", "change", function (el) {
      return el.checked;
    });
    bindSetting(elements.dotStyle, "dotStyle", "change");
    bindSetting(elements.cornerFrame, "cornerFrame", "change");
    bindSetting(elements.cornerCentre, "cornerCentre", "change");
    bindSetting(elements.margin, "marginPercent", "input", function (el) {
      return Number(el.value);
    });
    bindSetting(elements.logoSize, "logoSize", "input", function (el) {
      return Number(el.value);
    });

    elements.chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        settings.url = chip.dataset.url;
        elements.url.value = settings.url;
        scheduleRender();
      });
    });

    elements.logo.addEventListener("change", function () {
      readLogoFile(elements.logo.files[0]);
      elements.logo.value = "";
    });

    elements.logoRemove.addEventListener("click", function () {
      logoDataUrl = null;
      logoFileName = "";
      writeStorage(LOGO_STORAGE_KEY, null);
      scheduleRender();
      elements.logo.focus();
    });

    document.getElementById("controls").addEventListener("submit", function (event) {
      event.preventDefault();
    });
  }

  buildPresetButtons();
  syncInputsFromSettings();
  bindControls();
  bindExports();
  render();
})();

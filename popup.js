const scanBtn = document.getElementById("scanImages");
const clearBtn = document.getElementById("clearImages");
const tbody = document.querySelector("#imageTable tbody");
const status = document.getElementById("status");
const stats = document.getElementById("stats");
const toggle = document.getElementById("toggleTheme");
const toggleIcon = toggle?.querySelector("i");

let currentImages = [];
let sortState = {};

// ---- Initialize default table and stats ----
setStatus('Press "Scan" to detect images.', 'fa-info-circle');
renderImages([]); 

// Utility functions
function setStatus(text, iconClass = "") {
  if (iconClass) {
    status.innerHTML = `<i class="fas ${iconClass}"></i> ${text}`;
  } else {
    status.textContent = text;
  }
}
function showLoading() {
  setStatus("Scanning images...", "fa-spinner fa-spin"); 
  tbody.innerHTML = "";
}
function hideLoading() {
  status.textContent = "";
}
function simplifyRatio(w, h) {
  const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
  return `${w / gcd(w, h)}:${h / gcd(w, h)}`;
}
async function getFileSize(url) {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return (blob.size / 1024).toFixed(1) + " kB";
  } catch {
    return "0";
  }
}

function renderImages(images) {
  currentImages = images || [];
  tbody.innerHTML = "";

  if (!images || images.length === 0) {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td colspan="8" style="text-align:center; color:var(--muted); padding:20px;">
        <i class="fas fa-info-circle"></i> No images found
      </td>`;
    tbody.appendChild(row);
    updateStats([]);
    hideLoading();
    return;
  }

  const fragment = document.createDocumentFragment();

  images.forEach((img) => {
    const tooltip = `URL: ${img.src}
Rendered: ${img.renderedWidth} × ${img.renderedHeight} px
R. Ratio: ${img.renderedRatio}
Intrinsic: ${img.intrinsicWidth} × ${img.intrinsicHeight} px
I. Ratio: ${img.intrinsicRatio}
Size: ${img.size}`;

    const row = document.createElement("tr");
    row.innerHTML = `
      <td><img src="${img.src}" alt="${img.alt}" title="${tooltip}" class="preview-img"></td>
      <td class="url-cell">
        <i class="fas fa-copy copy-icon" title="Copy URL"></i>
      </td>
      <td>${img.alt || "—"}</td>
      <td>${img.renderedWidth} × ${img.renderedHeight}</td>
      <td>${img.renderedRatio}</td>
      <td>${img.intrinsicWidth} × ${img.intrinsicHeight}</td>
      <td>${img.intrinsicRatio}</td>
      <td>${img.size}</td>`;

    const copyIcon = row.querySelector(".copy-icon");
    copyIcon.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(img.src);
        copyIcon.classList.replace("fa-copy", "fa-check");
        copyIcon.style.color = "limegreen";
        setTimeout(() => {
          copyIcon.classList.replace("fa-check", "fa-copy");
          copyIcon.style.color = "";
        }, 1000);
      } catch (err) {
        console.error("Copy failed", err);
      }
    });

    fragment.appendChild(row);
  });

  tbody.appendChild(fragment);
  updateStats(images);
  hideLoading();
}

function updateStats(images) {
  const total = images.length;

  if (total === 0) {
    stats.textContent = "Total Images: 0 | Largest: — | File Size: —";
    return;
  }

  const largest = images.reduce((a, b) => {
    return b.intrinsicWidth * b.intrinsicHeight >
      a.intrinsicWidth * a.intrinsicHeight
      ? b
      : a;
  }, images[0]);

  stats.textContent = `Total Images: ${total} | Largest: ${largest.intrinsicWidth} × ${largest.intrinsicHeight} px | File Size: ${largest.size}`;
}

/* Sorting */
function parseValue(key, val) {
  if (key === "size") return parseFloat(val) || 0;
  if (key.includes("Width") || key.includes("Height"))
    return parseInt(val) || 0;
  return val.toString().toLowerCase();
}

function sortTable(key) {
  const direction = sortState[key] === "asc" ? "desc" : "asc";
  sortState[key] = direction;

  // Remove old sort indicators
  document
    .querySelectorAll("#imageTable th")
    .forEach((th) => th.classList.remove("sorted-asc", "sorted-desc"));

  // Add current sort indicator
  const th = document.querySelector(`#imageTable th[data-key="${key}"]`);
  if (th) th.classList.add(direction === "asc" ? "sorted-asc" : "sorted-desc");

  const sorted = currentImages.slice().sort((a, b) => {
    const valA = parseValue(key, a[key]);
    const valB = parseValue(key, b[key]);
    return valA > valB
      ? direction === "asc"
        ? 1
        : -1
      : valA < valB
      ? direction === "asc"
        ? -1
        : 1
      : 0;
  });
  renderImages(sorted);
}

document.querySelectorAll("#imageTable th").forEach((th) => {
  const key = th.dataset.key;
  if (key) th.addEventListener("click", () => sortTable(key));
});

/* Load previous scan */
chrome.storage.local.get(["scannedImages"], ({ scannedImages }) => {
  if (scannedImages && scannedImages.length > 0) {
    renderImages(scannedImages);
    setStatus("Loaded previous scan", "fa-check");
  }
});

/* Scan & Clear Buttons */
scanBtn.addEventListener("click", async () => {
  showLoading();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ["content_script.js"],
  });
  chrome.tabs.sendMessage(tab.id, { action: "getImages" }, (res) => {
    if (chrome.runtime.lastError) {
      setStatus("Scan failed", "fa-times-circle");
      return;
    }
    if (res && res.images && res.images.length > 0) {
      chrome.storage.local.set({ scannedImages: res.images });
      renderImages(res.images);
    } else setStatus("No images found", "fa-exclamation-circle");;
  });
});

clearBtn.addEventListener("click", () => {
  chrome.storage.local.remove("scannedImages", () => {
    tbody.innerHTML = "";
    updateStats([]);
    setStatus("Scan cleared", "fa-trash-alt");
  });
});

/* Theme Toggle */
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("theme", theme);
  if (toggleIcon)
    toggleIcon.className = theme === "dark" ? "fas fa-sun" : "fas fa-moon";
}

applyTheme(localStorage.getItem("theme") || "dark");

toggle?.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  applyTheme(current === "dark" ? "light" : "dark");
});

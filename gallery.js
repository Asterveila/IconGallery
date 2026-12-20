function applyDynamicScale() {
  const isMobile =
	/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
	  navigator.userAgent,
	);

  if (!isMobile) {
	document.body.style.zoom = 0.9;
	return;
  }

  const winWidth = window.innerWidth;
  const winHeight = window.innerHeight;

  if (winHeight > winWidth) {
	let scale = winWidth / 1450;
	document.body.style.zoom = scale;
  } else {
	const baseWidth = 1920 / 0.9;
	const baseHeight = 947 / 0.9;
	let scale = Math.min(winWidth / baseWidth, winHeight / baseHeight);

	if (winWidth <= 900) {
	  scale += 0.1;
	}
	document.body.style.zoom = scale;
  }
}
window.addEventListener("resize", applyDynamicScale);
applyDynamicScale();

let currentIcons = [];
let currentView = "list";
let activeGamemode = "all";
let currentPage = 1;
let totalPages = 1;
let totalIcons = 0;
const iconsPerPage = 12;
let currentRequestToken = 0;
let API_BASE = "";

// ----------------------------------
// GEEDEE DOT SEE ES ES HELPERS
// ----------------------------------
function openPopup(popupId) {
  const popup = document.getElementById(popupId);
  if (!popup.open) popup.showModal();
}

function closePopup(popupId) {
  document.getElementById(popupId).close();
}

function setGoldText(element, text) {
  element.textContent = text;
  element.dataset.text = text;
}

const GAMEMODE_NAMES = ["Cube", "Ship", "Ball", "UFO", "Wave", "Robot", "Spider", "Swing", "Jetpack"];
const DEFAULT_FILENAME_TEMPLATE = "{iconName}-({iconFilenames})";

const ORDER_TO_API = { newest: "recent", downloads: "downloads", "name-asc": "name", "name-desc": "name-desc", "author-asc": "author" };
const PROJECT_TO_API = { all: "all", has_project: "has", no_project: "none" };

document.addEventListener("DOMContentLoaded", async () => {
  try {
	const res = await fetch("assets/API_BASE.txt");
	if (res.ok) {
	  API_BASE = (await res.text()).trim();
	} else {
	  console.warn("Failed to load API_BASE.txt");
	}
  } catch (err) {
	console.error("Error fetching API_BASE.txt:", err);
  }

  loadSettings();
  setupControls();
  fillAuthorFilter();
  fetchIcons();
});

function loadSettings() {
  document.getElementById("customFilename").value =
	localStorage.getItem("gdGalleryFilename") || DEFAULT_FILENAME_TEMPLATE;
}

function setupControls() {
  document
	.getElementById("btnDismissWarning")
	?.addEventListener("click", () => {
	  document.getElementById("portraitWarning").style.display = "none";
	});

  // search
  document.getElementById("btnOpenSearch").addEventListener("click", () => {
	openPopup("searchPopup");
  });
  document.getElementById("btnCloseSearch").addEventListener("click", () => {
	closePopup("searchPopup");
  });
  document.getElementById("btnRunSearch").addEventListener("click", () => {
	closePopup("searchPopup");
	applyFilters();
  });

  // settings
  document.getElementById("btnOpenSettings").addEventListener("click", () => {
	openPopup("settingsPopup");
  });
  document.getElementById("btnCloseSettings").addEventListener("click", () => {
	closePopup("settingsPopup");
  });
  document.getElementById("btnSaveSettings").addEventListener("click", () => {
	localStorage.setItem(
	  "gdGalleryFilename",
	  document.getElementById("customFilename").value,
	);
	closePopup("settingsPopup");
  });

  // popups
  document.getElementById("btnInfoFilename").addEventListener("click", () => {
	openPopup("filenameInfoPopup");
  });
  document
	.getElementById("btnCloseFilenameInfo")
	.addEventListener("click", () => {
	  closePopup("filenameInfoPopup");
	});

  // page controls
  document
	.getElementById("btnPrevPage")
	.addEventListener("click", () => goToPage(currentPage - 1));
  document
	.getElementById("btnNextPage")
	.addEventListener("click", () => goToPage(currentPage + 1));

  // goto page
  document.getElementById("btnOpenPagePopup").addEventListener("click", () => {
	openPopup("pagePopup");
	document.getElementById("pageInput").focus();
  });

  document.getElementById("btnClosePage").addEventListener("click", () => {
	closePopup("pagePopup");
  });

  document.getElementById("btnRunPage").addEventListener("click", () => {
	const pageNum = parseInt(document.getElementById("pageInput").value);
	if (!isNaN(pageNum)) goToPage(pageNum);

	closePopup("pagePopup");
	document.getElementById("pageInput").value = ""; // clear input
  });

  // filename input
  const fnInput = document.getElementById("customFilename");
  const fnHigh = document.getElementById("filenameHighlight");
  function updateHighlight() {
	const val = fnInput.value;
	const safeVal = escHtml(val);
	fnHigh.innerHTML = safeVal.replace(
	  /({iconName}|{iconAuthor}|{iconFilenames}|{gamemode}|{format})/g,
	  '<span style="color: #ffee00;">$1</span>',
	);
  }

  fnInput.addEventListener("input", updateHighlight);
  fnInput.addEventListener(
	"scroll",
	() => (fnHigh.scrollLeft = fnInput.scrollLeft),
  );
  updateHighlight();

  document
	.getElementById("authorFilter")
	.addEventListener("change", applyFilters);
  document
	.getElementById("formatFilter")
	.addEventListener("change", applyFilters);
  document
	.getElementById("projectFilter")
	.addEventListener("change", applyFilters);
  document
	.getElementById("orderFilter")
	.addEventListener("change", applyFilters);

  document
	.getElementById("viewGrid")
	.addEventListener("click", () => setView("grid"));
  document
	.getElementById("viewList")
	.addEventListener("click", () => setView("list"));

  document.querySelectorAll(".mode-btn").forEach((btn) => {
	btn.addEventListener("click", () => {
	  document
		.querySelectorAll(".mode-btn")
		.forEach((b) => b.classList.remove("active"));
	  btn.classList.add("active");
	  activeGamemode = btn.dataset.mode;
	  applyFilters();
	});
  });
}

// ----------------------------------
// NEW ICON LOADING THAT DOESNT SUCK AS MUCH ASS
// ----------------------------------
function buildIndexQuery() {
  const searchText = document.getElementById("searchInput").value.trim();
  const author = document.getElementById("authorFilter").value;
  const format = document.getElementById("formatFilter").value;
  const project = document.getElementById("projectFilter").value;
  const order = document.getElementById("orderFilter").value;

  const params = new URLSearchParams({
	page: currentPage,
	perPage: iconsPerPage,
	order: ORDER_TO_API[order] || "recent",
  });
  if (activeGamemode !== "all") params.set("mode", activeGamemode);
  if (author) params.set("artist", author);
  if (format) params.set("format", format);
  if (project && project !== "all") params.set("project", PROJECT_TO_API[project]);
  if (searchText) params.set("q", searchText);
  return params.toString();
}

async function fetchIcons() {
  const requestToken = ++currentRequestToken;

  document.getElementById("iconGrid").innerHTML = "";
  document.getElementById("emptyState").style.display = "none";
  setLoadingState("loading");

  try {
	const response = await fetch(`${API_BASE}/api/index?${buildIndexQuery()}`);
	if (!response.ok) {
	  const errorBody = await response.json().catch(() => ({}));
	  throw new Error(errorBody.error || `API responded with HTTP ${response.status}`);
	}
	const data = await response.json();
	if (requestToken !== currentRequestToken) return;

	currentIcons = data.icons;
	totalPages = data.totalPages;
	totalIcons = data.totalIcons;

	if (currentIcons.length === 0 && totalIcons > 0 && currentPage > totalPages) {
	  currentPage = totalPages;
	  return fetchIcons();
	}
  } catch (err) {
	if (requestToken !== currentRequestToken) return;
	console.error("Could not load icons:", err);
	setLoadingState("error", err.message);
	return;
  }

  setLoadingState("done");
  renderGallery();
}

function goToPage(pageNumber) {
  const targetPage = Math.min(Math.max(pageNumber, 1), totalPages);
  if (targetPage === currentPage) return;
  currentPage = targetPage;
  fetchIcons();
}

// ----------------------------------
// NEW FILTERING THAT is kinda the same actually
// ----------------------------------
function applyFilters() {
  currentPage = 1;
  fetchIcons();
}

async function fillAuthorFilter() {
  const select = document.getElementById("authorFilter");
  try {
	const response = await fetch(`${API_BASE}/api/get-authors?rank=alphabetical`);
	if (!response.ok) throw new Error(`HTTP ${response.status}`);
	const { authors } = await response.json();

	select.innerHTML = '<option value="">All Authors</option>';
	authors.forEach((authorName) => {
	  const option = document.createElement("option");
	  option.value = option.textContent = authorName;
	  select.appendChild(option);
	});
  } catch (err) {
	console.warn("Could not load the author list:", err);
  }
}

// ----------------------------------
// VIEW TOGGLING
// ----------------------------------
function setView(view) {
  currentView = view;
  document.getElementById("iconGrid").className = "icon-grid view-" + view;
  document
	.getElementById("viewGrid")
	.classList.toggle("active", view === "grid");
  document
	.getElementById("viewList")
	.classList.toggle("active", view === "list");
}

// ----------------------------------
// RENDERING FUNCS
// ----------------------------------
function renderGallery() {
  const grid = document.getElementById("iconGrid");
  const empty = document.getElementById("emptyState");
  grid.innerHTML = "";

  if (totalIcons === 0) {
	empty.style.display = "flow-root";
	document.getElementById("btnPrevPage").style.display = "none";
	document.getElementById("btnNextPage").style.display = "none";
		setGoldText(document.getElementById("statsLabel"), `Showing 0 through 0 out of 0`);
	document.getElementById("pageBtnText").textContent = "0";
	return;
  }
  empty.style.display = "none";

  const startIndex = (currentPage - 1) * iconsPerPage;
  const endIndex = startIndex + currentIcons.length;

	setGoldText(
		document.getElementById("statsLabel"),
		`Showing ${startIndex + 1} through ${endIndex} out of ${totalIcons}`,
	);
  document.getElementById("pageBtnText").textContent = currentPage;
  document.getElementById("btnPrevPage").style.display =
	currentPage > 1 ? "block" : "none";
  document.getElementById("btnNextPage").style.display =
	currentPage < totalPages ? "block" : "none";

  for (const icon of currentIcons) grid.appendChild(buildCard(icon));
}

function buildCard(icon) {
  const card = document.createElement("div");
  card.className = "icon-card";
  card.dataset.iconId = icon.filename;

  const collaborators = icon.collaborators || [];
  const collabStr = collaborators.length
		? ` <span class="gd-pusab">&amp;</span> <a href="https://gdbrowser.com/u/${encodeURIComponent(collaborators[0])}" target="_blank" style="text-decoration: none;" class="gd-goldfont" data-text="${escHtml(collaborators.join(", "))}">${escHtml(collaborators.join(", "))}</a>`
	: "";
  const desc = icon.description?.trim() || "[No description provided]";

  const gamemodeName = GAMEMODE_NAMES[icon.gamemode] || "Unknown";
  const typeClass = `tag-${gamemodeName.toLowerCase()}`;
  const formatClass = `tag-${icon.formatId}`;

  const projectTag = icon.hasProjectFiles
	? `<span class="tag tag-project">Project Files</span>`
	: "";
  const projectBtn = icon.hasProjectFiles
	? `<button class="gd-text-btn gd-text-btn--pink project-btn" style="font-size: 22px; margin-top: 10px;"><span class="gd-pusab">Get Project</span></button>`
	: "";

  card.innerHTML = `
		<div class="card-canvas-wrap">
			<div class="loader-placeholder"></div>
		</div>
		<div class="card-info">
			<p class="card-name gd-pusab">${escHtml(icon.iconName)}</p>
				<p class="card-author"><span class="gd-pusab">by</span> <a href="https://gdbrowser.com/u/${encodeURIComponent(icon.author)}" target="_blank" class="gd-goldfont" data-text="${escHtml(icon.author)}" style="text-decoration: none;">${escHtml(icon.author)}</a>${collabStr}</p>
			<p class="card-desc gd-chatfont">${escHtml(desc)}</p>
			<div class="card-tags">
				<span class="tag ${typeClass}">${escHtml(gamemodeName)}</span>
				<span class="tag ${formatClass}">${escHtml(icon.formatId)}</span>
				${projectTag}
				<div class="dl-count-box gd-pusab">
					<img src="assets/downloadsIcon.png" class="dl-icon"> <span class="dl-count-number">${icon.downloads}</span>
				</div>
			</div>
			<div class="btn-container">
				<button class="gd-text-btn gd-text-btn--cyan download-btn" style="font-size: 26px;"><span class="gd-pusab">Download</span></button>
				${projectBtn}
			</div>
		</div>
	`;

  card
	.querySelector(".download-btn")
	.addEventListener("click", () => downloadIcon(icon));
  if (icon.hasProjectFiles) {
	card
	  .querySelector(".project-btn")
	  .addEventListener("click", () => downloadProjectFiles(icon));
  }

  const canvasWrap = card.querySelector(".card-canvas-wrap");
  const previewImage = document.createElement("img");
  previewImage.classList.add("icon-canvas");
  // previewImage.style.width = "100%";
  previewImage.alt = `${icon.iconName} preview`;
  previewImage.addEventListener("load", () => {
	canvasWrap.innerHTML = "";
	canvasWrap.appendChild(previewImage);
  });
  previewImage.addEventListener("error", () => {
	console.warn("Preview failed to load for", icon.filename);
  });
  previewImage.src = icon.previewUrl;

  return card;
}
// ----------------------------------
// ICON & FILES DOWNLOADING
// ----------------------------------
async function downloadIcon(icon) {
  try {
	const response = await fetch(
	  `${API_BASE}/api/sprites/${encodeURIComponent(icon.filename)}`,
	);
	if (response.status === 429)
	  throw new Error("Too many downloads at once, please wait a minute and try again.");
	if (!response.ok) throw new Error(`API responded with HTTP ${response.status}`);
	const spritesZip = await response.blob();

	const template =
	  document.getElementById("customFilename").value || DEFAULT_FILENAME_TEMPLATE;
	const sheetName = template.includes("{iconFilenames}")
	  ? await readSheetName(spritesZip)
	  : "";

	let baseName = template
	  .replace(/{iconName}/g, icon.iconName.replace(/ /g, "_"))
	  .replace(/{iconAuthor}/g, icon.author.replace(/ /g, "_"))
	  .replace(/{iconFilenames}/g, sheetName)
	  .replace(/{gamemode}/g, GAMEMODE_NAMES[icon.gamemode] || "")
	  .replace(/{format}/g, icon.formatId);
	baseName = baseName.replace(/[^a-zA-Z0-9_\-\(\)\[\]\s]/g, "");
	if (!baseName.trim()) baseName = icon.filename.replace(/\.gdicon$/i, "");

	triggerDownload(spritesZip, baseName + ".zip");

	icon.downloads += 1;
	const countElement = document.querySelector(
	  `.icon-card[data-icon-id="${CSS.escape(icon.filename)}"] .dl-count-number`,
	);
	if (countElement) countElement.textContent = icon.downloads;
  } catch (e) {
	console.error("Failed to download icon:", e);
	alert("Failed to download this icon. " + e.message);
  }
}

async function readSheetName(spritesZipBlob) {
  const zip = await JSZip.loadAsync(spritesZipBlob);
  const sheetPng = zip.file(/\.png$/i)[0];
  return sheetPng ? sheetPng.name.replace(/-(uhd|hd)\.png$/i, "").replace(/\.png$/i, "") : "";
}

async function downloadProjectFiles(icon) {
  const baseName = icon.iconName
	.replace(/[^a-zA-Z0-9_\- ]/g, "")
	.replace(/\s+/g, "_");
  try {
	const response = await fetch(
	  `${API_BASE}/api/project/${encodeURIComponent(icon.filename)}`,
	);
	if (!response.ok) {
	  const errorBody = await response.json().catch(() => ({}));
	  throw new Error(errorBody.error || `API responded with HTTP ${response.status}`);
	}
	triggerDownload(await response.blob(), (baseName || "icon") + "_ProjectFiles.zip");
  } catch (e) {
	console.error("Failed to download project files:", e);
	alert("Failed to download project files. " + e.message);
  }
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// other shit bro
function setLoadingState(state, errorMsg = "") {
  const loading = document.getElementById("loadingState");
  const empty = document.getElementById("emptyState");

  loading.style.display = state === "loading" ? "flow-root" : "none";

  if (state === "error") {
	empty.style.display = "flow-root";
	empty.innerHTML = `
			<p>⚠ Could not load icons.</p>
			<p style="font-size:0.8rem;margin-top:8px;color:#ff8c8c">${escHtml(errorMsg)}</p>
			<p style="font-size:0.8rem;margin-top:8px">Check your connection and try reloading the page.</p>
		`;
  } else {
	empty.innerHTML = "<p>No icons found.</p>";
  }
}

function escHtml(str) {
  if (!str) return "";
  return String(str)
	.replace(/&/g, "&amp;")
	.replace(/</g, "&lt;")
	.replace(/>/g, "&gt;")
	.replace(/"/g, "&quot;");
}

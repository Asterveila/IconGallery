(() => {
	const list = document.getElementById("newsList");
	const pageLabel = document.getElementById("newsPageLabel");
	const previousButton = document.getElementById("btnNewsPrevious");
	const nextButton = document.getElementById("btnNewsNext");
	let currentPage = 1;
	let totalPages = 1;
	let activeType = "";
	let searchQuery = "";
	let latestRequest = 0;
	pageLabel.className = "gd-goldfont";

	function copyArrow(targetButton, sourceId, idPrefix) {
		const sourceMarkup = document.getElementById(sourceId).innerHTML;
		targetButton.innerHTML = sourceMarkup.replaceAll(idPrefix, `news-${idPrefix}`);
	}
	copyArrow(previousButton, "btnPrevPage", "navprev");
	copyArrow(nextButton, "btnNextPage", "navnext");

	const goldText = (text, extraClass = "") =>
		`<span class="gd-goldfont ${extraClass}" data-text="${escHtml(text)}">${escHtml(text)}</span>`;
	const pusabText = (text) => `<span class="gd-pusab">${escHtml(text)}</span>`;

	const avatarHtml = (url) => url ? `<img class="news-avatar" src="${escHtml(url)}" alt="">` : "";

	const markdown = (text) => escHtml(text)
		.replace(/(^|\s)-#\s+(.*)/g, '$1<small class="news-subtext">$2</small>')
		.replace(/\*\*\*(.+?)\*\*\*/g, "<b><i>$1</i></b>")
		.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
		.replace(/\*(.+?)\*/g, "<i>$1</i>");

	function stickersHtml(media = []) {
		if (!media.length) return "";
		const images = media.map(url =>
			`<img class="news-sticker" src="${escHtml(url)}" alt="Attachment" loading="lazy">`).join("");
		return `<div class="news-stickers">${images}</div>`;
	}

	function commentHtml(comment) {
		return `<div class="news-comment"><p>${avatarHtml(comment.avatar)}${goldText(`${comment.name}:`)} <span class="gd-pusab">${markdown(comment.text)}</span></p>${stickersHtml(comment.media)}</div>`;
	}

	const TYPES = {
		accept: { title: "ICON ACCEPTED!", verb: "Accepted", sprite: "iconAccepted" },
		reject: { title: "ICON REJECTED...", verb: "Rejected", sprite: "iconRejected" },
		unlist: { title: "ICON UNLISTED...", verb: "Unlisted", sprite: "iconUnlisted" },
		relist: { title: "ICON RELISTED!", verb: "Relisted", sprite: "iconRelisted" },
		remove: { title: "ICON REMOVED...", verb: "Removed", sprite: "iconRemoved" }
	};

	function cellHtml(entry) {
		const comments = entry.comments.map(commentHtml).join("");
		const details = TYPES[entry.type];
		if (!details) {
			return `<li class="news-cell"><h3 class="gd-chatfont">Admin message</h3>${comments}</li>`;
		}
		const reason = entry.type === "accept" ? "" :
			`<p class="gd-chatfont"><b>Reason:</b> ${markdown(entry.reason)}</p>${stickersHtml(entry.media)}`;
		return `<li class="news-cell">
			<div class="news-main">
				<img class="news-image" src="assets/${details.sprite}.png" alt="">
				<div class="news-details">
					<h3>${goldText(details.title, `news-title--${entry.type}`)}</h3>
					<p>${pusabText(entry.iconName)} ${goldText(`by ${entry.author}`)}</p>
					<p>${pusabText(`${details.verb} by`)} ${avatarHtml(entry.adminAvatar)} ${goldText(entry.admin)}</p>
					${reason}
				</div>
			</div>
			${comments ? `<div class="news-comments"><h4 class="gd-chatfont">Extra comments:</h4>${comments}</div>` : ""}
		</li>`;
	}

	async function loadPage(page) {
		const requestNumber = ++latestRequest;
		list.innerHTML = `<li class="news-cell">Loading...</li>`;
		previousButton.disabled = nextButton.disabled = true;
		try {
			const parameters = new URLSearchParams({ page, type: activeType, q: searchQuery });
			const response = await fetch(`${API_BASE}/api/news?${parameters}`);
			if (!response.ok) throw new Error(response.status);
			const data = await response.json();
			if (requestNumber !== latestRequest) return;
			currentPage = data.page;
			totalPages = data.totalPages;
			document.getElementById("newsPageButtonText").textContent = data.page;
			list.innerHTML = data.entries.map(cellHtml).join("") || `<li class="news-cell">No news yet.</li>`;
			list.scrollTop = 0;
			pageLabel.textContent = pageLabel.dataset.text = `${data.page} / ${data.totalPages}`;
			previousButton.disabled = data.page <= 1;
			nextButton.disabled = data.page >= data.totalPages;
		} catch {
			list.innerHTML = `<li class="news-cell">Failed to load news... Close and reopen to retry.</li>`;
		}
	}

	document.getElementById("btnOpenNews").addEventListener("click", () => { openPopup("newsPopup"); loadPage(1); });
	document.getElementById("btnCloseNews").addEventListener("click", () => closePopup("newsPopup"));
	const element = (id) => document.getElementById(id);
	const filterButtons = document.querySelectorAll(".news-filter");
	filterButtons.forEach(button => button.addEventListener("click", () => {
		activeType = button.dataset.type;
		filterButtons.forEach(other => {
			const selected = other === button;
			other.classList.toggle("gd-profile-btn--blue", selected);
			other.classList.toggle("gd-profile-btn--gray", !selected);
			other.setAttribute("aria-pressed", selected);
		});
		loadPage(1);
	}));

	function setupPrompt(popupId, openId, closeId, runId, inputId, action) {
		const run = () => { action(element(inputId).value); closePopup(popupId); };
		element(openId).addEventListener("click", () => { openPopup(popupId); element(inputId).focus(); });
		element(closeId).addEventListener("click", () => closePopup(popupId));
		element(runId).addEventListener("click", run);
		element(inputId).addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); run(); } });
	}
	setupPrompt("newsPagePopup", "btnNewsGoTo", "btnCloseNewsPage", "btnRunNewsPage", "newsPageInput",
		value => loadPage(Math.min(totalPages, Math.max(1, parseInt(value, 10) || 1))));
	setupPrompt("newsSearchPopup", "btnNewsSearch", "btnCloseNewsSearch", "btnRunNewsSearch", "newsSearchInput",
		value => { searchQuery = value.trim(); loadPage(1); });

	list.addEventListener("click", event => {
		const sticker = event.target.closest(".news-sticker");
		if (!sticker) return;
		element("attachmentImage").src = sticker.src;
		openPopup("attachmentPopup");
	});
	element("btnCloseAttachment").addEventListener("click", () => closePopup("attachmentPopup"));

	previousButton.addEventListener("click", () => loadPage(currentPage - 1));
	nextButton.addEventListener("click", () => loadPage(currentPage + 1));

	const newsPopup = element("newsPopup");
	const newsTools = newsPopup.querySelector(".news-tools");
	const newsBody = newsPopup.querySelector(".gd-popup__body");
	const phoneLayout = window.matchMedia("(max-width: 900px) and (orientation: portrait)");

	function applyPhoneLayout() {
		newsPopup.style.setProperty("--page-zoom", document.body.style.zoom || 1);
		if (phoneLayout.matches) {
			newsBody.insertBefore(newsTools, previousButton.parentElement);
		} else {
			newsPopup.insertBefore(newsTools, newsBody);
		}
	}
	window.addEventListener("resize", applyPhoneLayout);
	applyPhoneLayout();
})();

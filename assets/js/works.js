/* =========================================================
   作品一覧：スプレッドシート（GAS 経由）から読み込み、
   カード表示・絞り込み・詳細モーダル・ブラウザで遊ぶ を担当する
   ========================================================= */
(() => {
    const GAS_WEB_APP_URL =
        "https://script.google.com/macros/s/AKfycbzDPYAze5wvvt-4CNZUQ7LSZNLAtIB_74_TMsvKcZiz1oRaosQJcocEU07aFd4Qef_yDw/exec";

    const PLACEHOLDER_COLORS = [
        ["#d9f1ee", "#fbe3d8"],
        ["#fbe3d8", "#f6e7b8"],
        ["#e4e0f5", "#d9f1ee"],
        ["#f6e7b8", "#dcefd8"],
    ];

    const state = {
        works: [],
        filter: { type: "all", value: "", label: "" },
        loaded: false,
        listeners: [],
    };

    /* ---------- データ ---------- */

    async function loadWorks() {
        renderSkeleton(6);
        try {
            const endpoint = `${GAS_WEB_APP_URL}${GAS_WEB_APP_URL.includes("?") ? "&" : "?"}action=works`;
            const response = await fetch(endpoint);
            const result = await response.json();
            if (!response.ok || !result.ok || !Array.isArray(result.items)) {
                throw new Error("invalid response");
            }

            state.works = result.items.map(normalizeWork).filter((work) => work.title);
            state.loaded = true;
            renderFilters();
            renderWorks();
            state.listeners.forEach((callback) => callback(state.works));
        } catch (error) {
            console.error(error);
            renderStatus("作品一覧を読み込めませんでした。時間をおいて、もう一度開いてください。", true);
        }
    }

    function normalizeWork(raw, index) {
        const links = parseLinks(raw.links);
        return {
            id: index + 1,
            title: String(raw.title || "").trim(),
            date: formatDate(raw.date),
            role: parseList(raw.role),
            summary: String(raw.summary || "").trim(),
            craft: String(raw.craft || "").trim(),
            story: String(raw.story || "").trim(),
            links,
            imageUrl: toImageUrl(raw.imageUrl),
            tech: parseList(raw.tech),
            tags: parseList(raw.tags),
            playUrl: detectPlayUrl(raw.embedUrl, links),
        };
    }

    // シートで日付として解釈されたセル（ISO 形式の文字列）は、日本時間の「年/月」に直す
    function formatDate(value) {
        const text = String(value || "").trim();
        if (/^\d{4}-\d{2}-\d{2}T/.test(text)) {
            const date = new Date(text);
            if (!Number.isNaN(date.getTime())) {
                const parts = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit" }).formatToParts(date);
                const year = parts.find((part) => part.type === "year")?.value;
                const month = parts.find((part) => part.type === "month")?.value;
                return `${year}/${month}`;
            }
        }
        return text;
    }

    function parseList(value) {
        return String(value || "")
            .split(/[、,\n]/)
            .map((item) => item.trim())
            .filter(Boolean);
    }

    function parseLinks(value) {
        return String(value || "")
            .split(/[\n,]/)
            .map((part) => part.trim())
            .filter(Boolean)
            .map((part) => {
                const [label, url] = part.split("|").map((item) => (item || "").trim());
                return label || url ? { label: label || "Link", url: url || "" } : null;
            })
            .filter(Boolean);
    }

    function toImageUrl(value) {
        const raw = String(value || "").trim();
        if (!raw) {
            return "";
        }
        if (/^https?:\/\//i.test(raw)) {
            return raw;
        }
        // URL でない値は Google Drive のファイル ID として扱う
        return `https://drive.google.com/thumbnail?id=${encodeURIComponent(raw)}&sz=w1200`;
    }

    // GitHub Pages で公開されている作品はポートフォリオ内で遊べるようにする。
    // embedUrl 列があればそれを優先し、なければリンクの中から *.github.io の URL を探す。
    function detectPlayUrl(explicitUrl, links) {
        const candidates = [String(explicitUrl || "").trim(), ...links.map((link) => link.url)];
        for (const candidate of candidates) {
            if (!candidate) {
                continue;
            }
            let url;
            try {
                url = new URL(candidate);
            } catch (error) {
                continue;
            }
            const host = url.hostname.toLowerCase();
            const isPages = url.protocol === "https:" && host.endsWith(".github.io");
            const isRoot = url.pathname === "/" || url.pathname === "";
            if (isPages && !isRoot) {
                url.hostname = host;
                if (!url.pathname.endsWith("/") && !/\.[a-z0-9]+$/i.test(url.pathname)) {
                    url.pathname += "/";
                }
                return url.toString();
            }
        }
        return "";
    }

    /* ---------- 絞り込み ---------- */

    function matchesFilter(work, filter = state.filter) {
        if (filter.type === "play") {
            return Boolean(work.playUrl);
        }
        if (filter.type === "tag") {
            return work.tags.includes(filter.value);
        }
        if (filter.type === "tech") {
            return filter.matcher ? filter.matcher(work) : false;
        }
        return true;
    }

    function setFilter(filter) {
        state.filter = filter;
        renderFilters();
        renderWorks();
    }

    function popularTags(limit = 6) {
        const counts = new Map();
        state.works.forEach((work) => work.tags.forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1)));
        return [...counts.entries()]
            .filter(([, count]) => count >= 2)
            .sort((a, b) => b[1] - a[1])
            .slice(0, limit);
    }

    /* ---------- 描画 ---------- */

    function grid() {
        return document.getElementById("worksGrid");
    }

    function renderStatus(message, isError = false) {
        const el = grid();
        if (!el) {
            return;
        }
        el.removeAttribute("aria-busy");
        el.innerHTML = `<p class="works-status${isError ? " is-error" : ""}">${escapeHtml(message)}</p>`;
    }

    function renderSkeleton(count) {
        const el = grid();
        if (!el) {
            return;
        }
        el.setAttribute("aria-busy", "true");
        el.innerHTML = Array.from({ length: count })
            .map(
                () => `
                <div class="work-skeleton" aria-hidden="true">
                    <div class="sk-thumb"></div>
                    <div class="sk-body"><div class="sk-line"></div><div class="sk-line"></div><div class="sk-line"></div></div>
                </div>`
            )
            .join("");
    }

    function renderFilters() {
        const wrap = document.getElementById("workFilters");
        if (!wrap || !state.loaded) {
            return;
        }

        const playable = state.works.filter((work) => work.playUrl).length;
        const chips = [
            { type: "all", value: "", label: "すべて", count: state.works.length },
            { type: "play", value: "", label: "▶ ブラウザで遊べる", count: playable },
            ...popularTags().map(([tag, count]) => ({ type: "tag", value: tag, label: tag, count })),
        ];

        const current = state.filter;
        let html = chips
            .map((chip) => {
                const pressed = current.type === chip.type && (chip.type !== "tag" || current.value === chip.value);
                return `<button class="filter-chip" type="button" aria-pressed="${pressed}" data-type="${chip.type}" data-value="${escapeHtml(chip.value)}">${escapeHtml(chip.label)} <span class="count">${chip.count}</span></button>`;
            })
            .join("");

        if (current.type === "tech") {
            html += `<button class="filter-chip is-tech" type="button" aria-pressed="true" data-type="all" data-value="" aria-label="${escapeHtml(current.label)} の絞り込みを解除">${escapeHtml(current.label)} の作品 <i class="fas fa-xmark" aria-hidden="true"></i></button>`;
        }

        wrap.innerHTML = html;
        wrap.querySelectorAll(".filter-chip").forEach((button) => {
            button.addEventListener("click", () => {
                setFilter({ type: button.dataset.type, value: button.dataset.value, label: button.textContent.trim() });
            });
        });
    }

    function placeholderStyle(work) {
        const [a, b] = PLACEHOLDER_COLORS[work.id % PLACEHOLDER_COLORS.length];
        return `--ph-a: ${a}; --ph-b: ${b};`;
    }

    function renderWorks() {
        const el = grid();
        if (!el) {
            return;
        }
        el.removeAttribute("aria-busy");

        const visible = state.works.filter((work) => matchesFilter(work));
        if (visible.length === 0) {
            renderStatus("この条件の作品はまだありません。");
            return;
        }

        const highlight = state.filter.type === "tech" ? state.filter.matchTag : null;

        el.innerHTML = visible
            .map((work, index) => {
                const tags = [...work.tech, ...work.tags.filter((tag) => !work.tech.includes(tag))].slice(0, 5);
                const thumb = work.imageUrl
                    ? `<img src="${escapeHtml(work.imageUrl)}" alt="" loading="lazy" />`
                    : `<div class="work-thumb-placeholder" style="${placeholderStyle(work)}">${escapeHtml(Array.from(work.title)[0] || "?")}</div>`;
                return `
                <article class="work-card" style="--i: ${index}" data-work-id="${work.id}" role="button" tabindex="0" aria-label="${escapeHtml(work.title)} の詳細を開く">
                    <div class="work-thumb">
                        ${thumb}
                        ${work.playUrl ? `<span class="work-badge">▶ ブラウザで遊べる</span>` : ""}
                    </div>
                    <div class="work-body">
                        ${work.date ? `<p class="work-date">${escapeHtml(work.date)}</p>` : ""}
                        <h3 class="work-title">${escapeHtml(work.title)}</h3>
                        <p class="work-summary">${escapeHtml(work.summary)}</p>
                        <div class="tag-list">
                            ${tags
                                .map((tag) => `<span class="tag${highlight && highlight(tag) ? " is-match" : ""}">${escapeHtml(tag)}</span>`)
                                .join("")}
                        </div>
                    </div>
                </article>`;
            })
            .join("");

        el.querySelectorAll(".work-card").forEach((card) => {
            const open = () => {
                const work = state.works.find((item) => item.id === Number(card.dataset.workId));
                if (work) {
                    openModal(work, card);
                }
            };
            card.addEventListener("click", open);
            card.addEventListener("keydown", (event) => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    open();
                }
            });
        });
    }

    /* ---------- 詳細モーダル ---------- */

    let lastTrigger = null;

    function narrative(title, text) {
        const lines = String(text || "")
            .split(/\r?\n+/)
            .map((line) => line.trim())
            .filter(Boolean);
        if (lines.length === 0) {
            return "";
        }
        const body =
            lines.length === 1
                ? `<p>${escapeHtml(lines[0])}</p>`
                : `<ul>${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`;
        return `<section class="detail-block"><h3>${escapeHtml(title)}</h3>${body}</section>`;
    }

    function tagBlock(title, items) {
        if (!items.length) {
            return "";
        }
        return `<section class="detail-block"><h3>${escapeHtml(title)}</h3><div class="tag-list">${items
            .map((item) => `<span class="tag">${escapeHtml(item)}</span>`)
            .join("")}</div></section>`;
    }

    function openModal(work, trigger) {
        const modal = document.getElementById("workModal");
        const body = document.getElementById("modalBody");
        const title = document.getElementById("modalTitle");
        if (!modal || !body || !title) {
            return;
        }

        stopPlay();
        title.textContent = work.title;

        const links = work.links.filter((link) => link.url);
        body.innerHTML = `
            ${work.playUrl ? renderPlaySection(work) : ""}
            <div class="work-detail">
                <div class="work-detail-media">
                    ${work.imageUrl ? `<img src="${escapeHtml(work.imageUrl)}" alt="${escapeHtml(work.title)} の画面" loading="lazy" />` : ""}
                    <div class="detail-meta">
                        ${work.date ? `<section class="detail-block"><h3>開発期間</h3><p>${escapeHtml(work.date)}</p></section>` : ""}
                        ${tagBlock("担当", work.role)}
                    </div>
                    ${tagBlock("使用技術", work.tech)}
                    ${
                        links.length
                            ? `<section class="detail-block"><h3>リンク</h3><div class="link-list">${links
                                  .map(
                                      (link) =>
                                          `<a class="link-pill" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)} <i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i></a>`
                                  )
                                  .join("")}</div></section>`
                            : ""
                    }
                </div>
                <div class="work-detail-text">
                    ${work.summary ? `<section class="detail-block"><h3>概要</h3><p>${escapeHtml(work.summary)}</p></section>` : ""}
                    ${narrative("工夫やこだわり", work.craft)}
                    ${narrative("制作にあたって", work.story)}
                </div>
            </div>`;

        const playSection = body.querySelector(".work-play");
        if (playSection) {
            setupPlaySection(playSection);
        }

        lastTrigger = trigger || null;
        modal.hidden = false;
        document.body.classList.add("modal-open");
        body.scrollTop = 0;
        requestAnimationFrame(() => modal.classList.add("is-open"));
        modal.querySelector(".modal-close")?.focus();
    }

    function closeModal() {
        const modal = document.getElementById("workModal");
        if (!modal || modal.hidden) {
            return;
        }
        stopPlay();
        modal.classList.remove("is-open");
        document.body.classList.remove("modal-open");
        const finish = () => {
            modal.hidden = true;
        };
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reduce) {
            finish();
        } else {
            setTimeout(finish, 320);
        }
        if (lastTrigger) {
            lastTrigger.focus();
            lastTrigger = null;
        }
    }

    function setupModal() {
        document.querySelectorAll("[data-close-modal]").forEach((el) => el.addEventListener("click", closeModal));
        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                closeModal();
            }
        });
    }

    /* ---------- ブラウザで遊ぶ（GitHub Pages の埋め込み） ---------- */

    const sizeCache = new Map();
    let playState = null;

    function renderPlaySection(work) {
        const url = escapeHtml(work.playUrl);
        return `
            <section class="work-play" data-play-url="${url}" aria-label="${escapeHtml(work.title)} をブラウザで遊ぶ">
                <div class="work-play-stage" hidden></div>
                <div class="work-play-bar">
                    <div class="work-play-info">
                        <strong>ブラウザで遊ぶ</strong>
                        <span class="work-play-note">このページの中でそのまま遊べます。読み込みに少し時間がかかることがあります。</span>
                    </div>
                    <div class="work-play-actions">
                        <button class="play-button is-primary" type="button" data-play-action="start"><i class="fas fa-play" aria-hidden="true"></i> プレイ開始</button>
                        <button class="play-button" type="button" data-play-action="fullscreen" hidden><i class="fas fa-expand" aria-hidden="true"></i> 全画面</button>
                        <button class="play-button" type="button" data-play-action="stop" hidden><i class="fas fa-stop" aria-hidden="true"></i> 停止</button>
                        <a class="play-button" href="${url}" target="_blank" rel="noopener noreferrer">別タブで開く</a>
                    </div>
                </div>
            </section>`;
    }

    function setupPlaySection(section) {
        section.querySelectorAll("[data-play-action]").forEach((button) => {
            button.addEventListener("click", () => {
                const action = button.dataset.playAction;
                if (action === "start") {
                    startPlay(section);
                } else if (action === "stop") {
                    stopPlay();
                } else if (action === "fullscreen") {
                    const stage = section.querySelector(".work-play-stage");
                    stage?.requestFullscreen?.().catch(() => {});
                }
            });
        });
    }

    // Unity の WebGL テンプレートはキャンバスを固定ピクセルで置くので、ページからサイズを読み取って縮小表示する。
    // Unity 以外（ふつうの Web ページ）は null を返し、枠いっぱいに広げて表示する。
    async function fetchUnitySize(url) {
        if (sizeCache.has(url)) {
            return sizeCache.get(url);
        }
        let size = null;
        try {
            const html = await (await fetch(url)).text();
            const tag = html.match(/<canvas[^>]*id=["']?unity-canvas["']?[^>]*>/i);
            if (tag) {
                const width = Number((tag[0].match(/width=["']?(\d+)/i) || [])[1]);
                const height = Number((tag[0].match(/height=["']?(\d+)/i) || [])[1]);
                size = width > 0 && height > 0 ? { width, height } : { width: 960, height: 600 };
            }
        } catch (error) {
            console.warn("ゲームのサイズを取得できませんでした", error);
        }
        sizeCache.set(url, size);
        return size;
    }

    async function startPlay(section) {
        stopPlay();
        const url = section.dataset.playUrl;
        const stage = section.querySelector(".work-play-stage");
        if (!url || !stage) {
            return;
        }

        stage.hidden = false;
        stage.className = "work-play-stage";
        stage.style.height = "";
        stage.innerHTML = `<p class="work-play-loading">読み込んでいます…</p>`;

        const size = await fetchUnitySize(url);

        const iframe = document.createElement("iframe");
        iframe.src = url;
        iframe.title = "ゲーム画面";
        iframe.setAttribute("allow", "fullscreen; autoplay; gamepad; clipboard-write");
        iframe.setAttribute("allowfullscreen", "");
        if (size) {
            iframe.width = String(size.width);
            iframe.height = String(size.height);
            iframe.setAttribute("scrolling", "no");
            stage.classList.add("is-scaled");
        } else {
            stage.classList.add("is-fluid");
        }
        stage.innerHTML = "";
        stage.appendChild(iframe);

        const fit = () => {
            const isFullscreen = document.fullscreenElement === stage;
            if (!size) {
                stage.style.height = isFullscreen ? "" : `${Math.min(window.innerHeight * 0.7, 760)}px`;
                return;
            }
            const availableWidth = stage.clientWidth;
            // 縦長（4:3 など）のゲームがモーダルからはみ出さないよう、通常表示では画面の高さの 65% までに抑える
            const availableHeight = isFullscreen ? stage.clientHeight : window.innerHeight * 0.65;
            const scale = Math.min(availableWidth / size.width, availableHeight / size.height);
            iframe.style.transform = `scale(${scale})`;
            iframe.style.left = `${Math.max(0, (availableWidth - size.width * scale) / 2)}px`;
            iframe.style.top = isFullscreen ? `${Math.max(0, (availableHeight - size.height * scale) / 2)}px` : "0px";
            if (!isFullscreen) {
                stage.style.height = `${size.height * scale}px`;
            }
        };

        const observer = new ResizeObserver(fit);
        observer.observe(stage);
        document.addEventListener("fullscreenchange", fit);
        window.addEventListener("resize", fit);
        fit();

        section.querySelector('[data-play-action="start"]').hidden = true;
        section.querySelector('[data-play-action="stop"]').hidden = false;
        section.querySelector('[data-play-action="fullscreen"]').hidden = !stage.requestFullscreen;
        playState = { section, stage, observer, fit };
    }

    function stopPlay() {
        if (!playState) {
            return;
        }
        const { section, stage, observer, fit } = playState;
        observer.disconnect();
        document.removeEventListener("fullscreenchange", fit);
        window.removeEventListener("resize", fit);
        if (document.fullscreenElement === stage) {
            document.exitFullscreen?.().catch(() => {});
        }
        stage.innerHTML = "";
        stage.style.height = "";
        stage.hidden = true;
        section.querySelector('[data-play-action="start"]').hidden = false;
        section.querySelector('[data-play-action="stop"]').hidden = true;
        section.querySelector('[data-play-action="fullscreen"]').hidden = true;
        playState = null;
    }

    /* ---------- 共通 ---------- */

    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    // ほかのスクリプト（技術一覧など）から使う窓口
    window.PortfolioWorks = {
        onLoaded(callback) {
            if (state.loaded) {
                callback(state.works);
            } else {
                state.listeners.push(callback);
            }
        },
        showByTech(label, matcher, matchTag) {
            setFilter({ type: "tech", value: label, label, matcher, matchTag });
        },
    };

    document.addEventListener("DOMContentLoaded", () => {
        setupModal();
        loadWorks();
    });
})();

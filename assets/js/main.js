/* =========================================================
   ページ全体の動き：ヘッダー、メニュー、スクロールの演出、
   Hero のアニメーション、使ってきた技術、連絡フォーム
   ========================================================= */
(() => {
    const GAS_WEB_APP_URL =
        "https://script.google.com/macros/s/AKfycbzDPYAze5wvvt-4CNZUQ7LSZNLAtIB_74_TMsvKcZiz1oRaosQJcocEU07aFd4Qef_yDw/exec";

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ---------- 使ってきた技術 ----------
       aliases：作品の「使用技術」「タグ」に書かれた名前のうち、この技術として数えるもの
       match：名前では数えられないもの（リンクの種類など）を数える関数 */
    const SKILL_GROUPS = [
        {
            title: "言語",
            icon: "fa-code",
            items: [
                { name: "Python" },
                // Unity の作品は C# で書いているので、Unity も C# として数える
                { name: "C#", aliases: ["C#", "Unity"] },
                { name: "C++" },
                { name: "TypeScript" },
                { name: "JavaScript" },
                { name: "HTML/CSS", aliases: ["HTML/CSS", "HTML", "CSS"] },
                { name: "GDScript" },
                { name: "Java" },
            ],
        },
        {
            title: "ゲームエンジン",
            icon: "fa-gamepad",
            items: [{ name: "Unity" }, { name: "Godot" }, { name: "Photon" }],
        },
        {
            title: "AI・画像処理",
            icon: "fa-brain",
            items: [
                { name: "PyTorch" },
                { name: "NumPy" },
                { name: "強化学習" },
                { name: "MediaPipe" },
                { name: "OpenCV" },
            ],
        },
        {
            title: "Web・通信",
            icon: "fa-globe",
            items: [
                { name: "React" },
                { name: "WebAssembly" },
                { name: "WebSocket" },
                { name: "Starlette" },
                { name: "PeerJS" },
                { name: "Node.js" },
                { name: "PostgreSQL" },
            ],
        },
        {
            title: "アプリ・ハードウェア",
            icon: "fa-microchip",
            items: [
                { name: "PySide6" },
                { name: "Tkinter" },
                { name: "M5Stack" },
                { name: "ESP32" },
                { name: "PlatformIO" },
            ],
        },
        {
            title: "サービス・ツール",
            icon: "fa-toolbox",
            items: [
                { name: "Git / GitHub", match: (work) => work.links.some((link) => /github\.com/i.test(link.url)) },
                { name: "GitHub Pages", match: (work) => /github\.io/i.test(work.playUrl) },
                { name: "Google Apps Script", aliases: ["Google Apps Script", "GAS"] },
                { name: "Discord API" },
                { name: "Vitest" },
                { name: "Render" },
                { name: "Blender" },
                { name: "生成AI（Claude Code など）", aliases: ["コード生成AI", "Claude Code"] },
            ],
        },
    ];

    function skillMatcher(skill) {
        if (skill.match) {
            return { matcher: skill.match, matchTag: () => false };
        }
        const names = (skill.aliases || [skill.name]).map((name) => name.toLowerCase());
        const matchTag = (tag) => names.includes(String(tag).toLowerCase());
        return { matcher: (work) => [...work.tech, ...work.tags].some(matchTag), matchTag };
    }

    function renderSkills(works) {
        const wrap = document.getElementById("skillGroups");
        if (!wrap) {
            return;
        }

        wrap.innerHTML = SKILL_GROUPS.map(
            (group, groupIndex) => `
            <section class="skill-group reveal" style="--i: ${groupIndex}">
                <h3><i class="fas ${group.icon}" aria-hidden="true"></i>${group.title}</h3>
                <ul class="skill-list">
                    ${group.items
                        .map((skill, index) => {
                            const count = works ? works.filter(skillMatcher(skill).matcher).length : 0;
                            if (!count) {
                                return `<li><span class="skill-chip is-static">${skill.name}</span></li>`;
                            }
                            return `<li><button class="skill-chip" type="button" data-group="${groupIndex}" data-index="${index}" aria-label="${skill.name}（${count}作品）の作品を表示">${skill.name}<span class="count">${count}</span></button></li>`;
                        })
                        .join("")}
                </ul>
            </section>`
        ).join("");

        wrap.querySelectorAll("button.skill-chip").forEach((button) => {
            button.addEventListener("click", () => {
                const skill = SKILL_GROUPS[Number(button.dataset.group)].items[Number(button.dataset.index)];
                const { matcher, matchTag } = skillMatcher(skill);
                window.PortfolioWorks?.showByTech(skill.name, matcher, matchTag);
                document.getElementById("works")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
            });
        });

        observeReveals(wrap);
    }

    function totalSkills() {
        return SKILL_GROUPS.reduce((sum, group) => sum + group.items.length, 0);
    }

    /* ---------- スクロールで現れる ---------- */
    let revealObserver = null;

    function observeReveals(root = document) {
        const targets = root.querySelectorAll(".reveal:not(.is-visible)");
        if (reduceMotion || !("IntersectionObserver" in window)) {
            targets.forEach((el) => el.classList.add("is-visible"));
            return;
        }
        if (!revealObserver) {
            revealObserver = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) {
                            entry.target.classList.add("is-visible");
                            revealObserver.unobserve(entry.target);
                        }
                    });
                },
                { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
            );
        }
        targets.forEach((el) => revealObserver.observe(el));
    }

    /* ---------- ヘッダーとメニュー ---------- */
    function setupHeader() {
        const header = document.getElementById("siteHeader");
        const toggle = document.querySelector(".menu-toggle");
        const nav = document.getElementById("siteNav");

        const onScroll = () => header?.classList.toggle("is-scrolled", window.scrollY > 16);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });

        const closeMenu = () => {
            toggle?.setAttribute("aria-expanded", "false");
            toggle?.setAttribute("aria-label", "メニューを開く");
            nav?.classList.remove("is-open");
        };

        toggle?.addEventListener("click", () => {
            const open = toggle.getAttribute("aria-expanded") !== "true";
            toggle.setAttribute("aria-expanded", String(open));
            toggle.setAttribute("aria-label", open ? "メニューを閉じる" : "メニューを開く");
            nav?.classList.toggle("is-open", open);
        });
        nav?.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));
        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                closeMenu();
            }
        });

        // いま見ているセクションをナビに表示する
        if ("IntersectionObserver" in window) {
            const links = new Map([...document.querySelectorAll("[data-nav]")].map((link) => [link.dataset.nav, link]));
            const spy = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) {
                            links.forEach((link, id) => link.classList.toggle("is-current", id === entry.target.id));
                        }
                    });
                },
                { rootMargin: "-45% 0px -50% 0px" }
            );
            document.querySelectorAll("main section[id]").forEach((section) => spy.observe(section));
            const hero = document.querySelector(".hero");
            if (hero) {
                new IntersectionObserver(
                    ([entry]) => {
                        if (entry.isIntersecting) {
                            links.forEach((link) => link.classList.remove("is-current"));
                        }
                    },
                    { rootMargin: "-45% 0px -50% 0px" }
                ).observe(hero);
            }
        }
    }

    /* ---------- Hero ---------- */
    function splitHeroName() {
        document.querySelectorAll("[data-split]").forEach((el) => {
            const text = el.textContent.trim();
            el.setAttribute("aria-label", text);
            el.innerHTML = Array.from(text)
                .map((char, index) => {
                    const space = char === " " || char === "　";
                    return `<span class="char${space ? " is-space" : ""}" style="--i: ${index}" aria-hidden="true">${space ? "&nbsp;" : char}</span>`;
                })
                .join("");
        });
    }

    function setupHeroParallax() {
        const inner = document.querySelector(".hero-inner");
        const blobs = document.querySelectorAll(".blob");
        if (!inner || reduceMotion || !window.matchMedia("(pointer: fine)").matches) {
            return;
        }
        let frame = 0;
        window.addEventListener("pointermove", (event) => {
            if (frame) {
                return;
            }
            frame = requestAnimationFrame(() => {
                frame = 0;
                const x = event.clientX / window.innerWidth - 0.5;
                const y = event.clientY / window.innerHeight - 0.5;
                inner.style.setProperty("--px", `${x * -10}px`);
                inner.style.setProperty("--py", `${y * -8}px`);
                blobs.forEach((blob, index) => {
                    const depth = (index + 1) * 14;
                    blob.style.translate = `${x * depth}px ${y * depth}px`;
                });
            });
        });
    }

    function countUp(el, target) {
        if (!el) {
            return;
        }
        if (reduceMotion) {
            el.textContent = String(target);
            return;
        }
        const duration = 1100;
        const start = performance.now();
        // 描画が止まっている環境（裏のタブなど）でも、最後は必ず正しい数字を出す
        setTimeout(() => {
            el.textContent = String(target);
        }, duration + 300);
        const step = (now) => {
            const progress = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            el.textContent = String(Math.round(target * eased));
            if (progress < 1) {
                requestAnimationFrame(step);
            }
        };
        requestAnimationFrame(step);
    }

    /* ---------- 連絡フォーム ---------- */
    function setupContactForm() {
        const form = document.getElementById("contactForm");
        const note = document.getElementById("formNote");
        if (!form || !note) {
            return;
        }

        const setNote = (text, kind = "") => {
            note.textContent = text;
            note.className = `form-note${kind ? ` is-${kind}` : ""}`;
        };

        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            const name = form.elements.name.value.trim();
            const email = form.elements.email.value.trim();
            const message = form.elements.message.value.trim();

            if (!name || !email || !message) {
                setNote("すべての項目を入力してください。", "error");
                return;
            }
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                setNote("メールアドレスの形を確かめてください。", "error");
                return;
            }

            const button = form.querySelector('button[type="submit"]');
            button.disabled = true;
            setNote("送信しています…");
            try {
                await fetch(GAS_WEB_APP_URL, {
                    method: "POST",
                    mode: "no-cors",
                    body: JSON.stringify({ action: "contact", name, email, message }),
                });
                form.reset();
                setNote("送信しました。ありがとうございます！", "ok");
            } catch (error) {
                console.error(error);
                setNote("送信できませんでした。時間をおいて、もう一度お試しください。", "error");
            } finally {
                button.disabled = false;
            }
        });
    }

    /* ---------- 起動 ---------- */
    document.addEventListener("DOMContentLoaded", () => {
        const year = document.getElementById("year");
        if (year) {
            year.textContent = String(new Date().getFullYear());
        }

        splitHeroName();
        setupHeader();
        setupHeroParallax();
        setupContactForm();
        renderSkills(null);
        observeReveals();

        window.PortfolioWorks?.onLoaded((works) => {
            renderSkills(works);
            countUp(document.querySelector('[data-stat="works"]'), works.length);
            countUp(document.querySelector('[data-stat="playable"]'), works.filter((work) => work.playUrl).length);
            countUp(document.querySelector('[data-stat="skills"]'), totalSkills());
        });
    });
})();

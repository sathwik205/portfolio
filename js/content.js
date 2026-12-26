/* CONTENT
 * Turns data.js into the page. The same templates run in the browser and in
 * tools/bake.cjs, which writes the finished text into index.html for search
 * engines and for visitors without JavaScript.
 */
(function (root) {
  "use strict";

  /** Words from data.js are always inserted as text, never as markup. */
  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  const lines = (value) => esc(value).replace(/\n/g, "<br>");
  const when = (condition, html) => (condition ? html : "");
  const p = (text, cls) => when(text, `<p${cls ? ` class="${cls}"` : ""}>${lines(text)}</p>`);

  /** Only web addresses and files in assets/ can become links. */
  function link(url) {
    if (typeof url !== "string" || !url || url.includes("YOUR_")) return "";
    if (/^assets\/[\w./-]+$/.test(url) && !url.includes("..")) return url;
    try {
      return /^https?:$/.test(new URL(url).protocol) ? url : "";
    } catch {
      return "";
    }
  }
  const anchor = (url, text, cls) =>
    when(link(url), `<a${cls ? ` class="${cls}"` : ""} href="${esc(link(url))}">${esc(text)}</a>`);

  const sentence = (items) =>
    items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
  const years = (text) => text.replace(/'(\d\d)/g, "20$1").replace(/\s*–\s*/g, " to ").replace("Present", "now");

  /** "artwork" in data.js chooses the scene. Each special scene is used once;
   *  every other project gets the concrete wall with light moving over it. */
  const SCENES = { leaf: "leaf", city: "air", clusters: "stones", pulse: "heart" };

  const actions = (project) => {
    const deeper = project.problem || project.approach || Object.keys(project.metrics || {}).length;
    const buttons =
      when(deeper, `<button class="out" type="button" data-more="${esc(project.id)}" aria-haspopup="dialog">How it works<span class="hush"> (${esc(project.title)})</span></button>`) +
      when(link(project.live), anchor(project.live, "Open the app", "out")) +
      when(link(project.github), `<a class="out" href="${esc(link(project.github))}">Code on GitHub<span class="hush"> (${esc(project.title)})</span></a>`);
    return when(buttons, `<p class="acts">${buttons}</p>`);
  };
  const outcome = (project) => p([project.highlight, project.credit].filter(Boolean).join(" "));

  const templates = {
    leaf: (x) => `
      <div class="title-low" data-beat="-.35,.27">
        <h2 class="giant">${esc(x.title)}</h2>
        ${p(x.description, "line")}
      </div>
      <div class="note note-right" data-beat=".66,1.16">
        ${p(x.headline, "big")}
        ${p(x.highlight)}
      </div>
      <div class="note note-left" data-beat="1.44,1.80">
        ${p(x.caption, "big")}
        ${p([x.tech.length ? `Built with ${sentence(x.tech)}.` : "", x.credit].filter(Boolean).join(" "))}
        ${actions(x)}
      </div>`,
    air: (x) => `
      <div class="air-level" data-beat="-.06,.83" aria-hidden="true">
        <div class="levels" id="levels">
          <span data-l="0">Hazardous</span><span data-l="1">Poor</span><span data-l="2">Moderate</span><span data-l="3">Good</span>
        </div>
      </div>
      <div class="air-text" data-beat="-.06,.83">
        <h2>${esc(x.title)}</h2>
        ${p(x.description)}
        ${outcome(x)}
        ${actions(x)}
      </div>`,
    stones: (x) => `
      ${when(x.headline, `<div class="stones-a" data-beat="-.35,.40">${p(x.headline, "big")}</div>`)}
      <div class="stones-b" data-beat=".56,.94">
        <h2>${esc(x.title)}</h2>
        ${p(x.description)}
        ${outcome(x)}
        ${actions(x)}
      </div>`,
    heart: (x) => `
      <div class="health-text" data-beat="-.12,.64">
        <h2>${esc(x.title)}</h2>
        ${p(x.description)}
        ${outcome(x)}
        ${actions(x)}
      </div>`,
    wall: (x) => `
      <div class="wall-text" data-beat="-.2,.64">
        <h2>${esc(x.title)}</h2>
        ${p(x.description)}
        ${outcome(x)}
        ${actions(x)}
      </div>`,
  };
  const LENGTH = { leaf: 2.7, air: 1.8, stones: 1.9, heart: 1.6, wall: 1.6 };

  function scenes(projects) {
    const used = new Set();
    return projects.map((project) => {
      const wanted = SCENES[project.artwork];
      const scene = wanted && !used.has(wanted) ? wanted : "wall";
      used.add(scene);
      return { project, scene };
    });
  }

  function projectSection({ project, scene }) {
    return `
  <section class="scene" id="${esc(project.id)}" data-scene="${scene}" style="--len:${LENGTH[scene]}">
    <div class="pin">${templates[scene](project)}
    </div>
  </section>`;
  }

  function row(entry) {
    const title = link(entry.link) ? anchor(entry.link, entry.title) : esc(entry.title);
    return `<li><b>${title}</b><span>${esc(entry.text)}</span><i>${esc(entry.date)}</i></li>`;
  }

  function record(data) {
    const groups = data.skillGroups.filter((g) => data.skills[g.key]?.length);
    const education = data.education.map((e) => ({
      title: e.institution,
      text: [e.degree, e.specialization].filter(Boolean).join(", "),
      date: years(e.duration),
    }));
    const results = [...data.certifications, ...data.achievements].map((c) => ({
      title: c.title, text: c.desc, date: years(c.date), link: c.link,
    }));
    return `
  <section class="record" id="record" data-scene="white">
    <h2>What I work with</h2>
    <dl class="kit">
      ${groups.map((g) => `<div><dt>${esc(g.title)}</dt><dd>${esc(data.skills[g.key].join(", "))}</dd></div>`).join("\n      ")}
    </dl>
    <div class="ledger">
      <div>
        <h3>Education</h3>
        <ul>
          ${education.map(row).join("\n          ")}
        </ul>
      </div>
      <div>
        <h3>Certificates and results</h3>
        <ul>
          ${results.map(row).join("\n          ")}
        </ul>
      </div>
    </div>
  </section>`;
  }

  function contact({ profile, page }) {
    const [user, host] = profile.email.split("@");
    const ways = [
      anchor(profile.resume, "Résumé"),
      anchor(profile.links?.github, "GitHub"),
      anchor(profile.links?.linkedin, "LinkedIn"),
      when(profile.phone, `<a href="tel:${esc(profile.phone.replace(/[^+\d]/g, ""))}">${esc(profile.phone)}</a>`),
    ].filter(Boolean);
    return `
  <section class="close" id="contact" data-scene="white" data-figure>
    <div class="close-in">
      <h2>${lines(page.closing)}</h2>
      <a class="mail" href="mailto:${esc(profile.email)}">${esc(user)}<wbr>@${esc(host)}</a>
      <ul class="links">
        ${ways.map((w) => `<li>${w}</li>`).join("\n        ")}
      </ul>
    </div>
  </section>`;
  }

  /** Everything inside <main>. */
  function main(data) {
    const { profile, page } = data;
    const all = scenes(data.projects);
    return `
  <section class="scene" id="opening" data-scene="opening" style="--len:1.6">
    <div class="pin">
      <div class="lead" data-beat="-1,.36">
        <h1>${esc(profile.name)}</h1>
        ${p(page.intro)}
      </div>
    </div>
  </section>

  <section class="scene" id="about" data-scene="face" style="--len:1.6">
    <div class="pin">
      <div class="words" data-beat="-.35,.66">
        <h2 class="speech" id="speech">${esc(page.statement)}</h2>
        <div class="facts">
          ${(page.about || []).map((text) => p(text)).join("\n          ")}
        </div>
      </div>
    </div>
  </section>

  <div id="work" tabindex="-1"></div>${all.map(projectSection).join("\n")}
${record(data)}
${contact(data)}
`;
  }

  /** The panel with the full story of one project. */
  function story(project) {
    const metrics = Object.entries(project.hideMetrics ? {} : project.metrics || {});
    const part = (title, text) => when(text, `<div><h3>${title}</h3>${p(text)}</div>`);
    return `
      <h2 id="story-title">${esc(project.title)}</h2>
      ${when(metrics.length, `<dl class="figures">${metrics.map(([k, v]) => `<div><dd>${esc(v)}</dd><dt>${esc(k)}</dt></div>`).join("")}</dl>`)}
      <div class="story-text">
        ${part("The problem", project.problem)}
        ${part("How it works", project.approach)}
        ${part("Built with", project.tech.join(", "))}
        ${part("Good to know", project.credit)}
      </div>
      <p class="acts">${anchor(project.live, "Open the app", "out")}${anchor(project.github, "Code on GitHub", "out")}</p>`;
  }

  /** Facts for search engines. */
  const person = ({ profile, page }, url) => ({
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    url,
    jobTitle: page.roleTitle,
    sameAs: Object.values(profile.links || {}),
  });

  const api = { main, story, person, scenes, link };
  if (typeof module === "object" && module.exports) {
    module.exports = api;
    return;
  }

  // ---- In the browser
  const data = root.PORTFOLIO;
  const doc = root.document;
  if (!data) return;
  const target = doc.querySelector("main");
  target.innerHTML = main(data);
  doc.querySelectorAll("[data-resume]").forEach((a) => {
    if (link(data.profile.resume)) a.href = link(data.profile.resume);
    else a.remove();
  });
  const ld = doc.createElement("script");
  ld.type = "application/ld+json";
  ld.textContent = JSON.stringify(person(data, location.origin + location.pathname));
  doc.head.append(ld);

  // ---- The project panel
  const panel = doc.querySelector("#story");
  const body = panel.querySelector(".story-in");
  let opener = null;
  target.addEventListener("click", (event) => {
    const button = event.target.closest("[data-more]");
    const project = button && data.projects.find((x) => x.id === button.dataset.more);
    if (!project) return;
    opener = button;
    body.innerHTML = story(project);
    body.scrollTop = 0;
    panel.classList.remove("leaving");
    panel.showModal();
    root.lenis?.stop();
  });
  const close = () => {
    if (!panel.open || panel.classList.contains("leaving")) return;
    const done = () => {
      clearTimeout(timer);
      panel.classList.remove("leaving");
      panel.close();
    };
    panel.classList.add("leaving");
    const timer = setTimeout(done, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 520);
  };
  panel.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  panel.addEventListener("click", (event) => {
    if (event.target === panel || event.target.closest("[data-close]")) close();
  });
  panel.addEventListener("close", () => {
    root.lenis?.start();
    opener?.focus({ preventScroll: true });
  });
})(typeof window === "undefined" ? globalThis : window);

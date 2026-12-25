/* CONTENT
 * Turns data.js into the page. Everything is inserted as text, never as markup,
 * so words typed in the editor cannot break the site.
 */
(() => {
  "use strict";
  const data = window.PORTFOLIO;
  const $ = (s, from = document) => from.querySelector(s);

  /** Tiny element builder: h("a.button", { href }, "text", child…) */
  function h(tag, props, ...children) {
    const [name, ...classes] = tag.split(".");
    const node = document.createElement(name);
    if (classes.length) node.className = classes.join(" ");
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k in node && typeof v !== "string") node[k] = v;
      else node.setAttribute(k, v === true ? "" : v);
    }
    node.append(...children.flat().filter((c) => c || c === 0));
    return node;
  }
  window.h = h;
  const link = (url) => {
    if (typeof url !== "string" || !url || url.includes("YOUR_")) return "";
    if (/^assets\/[\w./-]+$/.test(url) && !url.includes("..")) return url;
    try {
      return /^https?:$/.test(new URL(url).protocol) ? url : "";
    } catch {
      return "";
    }
  };
  const out = (url, text, cls = "a") =>
    link(url) && h(cls, { href: link(url), target: "_blank", rel: "noopener" }, text);
  const words = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

  // ---- Simple text fields
  for (const node of document.querySelectorAll("[data-content]")) {
    const value = node.dataset.content.split(".").reduce((o, k) => o?.[k], data);
    if (typeof value === "string") node.textContent = value;
  }
  const { profile, page } = data;
  document.querySelectorAll("[data-resume]").forEach((a) => {
    if (link(profile.resume)) a.href = link(profile.resume);
    else a.remove();
  });
  document.querySelectorAll("[data-link]").forEach((a) => {
    const url = link(profile.links?.[a.dataset.link]);
    if (url) a.href = url;
    else a.remove();
  });
  const portrait = $("[data-portrait]");
  portrait.src = link(profile.portraitMedium) || link(profile.portraitPng) || portrait.src;
  portrait.alt = `Portrait of ${profile.name}`;
  $("#place").textContent = profile.location;

  const now = data.education[0];
  const fact = (label, value) => value && h("div", null, h("dt", null, label), h("dd", null, value));
  $("#about-facts").append(
    ...[
      fact("Studying", `${now.degree}${now.specialization ? `, ${now.specialization}` : ""}`),
      fact("At", now.institution),
      fact("Based in", profile.location),
      fact("Practice", `${page.dsaCount} data structure and algorithm problems solved`),
    ].filter(Boolean),
  );

  // ---- Projects
  // "artwork" in data.js chooses the live demonstration. Any other project gets a
  // kolam drawn from its own title, so new work looks finished straight away.
  const DEMOS = {
    leaf: {
      ground: "leaf",
      steps: [
        ["A leaf goes in", "128 × 128 pixels, so 16,384 dots. Paint on it, then scroll to see what each layer makes of your marks."],
        ["First layer", "The network looks for edges and colour. These are 4 of its 24 filters, each seeing the leaf its own way."],
        ["Second layer", "Smaller pictures, more opinions. 16 of 48 filters."],
        ["Third layer", "By now it reacts to patterns more than to the leaf. 64 of 96 filters."],
        ["Fourth layer", "All 128 filters, 8 × 8 dots each. For any one leaf, most of them stay quiet."],
      ],
      note: "This is the project’s own corn network, running in your browser. The page shows how it looks at a picture. It does not give a diagnosis, and photos never leave your device.",
    },
    city: {
      ground: "sky",
      steps: [
        ["Raw air", "5,000 sensor readings from the project’s dataset, plus a little haze."],
        ["Give each one a place", "Dirtier air to the right. Closer to industry at the bottom. The levels begin to separate."],
        ["Ask the neighbours", "Move across the chart. The nearest readings vote, and closer ones count for more."],
      ],
      note: "Two of the dataset’s nine measurements, with the settings the project settled on: 7 neighbours, Manhattan distance.",
    },
    clusters: {
      ground: "night",
      steps: [
        ["One dot, one customer", "16,384 of the 40,000 rows in the project’s practice dataset, placed by last order, number of orders and spend."],
        ["Find the best angle", "PCA turns the cloud until its widest spread faces you."],
        ["Let groups form", "K-Means drops in a few centres and moves them until everyone is close to one."],
      ],
      note: "Calculated live in your browser. Choose how many groups to look for.",
    },
    pulse: {
      ground: "kumkum",
      steps: [
        ["Find your pulse", "Tap the button in time with it. After four beats the line follows you."],
      ],
      note: "A sketch of the project’s first step: check the reading, then explain it. Not medical advice.",
    },
  };
  const used = new Set();
  const work = $("#work");
  data.projects.forEach((p, i) => {
    const kind = DEMOS[p.artwork] && !used.has(p.artwork) ? p.artwork : "sign";
    used.add(kind);
    const demo = DEMOS[kind];
    const metrics = p.hideMetrics ? [] : Object.entries(p.metrics || {});
    const intro = h(
      "div.project-intro",
      null,
      i === 0 &&
        h(
          "p.work-count",
          null,
          `${words[data.projects.length] || data.projects.length} project${data.projects.length === 1 ? "" : "s"}. Same dots.`,
        ),
      h("h2", null, p.title),
      h(
        "div.project-facts",
        null,
        h("p.lead", null, p.description),
        p.credit && h("p.credit", null, p.credit),
        h(
          "div.detail",
          null,
          p.problem && h("div", null, h("h3", null, "Problem"), h("p", null, p.problem)),
          p.approach && h("div", null, h("h3", null, "Approach"), h("p", null, p.approach)),
          p.highlight && h("div", null, h("h3", null, "Worth knowing"), h("p", null, p.highlight)),
        ),
      ),
      h(
        "div.project-side",
        null,
        metrics.length &&
          h(
            "dl.metrics",
            null,
            metrics.map(([k, v]) => h("div", null, h("dd", null, v), h("dt", null, k))),
          ),
        h("p.tech", null, p.tech.join(", ")),
        h(
          "p.actions",
          null,
          out(p.github, "Read the code", "a.button"),
          out(p.live, "Open it live", "a.button.quiet"),
        ),
      ),
    );
    const image = link(p.image);
    const pin = h(
      `div.demo-pin.demo-${kind}`,
      null,
      h(
        "div.demo-stage",
        { "data-stage": true },
        kind === "sign" && image && h("img", { src: image, alt: "", loading: "lazy" }),
      ),
      demo &&
        h(
          "div.demo-panel",
          null,
          h(
            "ol.steps",
            null,
            demo.steps.map(([title, text], k) =>
              h("li", { class: k ? "" : "on" }, h("h3", null, title), h("p", null, text)),
            ),
          ),
          h("div.demo-controls", { id: `controls-${kind}` }),
          h("p.note", null, demo.note),
        ),
    );
    const section = h(
      "section.project",
      {
        id: p.id,
        "data-scene": kind,
        "data-ground": demo ? demo.ground : ["neel", "leaf", "kumkum"][i % 3],
        "data-title": p.title,
      },
      intro,
      h("div.demo", { style: `--steps:${demo ? demo.steps.length : 1}` }, pin),
    );
    if (kind === "sign" && image) section.dataset.image = "";
    work.append(section);
  });

  // ---- Toolkit
  const groups = data.skillGroups.filter((g) => data.skills[g.key]?.length);
  $("#skills").append(
    ...groups.map((g, k) =>
      h(
        "ul.skill-row",
        { "data-group": String(k), "aria-label": g.title },
        data.skills[g.key].map((s) => h("li.skill", null, h("span", null, s))),
      ),
    ),
  );
  $("#group-picker").append(
    ...[{ title: "Everything" }, ...groups].map((g, k) =>
      h("button", { type: "button", "data-group": String(k - 1), "aria-pressed": String(k === 0) }, g.title),
    ),
  );
  window.SKILL_TEXT = [
    page.services?.length ? `What I can help with: ${page.services.map((s, i) => (i ? s[0].toLowerCase() + s.slice(1) : s[0].toLowerCase() + s.slice(1))).join(", ")}.`.replace("flask", "Flask") : "",
    ...groups.map((g) => g.description),
  ];

  // ---- Journey: education, awards and certificates on one line, oldest first
  const when = (text) => {
    const year = /(\d{4})|'(\d\d)/.exec(text);
    if (!year) return 9999;
    const month = "jan feb mar apr may jun jul aug sep oct nov dec"
      .split(" ")
      .indexOf(text.slice(0, 3).toLowerCase());
    return Number(year[1] || "20" + year[2]) + (month < 0 ? 0.5 : month / 12);
  };
  const milestones = [
    ...data.education.map((e) => ({
      date: e.duration,
      title: e.institution,
      text: `${e.degree}${e.specialization ? `, ${e.specialization}` : ""}`,
    })),
    ...data.achievements.map((a) => ({ date: a.date, title: a.title, text: a.desc, link: a.link, label: "See it" })),
    ...data.certifications.map((c) => ({ date: c.date, title: c.title, text: c.desc, link: c.link, label: "Certificate" })),
  ].sort((a, b) => when(a.date) - when(b.date));
  $("#milestones").append(
    ...milestones.map((m) =>
      h(
        "li",
        null,
        h("i.stop", { "aria-hidden": "true" }),
        h("p.date", null, m.date.replace(/'(\d\d)/g, "20$1")),
        h("div", null, h("h3", null, m.title), h("p", null, m.text), out(m.link, m.label)),
      ),
    ),
  );

  // ---- Contact
  const mail = `mailto:${profile.email}`;
  $("#ways").append(
    h("li", null, h("a", { href: mail }, profile.email)),
    ...[
      profile.phone && h("li", null, h("a", { href: `tel:${profile.phone.replace(/[^+\d]/g, "")}` }, profile.phone)),
      ...Object.entries({ github: "GitHub", linkedin: "LinkedIn" }).map(
        ([k, name]) => link(profile.links?.[k]) && h("li", null, out(profile.links[k], name)),
      ),
    ].filter(Boolean),
  );

  // ---- Just the facts: the whole page as plain text for someone in a hurry
  $("#facts-body").append(
    ...[
      h("h2", { id: "facts-title" }, profile.name),
      h("p.lead", null, page.introBiography),
      h(
        "p.actions",
        null,
        out(profile.resume, "Résumé", "a.button"),
        h("a.button.quiet", { href: mail }, "Email"),
        out(profile.links?.github, "GitHub", "a.button.quiet"),
        out(profile.links?.linkedin, "LinkedIn", "a.button.quiet"),
      ),
      h("h3", null, "Projects"),
      h(
        "ul",
        null,
        data.projects.map((p) =>
          h(
            "li",
            null,
            h("strong", null, out(p.github, p.title) || p.title),
            h("p", null, p.description),
            h("p.small", null, p.tech.join(", ")),
            !p.hideMetrics &&
              p.metrics &&
              h("p.small", null, Object.entries(p.metrics).map(([k, v]) => `${v} ${k}`).join(", ")),
          ),
        ),
      ),
      h("h3", null, "Skills"),
      h("p", null, groups.map((g) => data.skills[g.key].join(", ")).join(", ")),
      h("h3", null, "Education and recognition"),
      h(
        "ul",
        null,
        [...milestones].reverse().map((m) => h("li", null, h("strong", null, m.title), h("p", null, `${m.text}`), h("p.small", null, m.date.replace(/'(\d\d)/g, "20$1")))),
      ),
    ].filter(Boolean),
  );

  // Structured data for search engines
  const ld = h("script", { type: "application/ld+json" });
  ld.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    url: location.origin + location.pathname,
    jobTitle: page.roleTitle || page.coreFocus,
    sameAs: Object.values(profile.links || {}),
  });
  document.head.append(ld);
})();

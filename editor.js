/* PORTFOLIO EDITOR
 * Edits a copy of data.js in this browser. Nothing is sent anywhere.
 * To make another field editable, add a line to FIELDS.
 */
"use strict";
(() => {
  const $ = (s) => document.querySelector(s);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const KEY = "sathwik-portfolio-editor-v5";
  const original = window.PORTFOLIO;

  // [path, label, kind, hint]. Kinds: text, url, email, long, list, commas, metrics, scene
  const FIELDS = {
    projects: [
      ["title", "Title"],
      ["artwork", "Scene", "scene", "Each special scene can be used once. Everything else gets the concrete wall."],
      ["description", "Description", "long", "One or two sentences. This is what most people read."],
      ["highlight", "Result or key fact", "long", "Optional. Only numbers you can explain in an interview."],
      ["headline", "Large line over the scene", "long", "Optional. Used by the leaf and customer scenes."],
      ["caption", "Second large line", "text", "Optional. Used by the leaf scene."],
      ["problem", "The problem", "long", "Shown under “How it works”."],
      ["approach", "How it works", "long"],
      ["credit", "Credit or caution", "text", "For example: Team project."],
      ["tech", "Built with", "commas", "Separate with commas."],
      ["github", "GitHub link", "url", "Check that it opens in a private window."],
      ["live", "Live app link", "url"],
      ["metrics", "Numbers", "metrics", "One per line, as label: value"],
    ],
    profile: [
      ["profile.name", "Full name"],
      ["page.roleTitle", "Role", "text", "Used by search engines."],
      ["page.intro", "Opening line", "long"],
      ["page.statement", "Large statement", "long", "The words the light passes over. About 25 words works best."],
      ["page.about", "About you", "list", "One paragraph per line. Two short ones fit best."],
      ["page.closing", "Closing line", "long"],
      ["profile.email", "Email", "email"],
      ["profile.phone", "Phone", "text", "Leave empty to hide it."],
      ["profile.resume", "Résumé", "text", "A web link, or a file such as assets/resume.pdf"],
      ["profile.links.github", "GitHub", "url"],
      ["profile.links.linkedin", "LinkedIn", "url"],
    ],
    education: [
      ["institution", "Institution"],
      ["degree", "Degree"],
      ["specialization", "Specialization"],
      ["duration", "Dates", "text", "For example: 2023 – Present"],
    ],
    certifications: [
      ["title", "Certificate"],
      ["desc", "Details"],
      ["date", "Date"],
      ["link", "Link", "url", "Leave empty if there is nothing to show."],
    ],
    achievements: [
      ["title", "Result"],
      ["desc", "Details"],
      ["date", "Date"],
      ["link", "Link", "url"],
    ],
  };
  const SCENES = { wall: "Concrete wall", leaf: "Leaf", city: "Air", clusters: "Customers", pulse: "Heartbeat" };
  const TABS = { projects: "Projects", profile: "Words and links", skills: "Skills", education: "Education", certifications: "Certificates", achievements: "Results" };
  const HELP = {
    projects: "Projects appear in this order.",
    profile: "The opening, the statement and the contact details.",
    skills: "Four short groups read best. One skill per line.",
    education: "Newest first.",
    certifications: "Newest first.",
    achievements: "Shown after the certificates.",
  };
  const REQUIRED = { projects: ["title", "description"], education: ["institution", "degree", "duration"], certifications: ["title", "date"], achievements: ["title", "date"] };

  let content = clone(original);
  let tab = "projects";
  let selected = 0;
  let changed = false;

  /* ---------- checks ---------- */
  function webLink(value, what, files) {
    if (!value) return;
    if (files && /^assets\/[\w./-]+$/.test(value) && !value.includes("..")) return;
    let ok = false;
    try {
      ok = /^https?:$/.test(new URL(value).protocol);
    } catch {}
    if (!ok) throw new Error(`${what}: use a complete link that starts with https://`);
  }
  function check(data) {
    const list = (x) => Array.isArray(x) && x.every((t) => typeof t === "string");
    if (!data?.profile?.links || !data.page) throw new Error("This file has no profile or page words.");
    for (const key of ["name", "email"]) if (!data.profile[key]?.trim?.()) throw new Error(`Words and links: fill in the ${key}.`);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.profile.email)) throw new Error("Words and links: the email address looks wrong.");
    webLink(data.profile.resume, "Résumé", true);
    webLink(data.profile.links.github, "GitHub");
    webLink(data.profile.links.linkedin, "LinkedIn");
    if (!list(data.page.about)) throw new Error("Words and links: “About you” must be lines of text.");
    for (const [name, keys] of Object.entries(REQUIRED)) {
      if (!Array.isArray(data[name]) || data[name].length > 100) throw new Error(`${TABS[name]} must be a list of at most 100.`);
      data[name].forEach((entry, i) => {
        const what = `${TABS[name]}, number ${i + 1}`;
        for (const key of keys) if (typeof entry?.[key] !== "string" || !entry[key].trim()) throw new Error(`${what}: fill in the ${key}.`);
        for (const key of ["github", "live", "link"]) webLink(entry[key], what);
      });
    }
    const ids = new Set();
    data.projects.forEach((p, i) => {
      if (!list(p.tech)) throw new Error(`Projects, number ${i + 1}: “Built with” must be a list.`);
      if (!/^[a-z][\w-]*$/i.test(p.id || "") || ids.has(p.id)) throw new Error(`Projects, number ${i + 1}: needs its own id.`);
      ids.add(p.id);
    });
    if (!Array.isArray(data.skillGroups) || data.skillGroups.some((g) => !g?.key || !g.title || !list(data.skills?.[g.key]))) throw new Error("Skills: every group needs a title and a list.");
    return data;
  }
  /** Fills anything an older file does not have. */
  const complete = (data) => ({
    ...clone(original), ...data,
    profile: { ...clone(original.profile), ...data.profile },
    page: { ...clone(original.page), ...data.page },
  });

  /* ---------- small helpers ---------- */
  function say(message, bad = false) {
    $("#status").textContent = message;
    $("#status").classList.toggle("bad", bad);
  }
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else if (k in node) node[k] = v;
      else node.setAttribute(k, v);
    }
    node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
    return node;
  }
  function confirmThen(title, text, yes, action) {
    $("#ask-title").textContent = title;
    $("#ask-text").textContent = text;
    $("#ask-yes").textContent = yes;
    $("#ask-yes").onclick = () => {
      $("#ask").close();
      action();
    };
    $("#ask").showModal();
  }
  $("#ask-no").onclick = () => $("#ask").close();

  const read = (from, path) => path.split(".").reduce((o, k) => o?.[k], from);
  function write(to, path, value) {
    const keys = path.split(".");
    const last = keys.pop();
    keys.reduce((o, k) => (o[k] ??= {}), to)[last] = value;
    changed = true;
  }

  /* ---------- fields ---------- */
  const FORMAT = {
    list: [(v) => (v || []).join("\n"), (t) => t.split("\n").map((s) => s.trim()).filter(Boolean)],
    commas: [(v) => (v || []).join(", "), (t) => t.split(",").map((s) => s.trim()).filter(Boolean)],
    metrics: [
      (v) => Object.entries(v || {}).map(([k, x]) => `${k}: ${x}`).join("\n"),
      (t) => Object.fromEntries(t.split("\n").filter((s) => s.indexOf(":") > 0).map((s) => [s.slice(0, s.indexOf(":")).trim(), s.slice(s.indexOf(":") + 1).trim()]).filter(([, v]) => v)),
    ],
  };
  function field(target, [path, label, kind = "text", hint], after) {
    const [show, parse] = FORMAT[kind] || [(v) => v ?? "", (t) => t.trim()];
    const id = `f-${tab}-${path}`.replace(/\W/g, "-");
    let input;
    if (kind === "scene") {
      input = el("select", { id }, ...Object.entries(SCENES).map(([value, text]) => el("option", { value }, text)));
      input.value = SCENES[read(target, path)] ? read(target, path) : "wall";
    } else {
      const long = ["long", "list", "metrics"].includes(kind);
      input = el(long ? "textarea" : "input", { id, value: show(read(target, path)) });
      if (long) input.rows = Math.max(3, input.value.split("\n").length + 1);
      if (!long) input.type = ["url", "email"].includes(kind) ? kind : "text";
    }
    input.addEventListener("input", () => {
      write(target, path, parse(input.value));
      after?.();
    });
    return el("label", { className: ["long", "list", "metrics", "commas"].includes(kind) ? "wide" : "", htmlFor: id }, label, hint && el("small", {}, hint), input);
  }

  /* ---------- panels ---------- */
  const nameOf = (entry) => entry.title || entry.institution || "Untitled";
  function blank() {
    const entry = Object.fromEntries(FIELDS[tab].map(([path, , kind]) => [path, kind === "commas" ? [] : kind === "metrics" ? {} : ""]));
    if (tab === "projects") Object.assign(entry, { id: `project-${Date.now().toString(36)}`, artwork: "wall" });
    return entry;
  }
  function listPanel() {
    const entries = content[tab];
    selected = Math.max(0, Math.min(selected, entries.length - 1));
    const move = (i, by) => {
      [entries[i], entries[i + by]] = [entries[i + by], entries[i]];
      selected = i + by;
      changed = true;
      draw();
    };
    const buttons = entries.map((entry, i) => el("button", { type: "button", "aria-current": String(i === selected), onclick: () => { selected = i; draw(); } }, nameOf(entry)));
    const entry = entries[selected];
    return [
      el("div", { className: "bar" }, el("h2", {}, TABS[tab]), el("button", { type: "button", onclick: () => { entries[tab === "projects" || tab === "achievements" ? "push" : "unshift"](blank()); selected = tab === "projects" || tab === "achievements" ? entries.length - 1 : 0; changed = true; draw(); $("#panel form input").focus(); } }, "Add new")),
      el("p", {}, HELP[tab]),
      el("ul", { className: "items" }, ...entries.map((x, i) => el("li", {}, buttons[i],
        el("button", { type: "button", disabled: i === 0, onclick: () => move(i, -1), "aria-label": `Move ${nameOf(x)} up` }, "Up"),
        el("button", { type: "button", disabled: i === entries.length - 1, onclick: () => move(i, 1), "aria-label": `Move ${nameOf(x)} down` }, "Down")))),
      entry && el("form", { onsubmit: (e) => e.preventDefault() }, ...FIELDS[tab].map((f) => field(entry, f, () => {
        const name = nameOf(entry);
        const [, up, down] = buttons[selected].parentNode.children;
        buttons[selected].textContent = name;
        up.setAttribute("aria-label", `Move ${name} up`);
        down.setAttribute("aria-label", `Move ${name} down`);
      }))),
      entry && el("button", { className: "remove", type: "button", onclick: () => confirmThen(`Remove “${nameOf(entry)}”?`, "It is removed from this draft only. The live site does not change.", "Remove", () => { entries.splice(selected, 1); changed = true; draw(); }) }, "Remove this entry"),
    ];
  }
  function draw() {
    $("#tabs").replaceChildren(...Object.entries(TABS).map(([key, text]) => el("button", { type: "button", "aria-current": String(key === tab), onclick: () => { tab = key; selected = 0; draw(); } }, text)));
    const intro = [el("h2", {}, TABS[tab]), el("p", {}, HELP[tab])];
    const body =
      tab === "profile" ? [...intro, el("form", { onsubmit: (e) => e.preventDefault() }, ...FIELDS.profile.map((f) => field(content, f)))]
      : tab === "skills" ? [...intro, el("form", { onsubmit: (e) => e.preventDefault() }, ...content.skillGroups.flatMap((g, i) => [field(content, [`skillGroups.${i}.title`, `Group ${i + 1}`]), field(content, [`skills.${g.key}`, "Skills", "list"])]))]
      : listPanel();
    $("#panel").replaceChildren(...body.filter(Boolean));
  }

  /* ---------- save, download, import ---------- */
  $("#save").onclick = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(content));
      changed = false;
      say("Draft saved in this browser. Download data.js when you want to publish.");
    } catch {
      say("This browser cannot store drafts. Download data.js to keep your changes.", true);
    }
  };
  $("#export").onclick = () => {
    try {
      check(content);
    } catch (error) {
      return say(error.message, true);
    }
    const text = "// EDIT YOUR CONTENT HERE, or open editor.html for forms.\n// Every word, date and link on the site comes from this file.\nwindow.PORTFOLIO = " + JSON.stringify(content, null, 2) + ";\n";
    const url = URL.createObjectURL(new Blob([text], { type: "text/javascript;charset=utf-8" }));
    const a = el("a", { href: url, download: "data.js" });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    changed = false;
    say("Downloaded. Replace data.js in your repository and commit it. Vercel does the rest.");
  };
  $("#import-open").onclick = () => $("#import").click();
  $("#import").onchange = async (event) => {
    const [file] = event.target.files;
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > 2e6) throw new Error("the file is larger than 2 MB.");
      const text = await file.text();
      const next = complete(JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)));
      check(next);
      content = next;
      selected = 0;
      changed = true;
      draw();
      say("Imported. Check it, then download data.js.");
    } catch (error) {
      say(`Could not import: ${error.message}`, true);
    }
  };
  $("#reset").onclick = () => confirmThen("Discard your draft?", "This brings back the content that is on the site now.", "Discard", () => {
    try {
      localStorage.removeItem(KEY);
    } catch {}
    content = clone(original);
    selected = 0;
    changed = false;
    draw();
    say("Draft discarded.");
  });
  addEventListener("beforeunload", (event) => {
    if (changed) event.preventDefault();
  });

  try {
    const saved = localStorage.getItem(KEY);
    if (saved) {
      content = complete(JSON.parse(saved));
      say("Your saved draft is open. The live site is unchanged.");
    }
  } catch {
    say("The saved draft could not be read, so this is the content from the site.", true);
  }
  draw();
})();

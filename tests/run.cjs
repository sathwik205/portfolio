// Run with: node tests/run.cjs   (no installation needed)
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const here = (p) => path.join(__dirname, "..", p);
const text = (p) => fs.readFileSync(here(p), "utf8");
const { main, story, scenes, link } = require("../js/content.js");

const load = () => {
  const window = {};
  new Function("window", text("data.js"))(window);
  return window.PORTFOLIO;
};
const data = load();
const project = (more) => ({ id: "x", title: "X", description: "d", tech: [], artwork: "wall", ...more });

const tests = {
  "data.js can be read by the editor"() {
    const raw = text("data.js");
    assert.deepEqual(JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1)), data);
  },
  "every project has an id of its own, a title, a description and what it was built with"() {
    assert.equal(new Set(data.projects.map((p) => p.id)).size, data.projects.length);
    for (const p of data.projects) assert.ok(/^[a-z][\w-]*$/i.test(p.id) && p.title && p.description && p.tech.length, p.title);
  },
  "every link in data.js is a complete web address or a file in assets"() {
    const all = [
      data.profile.resume, ...Object.values(data.profile.links),
      ...data.projects.flatMap((p) => [p.github, p.live]),
      ...[...data.certifications, ...data.achievements].map((c) => c.link),
    ].filter(Boolean);
    for (const url of all) assert.ok(link(url), url);
  },
  "every project, skill, certificate and result reaches the page"() {
    const html = main(data);
    for (const p of data.projects) assert.ok(html.includes(`id="${p.id}"`), p.id);
    for (const s of Object.values(data.skills).flat()) assert.ok(html.includes(s), s);
    for (const c of [...data.certifications, ...data.achievements]) assert.ok(html.includes(c.title), c.title);
  },
  "each special scene is used once, and any other project gets the wall"() {
    const used = scenes([project({ artwork: "leaf" }), project({ artwork: "leaf" }), project({ artwork: "kolam" }), project({ artwork: "pulse" })]);
    assert.deepEqual(used.map((x) => x.scene), ["leaf", "wall", "wall", "heart"]);
  },
  "words are inserted as text, and unsafe links are dropped"() {
    const bad = project({ title: "<img src=x onerror=alert(1)>", description: "<b>hi</b>", github: "javascript:alert(1)", live: "assets/../../secret" });
    const html = main({ ...data, projects: [bad] }) + story(bad);
    assert.ok(!/<img|<b>hi|javascript:|secret/.test(html));
  },
  "a project with nothing optional still renders cleanly"() {
    for (const artwork of ["leaf", "city", "clusters", "pulse", "wall"]) {
      const html = main({ ...data, projects: [project({ artwork })] }) + story(project({ artwork }));
      assert.ok(!/undefined|null|NaN|Built with \./.test(html), artwork);
    }
  },
  "index.html matches data.js (if not: node tools/bake.cjs)"() {
    execFileSync(process.execPath, [here("tools/bake.cjs"), "--check"]);
  },
  "every file the pages, styles and scenes ask for exists"() {
    for (const page of ["index.html", "editor.html"])
      for (const [, ref] of text(page).matchAll(/(?:src|href)="([^"#:?]+)"/g)) assert.ok(fs.existsSync(here(ref)), `${page} -> ${ref}`);
    for (const sheet of ["style.css", "editor.css"])
      for (const [, ref] of text(sheet).matchAll(/url\(["']?([^"')]+)/g)) if (!ref.startsWith("data:")) assert.ok(fs.existsSync(here(ref)), `${sheet} -> ${ref}`);
  },
};

let failed = 0;
for (const [name, run] of Object.entries(tests)) {
  try {
    run();
    console.log("ok    " + name);
  } catch (error) {
    failed++;
    console.log("FAIL  " + name + "\n      " + error.message);
  }
}
process.exit(failed ? 1 : 0);

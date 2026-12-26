// Writes the words from data.js into index.html, so the page reads properly
// without JavaScript and in search results. Run with: node tools/bake.cjs
const fs = require("node:fs");
const path = require("node:path");
const here = (p) => path.join(__dirname, "..", p);
const { main } = require("../js/content.js");

const window = {};
new Function("window", fs.readFileSync(here("data.js"), "utf8"))(window);
const html = fs.readFileSync(here("index.html"), "utf8");
const baked = html.replace(
  /(<main id="top">)[\s\S]*?(<\/main>)/,
  (_, open, close) => open + main(window.PORTFOLIO) + close,
);
if (process.argv.includes("--check")) process.exit(baked === html ? 0 : 1);
fs.writeFileSync(here("index.html"), baked);
console.log("index.html now matches data.js");

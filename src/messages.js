const { readFileSync } = require("node:fs");
const { parse } = require("acorn");
const { census, englishMessages, ...page } = require("./labels.js");

const messages = {};
const shared = "assets/site/shared.pokemon-gl.com/";
for (const directory of ["assets/global", "top/assets", "profile/assets", "report/assets"]) {
  const source = readFileSync(shared + directory + "/js/text.js", "utf8");
  const program = parse(source, { ecmaVersion: "latest" });
  for (const { expression } of program.body) {
    for (const { key, value } of expression.arguments[0].properties) {
      const japanese = value.properties.find((entry) => entry.key.name === "ja");
      messages[key.value ?? key.name] = japanese.value.value;
    }
  }
}
const site = {
  census,
  englishMessages,
  trial: "体验版",
  wake: "要唤醒宝可梦，请点击“退出宝可梦梦境世界”。",
  initials: {
    AB: "阿",
    CD: "草",
    F: "饭",
    GH: "嘎",
    J: "基",
    KL: "卡",
    MN: "麻",
    P: "帕",
    QR: "七",
    ST: "三",
    WX: "瓦",
    YZ: "鸭",
  },
};
process.stdout.write(JSON.stringify({ messages, page, site }));

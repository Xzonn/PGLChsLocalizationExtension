const { readFileSync } = require("node:fs");
const { parse } = require("acorn");
const { campaigns, census, englishMessages, ...page } = require("./labels.js");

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
  campaigns,
  campaignGame: "适用游戏",
  campaignLanguage: "适用语言",
  international: "国际版",
  campaignPassword: "暗号：",
  campaignSerial: "序列号：",
  welcome: page.home["Welcome to Pokémon Dream World Reawakened!"],
  welcomeBody: [
    "时隔近13年，我们很高兴能再次为大家带来宝可梦梦境世界。",
    "让宝可梦入睡，结识新的宝可梦伙伴，种植树果，装饰自己的小屋吧！",
    "别忘了到活动页面领取礼物！",
    "Dream World Reawakened是未经官方授权的爱好者项目。宝可梦的版权归任天堂、Creatures和GAME FREAK所有。",
  ].join("\n\n"),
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

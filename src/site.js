import { parseDocument } from "htmlparser2";
import serialize from "dom-serializer";
import { ReadableStream as SwfReader, WritableStream as SwfWriter } from "@open-flash/stream";
import { emitTag } from "swf-emitter/emitters/tags";
import { parseHeader, parseSwfSignature } from "swf-parser/parsers/header";
import { parseTag, parseTagBlockString } from "swf-parser/parsers/tags";
import { TagType } from "swf-types/tags/_type";
import translations from "../dist/site.json";

let locale;
document.addEventListener(
  "pgl-zh-language",
  (event) => {
    locale = translations[event.detail];
  },
  { once: true }
);

const fieldNames = {
  pokemon_name: ["pokemon", "pokemon_no"],
  pokename: ["pokemon", "pokemon_no"],
  type1: ["type", "type1_id"],
  type2: ["type", "type2_id"],
  speabi1: ["ability", "speabi1_id"],
  speabi2: ["ability", "speabi2_id"],
  speabi3: ["ability", "speabi3_id"],
  waza_name_disp: ["move", "move_id"],
  waza_name: ["move", "waza_id"],
  personality: ["nature", "personality_id"],
  pokekaku: ["nature", "personality_id"],
  ball_name: ["ball", "ball_id"],
  pokeitem: ["item", "pokeitem_id"],
  old_item_name: ["item", "old_item_id"],
  item_name: ["item", "item_id"],
  kinomi: ["item", "kinomi_id"],
  kinomi2: ["item", "kinomi_id2"],
  kinomi3: ["item", "kinomi_id3"],
  interior_name: ["decor", "interior_id"],
  interior_catalog_name: ["catalog", "interior_catalog_id"],
  interior_category_name: ["decor_category", "interior_category_id"],
  medal_name: ["medal", "medal_id"],
  avator_name: ["avatar", "avator_id"],
  rom_name: ["game", "rom_id"],
};

function localizeData(record) {
  if (!record || typeof record !== "object") return;
  if (Array.isArray(record)) {
    record.forEach(localizeData);
    return;
  }
  const { tables, census, notices } = locale;
  if (record.campaign_list) {
    record.games_title = locale.campaignGame;
    record.regions_title = locale.campaignLanguage;
  }
  if (record.regions && record.campaign_name) {
    for (const region of record.regions) {
      if (region.name === "International" || region.name === "海外")
        region.name = locale.international;
    }
  }
  if (record.campaign_name && Object.hasOwn(locale.campaigns, record.campaign_id)) {
    const [title, body] = locale.campaigns[record.campaign_id];
    record.campaign_name = title;
    if (record.campaign_body) {
      const code = record.campaign_body.match(/\n\n(Password: |Serial number: |あいことば：)(.+)$/);
      record.campaign_body = body;
      if (code) {
        const label =
          code[1] === "Serial number: " ? locale.campaignSerial : locale.campaignPassword;
        record.campaign_body += "\n\n" + label + code[2];
      }
    }
  }
  if (Number(record.news_id) === 1000 && record.title) {
    record.title = locale.welcome;
    if (record.description) record.description = locale.welcomeBody;
  }
  const item = record.pokeitem_id ?? record.item_id ?? record.kinomi_id;
  if (Object.hasOwn(census, record.lead)) record.lead = census[record.lead];
  if (Object.hasOwn(census, record.title)) record.title = census[record.title];
  if (record.ranking != null && typeof record.label === "string") {
    record.label = record.label.replace(
      /^(平均|Avg\. )?([\d,]+)(?:回| times?)$/,
      (_, average, count) => (average ? "平均" : "") + count + "次"
    );
  }
  for (const key of Object.keys(record)) {
    const value = record[key];
    if (value && typeof value === "object") {
      localizeData(value);
    } else if (
      typeof value === "string" &&
      key.startsWith("err_") &&
      Object.hasOwn(notices, value)
    ) {
      record[key] = notices[value];
    } else if (typeof value === "string" && value && Object.hasOwn(fieldNames, key)) {
      const [category, index] = fieldNames[key];
      const table = tables[category];
      const id = key === "pokeitem" || key === "kinomi" ? item : record[index];
      const name = table.id[id] || table.text[value];
      if (typeof name === "string") record[key] = name;
    }
  }
  if (item == null || !tables.item_descriptions.id[item]) return;
  const lines = tables.item_descriptions.id[item].split("\\n");
  for (const prefix of ["field_line", "desc"]) {
    if (!Object.hasOwn(record, prefix + "1")) continue;
    for (let i = 0; i < 3; i++) {
      const key = prefix + (i + 1);
      if (Object.hasOwn(record, key)) record[key] = lines[i] ?? null;
    }
  }
}

function translateXML(source, dictionary) {
  const doc = parseDocument(source.replace(/\r\n?/g, "\n"), { xmlMode: true });
  const occurrences = new Map();
  const root = doc.children.find((node) => node.name === "data");
  if (!root) return source;
  for (const node of root.children) {
    if (node.name !== "string") continue;
    const id = node.attribs.id;
    if (!id || !Object.hasOwn(dictionary, id)) continue;
    let translation = dictionary[id];
    if (Array.isArray(translation)) {
      const index = occurrences.get(id) ?? 0;
      translation = translation[index];
      occurrences.set(id, index + 1);
    }
    const child = node.firstChild;
    const text = child?.type === "cdata" ? child.firstChild : child;
    if (text?.type !== "text" || !translation || translation === id || translation === "?")
      continue;
    if (text.data === id && translation.includes("[arg")) continue;
    if (/^\[[^\]]+\]$/.test(text.data) && /^\[[^\]]+\]$/.test(translation)) continue;
    text.data = translation;
  }
  return serialize(doc, { xmlMode: true, encodeEntities: "utf8" }).replaceAll("\r", "&#13;");
}

function translatedResponse(response, content, url) {
  const headers = new Headers(response.headers);
  headers.delete("content-encoding");
  headers.set("content-length", content.byteLength);
  const result = new Response(content, {
    headers,
    status: response.status,
    statusText: response.statusText,
  });
  // Ruffle resolves relative resources against the response URL.
  Object.defineProperty(result, "url", { value: url });
  return result;
}

async function translateMovie(response, transform) {
  const original = new Uint8Array(await response.arrayBuffer());
  const file = new SwfReader(original);
  const { swfVersion } = parseSwfSignature(file);
  const signature = original.subarray(0, file.bytePos);
  const compressed = new Blob([file.tailBytes()]).stream();
  const payload = new Uint8Array(
    await new Response(compressed.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer()
  );
  const movie = transform(payload, swfVersion);
  if (!movie) return original;
  signature[0] = "F".charCodeAt(0);
  new DataView(signature.buffer).setUint32(4, signature.length + movie.size, true);
  return new Blob([signature, movie]).arrayBuffer();
}

function mergeFont(target, source) {
  const codeUnits = [];
  const glyphs = [];
  const advances = [];
  const bounds = [];
  let old = 0;
  let zh = 0;
  while (old < target.codeUnits.length || zh < source.codeUnits.length) {
    const a = target.codeUnits[old] ?? Infinity;
    const b = source.codeUnits[zh] ?? Infinity;
    // Keep existing punctuation and symbols. Prefer MiSans for Chinese characters.
    const useChinese = b < a || (a === b && b >= 0x3400 && b <= 0x9fff);
    const font = useChinese ? source : target;
    const index = useChinese ? zh : old;
    codeUnits.push(font.codeUnits[index]);
    glyphs.push(font.glyphs[index]);
    advances.push(font.layout.advances[index]);
    bounds.push(font.layout.bounds[index]);
    if (a <= b) old++;
    if (b <= a) zh++;
  }
  return { ...target, codeUnits, glyphs, layout: { ...target.layout, advances, bounds } };
}

function translateFonts(payload, swfVersion, targets) {
  const tags = new SwfReader(payload);
  parseHeader(tags, swfVersion);
  const parts = [];
  let start = 0;
  while (tags.available()) {
    const offset = tags.bytePos;
    const tag = parseTag(tags, swfVersion);
    if (!tag) break;
    if (tag.type === TagType.DefineFont && targets[tag.id]) {
      const output = new SwfWriter();
      emitTag(output, mergeFont(tag, targets[tag.id]), swfVersion);
      parts.push(payload.subarray(start, offset), output.getBytes());
    } else if (tag.type === TagType.DefineFontAlignZones && targets[tag.fontId]) {
      // Alignment zones use glyph indices from the original font.
      parts.push(payload.subarray(start, offset));
    } else {
      continue;
    }
    start = tags.bytePos;
  }
  parts.push(payload.subarray(start));
  return new Blob(parts);
}

function findBytes(bytes, pattern) {
  let pos = bytes.indexOf(pattern[0]);
  while (pos !== -1 && !pattern.every((value, i) => bytes[pos + i] === value)) {
    pos = bytes.indexOf(pattern[0], pos + 1);
  }
  return pos;
}

function translateTutorial(payload) {
  // In PDWTutorialMessages, use TYPE_NORMAL (XML) for the six TYPE_DESIGNED (PNG) prompts.
  // Each entry is pushbyte type, pushstring message ID, newarray 2.
  for (const id of [0x9c, 0xa2, 0xa4, 0xa5, 0xb9, 0xc8]) {
    const offset = findBytes(payload, [0x24, 2, 0x2c, id, 0x1b, 0x56, 2]);
    if (offset === -1) return;
    payload[offset + 1] = 0;
  }
  return new Blob([payload]);
}

function translateGBU(payload, swfVersion) {
  // GBU stores its network messages in the DoABC string pool.
  const start = findBytes(payload, [191, 20, 216, 113, 5, 0, 1, 0, 0, 0, 0, 16, 0, 46, 0]);
  if (start === -1) return;
  const tags = new SwfReader(payload);
  tags.bytePos = start;
  const tag = parseTag(tags, swfVersion);
  const edits = [];
  for (const [source, target] of locale.gbuStrings) {
    const offset = findBytes(tag.data, source);
    if (offset !== -1) edits.push({ offset, length: source.length, target });
  }
  const data = new SwfWriter();
  let cursor = 0;
  for (const { offset, length, target } of edits.sort((a, b) => a.offset - b.offset)) {
    data.writeBytes(tag.data.subarray(cursor, offset));
    data.writeBytes(Uint8Array.from(target));
    cursor = offset + length;
  }
  data.writeBytes(tag.data.subarray(cursor));
  const output = new SwfWriter();
  emitTag(output, { ...tag, data: data.getBytes() }, swfVersion);
  return new Blob([payload.subarray(0, start), output.getBytes(), tags.tailBytes()]);
}

function translateScore(payload, swfVersion) {
  const { score } = locale;
  // FFDec's DefineShape2 headers for the first score label in the shared and Japanese movies.
  // Jump to the panel so the parser doesn't decode the game's bitmaps on the main thread.
  const headers = [
    [191, 5, 148, 16, 0, 0, 30, 2],
    [191, 5, 183, 16, 0, 0, 61, 1],
  ];
  const tags = new SwfReader(payload);
  const start = Math.max(...headers.map((header) => findBytes(payload, header)));
  if (start === -1) return;
  tags.bytePos = start;
  const parts = [payload.subarray(0, start)];
  while (tags.available()) {
    const offset = tags.bytePos;
    const tag = parseTag(tags, swfVersion);
    if (tag.type === TagType.CsmTextSettings && score[tag.textId]) continue;
    if (score[tag.id]) {
      parts.push(Uint8Array.from(atob(score[tag.id]), (char) => char.charCodeAt(0)));
      if (tag.id === 328 || tag.id === 591) break;
    } else {
      parts.push(payload.subarray(offset, tags.bytePos));
    }
  }
  parts.push(tags.tailBytes());
  return new Blob(parts);
}

function installGameTranslations() {
  const assets = new Promise((resolve) => {
    document.addEventListener(
      "pgl-zh-fonts",
      (event) => {
        const chromeURL = /^chrome-extension:\/\/[a-p]{32}\/$/;
        const firefoxURL = /^moz-extension:\/\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/$/;
        if (!chromeURL.test(event.detail) && !firefoxURL.test(event.detail)) return;
        resolve(event.detail);
        // The game card registration dialog uses device fonts before it loads font.swf.
        if (window.RufflePlayer) {
          const config = window.RufflePlayer.config ?? {};
          const defaultFonts = { ...config.defaultFonts };
          for (const type of [
            "sans",
            "serif",
            "typewriter",
            "japaneseGothic",
            "japaneseGothicMono",
            "japaneseMincho",
          ]) {
            defaultFonts[type] = [locale.family + " Medium", ...(defaultFonts[type] ?? [])];
          }
          window.RufflePlayer.config = {
            ...config,
            fontSources: [...(config.fontSources ?? []), event.detail + locale.font + ".otf"],
            defaultFonts,
          };
        }
      },
      { once: true }
    );
  });
  const fonts = new Map([
    [
      "/src/swf/theme/assets/common/font.swf",
      ([medium, bold]) => ({
        1: medium,
        5: medium,
        6: medium,
        7: bold,
        10: bold,
        11: medium,
        12: bold,
        13: bold,
      }),
    ],
    ["/src/swf/pdw/assets/fonts.swf", ([medium]) => ({ 1: medium })],
  ]);
  const movies = new Map([
    ["/src/swf/pdw/assets/pdw_main.swf", translateTutorial],
    ["/src/swf/pdw/assets/game/game3.swf", translateScore],
    ["/src/swf/pdw/assets/game/ja/game3.swf", translateScore],
    ["/src/swf/pdw/assets/game/en/game3.swf", translateScore],
    ["/src/swf/gbu/assets/gbu.swf", translateGBU],
  ]);
  const fetchOriginal = window.fetch.bind(window);
  const encode = new TextEncoder();
  window.fetch = async function (input, init) {
    const request = input instanceof Request ? input : null;
    const url = new URL(request ? request.url : input, document.baseURI);
    if (url.origin !== location.origin) return fetchOriginal(input, init);
    const method = (init?.method ?? request?.method ?? "GET").toUpperCase();
    // Ruffle resolves GBU's two relative XML paths against the shared player.
    if (
      method === "GET" &&
      /^\/src\/swf\/theme\/assets\/common\/(ja|en)\/xml\/gbu_(strings|format)\.xml$/.test(
        url.pathname
      )
    ) {
      url.pathname = url.pathname.replace("/theme/assets/common/", "/gbu/assets/");
      input = request ? new Request(url, request) : url;
    }
    const path = url.pathname;
    const fontTargets = method === "GET" && fonts.get(path);
    let dictionary;
    if (method === "GET" && path.startsWith("/src/swf/") && path.endsWith(".xml")) {
      const { texts } = locale;
      const key = path.slice("/src/swf/".length);
      dictionary =
        texts[
          key.replace("/assets/en/", "/assets/ja/").replace(/strings_en\.xml$/, "strings_ja.xml")
        ];
    }
    const transform = method === "GET" && movies.get(path);
    if (!dictionary && !transform && !fontTargets) {
      if (path !== "/api/") return fetchOriginal(input, init);
      let api = url.searchParams.get("p");
      if (!api && method === "POST") {
        const form = init?.body ?? (request && (await request.clone().text()));
        api = new URLSearchParams(form).get("p");
      }
      if (
        !/^(pdw\.(home|croft|dreamland|item|interior|campaign)|pgl\.(member\.profile|news))\./.test(
          api
        )
      ) {
        return fetchOriginal(input, init);
      }
    }
    const response = await fetchOriginal(input, init);
    if (response.status !== 200 || response.redirected) return response;
    if (fontTargets) {
      const glyphs = await fetchOriginal((await assets) + locale.font + ".glyphs");
      const reader = new SwfReader(new Uint8Array(await glyphs.arrayBuffer()));
      const movie = await translateMovie(response, (payload, version) =>
        translateFonts(payload, version, fontTargets(parseTagBlockString(reader, version)))
      );
      return translatedResponse(response, movie, response.url);
    }
    if (transform) {
      const movie = await translateMovie(response, transform);
      return translatedResponse(response, movie, response.url);
    }
    if (dictionary) {
      const xml = translateXML(await response.text(), dictionary);
      return translatedResponse(response, encode.encode(xml), response.url);
    }
    if (!response.headers.get("content-type")?.includes("application/json")) return response;
    const data = await response.json();
    localizeData(data);
    return translatedResponse(response, encode.encode(JSON.stringify(data)), response.url);
  };
}

function installMessages() {
  const { englishMessages, messages } = locale;
  const original = PGL.Text.get;
  PGL.Text.get = function (key, language) {
    const source = language || PGL.language || window.theme?.language;
    if (!["ja", "en"].includes(source)) return original.call(this, key, language);
    if (source === "en" && Object.hasOwn(englishMessages, key)) return englishMessages[key];
    return Object.hasOwn(messages, key) ? messages[key] : original.call(this, key, language);
  };
}

function translateTrialPokemon(data) {
  if (Number(data.pokemon_no) !== 517) return;
  data.pokemon_nickname = PGL.Text.get("trial.pokemon.nickname");
  data.oyaname = PGL.Text.get("trial.pokemon.ot");
  data.type1 = "Psychic";
}

function installPGL() {
  const { tables } = locale;
  const initHtml = PGL.prototype._initHtml2;
  PGL.prototype._initHtml2 = function () {
    if (this.level === PGL.TRIAL) this.data.member.rom_name = locale.trial;
    return initHtml.call(this);
  };
  const getApi = PGL.prototype.getApi;
  PGL.prototype.getApi = function (api, params, callback, onError) {
    if (api === "pgl.journal.census" || api === "pgl.news.news_list")
      callback = [localizeData, callback];
    if (api === "pgl.member.profile.my_pdw_profile_by_pgl" && this.level === PGL.TRIAL)
      callback = [translateTrialPokemon, callback];
    return getApi.call(this, api, params, callback, onError);
  };
  const states = PGL.PDW.prototype.getStates;
  PGL.PDW.prototype.getStates = function () {
    const result = states.call(this);
    if (!result) return result;
    const display = { ...result };
    for (const key of ["pokemon_top", "pokemon_profile"]) {
      if (display[key] && display[key] === this.member.pokemon_name) {
        display[key] =
          tables.pokemon.id[this.member.pokemon_no] ||
          tables.pokemon.text[display[key]] ||
          display[key];
      }
    }
    if (
      !display.pokemon_profile &&
      this.level === PGL.TRIAL &&
      (Number(this.member.pokemon_no) === 517 || this.member.first_flag === 0) &&
      !new URLSearchParams(location.search).has("id")
    ) {
      display.pokemon_profile = PGL.Text.get("global.fennels_munna");
    }
    return display;
  };
}

function installEmbed() {
  const embed = swfobject.embedSWF;
  swfobject.embedSWF = function (...args) {
    const vars = args[6];
    if (args[1] === "flashcontent" && vars?.json && vars.api_host_name === "/api/") {
      const data = JSON.parse(unescape(vars.json));
      localizeData(data);
      args[6] = { ...vars, json: escape(JSON.stringify(data)) };
    }
    return embed.apply(this, args);
  };
}

document.addEventListener(
  "load",
  (event) => {
    if (!(event.target instanceof HTMLScriptElement) || !event.target.src) return;
    const path = new URL(event.target.src).pathname;
    const language = window.PGL?.language ?? window.theme?.language;
    const bootstrap = path === "/assets/global/js/pgl.js" || path === "/theme/assets/js/theme.js";
    if (bootstrap) {
      document.dispatchEvent(new CustomEvent("pgl-zh-ready", { detail: language }));
    }
    if (!locale || !["ja", "en"].includes(language)) return;
    if (
      bootstrap &&
      /^\/(pdw|campaign|customize|mailer|information|gbu|wifi|report)(\/|$)/.test(location.pathname)
    )
      installGameTranslations();
    if (path === "/assets/global/js/pgl.js") installPGL();
    if (path === "/assets/global/js/pgl.js" || path === "/profile/assets/js/bw-profile.js")
      installMessages();
    if (path === "/theme/assets/js/theme.js") {
      theme.bind("initialize", () => {
        if (!document.querySelector("#pgl-stats-charts, #profile-container")) return;
        const getApi = theme.get_api;
        theme.get_api = function (api, ...args) {
          if (api === "pgl.top.index") {
            const callback = args[0];
            args[0] = (data) => {
              localizeData(data);
              const games = locale.tables.game.id;
              data.game_names = {
                black: games[21],
                white: games[20],
                black_2: games[23],
                white_2: games[22],
              };
              callback(data);
            };
          } else if (
            api === "pgl.member.profile.my_pdw_profile_by_pgl" &&
            theme.level === theme.TRIAL
          ) {
            const callback = args[1];
            args[1] = (data) => {
              translateTrialPokemon(data);
              callback(data);
            };
          }
          return getApi.call(this, api, ...args);
        };
      });
    }
    if (path === "/report/assets/js/pokemons.js") {
      const { sortedPokemons } = PGL.Report;
      const { compare } = new Intl.Collator("zh-CN-u-co-pinyin");
      const sortName = ({ pokedex }) => locale.tables.pokemon.id[pokedex].replace(/^[长長]/, "常");
      sortedPokemons.sort((a, b) => compare(sortName(a), sortName(b)));
      PGL.Report.pokemonIndices = Object.entries(locale.initials).map(([label, first]) => ({
        label,
        index: sortedPokemons.findIndex((pokemon) => compare(sortName(pokemon), first) >= 0),
      }));
    }
    if (path === "/src/js/swfobject.js") installEmbed();
    if (path === "/src/js/pdw_alert.js") window.returnValue[language] = locale.wake;
  },
  true
);

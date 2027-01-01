import translations from "../dist/page.json";

const locale = new Intl.Locale(chrome.i18n.getUILanguage()).maximize();
const script = locale.language === "zh" && locale.script === "Hant" ? "Hant" : "Hans";
const {
  pages,
  labels,
  manual,
  names,
  notices,
  account,
  common,
  home,
  profile,
  register,
  report,
  wifi,
  registrationText,
  ui,
  styles,
  font,
  family,
} = translations[script];

let siteLanguage;
document.addEventListener(
  "pgl-zh-ready",
  (event) => {
    siteLanguage = event.detail;
    if (["ja", "en"].includes(siteLanguage)) {
      document.dispatchEvent(new CustomEvent("pgl-zh-language", { detail: script }));
    }
  },
  { once: true }
);

const path = location.pathname.replace(/\/index\.html$/, "").replace(/^\/|\/$/g, "");
const section = path.startsWith("support/help/") ? "support/help" : path.split("/")[0];
const isAccount = path.startsWith("login/") || path.startsWith("www.pokemon.com/");
const pageWords = pages[["support", "support/help", "faq"].includes(section) ? "help" : section];
const words = {
  ...labels.pdw,
  ...labels[section],
  ...notices,
  ...common,
  ...(section === "" && home),
  ...((isAccount || section === "profile") && account),
  ...(section === "profile" && profile),
  ...(section === "register" && register),
  ...(section === "report" && report),
  ...(section === "wifi" && wifi),
  ...pageWords,
};
const locations = [
  "#id_country option[value]:not([value=''])",
  "#place",
  "#member-info-area",
  "#pgl-area-info-name",
  "#pgl-area-info-text-tzname",
  "td.country",
  ".country-name",
  ".capital-name",
  "dd.trade-country",
  ".user .area .value",
  "#report .area .name",
  "#gbu-ranking-area-filter .value",
  "#dialog-area-selector .scroller li:not(.show-all)",
  "#global-records-list .area",
  "#report-records .area .name",
  "#gts-top .scroll-map .area",
  "#map .gts-area",
  "#global-records .scroll-map .point",
].join(",");
const personal = [
  locations,
  "script",
  "style",
  "textarea",
  "noscript",
  "input",
  "pre",
  "[contenteditable]",
  "#select-language a",
  "#header-pglname",
  "#member-info-pglname",
  "#personal-information",
  ".member-info-pglname",
  "#pglname",
  "#name_preview",
  "#pgl_name_preview",
  "#gscd_preview",
  ".your-gscd",
  "#pdw-pokemon-status .nickname",
  "#profile-container #pdw-slept-nickname",
  "#profile-container #pdw-slept-parent",
  ".nickname .value",
  "#pdw-slept-parent .value",
  ".user .name .value",
  ".friend-link",
  "td.pgl-name",
  "td.player-name",
  ".trainer-name",
  ".trainername .value",
  "#soft-trainername .value",
  "dd.trade-player-name",
  "dd.trade-pgl-name",
  "#soft-gsidc .value",
  ".pglname:not(th):not(td)",
  ".message-body",
  ".mail-body",
  ".trainer",
  ".personal-message",
  ".gts-trainer-name",
  "#dialog-gbu-records h3 .value",
].join(",");
const display = [
  ["#header-romname, #soft-romname, .game-card-name, #dialog-rom input[name=game]", names.game],
  [
    "#pdw-slept-name, .member-info-pdw-pokemon, dd.member-info-sleptname, #pokemon-window .pokemon-name, .gts-pokemon-name, .want-pokemon-name, .trade-pokemon-name, .pokemon .name",
    names.pokemon,
  ],
  [
    ".pokemon-spec .name, #gts-pokemon-deposited-count .name, .gbu-pokemon-dialog h3 .value",
    names.pokemon,
  ],
  [
    ".most-slept-pokemon .name, #report .deposits .name, #dialog-pokemon-selector .name",
    names.pokemon,
  ],
  [
    "#gts-pokemon-ranking .name, .gbu-combination-ranking .name, .gts-ranking-balloon .name, .gbu-ranking-balloon .name",
    names.pokemon,
  ],
  ["#pdw-slept-nature .value, #pdw-slept-character, .nature .value", names.nature],
  ["[class*='-pokemon-waza'], .pokemon .moves li", names.move],
  [".gts-pokemon-pokeitem, .trade-pokemon-pokeitem, .item .value", names.item],
  [".ability .value", names.ability],
  [".types li", names.type],
  ["#recommended-medal-name, #medals li", names.medal],
  ["#dialog-avatar-selected-name, .avatar-name, #dialog-avatar-list li", names.avatar],
];

function chineseFont(element) {
  const family = getComputedStyle(element).fontFamily;
  if (!family.startsWith("MiSansPGL"))
    element.style.setProperty("font-family", "MiSansPGL, " + family, "important");
}

function translation(element, value) {
  for (const [selector, table] of display) {
    if (Object.hasOwn(table.text, value) && element.closest(selector)) return table.text[value];
  }
  if (Object.hasOwn(words, value)) return words[value];
}

function translateText(node) {
  const parent = node.parentElement;
  if (!parent || !node.data.trim() || parent.closest(personal)) return;
  const value = node.data.trim().replace(/\s+/g, " ");
  let target;
  if (parent.closest("#save-backup-list")) {
    target = value.replace(/^(.+?) – /, (match, game) =>
      names.game.text[game] ? names.game.text[game] + " – " : match
    );
  } else if (parent.matches("#pdw-slept-types .label, #pdw-pdw-info dt:has(+ #pdw-slept-types)")) {
    target = ui.type;
  } else if (parent.matches("th.relation, th.relation .sort-field")) {
    target = ui.relation;
  } else if (parent.matches("#dialog-disclosure .disclosure li")) {
    target = ui.visibility[Array.from(parent.parentElement.children).indexOf(parent)];
  } else if (parent.matches("#id_birth_month option[value]:not([value=''])")) {
    target = Number(parent.value) + ui.month;
  } else if (
    parent.matches("#pokemon-window .pokemon-weight, .most-slept-pokemon .weight .value")
  ) {
    target = value.replace(/\s*lbs?\.?$/, "磅");
  } else if (
    parent.matches("#pokemon-window .pokemon-height, .most-slept-pokemon .height .value")
  ) {
    target = value.replace(
      /^(\d+)'(\d+)"$/,
      (_, feet, inches) => feet + "英尺" + Number(inches) + "英寸"
    );
  } else if (parent.matches("#login-control .member-info .updated-at")) {
    target = value.replace(
      /^(?:Last tucked-in time: |最後にねむらせた時間：)(\d+)\/(\d+) (\d+:\d+)$/,
      ui.lastSleep
    );
  } else if (section === "" && parent.matches("#pdw-link-message, .dialog-body p span")) {
    target =
      translation(parent, value) ??
      value
        .replace(
          /^(?:Your previous access time: |前回のアクセス時間は)(\d+)[/-](\d+) (\d+:\d+)(?:です。)?$/,
          ui.lastVisit
        )
        .replace(
          /^(?:(?:Next access|Access) available: in |アクセス受付時間 |次回は、)(\d+)(?: hours| hour\(s\)|時間後|時間後から受付いたします。)$/,
          ui.afterHours
        )
        .replace(
          /^(?:(?:Next access|Access) available: in |アクセス受付時間 |次回は、)(\d+)(?: minutes|分後|分後から受付いたします。)$/,
          ui.afterMinutes
        );
  } else if (parent.matches(".finside .datetime")) {
    target = value
      .replace(/^(.+?) 現在 （1時間1回更新）$/, ui.hourly)
      .replace(/^As of (\S+) on (\w+)\/(\w+)\/(\w+) \(updated hourly\)$/, ui.hourlyDate);
  } else if (section === "privacy" && parent.matches(".privacy-policy h1 + p")) {
    target = value.replace(/^最終更新日：/, ui.updated).replace(
      /^Last updated on ([A-Za-z]+) (\d+)(?:st|nd|rd|th) (\d{4})$/,
      (_, month, day, year) =>
        ui.updated +
        new Date(`${month} ${day}, ${year}`).toLocaleDateString("zh-" + script, {
          dateStyle: "long",
        })
    );
  } else {
    target = translation(parent, value);
  }
  if (target && value !== target) {
    node.data =
      pageWords?.[value] === target ? target : node.data.replace(node.data.trim(), () => target);
  }
  if (/\p{Script=Han}/u.test(node.data)) chineseFont(parent.closest("select") ?? parent);
}

function translateElement(element) {
  if (element.closest(locations)) return;
  if (element.id === "header-toplink" && !element.hasAttribute("aria-label"))
    element.setAttribute("aria-label", ui.buttons[element.id]);
  if (element.matches('#plugin > img[alt^="Install_Plugin_"]:not(:first-child)')) element.alt = "";
  for (const attr of ["alt", "title", "placeholder", "aria-label", "data-unknown", "data-unlink"]) {
    const value = element.getAttribute(attr)?.trim().replace(/\s+/g, " ");
    if (!value) continue;
    const target = translation(element, value);
    if (target && target !== value) {
      element.setAttribute(attr, target);
      if (attr === "placeholder" || attr === "alt") chineseFont(element);
    }
  }
  if (isAccount && element.matches('input[type="submit"]') && !element.closest(".pgl-zh-submit")) {
    const text = words[element.getAttribute("value")];
    if (text) {
      const wrapper = document.createElement("span");
      wrapper.className = "pgl-zh-submit";
      wrapper.dataset.label = text;
      element.setAttribute("aria-label", text);
      element.before(wrapper);
      wrapper.append(element);
    }
  }
}

function translateTree(root) {
  if (root.nodeType === Node.TEXT_NODE) return translateText(root);
  if (root.nodeType !== Node.ELEMENT_NODE || root.matches("style, script, noscript, textarea"))
    return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) translateText(walker.currentNode);
  translateElement(root);
  for (const node of root.querySelectorAll(
    "[alt], [title], [placeholder], [aria-label], [data-unknown], [data-unlink], input[type=submit]"
  )) {
    translateElement(node);
  }
}

function manualPage(number) {
  const right = document.querySelector(".supprot_rContents");
  const section = right?.querySelector(".section");
  if (!section) return;
  const chapter = manual[number];
  right.querySelector("h2").textContent = chapter.title;
  const content = new DOMParser().parseFromString(chapter.body, "text/html").body;
  const pictures = Array.from(section.querySelectorAll("img"));
  for (const slot of content.querySelectorAll("slot")) {
    const node = slot.name ? section.querySelector("a#" + CSS.escape(slot.name)) : pictures.shift();
    if (node) slot.replaceWith(node);
    else slot.remove();
  }
  section.replaceChildren(...content.childNodes, ...pictures);
  document.querySelectorAll(".supprot_lContents > p").forEach((label, index) => {
    if (manual.topics[index]) label.textContent = manual.topics[index];
  });
  for (const link of document.querySelectorAll(".supprot_lContents a[href]")) {
    const chapter = manual[link.pathname.split("/")[4]];
    if (chapter && !link.querySelector("img")) link.textContent = chapter.title;
  }
}

function registration() {
  const selectors = Object.keys(registrationText);
  for (const paragraph of document.querySelectorAll([...selectors, "#step1-2 p"].join(","))) {
    if (paragraph.querySelector("a, input, button, img")) continue;
    const source = paragraph.textContent.trim().replace(/\s+/g, " ");
    const target =
      pageWords[source] ?? registrationText[selectors.find((key) => paragraph.matches(key))];
    if (target) paragraph.textContent = target;
  }
  const accountLink = document.querySelector(
    "#profile .about-updating-profile a, #dialog-disclosure .member-info-link-com"
  );
  if (accountLink) accountLink.parentElement.replaceChildren(ui.editAccount, accountLink, "。");
  for (const rank of document.querySelectorAll(
    "#gbu-record-ranking .gbu-record-ranking-value, #gbu-record-ranking td > span, #gbu td.ranking > .value"
  )) {
    rank.parentElement.replaceChildren(rank);
  }
  document.querySelectorAll("#steps > div").forEach((step, index) => {
    step.textContent = ui.steps[index];
  });
  for (const heading of document.querySelectorAll("#main .step > h3")) {
    heading.replaceChildren(
      ...ui.steps.map((label, index) => {
        const span = document.createElement("span");
        span.textContent = label;
        if (heading.parentElement.id === "step" + (index + 1))
          span.setAttribute("aria-current", "step");
        return span;
      })
    );
  }
}

function footer() {
  for (const map of document.querySelectorAll("#inline-footer-map, #footer-menu-map")) {
    const inline = map.id === "inline-footer-map";
    Array.from(map.areas).forEach((area, index) => {
      const label = document.createElement("span");
      label.textContent = area.alt = ui.footer[index];
      label.setAttribute("aria-hidden", "true");
      map.append(label);
      const x = (inline ? 12 : 0) + (index % 2) * 60;
      const y = (inline ? 8 : 0) + Math.floor(index / 2) * 16;
      area.coords = [x, y, x + area.alt.length * 11, y + 15].join(",");
    });
  }
  const footer = document.querySelector(
    '#footer-links, #footer-legal-links, #footer-copy-row p, a[href="/privacy"] + a[href="/thanks"]'
  );
  if (!footer) return;
  const link = document.createElement("a");
  link.href = "#pgl-zh-credits";
  link.textContent = ui.credits;
  link.setAttribute("aria-haspopup", "dialog");
  if (footer.id === "footer-links") {
    const item = document.createElement("li");
    item.append(link);
    footer.append(item);
  } else if (footer.id === "footer-legal-links") {
    const separator = footer.querySelector(".footer-legal-links-separator");
    footer.querySelector(":scope > a:last-of-type").after(separator.cloneNode(true), link);
  } else if (footer.matches("p")) {
    footer.append(link);
  } else {
    footer.after(" | ", link);
  }
  const dialog = document.createElement("dialog");
  dialog.id = "pgl-zh-credits";
  dialog.setAttribute("aria-labelledby", "pgl-zh-title");
  dialog.setAttribute("closedby", "any");
  dialog.innerHTML = `
        <form method="dialog">
            <div class="dialog-header">
                <span id="pgl-zh-title">${ui.credits}</span>
                <button aria-label="${ui.close}"><img src="/src/swf/assets/global/images/dialog-close.png" width="17" height="17" alt=""></button>
            </div>
            <div class="dialog-lead">
                <p>${ui.translation}：<a href="https://space.bilibili.com/16114399" target="_blank" rel="noopener" referrerpolicy="no-referrer">Xzonn</a></p>
                <p>${ui.font}：<a href="https://hyperos.mi.com/font/zh/" target="_blank" rel="noopener" referrerpolicy="no-referrer">${family}</a></p>
            </div>
            <div class="dialog-buttons"><button class="dialog-buttons-close" autofocus>${ui.close}</button></div>
        </form>`;
  document.body.append(dialog);
  link.addEventListener("click", (event) => {
    event.preventDefault();
    dialog.showModal();
  });
}

document.addEventListener(
  "DOMContentLoaded",
  () => {
    const page = window.frameElement?.ownerDocument ?? document;
    const stylesheet = page.querySelector('link[href*="/css/lang.css"]');
    const language =
      siteLanguage ??
      stylesheet?.href.match(/\/([^/]+)\/css\/lang\.css/)?.[1] ??
      document.documentElement.lang.split("-")[0];
    if (!["ja", "en"].includes(language) && !(section === "languages" && !language)) return;
    const style = new CSSStyleSheet();
    style.replaceSync(styles);
    document.adoptedStyleSheets.push(style);
    for (const [name, weight] of [
      [font + ".otf", "400"],
      [font + "-Bold.otf", "700"],
    ]) {
      document.fonts.add(
        new FontFace("MiSansPGL", 'url("' + chrome.runtime.getURL(name) + '")', {
          weight,
          unicodeRange:
            "U+3400-9FFF, U+3000-303F, U+FF01-FF0F, U+FF1A-FF20, U+FF3B-FF40, U+FF5B-FF60, U+2018-201D, U+2026",
        })
      );
    }
    document.dispatchEvent(new CustomEvent("pgl-zh-fonts", { detail: chrome.runtime.getURL("") }));
    document.documentElement.lang = "zh-" + script;
    for (const [id, text] of Object.entries(ui.buttons)) {
      const button = document.getElementById(id);
      if (button) button.setAttribute("aria-label", text);
    }
    const prompt = document.querySelector("#login-control .signup-prompt");
    if (prompt) prompt.textContent = ui.prompt;
    const customize = document.querySelector("#login-control .login-menu-customize-desc");
    if (customize) customize.textContent = ui.customize;
    if (section === "introduction") {
      const intro = document.querySelector("#flashcontent .sttl");
      const note = document.querySelector("#flashcontent .mini");
      if (intro) intro.textContent = ui.intro;
      if (note) note.textContent = ui.note;
    }
    if (section === "register" || section === "profile") registration();
    if (section === "report") {
      for (const unit of document.querySelectorAll("#gts-top-stats-travel-earth .unit")) {
        unit.textContent = unit.previousElementSibling ? ui.laps : ui.aroundEarth;
      }
      for (const heading of document.querySelectorAll(".gbu-combination-ranking h3")) {
        const name = heading.querySelector(".value");
        if (name) heading.replaceChildren(ui.often, name, ui.teammates);
      }
      for (const label of document.querySelectorAll(".wifi-pokemon-trend-list h3 .label")) {
        label.textContent = label.previousElementSibling ? ui.trend : "";
      }
      const records = document.querySelector("#dialog-gbu-records h3");
      const trainer = records?.querySelector(".value");
      if (trainer) records.replaceChildren(trainer, ui.results);
    }
    const chapter = path.match(/^support\/help\/world\/(8\d\d)$/);
    if (chapter && manual[chapter[1]]) manualPage(chapter[1]);
    footer();
    translateTree(document.documentElement);
    const observer = new MutationObserver((records) => {
      for (const change of records) {
        if (change.type === "characterData") translateText(change.target);
        if (change.type === "attributes") translateElement(change.target);
        for (const node of change.addedNodes) translateTree(node);
      }
    });
    observer.observe(document.documentElement, {
      childList: true,
      characterData: true,
      subtree: true,
      attributeFilter: ["title", "alt", "placeholder", "aria-label"],
    });
  },
  { once: true, capture: true }
);

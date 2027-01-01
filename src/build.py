import glob
import json
import os
import re
import shutil
import subprocess
import sys
import zipfile
from collections import defaultdict

# Python dependencies: fonttools, lxml, OpenCC
# See README.md for the Node.js dependencies.
# python src/build.py assets/fonts <JDK 8 jjs executable>
from fontTools import subset
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path
from fontTools.ttLib import TTFont
from lxml import etree, html
from opencc import OpenCC

os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ASSETS = "assets/site"
ZH_HANS = f"{ASSETS}/zh-hans.pokemon-gl.com/src/swf"
SITE = "https://pkmnclassic-gl.net"
LANGUAGES = ("ja", "en")
OUT = "dist/pkmnclassic-gl-zh"
FONTS = {"Hans": ("MiSans", "MiSans"), "Hant": ("MisansTC", "MiSans TC")}
CONVERTER = OpenCC("s2twp")
HANT_TERMS = {
  "寶可夢全球連線": "寶可夢全球連結",
  "訓練傢俱樂部": "訓練家俱樂部",
  "好友手冊": "朋友手冊",
  "好友程式碼": "朋友編號",
  "本專案的程式碼": "本專案的原始碼",
  "程式碼": "代碼",
  "游戲": "遊戲",
  "游玩": "遊玩",
  "同一只": "同一隻",
  "夢境世介面板": "夢境世界面板",
  "部分割槽域": "部分區域",
  "賓士的傳說": "奔馳的傳說",
  "併為": "並為",
  "繫結": "綁定",
  "賬": "帳",
  "登出": "註銷",
  "退出登入": "登出",
  "登錄檔單": "註冊表單",
  "必填專案": "必填項目",
  "修改的專案": "修改的項目",
  "以下專案": "以下項目",
  "遮蔽": "封鎖",
  "許可權": "權限",
  "稽核": "審核",
  "打印": "列印",
  "瀏覽器型別": "瀏覽器類型",
  "版權宣告": "版權聲明",
  "隱私宣告": "隱私權聲明",
  "隱私政策": "隱私權政策",
  "電子郵箱": "電子信箱",
  "郵箱": "信箱",
  "高階球": "高級球",
  "多邊獸２型": "多邊獸Ⅱ",
  "土臺龜": "土台龜",
  "卷卷耳": "捲捲耳",
  "花巖怪": "花岩怪",
}

CONTROL_TEXT = {
  "アバター": "头像",
  "地域": "地区",
  "かんけい": "关系",
  "タイプ": "属性",
  "性格": "性格",
  "ステータス": "状态",
  "日時": "日期",
  "参加日": "日期",
  "性別": "性别",
  "更新": "更新日期",
  "非公開": "不公开",
  "ともだちに公開": "仅好友",
  "pt": "分",
  "Lv.": "等级",
  "ポケモン情報": "宝可梦资料",
  "地域情報": "地区资料",
  "ニックネーム": "昵称",
  "せいかく": "性格",
  "GTSにあずけた日時": "寄存时间",
  "ポケモンたちが旅した距離は": "宝可梦旅行的总距离",
  "地球": "相当于绕地球",
  "GTSにあずけられているポケモンの数": "寄存在GTS的宝可梦数量",
  "これまでにトレードされたポケモンの数": "已交换的宝可梦数量",
  "Topへ戻る": "返回首页",
  "GTSにあずけられている": "寄存在GTS的",
  "の数": "数量",
  "ポケモントレード トップ10": "交换次数前10名",
  "このポケモンと今までにトレードされたポケモン": "曾经用来交换这只宝可梦的宝可梦",
  "このポケモンをほしい人があずけているポケモン": "想要这只宝可梦的玩家寄存的宝可梦",
  "ブックマークに追加する": "添加书签",
  "ブックマークから削除する": "删除书签",
  "首都": "首都",
  "面積": "面积",
  "人口": "人口",
  "インターネット人口": "网民人数",
  "観光客数": "每年游客人数",
  "GTS情報を見る": "查看GTS资料",
  "GTS参加人数": "使用GTS的人数",
  "トレードされたポケモン トップ5": "交换次数前5名",
  "この地域からGTSにあずけられているポケモン": "本地区寄存在GTS的宝可梦",
  "この地域でねむっているポケモン トップ3": "本地区入睡次数最多的3种宝可梦",
  "対戦ルールごとのランキング": "各项对战规则的排名",
  "ランキングについてくわしくはこちら": "查看排名说明",
  "前へ": "上一页",
  "次へ": "下一页",
  "自分の順位を見る": "查看我的排名",
  "Wi-Fi大会一覧へ": "返回Wi-Fi大赛列表",
  "開催期間": "举办时间",
  "対戦ルール": "对战规则",
  "大会概要": "大赛概要",
  "使用ゲームソフト": "使用的游戏",
  "参加者数": "参赛人数",
  "開催地域の一覧": "举办地区一览",
  "強かったプレイヤーが手持ちに入れていたポケモン トップ10": "高手最常带在身上的10种宝可梦",
  "のトレンド": "的使用趋势",
  "わざ": "招式",
  "とくせい": "特性",
  "もちもの": "携带物",
  "この地域の情報をもっとみる": "查看地区详情",
  "なまえ順で選ぶ": "按名字选择",
  "ずかん番号順で選ぶ": "按图鉴编号选择",
  "ブックマークから選ぶ": "从书签中选择",
  "さんの対戦成績": "的对战成绩",
  "勝": "胜",
  "敗": "负",
  "トレードの多いポケモン トップ30": "交换次数前30名",
  "希望の多いポケモン トップ30": "需求量前30名",
  "あずけられている数の多いポケモン トップ30": "寄存数量前30名",
  "ポケモンを選ぶ": "选择宝可梦",
  "切り替え": "切换",
  "地域を選ぶ": "选择地区",
  "調査隊情報を見る": "查看调查队资料",
  "シーズンを選択": "选择赛季",
  "地域で絞り込む": "按地区筛选",
  "あなたの対戦成績を見る": "查看我的对战成绩",
  "よく手持ちに入れられているポケモン": "经常被带在身上的宝可梦",
  "閉じる": "关闭",
  "過去の大会一覧": "历届大赛一览",
  "大会の情報": "大赛资料",
  "総合": "综合",
  "重要事項/レギュレーション (PDF)": "注意事项及大赛规则（PDF）",
}


def read(path):
  with open(path, "r", -1, "utf8") as reader:
    return reader.read()


def write_json(path, data):
  with open(path, "w", -1, "utf8", None, "\n") as writer:
    json.dump(data, writer, ensure_ascii=False, separators=(",", ":"))


def substitutions():
  strings = json.loads(read("assets/substitutions.json"))
  style = read("assets/pgl.css")
  return dict(sorted(strings.items(), key=lambda pair: -len(pair[0]))), style


def translate(source, strings):
  for original, chinese in strings.items():
    source = source.replace(original, chinese)
  return source


def traditional(value):
  if isinstance(value, dict):
    return {key: traditional(text) for key, text in value.items()}
  if isinstance(value, list):
    return [traditional(text) for text in value]
  text = translate(CONVERTER.convert(value), HANT_TERMS)
  return re.sub(r"(?<=[0-9０-９])只", "隻", text)


def messages(strings, source):
  translated = {}
  for key, text in source.items():
    if key.startswith("pgltop.info.types."):
      continue
    literal = strings.get(f"ja:'{text}'")
    value = (
      literal[4:-1]
      if literal
      else translate(text.replace("\n", "\\n"), strings).replace("\\n", "\n")
    )
    if value != text:
      translated[key] = value
  translated.update(
    {
      "dialog_29": "游戏同步ID已临时绑定。请在游戏中让宝可梦入睡后，再次进入宝可梦梦境世界。",
      "error.load_error": "处理数据时发生错误。",
      "global.error.data_not_exists": "无法读取数据。",
      "back_to_own": "返回我的个人主页",
      "tab_soft": "正在游玩的游戏",
      "soft_synctime": "上次入睡时间：",
      "soft_gsidc": "游戏同步ID：",
      "dialog_gsidc": "游戏同步ID：",
      "soft_trainername": "训练家姓名：",
      "soft_playtime": "游戏时间：",
      "soft_badges": "徽章数量：",
      "game_20": translated["global.white"],
      "game_21": translated["global.black"],
      "game_22": translated["global.white2"],
      "game_23": translated["global.black2"],
      "dialog_avatar": "设置头像",
      "disclosure_profile": "个人主页的公开范围",
      "disclosure_friend": "游戏好友列表和梦境好友列表的公开范围",
      "pdw_status": "状态",
      "pdw_slept": "正在熟睡的宝可梦",
      "pdw_mates": "最近带走的宝可梦",
      "pdw_friends": "显示梦境好友",
      "pdw_requesting": "显示已发送的申请",
      "pdw_requested": "显示收到的申请",
      "gbu_total": "综合排名",
      "gbu_single": translated["global.gbu.single_battle"],
      "gbu_double": translated["global.gbu.double_battle"],
      "gbu_triple": translated["global.gbu.triple_battle"],
      "gbu_rotation": translated["global.gbu.rotation_battle"],
      "gbu_shooter": translated["global.gbu.shooter_battle"],
      "gbu_rating": "积分",
      "gbu_ranking": "排名",
      "gbu_battles": "总对战次数",
      "gbu_register_video": "登记对战视频",
      "profile.gbu.pt": "[  ]分",
      "profile.gts.recent_trade.sex.0": "性别",
      "report.gbuc.competition.trend.empty": "目前没有可以显示的宝可梦资料。\n\n※有关公开时间等信息，请查看通知。",
      "report.gts.count_started_at": "自YYYY年MM月DD日起",
    }
  )
  for number, games in enumerate(
    ("黑／白", "黑", "白", "黑２／白２", "黑２", "白２", "黑／白／黑２／白２"), 1
  ):
    translated[f"report.gbuc.competition.regulation.{number}"] = (
      f'<span class="game-card-name">宝可梦 {games}</span>'
    )
  return translated


def manual(strings):
  pages = {}
  for number in range(800, 827):
    source = read(f"{ASSETS}/ja.pokemon-gl.com/support/help/world/{number}/index.html")
    doc = html.fromstring(translate(source, strings))
    if number == 800:
      pages["topics"] = [
        node.text_content().strip() for node in doc.xpath('//div[@class="supprot_lContents"]/p')
      ]
    right = doc.xpath('//div[@class="supprot_rContents"]')[0]
    section = right.xpath('./div[@class="section"]')[0]
    for image in section.xpath(".//img"):
      image.tag = "slot"
      image.attrib.clear()
    for anchor in section.xpath("./a[@name]"):
      anchor.tag = "slot"
      anchor.set("name", anchor.get("id"))
      anchor.attrib.pop("id")
    pages[number] = {
      "title": right.find("h2").text_content().strip(),
      "body": "".join(
        html.tostring(el, encoding="unicode") for el in section if isinstance(el.tag, str)
      ),
    }
  return pages


def normalize(text):
  return " ".join(text.split())


def labels(doc):
  result = {}
  for value in doc.xpath(
    "//body//text()[not(ancestor::script or ancestor::style or ancestor::noscript)]"
    " | //body//@alt | //body//@title | //title/text()"
  ):
    text = normalize(value)
    if not text:
      continue
    node = value.getparent()
    path = []
    while node is not None:
      if node.get("id"):
        path.append("#" + node.get("id"))
        break
      parent = node.getparent()
      index = sum(1 for other in node.itersiblings(preceding=True) if other.tag == node.tag)
      path.append((node.tag, node.get("class", ""), index))
      node = parent
    result[tuple(path), value.attrname, value.is_tail] = text
  return result


def interfaces(strings):
  # Match the Japanese and English layouts by control.
  tables = {}
  for route in (
    "",
    "profile",
    "register",
    "report",
    "support",
    "pdw",
    "campaign",
    "customize",
    "mailer",
    "wifi",
    "information",
    "support/help",
  ):
    path = f"{route}/index.html" if route else "index.html"
    source = read(f"{ASSETS}/ja.pokemon-gl.com/{path}")
    original = labels(html.fromstring(source))
    localized = labels(html.fromstring(translate(source, strings)))
    known = {
      key: target
      for key, target in localized.items()
      if key in original and original[key] != target and not re.search("[ぁ-ヺ]", target)
    }
    known.update(
      {key: CONTROL_TEXT[text] for key, text in original.items() if text in CONTROL_TEXT}
    )
    terms = defaultdict(set)
    for lang in LANGUAGES:
      filename = f"{ASSETS}/{lang}.pokemon-gl.com/{path}"
      if not os.path.isfile(filename) or not os.path.getsize(filename):
        continue
      for key, text in labels(html.fromstring(read(filename))).items():
        if key in known and text != known[key] and re.search(r"\w", text):
          terms[text].add(known[key])
    tables[route] = {key: next(iter(values)) for key, values in terms.items() if len(values) == 1}
  messages = json.loads(read("assets/notices.json"))
  notices = {}
  for lang in LANGUAGES:
    for key, text in messages[lang].items():
      if key in ("trial_nickname", "trial_ot", "tuck_in_count") or key not in messages["zh-Hans"]:
        continue
      length = 10 if key == "bad_gscd_length" else 6
      notices[text.format(length=length)] = messages["zh-Hans"][key].format(length=length)
  return tables, notices


def game_text():
  files = {}
  for filename in sorted(glob.glob(f"{ZH_HANS}/**/*.xml", recursive=True)):
    path = os.path.relpath(filename, ZH_HANS).replace("\\", "/")
    values = defaultdict(list)
    for node in etree.parse(filename).iter("string"):
      if node.get("id") and node.text:
        values[node.get("id")].append(node.text)
    files[path] = {key: rows[0] if len(set(rows)) == 1 else rows for key, rows in values.items()}
  for section in ("theme", "pdw"):
    strings = files[f"{section}/assets/ja/xml/strings.xml"]
    strings["pg_ama_4"] = "游戏同步ID已临时绑定。"
    strings["pg_ama_5"] = (
      "还没有通过这个游戏同步ID让宝可梦入睡。\n"
      "请在Ｃ装置上依次触摸“Wi-Fi”和“游戏同步”，\n让宝可梦入睡后再使用此功能。"
    )
    strings["pg_amb_2"] = (
      strings["pg_amb_2"].replace("，首次使用", "，\n首次使用").replace("，即可将", "，\n即可将")
    )
  alert = files["pdw/assets/ja/xml/alert_strings.xml"]
  alert["pg_amb_2"] = alert["pg_amb_2"].replace("，触摸", "，\n触摸").replace("，就能", "，\n就能")
  alert["pg_amh_2"] = "本次可以在宝可梦梦境世界游玩1小时。"
  alert["pg_amh_3"] = (
    "游玩满1小时后，宝可梦梦境世界会自动结束，请注意。\n"
    "自动结束时，游玩中的数据可能无法保存。\n满1小时后会出现提示，请按照提示退出宝可梦梦境世界。"
  )
  files["pdw/assets/ja/xml/pdw_strings.xml"]["da_ab_3"] = (
    "※开始游玩1小时后，宝可梦梦境世界会自动结束，请注意。"
  )
  files["pdw/assets/game/strings_ja.xml"]["DIALOG_EXIT_INFO"] = (
    "要退出小游戏吗？\n退出后就无法和{BUDDY_NAME}成为伙伴了。"
  )
  files["pdw/assets/ja/xml/footprint_strings.xml"]["m_af_14"] = "照片"
  files["pdw/assets/ja/xml/room_strings.xml"]["i_ad_4"] = "期间限定"
  return files


def names(script):
  tables = {}
  for filename in sorted(glob.glob("assets/raw_text/zh-Hans/*.txt")):
    name = os.path.basename(filename)[:-4]
    if script == "Hant" and name in (
      "ability",
      "ball",
      "item",
      "item_descriptions",
      "move",
      "nature",
      "pokemon",
      "type",
    ):
      chinese = read(f"assets/raw_text/zh-Hant/{name}.txt").splitlines()
    else:
      chinese = read(filename).splitlines()
      if script == "Hant":
        chinese = traditional(chinese)
    by_text = defaultdict(set)
    for lang in LANGUAGES:
      original = f"assets/raw_text/{lang}/{name}.txt"
      if not os.path.exists(original):
        continue
      for source, target in zip(read(original).splitlines(), chinese):
        if source and target:
          by_text[source].add(target)
    tables[name] = {
      "id": chinese,
      "text": {
        key: next(iter(values))
        for key, values in by_text.items()
        if len(values) == 1 and key not in values
      },
    }
  return tables


def scoreboard(font_dir, script):
  font = TTFont(f"{font_dir}/{FONTS[script][0]}-Bold.otf")
  glyphs = font.getGlyphSet()
  cmap = font.getBestCmap()
  unit = etree.parse("assets/分.svg").getroot()[0]
  color = unit.get("fill")
  labels = {}

  def shape(number, lines, offset_x=0, offset_y=0, leaders=False):
    outline = SVGPathPen(glyphs, ntos=lambda value: str(round(value, 3)))
    pen = Cu2QuPen(outline, 0.02)
    for text, x, y, size in lines:
      if text == "分":
        scale = size / 1000
        parse_path(unit.get("d"), TransformPen(pen, (scale, 0, 0, scale, x, y)))
        continue
      scale = size / font["head"].unitsPerEm
      for char in text:
        glyph = glyphs[cmap[ord(char)]]
        glyph.draw(TransformPen(pen, (scale, 0, 0, -scale, x, y)))
        x += glyph.width * scale
    svg = etree.Element("svg", xmlns="http://www.w3.org/2000/svg", width="480", height="260")
    group = etree.SubElement(svg, "g", fill=color, transform=f"translate({offset_x} {offset_y})")
    etree.SubElement(group, "path", d=outline.getCommands())
    if leaders:
      for y, start in ((61, -2), (101, 0), (141, 0)):
        for column in range(start, 12):
          etree.SubElement(group, "circle", cx=str(101 + column * 16.9), cy=str(y), r="2.6")
    if number == 320:
      # The standalone panel includes its divider in the total label.
      etree.SubElement(svg, "rect", x="-233", y="51", width="466", height="2", fill=color)
    labels[number] = etree.tostring(svg, encoding="unicode")

  # The standalone Japanese panel and the multilingual panel use different origins.
  rows = [
    ("飞行时间", 102, 21, 24),
    ("得分", 0, 70, 22),
    ("时间奖励", 0, 110, 22),
    ("加速奖励", 0, 150, 22),
    ("合计", 0, 214, 22),
  ]
  if script == "Hant":
    rows = [(traditional(text), x, y, size) for text, x, y, size in rows]
  for first, x, y in ((317, -217.55, -123.65), (542, 0, 0)):
    shape(first, rows[:4], x, y, leaders=True)
    shape(first + 2, [("分", 0, 5, 16)])
    shape(first + 3, [rows[4], ("分", 413.55, 200.5, 16)], x, y)
  # English labels have individual placement matrices on the same timeline.
  for index, (x, y) in enumerate(
    [(69.6, -11.45), (-33.9, 45.3), (-18.15, 84), (-18.15, 123.5), (-18.15, 187)]
  ):
    shape(559 + index, [rows[index]], -x, -y)
  shape(564, [("分", 34.4, -1, 16)])
  write_json("dist/score-labels.json", labels)


def characters(value):
  if isinstance(value, str):
    return set(re.findall(r"[\u3400-\u9fff\u3000-\u303f\uff01-\uff60]", value))
  if isinstance(value, dict):
    value = value.values()
  chars = set()
  for entry in value:
    chars.update(characters(entry))
  return chars


def fonts(font_dir, jjs, script, page, site, gbu):
  stem, family = FONTS[script]
  chars = characters([site, gbu])
  chars.update("‘’“”―…※♀♂↑↓←→№★☆♥●◇○◎·Ⅱーéぴあ")
  page_chars = characters(page)
  for suffix, weight in (("", "Medium"), ("-Bold", "Bold")):
    font = TTFont(f"{font_dir}/{stem}-{weight}.otf")
    chars.intersection_update(map(chr, font.getBestCmap()))
    selection = subset.Subsetter()
    selection.populate(text="".join(chars | page_chars), unicodes=range(32, 127))
    selection.subset(font)
    font.save(f"{OUT}/{stem}{suffix}.otf")
  with open("dist/glyphs.txt", "w", -1, "utf8", None, "\n") as writer:
    writer.write("".join(sorted(chars)))
  scoreboard(font_dir, script)
  write_json("dist/gbu-labels.json", gbu)
  subprocess.run(
    [
      jjs,
      "-J-Xmx3g",
      "-scripting",
      "-cp",
      "ffdec/ffdec.jar",
      "src/fonts.js",
      "--",
      font_dir,
      OUT,
      stem,
      family,
    ],
    check=True,
  )


def gbu_labels():
  return {
    "サーバからデータを取得できませんでした": "无法从服务器获取数据。",
    "Could not obtain data from the server.": "无法从服务器获取数据。",
    "対戦履歴データが正しくありません": "对战记录的数据有误。",
    "There is an error in the battle record data.": "对战记录的数据有误。",
    "対戦履歴データを取得できませんでした": "无法获取对战记录。",
    "Could not obtain battle record data.": "无法获取对战记录。",
    "再ログインが必要です": "请重新登录。",
    "Please log in again.": "请重新登录。",
    "ランキングデータが存在しません。": "暂无排名数据。",
    "There is no Ranking data.": "暂无排名数据。",
  }


def build():
  os.makedirs(OUT, exist_ok=True)
  strings, style = substitutions()
  source = json.loads(subprocess.check_output(["node", "src/messages.js"]))
  labels, notices = interfaces(strings)
  with open("dist/pgl.css", "w", -1, "utf8", None, "\n") as writer:
    writer.write(style)
  icons = {str(size): f"icon{size}.png" for size in (16, 32, 48, 128)}
  icons["24"] = "icon.png"
  resources = [
    stem + suffix for stem, _ in FONTS.values() for suffix in (".otf", "-Bold.otf", ".glyphs")
  ]
  licenses = ["LICENSE", "THIRD_PARTY_NOTICES.txt", "assets/fonts/MiSans-License.pdf"]
  for path in licenses:
    shutil.copy(path, OUT)
  metadata = {
    "extensionName": {"message": "宝可梦全球连接 中文插件"},
    "extensionDescription": {
      "message": "为pkmnclassic-gl.net的宝可梦全球连接和梦境世界提供简体中文和繁体中文界面。"
    },
  }
  locales = []
  for locale, translations in (("zh_CN", metadata), ("zh_TW", traditional(metadata))):
    path = f"_locales/{locale}/messages.json"
    os.makedirs(f"{OUT}/_locales/{locale}", exist_ok=True)
    write_json(f"{OUT}/{path}", translations)
    locales.append(path)
  manifest = {
    "manifest_version": 3,
    "default_locale": "zh_CN",
    "name": "__MSG_extensionName__",
    "author": "Xzonn",
    "version": "1.0.1",
    "icons": icons,
    "description": "__MSG_extensionDescription__",
    "content_scripts": [
      {
        "matches": [f"{SITE}/*"],
        "js": ["site.js"],
        "world": "MAIN",
        "run_at": "document_start",
        "exclude_matches": [f"{SITE}/login/*", f"{SITE}/www.pokemon.com/*"],
      },
      {
        "matches": [f"{SITE}/*"],
        "js": ["page.js"],
        "run_at": "document_start",
        "all_frames": True,
      },
    ],
    "web_accessible_resources": [
      {
        "matches": [f"{SITE}/*"],
        "resources": resources,
      },
    ],
  }
  write_json(f"{OUT}/manifest.json", manifest)
  esbuild = [
    shutil.which("esbuild", path=os.path.abspath("node_modules/.bin")),
    "--bundle",
    "--charset=utf8",
    "--target=chrome111,firefox128",
  ]
  subprocess.run([*esbuild, "src/page.css", "--outfile=dist/style.css"], check=True)
  page = {
    **source["page"],
    "labels": labels,
    "manual": manual(strings),
    "notices": notices,
    "pages": json.loads(read("assets/pages.json")),
    "styles": read("dist/style.css"),
  }
  site = {
    **source["site"],
    "messages": messages(strings, source["messages"]),
    "notices": notices,
    "texts": game_text(),
  }
  pages = {"Hans": page, "Hant": traditional(page)}
  sites = {"Hans": site, "Hant": traditional(site)}
  for script, (stem, family) in FONTS.items():
    tables = names(script)
    pages[script]["names"] = {
      name: tables[name]
      for name in (
        "game",
        "pokemon",
        "nature",
        "medal",
        "avatar",
        "move",
        "item",
        "ability",
        "type",
      )
    }
    sites[script]["tables"] = tables
    for data in (pages[script], sites[script]):
      data["font"] = stem
      data["family"] = family
  gbu = gbu_labels()
  for script, strings in (("Hans", gbu), ("Hant", traditional(gbu))):
    fonts(sys.argv[1], sys.argv[2], script, pages[script], sites[script], strings)
    sites[script]["score"] = json.loads(read("dist/score.json"))
    sites[script]["gbuStrings"] = json.loads(read("dist/gbu.json"))
  write_json("dist/page.json", pages)
  write_json("dist/site.json", sites)
  subprocess.run(
    [
      *esbuild,
      "src/page.js",
      "src/site.js",
      "--inject:src/bytes.js",
      f"--outdir={OUT}",
    ],
    check=True,
  )
  with (
    zipfile.ZipFile(f"{OUT}.zip", "w", zipfile.ZIP_DEFLATED) as chromium,
    zipfile.ZipFile(f"{OUT}.xpi", "w", zipfile.ZIP_DEFLATED) as firefox,
  ):
    chromium.write(f"{OUT}/manifest.json", "manifest.json")
    manifest["browser_specific_settings"] = {
      "gecko": {
        "id": "pkmnclassic-gl-zh@xzonn.top",
        "strict_min_version": "128.0",
        "data_collection_permissions": {"required": ["none"]},
      },
    }
    firefox.writestr(
      "manifest.json", json.dumps(manifest, ensure_ascii=False, separators=(",", ":"))
    )
    for name in (
      *(os.path.basename(path) for path in licenses),
      *locales,
      *icons.values(),
      "page.js",
      "site.js",
      *resources,
    ):
      for package in (chromium, firefox):
        package.write(f"{OUT}/{name}", name)


if __name__ == "__main__":
  build()

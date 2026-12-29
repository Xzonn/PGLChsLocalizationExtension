var SWF = Java.type("com.jpexs.decompiler.flash.SWF");
var DefineFont3 = Java.type("com.jpexs.decompiler.flash.tags.DefineFont3Tag");
var DefineShape3 = Java.type("com.jpexs.decompiler.flash.tags.DefineShape3Tag");
var DefineText = Java.type("com.jpexs.decompiler.flash.tags.DefineTextTag");
var TextRecord = Java.type("com.jpexs.decompiler.flash.types.TEXTRECORD");
var GlyphEntry = Java.type("com.jpexs.decompiler.flash.types.GLYPHENTRY");
var Rect = Java.type("com.jpexs.decompiler.flash.types.RECT");
var RGB = Java.type("com.jpexs.decompiler.flash.types.RGB");
var SvgImporter = Java.type("com.jpexs.decompiler.flash.importers.svg.SvgImporter");
var SWFOutputStream = Java.type("com.jpexs.decompiler.flash.SWFOutputStream");
var ABCOutputStream = Java.type("com.jpexs.decompiler.flash.abc.ABCOutputStream");
var Font = Java.type("java.awt.Font");
var File = Java.type("java.io.File");
var Output = Java.type("java.io.FileOutputStream");
var Files = Java.type("java.nio.file.Files");
var Paths = Java.type("java.nio.file.Paths");
var ArrayList = Java.type("java.util.ArrayList");
var glyphs = new java.lang.String(Files.readAllBytes(Paths.get("dist/glyphs.txt")), "UTF-8");

var board = new SWF();
var stem = $ARG[2];
var family = $ARG[3];
var stream = new SWFOutputStream(
  new Output($ARG[1] + "/" + stem + ".glyphs"),
  10,
  board.getCharset()
);
["Medium", "Bold"].forEach(function (weight, index) {
  var tag = new DefineFont3(board);
  tag.setCharacterId(index + 1);
  tag.fontName = family + " " + weight;
  tag.fontFlagsBold = weight === "Bold";
  tag.fontFlagsWideCodes = true;
  tag.fontFlagsWideOffsets = true;
  tag.setHasLayout(true);
  var font = Font.createFont(
    Font.TRUETYPE_FONT,
    new File($ARG[0] + "/" + stem + "-" + weight + ".otf")
  );
  for (var i = 0; i < glyphs.length(); i++) {
    if (!tag.addCharacter(glyphs.charAt(i), font)) {
      throw new Error(stem + "-" + weight + " U+" + glyphs.codePointAt(i).toString(16));
    }
  }
  tag.writeTag(stream);
});
stream.close();

var labels = JSON.parse(
  new java.lang.String(Files.readAllBytes(Paths.get("dist/score-labels.json")), "UTF-8")
);
var importer = new SvgImporter();

function writeLabel(tag) {
  var data = new java.io.ByteArrayOutputStream();
  var stream = new SWFOutputStream(data, board.version, board.getCharset());
  tag.writeTag(stream);
  stream.close();
  labels[tag.getCharacterId()] = java.util.Base64.getEncoder().encodeToString(data.toByteArray());
}

Object.keys(labels).forEach(function (id) {
  var shape = new DefineShape3(board);
  shape.setCharacterId(Number(id));
  importer.importSvg(shape, labels[id], false);
  writeLabel(shape);
});

// The clock uses two dynamic fields and a static colon. Offsets are in twips.
function clockColon(id, fontId, glyphIndex, xMax, dx, dy) {
  var tag = new DefineText(board);
  tag.setCharacterId(id);
  tag.textBounds = new Rect(141 + dx, xMax + dx, 369 + dy, 841 + dy);
  var record = new TextRecord();
  record.styleFlagsHasFont = record.styleFlagsHasColor = true;
  record.styleFlagsHasXOffset = record.styleFlagsHasYOffset = true;
  record.fontId = fontId;
  record.textHeight = 700;
  record.textColor = new RGB(1, 154, 255);
  record.xOffset = 100 + dx;
  record.yOffset = 820 + dy;
  var colon = new GlyphEntry();
  colon.glyphIndex = glyphIndex;
  colon.glyphAdvance = 220;
  record.glyphEntries = new ArrayList();
  record.glyphEntries.add(colon);
  tag.textRecords.add(record);
  writeLabel(tag);
}

clockColon(591, 588, 1, 280, 10, -25);
clockColon(328, 325, 0, 260, 5, -60);
Files.write(
  Paths.get("dist/score.json"),
  new java.lang.String(JSON.stringify(labels)).getBytes("UTF-8")
);

var gbu = JSON.parse(
  new java.lang.String(Files.readAllBytes(Paths.get("dist/gbu-labels.json")), "UTF-8")
);
function abcString(text) {
  var data = new java.io.ByteArrayOutputStream();
  var stream = new ABCOutputStream(data);
  stream.writeString(text);
  stream.close();
  return Java.from(data.toByteArray()).map(function (value) {
    return value & 255;
  });
}
var strings = Object.keys(gbu).map(function (source) {
  return [abcString(source), abcString(gbu[source])];
});
Files.write(
  Paths.get("dist/gbu.json"),
  new java.lang.String(JSON.stringify(strings)).getBytes("UTF-8")
);

var ImageIO = Java.type("javax.imageio.ImageIO");
var BufferedImage = Java.type("java.awt.image.BufferedImage");
var Color = Java.type("java.awt.Color");
var Hints = Java.type("java.awt.RenderingHints");
var icons = JSON.parse(
  new java.lang.String(Files.readAllBytes(Paths.get($ARG[1], "manifest.json")), "UTF-8")
).icons;
var outline = new Color(0x18191e);
var red = new Color(0xef393e);
Object.keys(icons).forEach(function (key) {
  var size = Number(key);
  var icon = new BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB);
  var graphics = icon.createGraphics();
  graphics.setRenderingHint(Hints.KEY_ANTIALIASING, Hints.VALUE_ANTIALIAS_ON);
  graphics.scale(size / 64, size / 64);
  graphics.setColor(outline);
  graphics.fillOval(0, 0, 64, 64);
  graphics.setColor(red);
  graphics.fillArc(5, 5, 54, 54, 0, 180);
  graphics.setColor(Color.WHITE);
  graphics.fillArc(5, 5, 54, 54, 0, -180);
  graphics.setColor(outline);
  graphics.fillRect(5, 29, 54, 6);
  graphics.fillOval(20, 20, 24, 24);
  graphics.setColor(Color.WHITE);
  graphics.fillOval(25, 25, 14, 14);
  graphics.dispose();
  ImageIO.write(icon, "png", new File($ARG[1], icons[key]));
});
exit(0);

// @open-flash/stream appends one immutable chunk per byte of a glyph outline.
const bytes = /* @__PURE__ */ Array.from({ length: 256 }, (_, value) => Uint8Array.of(value));

function from(data) {
  return data.length === 1 ? bytes[data[0]] : Uint8Array.from(data);
}

export { from as "Buffer.from" };

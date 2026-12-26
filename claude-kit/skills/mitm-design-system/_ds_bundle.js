/* Gemaakt uit components/ met esbuild. Niet met de hand wijzigen; zie readme.md. */
var MitmDesignSystem = (() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // components/react-global.cjs
  var require_react_global = __commonJS({
    "components/react-global.cjs"(exports, module) {
      module.exports = window.React;
    }
  });

  // components/index.js
  var index_exports = {};
  __export(index_exports, {
    Button: () => Button,
    Card: () => Card,
    Input: () => Input,
    Logo: () => Logo,
    MiddleWord: () => MiddleWord,
    Pill: () => Pill,
    StatBlock: () => StatBlock,
    Tag: () => Tag
  });

  // components/brand/Logo.jsx
  var import_react = __toESM(require_react_global(), 1);

  // components/core/cx.js
  var cx = (...c) => c.filter(Boolean).join(" ");
  var ARROW = "M5 12h13M13 6l6 6-6 6";

  // components/brand/Logo.jsx
  var TONES = {
    blue: ["var(--mitm-pink)", "var(--mitm-blue)"],
    white: ["var(--mitm-pink)", "#fff"],
    ink: ["var(--mitm-ink)", "var(--mitm-ink)"],
    mono: ["currentColor", "currentColor"],
    pink: ["var(--mitm-pink)", "var(--mitm-pink)"]
  };
  function Logo({ tone = "blue", size = 40, wordmark = false, title = "Meet in the Middle", className, style, ...rest }) {
    const [left, right] = TONES[tone] || [tone, tone];
    const h = parseFloat(size);
    return /* @__PURE__ */ import_react.default.createElement("span", { className: cx("mitm-logo", className), style: { fontSize: h * 0.58, ...style }, ...rest }, /* @__PURE__ */ import_react.default.createElement("svg", { viewBox: "0 0 30 28", width: h * 30 / 28, height: h, role: wordmark ? void 0 : "img", "aria-label": wordmark ? void 0 : title, "aria-hidden": wordmark || void 0 }, /* @__PURE__ */ import_react.default.createElement("path", { d: "M14 0a14 14 0 0 0 0 28z", fill: left }), /* @__PURE__ */ import_react.default.createElement("path", { d: "M16 0a14 14 0 0 1 0 28z", fill: right })), wordmark && /* @__PURE__ */ import_react.default.createElement("span", { className: "mitm-logo-word" }, "Meet in the Middle"));
  }

  // components/brand/MiddleWord.jsx
  var import_react2 = __toESM(require_react_global(), 1);
  var widths = (n) => Array.from({ length: n }, (_, i) => {
    const c = (n - 1) / 2;
    return n < 3 ? 100 : Math.round(50 + 72 * (1 - Math.abs(i - c) / c) ** 0.8);
  });
  function MiddleWord({ children, className, ...rest }) {
    const word = String(children);
    const letters = [...word];
    const w = widths(letters.length);
    return /* @__PURE__ */ import_react2.default.createElement("span", { className: cx("mitm-middle", className), role: "img", "aria-label": word, ...rest }, letters.map((l, i) => /* @__PURE__ */ import_react2.default.createElement("i", { key: i, "aria-hidden": "true", style: { "--w": `${w[i]}%` } }, l)));
  }

  // components/core/Button.jsx
  var import_react3 = __toESM(require_react_global(), 1);
  function Button({ variant = "primary", size = "md", arrow = false, fullWidth = false, href, type = "button", className, children, ...rest }) {
    const cls = cx("mitm-btn", `mitm-btn--${variant}`, `mitm-btn--${size}`, fullWidth && "mitm-btn--full", className);
    const body = /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement("span", null, children), arrow && /* @__PURE__ */ import_react3.default.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2.4", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" }, /* @__PURE__ */ import_react3.default.createElement("path", { d: ARROW })));
    return href ? /* @__PURE__ */ import_react3.default.createElement("a", { href, className: cls, ...rest }, body) : /* @__PURE__ */ import_react3.default.createElement("button", { type, className: cls, ...rest }, body);
  }

  // components/core/Pill.jsx
  var import_react4 = __toESM(require_react_global(), 1);
  function Pill({ tone = "blue", size = "md", className, children, ...rest }) {
    return /* @__PURE__ */ import_react4.default.createElement("span", { className: cx("mitm-pill", `mitm-pill--${tone}`, `mitm-pill--${size}`, className), ...rest }, children);
  }

  // components/core/Tag.jsx
  var import_react5 = __toESM(require_react_global(), 1);
  function Tag({ active = false, onRemove, removeLabel = "Verwijderen", onClick, className, children, ...rest }) {
    const cls = cx("mitm-tag", active && "is-active", className);
    if (onClick && !onRemove) return /* @__PURE__ */ import_react5.default.createElement("button", { type: "button", "aria-pressed": active, onClick, className: cls, ...rest }, children);
    return /* @__PURE__ */ import_react5.default.createElement("span", { className: cls, onClick, ...rest }, children, onRemove && /* @__PURE__ */ import_react5.default.createElement("button", { type: "button", className: "mitm-tag-x", "aria-label": removeLabel, onClick: (e) => {
      e.stopPropagation();
      onRemove(e);
    } }, /* @__PURE__ */ import_react5.default.createElement("svg", { width: "12", height: "12", viewBox: "0 0 12 12", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", "aria-hidden": "true" }, /* @__PURE__ */ import_react5.default.createElement("path", { d: "M2.5 2.5l7 7M9.5 2.5l-7 7" }))));
  }

  // components/core/Input.jsx
  var import_react6 = __toESM(require_react_global(), 1);
  function Input({ label, hint, error, id, className, style, ...rest }) {
    const auto = import_react6.default.useId();
    const inputId = id || auto;
    const note = error || hint;
    return /* @__PURE__ */ import_react6.default.createElement("div", { className: cx("mitm-field", error && "is-error", className), style }, /* @__PURE__ */ import_react6.default.createElement("div", { className: "mitm-field-box" }, label && /* @__PURE__ */ import_react6.default.createElement("label", { htmlFor: inputId }, label), /* @__PURE__ */ import_react6.default.createElement("input", { type: "text", ...rest, id: inputId, "aria-invalid": error ? true : void 0, "aria-describedby": note ? `${inputId}-note` : void 0 })), note && /* @__PURE__ */ import_react6.default.createElement("span", { id: `${inputId}-note`, className: "mitm-field-note", role: error ? "alert" : void 0 }, note));
  }

  // components/core/Card.jsx
  var import_react7 = __toESM(require_react_global(), 1);
  function Card({ tone = "light", image, imageAlt = "", eyebrow, title, children, footer, href, interactive = false, arrow = false, className, ...rest }) {
    const Comp = href ? "a" : "div";
    return /* @__PURE__ */ import_react7.default.createElement(Comp, { href, className: cx("mitm-card", `mitm-card--${tone}`, (interactive || href) && "is-interactive", className), ...rest }, image && /* @__PURE__ */ import_react7.default.createElement("div", { className: "mitm-card-media" }, /* @__PURE__ */ import_react7.default.createElement("img", { src: image, alt: imageAlt })), /* @__PURE__ */ import_react7.default.createElement("div", { className: "mitm-card-body" }, eyebrow && /* @__PURE__ */ import_react7.default.createElement("span", { className: "mitm-card-eyebrow" }, eyebrow), title && /* @__PURE__ */ import_react7.default.createElement("h3", { className: "mitm-card-title" }, title), children && /* @__PURE__ */ import_react7.default.createElement("div", { className: "mitm-card-text" }, children), (footer || arrow) && /* @__PURE__ */ import_react7.default.createElement("div", { className: "mitm-card-foot" }, footer && /* @__PURE__ */ import_react7.default.createElement("span", null, footer), arrow && /* @__PURE__ */ import_react7.default.createElement("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2.2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" }, /* @__PURE__ */ import_react7.default.createElement("path", { d: ARROW })))));
  }

  // components/data/StatBlock.jsx
  var import_react8 = __toESM(require_react_global(), 1);
  function StatBlock({ value, label, tone = "blue", size = "md", align = "start", className, ...rest }) {
    return /* @__PURE__ */ import_react8.default.createElement("div", { className: cx("mitm-stat", `mitm-stat--${tone}`, `mitm-stat--${size}`, align === "center" && "mitm-stat--center", className), ...rest }, /* @__PURE__ */ import_react8.default.createElement("span", { className: "mitm-stat-value" }, value), /* @__PURE__ */ import_react8.default.createElement("span", { className: "mitm-stat-label" }, label));
  }
  return __toCommonJS(index_exports);
})();

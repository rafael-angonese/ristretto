/**
 * Ícones da barra do Draw, em SVG cru.
 *
 * Mesma razão do `lib/app-icons`: a barra é montada à mão dentro de um shadow
 * root, sem React, então ícone aqui é markup — não componente. Os traços
 * seguem o lucide (24×24, stroke 2) e os glifos das opções foram desenhados
 * para caber em 20×20, que é o tamanho dos botõezinhos do painel.
 */

const stroke = (paths: string, viewBox = "0 0 24 24") =>
  `<svg viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

const glyph = (paths: string) =>
  `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

export const ICONS: Record<string, string> = {
  // ------------------------------------------------------------ ferramentas
  selection: stroke(`<path d="m4 4 7.07 17 2.51-7.39L21 11.07z"/>`),
  rectangle: stroke(`<rect width="16" height="16" x="4" y="4" rx="2"/>`),
  diamond: stroke(
    `<path d="M2.7 10.3a2.41 2.41 0 0 0 0 3.4l7.6 7.6a2.41 2.41 0 0 0 3.4 0l7.6-7.6a2.41 2.41 0 0 0 0-3.4l-7.6-7.6a2.41 2.41 0 0 0-3.4 0Z"/>`
  ),
  ellipse: stroke(`<circle cx="12" cy="12" r="9"/>`),
  arrow: stroke(`<path d="M4 12h15"/><path d="m13 6 6 6-6 6"/>`),
  line: stroke(`<path d="M4 18 20 6"/>`),
  freedraw: stroke(
    `<path d="M21.2 6.8a1 1 0 0 0-4-4L3.8 16.2a2 2 0 0 0-.5.8l-1.3 4.4a.5.5 0 0 0 .6.6l4.4-1.3a2 2 0 0 0 .8-.5z"/><path d="m15 5 4 4"/>`
  ),
  text: stroke(`<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>`),
  eraser: stroke(
    `<path d="m7 21-4.3-4.3a2 2 0 0 1 0-2.8l9.6-9.6a2 2 0 0 1 2.8 0l5.6 5.6a2 2 0 0 1 0 2.8L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>`
  ),

  // ----------------------------------------------------------------- ações
  undo: stroke(
    `<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>`
  ),
  redo: stroke(
    `<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>`
  ),
  trash: stroke(
    `<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>`
  ),
  duplicate: stroke(
    `<rect width="13" height="13" x="9" y="9" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>`
  ),
  download: stroke(
    `<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>`
  ),
  copy: stroke(
    `<rect width="13" height="13" x="9" y="9" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>`
  ),
  close: stroke(`<path d="M18 6 6 18"/><path d="m6 6 12 12"/>`),
  grip: stroke(
    `<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>`
  ),
  pointerOn: stroke(
    `<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>`
  ),
  pointerOff: stroke(
    `<path d="M10.7 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-2.4 3.3"/><path d="M6.6 6.6A18 18 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="m2 2 20 20"/>`
  ),
  zoomIn: stroke(
    `<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/><path d="M11 8v6"/><path d="M8 11h6"/>`
  ),
  zoomOut: stroke(
    `<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/><path d="M8 11h6"/>`
  ),
  fit: stroke(
    `<path d="M3 8V5a2 2 0 0 1 2-2h3"/><path d="M16 3h3a2 2 0 0 1 2 2v3"/><path d="M21 16v3a2 2 0 0 1-2 2h-3"/><path d="M8 21H5a2 2 0 0 1-2-2v-3"/>`
  ),
  toFront: stroke(
    `<rect width="12" height="12" x="3" y="3" rx="2"/><path d="M15 9h4a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-4"/>`
  ),
  toBack: stroke(
    `<rect width="12" height="12" x="9" y="9" rx="2"/><path d="M9 3H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4"/>`
  ),
  forward: stroke(`<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>`),
  backward: stroke(`<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>`),

  // ------------------------------------------------------ estilo de preenchimento
  fillHachure: glyph(
    `<rect x="2.5" y="2.5" width="15" height="15" rx="2"/><path d="M5 13 13 5M8 16l8-8"/>`
  ),
  fillCrossHatch: glyph(
    `<rect x="2.5" y="2.5" width="15" height="15" rx="2"/><path d="M5 13 13 5M8 16l8-8M5 7l8 8M4 10l6 6"/>`
  ),
  fillSolid: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2.5" y="2.5" width="15" height="15" rx="2" fill="currentColor" fill-opacity="0.85"/></svg>`,

  // --------------------------------------------------------------- espessura
  widthThin: glyph(`<path d="M3 10h14" stroke-width="1.2"/>`),
  widthBold: glyph(`<path d="M3 10h14" stroke-width="2.6"/>`),
  widthExtra: glyph(`<path d="M3 10h14" stroke-width="4.2"/>`),

  // ------------------------------------------------------------ estilo do traço
  strokeSolid: glyph(`<path d="M3 10h14" stroke-width="2"/>`),
  strokeDashed: glyph(`<path d="M3 10h4M9 10h4M15.5 10H17" stroke-width="2"/>`),
  strokeDotted: glyph(
    `<path d="M3.5 10h.6M7 10h.6M10.5 10h.6M14 10h.6M17 10h.4" stroke-width="2.2"/>`
  ),

  // ----------------------------------------------------------------- precisão
  roughArchitect: glyph(`<path d="M3 10h14"/>`),
  roughArtist: glyph(`<path d="M3 11c3-3 4 2 7-1s4 1 7-1"/>`),
  roughCartoonist: glyph(`<path d="M3 12c2-5 3 4 5-1s2 5 4 0 2 3 5-2"/>`),

  // --------------------------------------------------------------- cantos
  edgeSharp: glyph(`<path d="M4 16V7a3 3 0 0 1 3-3h9"/>`),
  edgeRound: glyph(`<path d="M4 16V9a5 5 0 0 1 5-5h7"/>`),

  // ------------------------------------------------------------ tipo de seta
  shapeSharp: glyph(`<path d="M3 14h14"/><path d="m13 10 4 4-4 4"/>`),
  shapeCurved: glyph(`<path d="M3 15c5 0 9-3 14-9"/><path d="m13 4 4 2-1 4"/>`),
  shapeElbow: glyph(`<path d="M3 16h7V6h5"/><path d="m12 3 3 3-3 3"/>`),

  // ----------------------------------------------------------------- pontas
  headNone: glyph(`<path d="M3 10h14"/>`),
  headArrow: glyph(`<path d="M3 10h13"/><path d="m11 6 5 4-5 4"/>`),
  headTriangle: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M3 10h9"/><path d="m11 6 6 4-6 4z" fill="currentColor"/></svg>`,
  headTriangleOutline: glyph(`<path d="M3 10h9"/><path d="m11 6 6 4-6 4z"/>`),
  headBar: glyph(`<path d="M3 10h13"/><path d="M16 5v10"/>`),
  headDot: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 10h9"/><circle cx="15" cy="10" r="3" fill="currentColor"/></svg>`,
  headCircleOutline: glyph(`<path d="M3 10h9"/><circle cx="15" cy="10" r="3"/>`),
  headDiamond: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M3 10h8"/><path d="m14.5 6.5 3.5 3.5-3.5 3.5L11 10z" fill="currentColor"/></svg>`,

  // ------------------------------------------------------------------ texto
  fontHand: glyph(
    `<path d="M3 15c3 0 3-9 6-9s2 9 5 9"/><path d="M11 11h5"/>`
  ),
  fontNormal: glyph(`<path d="M4 16 9.5 4 15 16"/><path d="M6 12h7"/>`),
  fontCode: glyph(`<path d="m7 6-4 4 4 4"/><path d="m13 6 4 4-4 4"/>`),
  alignLeft: glyph(`<path d="M3 5h14M3 10h9M3 15h12"/>`),
  alignCenter: glyph(`<path d="M3 5h14M5.5 10h9M4 15h12"/>`),
  alignRight: glyph(`<path d="M3 5h14M8 10h9M5 15h12"/>`),
};

export const icon = (name: string) => ICONS[name] ?? "";

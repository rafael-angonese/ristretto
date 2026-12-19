/**
 * Chaves de tradução que a interface do Draw usa.
 *
 * O content script não carrega os dicionários (seriam ~40 kB em toda página
 * visitada): ele pede estas chaves ao service worker, que responde já no
 * idioma escolhido. A lista mora aqui para os dois lados concordarem.
 */
export const DRAW_STRING_KEYS = [
  "app.draw",

  "draw.tool.selection",
  "draw.tool.rectangle",
  "draw.tool.diamond",
  "draw.tool.ellipse",
  "draw.tool.arrow",
  "draw.tool.line",
  "draw.tool.freedraw",
  "draw.tool.text",
  "draw.tool.eraser",

  "draw.section.stroke",
  "draw.section.background",
  "draw.section.fill",
  "draw.section.strokeWidth",
  "draw.section.strokeStyle",
  "draw.section.roughness",
  "draw.section.edges",
  "draw.section.arrowType",
  "draw.section.startArrowhead",
  "draw.section.endArrowhead",
  "draw.section.font",
  "draw.section.fontSize",
  "draw.section.textAlign",
  "draw.section.opacity",
  "draw.section.layers",
  "draw.section.actions",

  "draw.fill.hachure",
  "draw.fill.crossHatch",
  "draw.fill.solid",

  "draw.width.thin",
  "draw.width.bold",
  "draw.width.extraBold",

  "draw.strokeStyle.solid",
  "draw.strokeStyle.dashed",
  "draw.strokeStyle.dotted",

  "draw.roughness.architect",
  "draw.roughness.artist",
  "draw.roughness.cartoonist",

  "draw.edges.sharp",
  "draw.edges.round",

  "draw.arrowShape.sharp",
  "draw.arrowShape.curved",
  "draw.arrowShape.elbow",

  "draw.arrowhead.none",
  "draw.arrowhead.arrow",
  "draw.arrowhead.triangle",
  "draw.arrowhead.triangleOutline",
  "draw.arrowhead.bar",
  "draw.arrowhead.dot",
  "draw.arrowhead.circleOutline",
  "draw.arrowhead.diamond",

  "draw.font.hand",
  "draw.font.normal",
  "draw.font.code",

  "draw.fontSize.s",
  "draw.fontSize.m",
  "draw.fontSize.l",
  "draw.fontSize.xl",

  "draw.align.left",
  "draw.align.center",
  "draw.align.right",

  "draw.layer.toBack",
  "draw.layer.backward",
  "draw.layer.forward",
  "draw.layer.toFront",

  "draw.action.duplicate",
  "draw.action.delete",
  "draw.action.undo",
  "draw.action.redo",
  "draw.action.clear",
  "draw.action.export",
  "draw.action.copy",
  "draw.action.exit",
  "draw.action.minimize",
  "draw.action.restore",
  "draw.action.passthroughOn",
  "draw.action.passthroughOff",
  "draw.action.zoomIn",
  "draw.action.zoomOut",
  "draw.action.zoomReset",
  "draw.action.fit",

  "draw.transparent",
  "draw.custom",
  "draw.hint",
] as const;

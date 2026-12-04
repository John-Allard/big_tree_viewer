import type { CircularTreeIndex } from "../lib/circularTreeIndex";
import type { RectTreeIndex } from "../lib/rectTreeIndex";
import type { UniformGridIndex, IndexedSegment } from "../lib/spatialIndex";
import type { TaxonomyColorByRank } from "../lib/taxonomyBlocks";
import type { FigureStyleSettings } from "../lib/figureStyles";
import type { CustomCladeRibbon } from "../lib/customCladeRibbons";
import type { UltrametricCladogramMethod } from "../lib/cladogram";
import type { MetadataMarkerStyle, MetadataPieDatum } from "../lib/metadataColors";
import type { MetadataContinuousPalette } from "../lib/metadataColors";
import type { MetadataTipTableCellStyle, MetadataTipTableData, MetadataTipTableMode, MetadataTipTablePlacement } from "../lib/metadataTipTable";
import type { PhyloPicSilhouette } from "../lib/phylopic";
import type { TaxonomyColorPaletteKey } from "../lib/taxonomyPalettes";
import type { TimeAxisScale } from "../lib/timeAxis";
import type { TaxonomyCollapseRank, TaxonomyMapPayload, TaxonomyRank } from "../types/taxonomy";
import type { HoverInfo, LayoutOrder, TreeModel, ViewMode, ZoomAxisMode } from "../types/tree";
import type { MetadataLegendPlacement, MetadataLegendPosition, MetadataLegendSection } from "../lib/metadataLegend";

export const TIME_STRIPE_STYLES = ["bands", "age-gradient", "dashed", "geologic-periods"] as const;
export const FAN_EDGE_SCALE_MAX_DEGREES = 270;
export type TimeStripeStyle = typeof TIME_STRIPE_STYLES[number];

export function isTimeStripeStyle(value: unknown): value is TimeStripeStyle {
  return TIME_STRIPE_STYLES.some(style => style === value);
}
export type TaxonomyOverlayStyle = "ribbons" | "strands";
export type NodeErrorBarStyle = "rectangle" | "capped-line";
export type TaxonomyRankDisplayMode = "hidden" | "label-only" | "ribbon";
export type AutomationExportFormat = "svg" | "png";
export type AutomationExportDelivery = "download" | "postMessage";

export interface AutomationExportRequest {
  id: number;
  format: AutomationExportFormat;
  delivery: AutomationExportDelivery;
  filename: string;
  width?: number;
  height?: number;
  viewportWidth?: number;
  viewportHeight?: number;
}

export interface AutomationExportResult {
  id: number;
  format: AutomationExportFormat;
  delivery: AutomationExportDelivery;
  filename: string;
  mimeType: string;
  ok: boolean;
  text?: string;
  dataUrl?: string;
  width?: number;
  height?: number;
  message?: string;
}

export interface TreeCanvasProps {
  treeRef: { current: TreeModel | null };
  /** Node-indexed visual labels only; null or missing entries retain the original tip name. */
  tipDisplayLabels?: Array<string | null>;
  /** External minimized groups, layered over manual collapse state and excluded from snapshots. */
  metadataCollapsedNodes?: Array<{ node: number; label: string; tipCount: number }>;
  visibleViewportLeftInsetPx?: number;
  showCladogram?: boolean;
  ultrametricCladogram?: boolean;
  ultrametricCladogramMethod?: UltrametricCladogramMethod;
  cladogramLogStrength?: number;
  order: LayoutOrder;
  viewMode: ViewMode;
  zoomAxisMode: ZoomAxisMode;
  circularRotationDegrees: number;
  radialAngularSpanDegrees: number;
  radialCenterOpeningRatio: number;
  spiralTurns: number;
  showTimeStripes: boolean;
  timeStripeStyle: TimeStripeStyle;
  timeStripeLineWeight: number;
  showScaleBars: boolean;
  timeAxisScale: TimeAxisScale;
  timeAxisLogBase: number;
  scaleTickInterval: number | null;
  showIntermediateScaleTicks: boolean;
  extendRectScaleToTick: boolean;
  showScaleZeroTick: boolean;
  showMyaTimeUnit: boolean;
  customTimeUnit: string;
  circularCenterScaleAngleDegrees: number;
  useAutoCircularCenterScaleAngle: boolean;
  showCircularCenterRadialScaleBar: boolean;
  showTipLabels: boolean;
  onTipLabelsNeedZoomChange?: (needsZoom: boolean) => void;
  alignTipLabels: boolean;
  showGenusLabels: boolean;
  taxonomyEnabled: boolean;
  customCladeRibbons?: CustomCladeRibbon[];
  onAddCladeRibbon?: (node: number) => void;
  onUpdateCladeRibbon?: (id: string, patch: Partial<CustomCladeRibbon>) => void;
  onRemoveCladeRibbon?: (id: string) => void;
  taxonomyOverlayStyle: TaxonomyOverlayStyle;
  taxonomyBranchColoringEnabled: boolean;
  taxonomyColorJitter: number;
  taxonomyColorPalette: TaxonomyColorPaletteKey;
  taxonomyCustomPaletteColors: string[];
  taxonomyColorRootRank: TaxonomyRank | "auto";
  taxonomyColorJitterRank: TaxonomyRank;
  taxonomyRankDisplayModes: Partial<Record<TaxonomyRank, TaxonomyRankDisplayMode>>;
  useAutomaticTaxonomyRankVisibility: boolean;
  taxonomyRankVisibility: Partial<Record<TaxonomyRank, boolean>>;
  taxonomyCollapseRank: TaxonomyCollapseRank;
  taxonomyMapRef: { current: TaxonomyMapPayload | null };
  taxonomyColorSourceMapRef: { current: TaxonomyMapPayload | null };
  phylopicEnabled: boolean;
  phylopicSilhouettes: PhyloPicSilhouette[];
  phylopicPlacement: "after-label" | "outside-ribbon";
  phylopicSizeScale: number;
  phylopicOffsetXPx: number;
  phylopicOffsetYPx: number;
  onPhyloPicRemoveSilhouette?: (silhouette: PhyloPicSilhouette) => void;
  onPhyloPicTryAnotherSilhouette?: (silhouette: PhyloPicSilhouette) => void;
  hideDownloadNewick?: boolean;
  sharedSubtreeSourceTreeRef: { current: TreeModel | null };
  sharedSubtreeSourceTaxonomyMapRef: { current: TaxonomyMapPayload | null };
  sharedSubtreeSourceNodeByViewNode?: Int32Array | null;
  metadataBranchColors: Array<string | null> | null;
  metadataBranchValues?: Array<string | null> | null;
  metadataTooltipColumns?: { branchColor: string; label: string; marker: string };
  metadataLegendSections?: MetadataLegendSection[];
  metadataLegendPosition?: MetadataLegendPosition;
  metadataLegendPlacement?: MetadataLegendPlacement | null;
  onMetadataLegendPlacementChange?: (placement: MetadataLegendPlacement) => void;
  onMetadataLegendSettingsRequest?: () => void;
  onMetadataLegendHide?: () => void;
  metadataBranchColorVersion: string;
  metadataLabels: Array<string | null> | null;
  metadataLabelVersion: string;
  metadataMarkers: Array<MetadataMarkerStyle | null> | null;
  metadataMarkerVersion: string;
  metadataPies: Array<MetadataPieDatum | null> | null;
  metadataPieVersion: string;
  metadataPieSizePx: number;
  metadataTipTableData: MetadataTipTableData | null;
  metadataTipTableMode: MetadataTipTableMode;
  metadataTipTableCellStyle: MetadataTipTableCellStyle;
  metadataTipTableBinaryStyle?: MetadataTipTableCellStyle;
  metadataTipTableTextStyle?: MetadataTipTableCellStyle;
  onTipTableColumnLabelChange?: (column: string, label: string) => void;
  onTipTableSettingsRequest?: () => void;
  metadataTipTablePalette: MetadataContinuousPalette;
  metadataTipTableBarWidthPx: number;
  metadataTipTableCellWidthPx: number;
  metadataTipTableHeaderFontSizePx?: number;
  metadataTipTablePlacement?: MetadataTipTablePlacement;
  metadataMarkerSizePx: number;
  metadataLabelMaxCount: number;
  metadataLabelMinSpacingPx: number;
  metadataLabelOffsetXPx: number;
  metadataLabelOffsetYPx: number;
  showInternalNodeLabels: boolean;
  showBootstrapLabels: boolean;
  figureStyles: FigureStyleSettings;
  branchThicknessScale: number;
  showNodeHeightLabels: boolean;
  showNodeErrorBars: boolean;
  errorBarStyle: NodeErrorBarStyle;
  errorBarColor: string;
  errorBarOpacity: number;
  errorBarShowNodeDot: boolean;
  errorBarThicknessPx: number;
  errorBarCapSizePx: number;
  searchQuery: string;
  searchMatches: number[];
  activeSearchNode: number | null;
  activeSearchGenusCenterNode: number | null;
  activeSearchTaxonomyNode: number | null;
  activeSearchTaxonomyKey: string | null;
  focusNodeRequest: number;
  fitRequest: number;
  exportSvgRequest: number;
  exportSvgFilename: string;
  exportPngRequest: number;
  exportPngFilename: string;
  exportPngWidth: number;
  exportFigureDpi?: number;
  exportPngHeight: number;
  exportPngAdditionalTaxonomyLabels?: boolean;
  automationExportRequest: AutomationExportRequest | null;
  sessionStateRequest: number;
  sessionRestoreRequest: number;
  sessionRestoreState: TreeCanvasSessionState | null;
  visualResetRequest: number;
  tutorialBranchMenuDemoActive?: boolean;
  onHoverChange: (hover: HoverInfo | null) => void;
  onTaxonomyColorsChange?: (colors: TaxonomyColorByRank | null) => void;
  onSubtreeStatisticsRequest?: (target: { node: number; name: string }) => void;
  onRerootRequest?: (node: number, mode: "branch" | "child" | "parent") => void;
  onViewModeChange?: (mode: ViewMode) => void;
  onSessionStateSnapshot?: (state: TreeCanvasSessionState) => void;
  onSessionRestoreComplete?: () => void;
  onAutomationExportComplete?: (result: AutomationExportResult) => void;
}

export interface RectCamera {
  kind: "rect";
  scaleX: number;
  scaleY: number;
  translateX: number;
  translateY: number;
}

export interface CircularCamera {
  kind: "circular";
  scale: number;
  translateX: number;
  translateY: number;
  rotation: number;
  rotationCos: number;
  rotationSin: number;
}

export type CameraState = RectCamera | CircularCamera;

export type CollapsedNodeMode = "preserve-width" | "minimize";

export interface TaxonomyPaletteAnchor {
  rank: TaxonomyRank;
  palette: TaxonomyColorPaletteKey;
  customColorsKey: string;
  preference: TaxonomyRank | "auto";
  colors: Array<[string, string]>;
}

export interface TreeCanvasSessionState {
  camera: CameraState | null;
  viewportWidth?: number;
  viewportHeight?: number;
  collapsedNodes: number[];
  collapsedNodeModes?: Array<[number, CollapsedNodeMode]>;
  manualBranchColors: Array<[number, string]>;
  manualSubtreeColors: Array<[number, string]>;
  taxonomyRootColors?: Array<[string, string]>;
  taxonomyPaletteAnchor?: TaxonomyPaletteAnchor;
}

export interface GenusBlock {
  label: string;
  firstNode: number;
  lastNode: number;
  centerNode: number;
  maxDepth: number;
  memberCount: number;
}

export interface RenderCache {
  rectTreeIndex: RectTreeIndex;
  circularTreeIndex: CircularTreeIndex;
  orderedChildren: Record<LayoutOrder, number[][]>;
  orderedLeaves: Record<LayoutOrder, number[]>;
  genusBlocks: Record<LayoutOrder, GenusBlock[]>;
  genusBlocksPriority: Record<LayoutOrder, GenusBlock[]>;
  rectSegments: Record<LayoutOrder, IndexedSegment[]>;
  rectIndices: Record<LayoutOrder, UniformGridIndex>;
  circularSegments: Record<LayoutOrder, IndexedSegment[]>;
  circularIndices: Record<LayoutOrder, UniformGridIndex>;
}

export interface ScreenLabel {
  x: number;
  y: number;
  text: string;
  alpha: number;
  key?: string;
  rank?: string;
  taxonomyDisplayMode?: TaxonomyRankDisplayMode;
  theta?: number;
  fontSize?: number;
  bandSizePx?: number;
  rotation?: number;
  phylopicNormalX?: number;
  phylopicNormalY?: number;
  align?: CanvasTextAlign;
  color?: string;
  searchHighlightColor?: string;
  searchMatchRange?: {
    start: number;
    end: number;
  } | null;
  offsetY?: number;
  taxId?: number | null;
  firstNode?: number;
  lastNode?: number;
  taxonomyTipCount?: number;
  taxonomyStartIndex?: number;
  taxonomyEndIndex?: number;
  clipArc?: {
    innerRadiusPx: number;
    outerRadiusPx: number;
    startTheta: number;
    endTheta: number;
    skipClip?: boolean;
  };
}

export interface LabelHitbox {
  node: number;
  kind: "rect" | "rotated";
  source?: "label" | "collapse" | "collapse-edge";
  collapsePart?: "triangle" | "label";
  labelKind?: "tip" | "taxonomy" | "genus";
  text?: string;
  taxonomyRank?: string;
  taxonomyTaxId?: number | null;
  taxonomyFirstNode?: number;
  taxonomyLastNode?: number;
  taxonomyTipCount?: number;
  taxonomyStartIndex?: number;
  taxonomyEndIndex?: number;
  taxonomyCollapseNode?: number;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  align?: CanvasTextAlign;
}

export interface StripeLevel {
  step: number;
  alpha: number;
}

export interface StripeBoundary {
  value: number;
  alpha: number;
}

export interface CircularScaleTick {
  boundary: StripeBoundary;
  position: number;
}

export interface CircularScaleBar {
  kind: "bottom" | "left";
  axisPosition: number;
  ticks: CircularScaleTick[];
}

export type HoverTargetKind = "stem" | "connector" | "label";
export type HoverSegment = Pick<IndexedSegment, "kind" | "x1" | "y1" | "x2" | "y2">;
export type CanvasHoverInfo = HoverInfo & {
  targetKind: HoverTargetKind;
  hoveredSegment?: HoverSegment;
  ownerNode?: number;
};

export const LABEL_FONT = `"IBM Plex Sans", "Segoe UI", sans-serif`;
export const BRANCH_COLOR = "#0f172a";
export const HOVER_COLOR = "#c2410c";
export const GENUS_COLOR = "#475569";

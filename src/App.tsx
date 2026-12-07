import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type DragEvent, type ReactNode, type RefObject } from "react";
import { gzip, gunzip, strFromU8, strToU8 } from "fflate";
import { ChevronLeft, ChevronRight, ExternalLink, Maximize, Minimize } from "lucide-react";
import CladeRibbonControls from "./components/CladeRibbonControls";
import { buildMetadataCladeRibbons, normalizeCustomCladeRibbons, remapCladeRibbonsForTree, type CustomCladeRibbon } from "./lib/customCladeRibbons";
import TreeCanvas, { captureTaxonomyPaletteAnchor } from "./components/TreeCanvas";
import TreeComparisonCanvas, { type TreeComparisonCameraState } from "./components/TreeComparisonCanvas";
import TreeStatisticsView from "./components/TreeStatisticsView";
import { computeGenusBlocks, computeOrderedLeaves } from "./components/treeCanvasCache";
import { FAN_EDGE_SCALE_MAX_DEGREES, isTimeStripeStyle, type NodeErrorBarStyle, type TaxonomyOverlayStyle, type TaxonomyRankDisplayMode, type TimeStripeStyle } from "./components/treeCanvasTypes";
import { extractGenusToken, serializeSubtreeToNewick } from "./components/treeCanvasUtils";
import { computeTreeStatistics } from "./lib/treeStatistics";
import { buildMetadataTipTableLegend, metadataLegendPosition as normalizeMetadataLegendPosition, normalizeMetadataLegendComponents, normalizeMetadataLegendPlacement, type MetadataLegendComponents, type MetadataLegendPlacement, type MetadataLegendPosition, type MetadataLegendSection } from "./lib/metadataLegend";
import { DEFAULT_ULTRAMETRIC_CLADOGRAM_METHOD, DEFAULT_CLADOGRAM_LOG_STRENGTH, MIN_CLADOGRAM_LOG_STRENGTH, MAX_CLADOGRAM_LOG_STRENGTH, normalizeCladogramLogStrength, isUltrametricCladogramMethod, type UltrametricCladogramMethod } from "./lib/cladogram";
import { computeTreeComparisonStatistics } from "./lib/treeComparisonStatistics";
import { analyzeTreeComparisonTopology } from "./lib/treeComparisonTopology";
import { combineSessionTaxonomy, matchSessionTree, remapSessionTaxonomy } from "./lib/sessionTreeMatch";
import type { TaxonomyColorByRank } from "./lib/taxonomyBlocks";
import {
  cloneDefaultFigureStyles,
  FONT_FAMILY_OPTIONS,
  LABEL_STYLE_CLASS_LABELS,
  migrateLegacyTaxonomyBandThickness,
  taxonomyBandThicknessField,
  TAXONOMY_LABEL_SIZE_SCALE_MAX,
  TAXONOMY_LABEL_SIZE_SCALE_MIN,
  type FigureStyleSettings,
  type FontFamilyKey,
  type LabelStyleClass,
  type PolarLabelOrientation,
  type TipLabelOverflowMode,
} from "./lib/figureStyles";
import { HOME_DESCRIPTION } from "./siteCopy";
import {
  buildMetadataColorOverlay,
  buildMetadataLabelOverlay,
  buildMetadataMarkerOverlay,
  buildMetadataPieOverlay,
  METADATA_CONTINUOUS_PALETTES,
  metadataColumnLooksContinuous,
  metadataColumnLooksDate,
  parseMetadataTable,
  type MetadataApplyScope,
  type MetadataColorMode,
  type MetadataContinuousPalette,
  type MetadataContinuousTransform,
  type MetadataColorOverlayResult,
  type MetadataLabelOverlayResult,
  type MetadataMarkerShape,
  type MetadataMarkerOverlayResult,
  type MetadataPieOverlayResult,
  type MetadataPiePalette,
  type ParsedMetadataTable,
} from "./lib/metadataColors";
import {
  buildMetadataTipTableData,
  metadataTipTableDisplayLabel,
  normalizeMetadataTipTableCellStyle,
  type MetadataTipTableCellStyle,
  type MetadataTipTableColumn,
  type MetadataTipTableMode,
  type MetadataTipTablePlacement,
} from "./lib/metadataTipTable";
import {
  buildPhyloPicAttributionCaption,
  buildPhyloPicLicenseDetails,
  deleteCachedPhyloPicSilhouette,
  PHYLOPIC_MAX_RETRIEVE_PER_CLICK,
  PhyloPicRateLimitError,
  isUsablePhyloPicSilhouette,
  readCachedPhyloPicSilhouette,
  retrievePhyloPicSilhouette,
  writeCachedPhyloPicSilhouette,
  type PhyloPicCandidate,
  type PhyloPicSilhouette,
} from "./lib/phylopic";
import {
  parseSharedSubtreeStoragePayload,
  rebuildSharedSubtreeTaxonomyMap,
  type SharedSubtreeTaxonomyPayload,
  type SharedSubtreeVisualPayload,
} from "./lib/sharedSubtreePayload";
import { compactTaxonomyToMap } from "./lib/compactTaxonomy";
import {
  consumeStagedLaunchPayload,
  deleteExpiredStagedLaunchPayloads,
  stageLaunchPayload,
} from "./lib/stagedLaunchPayload";
import {
  DEFAULT_TAXONOMY_COLOR_PALETTE,
  parseCustomTaxonomyPalette,
  SPIRAL_TTOL_TAXONOMY_COLOR_PALETTE,
  TAXONOMY_COLOR_PALETTE_KEYS,
  TAXONOMY_COLOR_PALETTES,
  type TaxonomyColorPaletteKey,
} from "./lib/taxonomyPalettes";
import { DEFAULT_TIME_AXIS_LOG_BASE, MAX_TIME_AXIS_LOG_BASE, MIN_TIME_AXIS_LOG_BASE, type TimeAxisScale } from "./lib/timeAxis";
import { deriveCollapsibleTaxonomyRanks, filterTaxonomyMapToRanks } from "./lib/taxonomyActiveRanks";
import { buildTaxonomyCollapsedTreePayload } from "./lib/taxonomyCollapse";
import { buildTaxonomyBlocksForOrderedLeaves, taxonomyEntityKey } from "./lib/taxonomyBlocks";
import { extractNcbiTaxId } from "./lib/taxonomyNameResolver";
import {
  getCachedTaxonomyArchive,
  getCachedTaxonomyMapping,
  getLinkedTaxonomyArchiveStatus,
  getMostRecentCachedTaxonomyMapping,
  getSharedSubtreePayload,
  getTaxonomyArchiveMetadata,
  linkTaxonomyArchiveFile,
  putCachedTaxonomyArchive,
  putCachedTaxonomyMapping,
  readLinkedTaxonomyArchive,
  recordTaxonomyArchiveMetadata,
  touchCachedTaxonomyMapping,
  useTaxonomyArchiveForSession,
  type TaxonomyArchiveMetadata,
  type TaxonomyArchiveFileHandle,
} from "./lib/taxonomyCache";
import { rerootTreePayload, rerootTreePayloadAtNode, type RerootMode } from "./lib/rerootTree";
import { looksLikeTreeText, normalizeImportedTreeText } from "./lib/treeImport";
import type { WorkerResponse } from "./types/messages";
import {
  DEFAULT_TAXONOMY_RANKS,
  isAutomaticTaxonomyRank,
  isDefaultTaxonomyRank,
  OPTIONAL_TAXONOMY_RANKS,
  TAXONOMY_RANKS,
  type CompactTaxonomyPayload,
  type TaxonomyCollapseRank,
  type TaxonomyIdentifierMode,
  type TaxonomyMapPayload,
  type TaxonomyRank,
  type TaxonomySource,
  type TaxonomyWorkProgress,
} from "./types/taxonomy";
import type { WorkerTreePayload } from "./types/tree";
import { parseMetadataDate } from "./lib/metadataDates";
import { inferCalendarRootYear } from "./lib/calendarAxis";
import { geologicPeriodBands, GEOLOGIC_PERIOD_ATTRIBUTION, normalizeGeologicBandOpacity } from "./lib/geologicPeriods";
import { buildMetadataCollapseGroups } from "./lib/metadataCollapse";
import { buildMetadataTipDisplayLabels, buildMetadataTaxIdTips, buildMetadataTaxonomyMap, inferMetadataTaxonomyRankColumns, metadataDisplayNameCacheKey } from "./lib/metadataMapping";
import { canParseTreeInline, parseTreePayload } from "./lib/treeParser";
import type { LayoutOrder, LoadState, TreeModel, ViewMode, ZoomAxisMode } from "./types/tree";
import type { LabelStyleSettings } from "./lib/figureStyles";
import type {
  AutomationExportDelivery,
  AutomationExportFormat,
  AutomationExportRequest,
  AutomationExportResult,
  CameraState,
  CollapsedNodeMode,
  TreeCanvasSessionState,
} from "./components/treeCanvasTypes";

const WINDOW_LAUNCH_PREFIX = "big-tree-viewer-window-launch-v1:";
const WINDOW_NAME_PROBE_PREFIX = "big-tree-viewer-window-name-probe-v1:";
const TREE_FILE_ACCEPT = ".nwk,.newick,.tree,.tre,.trees,.treefile,.contree,.ufboot,.mcc,.mctree,.nex,.nexus,.nh,.nhx,.dnd,.txt";
const PRIMARY_TREE_FILE_ACCEPT = `${TREE_FILE_ACCEPT},.btvsession,.json`;
const DEFAULT_COMPARISON_CONNECTOR_SENSITIVITY = 1;
const DEFAULT_COMPARISON_CENTER_WIDTH_SCALE = 0.5;

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return "n/a";
  }
  if (Math.abs(value) < 0.001) {
    return value.toExponential(3);
  }
  if (Math.abs(value) >= 1000) {
    return value.toFixed(0);
  }
  return value.toFixed(4).replace(/\.?0+$/, "");
}

function sanitizeExportBaseLabel(label: string): string {
  return label
    .trim()
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-z0-9._-]+/gi, "_")
    .replace(/^_+|_+$/g, "")
    || "tree";
}

function normalizeSvgExportFilename(value: string, fallbackBaseLabel: string): string {
  const trimmed = value.trim();
  const base = trimmed
    .replace(/[/\\?%*:|"<>]+/g, "_")
    .replace(/\s+/g, " ")
    .replace(/^_+|_+$/g, "")
    || `${fallbackBaseLabel}.svg`;
  return /\.svg$/i.test(base) ? base : `${base}.svg`;
}

function normalizePngExportFilename(value: string, fallbackBaseLabel: string): string {
  const trimmed = value.trim();
  const base = trimmed
    .replace(/[/\\?%*:|"<>]+/g, "_")
    .replace(/\s+/g, " ")
    .replace(/^_+|_+$/g, "")
    || `${fallbackBaseLabel}.png`;
  return /\.png$/i.test(base) ? base : `${base}.png`;
}

type ExportViewFormat = "png" | "svg";

const DEFAULT_EXPORT_RECT_WIDTH_PX = 1600;
const DEFAULT_EXPORT_RECT_HEIGHT_PX = 1000;
const DEFAULT_EXPORT_SQUARE_SIZE_PX = 1200;
const DEFAULT_EXPORT_DPI = 200;
const SVG_LARGE_TREE_TIP_WARNING_THRESHOLD = 100000;

function defaultExportPixelSizeForMode(mode: ViewMode): { width: number; height: number } {
  return mode === "rectangular" || mode === "circular" || mode === "fan"
    ? { width: DEFAULT_EXPORT_RECT_WIDTH_PX, height: DEFAULT_EXPORT_RECT_HEIGHT_PX }
    : { width: DEFAULT_EXPORT_SQUARE_SIZE_PX, height: DEFAULT_EXPORT_SQUARE_SIZE_PX };
}

type BigTreeViewerLaunchPayload = {
  version?: 1;
  newick?: string;
  newickUrl?: string;
  session?: BigTreeViewerSessionFile;
  sessionUrl?: string;
  label?: string;
  taxonomy?: {
    map?: TaxonomyMapPayload | null;
    compact?: CompactTaxonomyPayload;
    runMapping?: boolean;
    lowMemoryMode?: boolean;
    allowDownload?: boolean;
    source?: TaxonomySource;
    identifierMode?: TaxonomyIdentifierMode;
    ranks?: TaxonomyRank[];
  };
  export?: {
    format?: AutomationExportFormat;
    delivery?: AutomationExportDelivery;
    filename?: string;
    width?: number;
    height?: number;
    viewportWidth?: number;
    viewportHeight?: number;
  };
  controls?: {
    hideDownloadNewick?: boolean;
  };
  visual?: Omit<Partial<BigTreeViewerSessionSettings>, "viewMode"> & {
    viewMode?: ViewMode | "radial";
  };
  canvas?: TreeCanvasSessionState | null;
  metadata?: {
    text?: string;
    url?: string;
    label?: string;
    firstRowIsHeader?: boolean;
    enabled?: boolean;
    keyColumn?: string;
    tipLabelColumn?: string;
    collapseColumn?: string;
    taxIdColumn?: string;
    rankColumns?: Partial<Record<TaxonomyRank, string>>;
    autoRankColumns?: boolean;
    cladeRibbons?: { labelColumn: string; mode: "nodes" | "tips"; widthPx?: number; labelSizePx?: number };
    valueColumn?: string;
    colorMode?: MetadataColorMode;
    applyScope?: MetadataApplyScope;
    labelsEnabled?: boolean;
    labelColumn?: string;
    markersEnabled?: boolean;
    markerColumn?: string;
    piesEnabled?: boolean;
    pieStartColumn?: string;
    pieEndColumn?: string;
    piePalette?: MetadataPiePalette;
    pieColorOverrides?: Record<string, string>;
    pieSizePx?: number;
    reverseScale?: boolean;
    continuousPalette?: MetadataContinuousPalette;
    continuousTransform?: MetadataContinuousTransform;
    continuousMinInput?: string;
    continuousMaxInput?: string;
    categoryColorOverrides?: Record<string, string>;
    markerStyleOverrides?: Record<string, { color?: string; shape?: MetadataMarkerShape }>;
    markerSizePx?: number;
    labelMaxCount?: number;
    labelMinSpacingPx?: number;
    labelOffsetXPx?: number;
    labelOffsetYPx?: number;
  };
};

type NormalizedLaunchExport = {
  format: AutomationExportFormat;
  delivery: AutomationExportDelivery;
  filename?: string;
  width?: number;
  height?: number;
  viewportWidth?: number;
  viewportHeight?: number;
};

type LaunchLoadResult = {
  loaded: boolean;
  viewMode: ViewMode;
  label: string;
};

function normalizeRequestedViewMode(value: unknown): ViewMode | null {
  if (value === "radial") {
    return "circular";
  }
  return value === "rectangular" || value === "circular" || value === "fan" || value === "spiral"
    ? value
    : null;
}

type BigTreeViewerSessionSettings = {
  viewMode: ViewMode;
  order: LayoutOrder;
  zoomAxisMode: ZoomAxisMode;
  circularRotationDegrees: number;
  radialAngularSpanDegrees?: number;
  radialCenterOpeningRatio?: number;
  spiralTurns: number;
  showTimeStripes: boolean;
  timeStripeStyle: TimeStripeStyle;
  timeStripeLineWeight: number;
  timeAxisScale: TimeAxisScale;
  timeAxisLogBase: number;
  showScaleBars: boolean;
  showCladogram?: boolean;
  ultrametricCladogram?: boolean;
  ultrametricCladogramMethod?: UltrametricCladogramMethod;
  cladogramLogStrength?: number;
  showIntermediateScaleTicks: boolean;
  extendRectScaleToTick: boolean;
  showScaleZeroTick: boolean;
  showMyaTimeUnit?: boolean;
  customTimeUnit?: string;
  scaleTickIntervalInput: string;
  useAutoCircularCenterScaleAngle: boolean;
  circularCenterScaleAngleDegrees: number;
  showCircularCenterRadialScaleBar: boolean;
  showTipLabels: boolean;
  alignTipLabels: boolean;
  showGenusLabels: boolean;
  showInternalNodeLabels: boolean;
  showBootstrapLabels: boolean;
  showNodeHeightLabels: boolean;
  showNodeErrorBars: boolean;
  errorBarStyle?: NodeErrorBarStyle;
  errorBarColor?: string;
  errorBarOpacity?: number;
  errorBarShowNodeDot?: boolean;
  errorBarThicknessPx: number;
  errorBarCapSizePx: number;
  figureStyles: FigureStyleSettings;
  taxonomyEnabled: boolean;
  customCladeRibbons?: CustomCladeRibbon[];
  taxonomyOverlayStyle: TaxonomyOverlayStyle;
  taxonomyRankVisibility: Partial<Record<TaxonomyRank, boolean>>;
  taxonomyRankDisplayModes: Partial<Record<TaxonomyRank, TaxonomyRankDisplayMode>>;
  taxonomyCollapseRank: TaxonomyCollapseRank;
  useAutomaticTaxonomyRankVisibility: boolean;
  taxonomyBranchColoringEnabled: boolean;
  taxonomyColorJitter: number;
  taxonomyColorPalette: TaxonomyColorPaletteKey;
  taxonomyCustomPaletteInput: string;
  taxonomyColorRootRank: TaxonomyRank | "auto";
  taxonomyColorJitterRank: TaxonomyRank;
  taxonomyLabelOnlyStrandRank?: TaxonomyRank | "none";
  phylopicEnabled?: boolean;
  phylopicRankSelection?: Partial<Record<TaxonomyRank, boolean>>;
  phylopicPlacement?: "after-label" | "outside-ribbon";
  phylopicSizeScale?: number;
  phylopicOffsetXPx?: number;
  phylopicOffsetYPx?: number;
  branchThicknessScale: number;
  metadataEnabled: boolean;
  metadataLegendEnabled?: boolean;
  metadataLegendPosition?: MetadataLegendPosition;
  metadataLegendPlacement?: MetadataLegendPlacement | null;
  metadataLegendComponents?: Partial<MetadataLegendComponents>;
  metadataFirstRowIsHeader: boolean;
  metadataKeyColumn: string;
  tipLabelMetadataColumn?: string;
  metadataCollapseColumn?: string;
  metadataTaxIdColumn?: string;
  metadataRankColumns?: Partial<Record<TaxonomyRank, string>>;
  metadataValueColumn: string;
  metadataColorMode: MetadataColorMode;
  metadataApplyScope: MetadataApplyScope;
  metadataReverseScale: boolean;
  metadataContinuousPalette: MetadataContinuousPalette;
  metadataContinuousTransform: MetadataContinuousTransform;
  metadataContinuousMinInput: string;
  metadataContinuousMaxInput: string;
  metadataLabelsEnabled: boolean;
  metadataLabelColumn: string;
  metadataMarkersEnabled: boolean;
  metadataMarkerColumn: string;
  metadataPiesEnabled?: boolean;
  metadataPieStartColumn?: string;
  metadataPieEndColumn?: string;
  metadataPiePalette?: MetadataPiePalette;
  metadataPieColorOverrides?: Record<string, string>;
  metadataPieSizePx?: number;
  metadataTipTableEnabled?: boolean;
  metadataTipTableMode?: MetadataTipTableMode;
  metadataTipTableCellStyle?: MetadataTipTableCellStyle;
  metadataTipTableBinaryStyle?: MetadataTipTableCellStyle;
  metadataTipTableTextStyle?: MetadataTipTableCellStyle;
  metadataTipTableColumns?: MetadataTipTableColumn[];
  metadataTipTablePalette?: MetadataContinuousPalette;
  metadataTipTableBarWidthPx?: number;
  metadataTipTableCellWidthPx?: number;
  metadataTipTableHeaderFontSizePx?: number;
  metadataTipTablePlacement?: MetadataTipTablePlacement;
  metadataCategoryColorOverrides: Record<string, string>;
  metadataMarkerStyleOverrides: Record<string, { color?: string; shape?: MetadataMarkerShape }>;
  metadataMarkerSizePx: number;
  metadataLabelMaxCount: number;
  metadataLabelMinSpacingPx: number;
  metadataLabelOffsetXPx: number;
  metadataLabelOffsetYPx: number;
};

type BigTreeViewerSessionFile = {
  format: "big-tree-viewer-session";
  version: 1;
  savedAt: string;
  settings: BigTreeViewerSessionSettings;
  controls?: {
    hideDownloadNewick?: boolean;
  };
  tree?: {
    label: string;
    newick: string;
    signature: string | null;
  };
  metadata?: {
    text: string;
    label: string;
    firstRowIsHeader: boolean;
  };
  taxonomy?: {
    map: TaxonomyMapPayload | null;
  };
  phylopic?: {
    enabled: boolean;
    silhouettes: PhyloPicSilhouette[];
  };
  canvas?: TreeCanvasSessionState | null;
  comparison?: {
    enabled: boolean;
    label: string;
    newick: string;
    camera?: TreeComparisonCameraState | null;
    showIncompatibleSplits?: boolean;
    connectorSensitivity?: number;
    centerWidthScale?: number;
  };
};

const MAX_REMOTE_LAUNCH_BYTES = 150 * 1024 * 1024;

function decodeBase64UrlText(value: string): string {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new TextDecoder().decode(bytes);
}

function parseLaunchJsonParam(value: string | null): Partial<BigTreeViewerLaunchPayload> | null {
  if (!value) {
    return null;
  }
  try {
    const decoded = decodeBase64UrlText(value);
    const parsed = JSON.parse(decoded) as unknown;
    return parsed && typeof parsed === "object" ? parsed as Partial<BigTreeViewerLaunchPayload> : null;
  } catch {
    return null;
  }
}

function readLaunchTextParam(params: URLSearchParams, plainKey: string, encodedKey: string): string | undefined {
  const encoded = params.get(encodedKey);
  if (encoded) {
    try {
      return decodeBase64UrlText(encoded);
    } catch {
      return undefined;
    }
  }
  return params.get(plainKey) ?? undefined;
}

function parseSessionText(text: string): BigTreeViewerSessionFile {
  let parsed: Partial<BigTreeViewerSessionFile>;
  try {
    parsed = JSON.parse(text) as Partial<BigTreeViewerSessionFile>;
  } catch {
    throw new Error("This is not a valid Big Tree Viewer session file.");
  }
  if (parsed.format !== "big-tree-viewer-session" || parsed.version !== 1 || !parsed.settings) {
    throw new Error("This is not a valid Big Tree Viewer session file.");
  }
  return parsed as BigTreeViewerSessionFile;
}

function gzipBytes(data: Uint8Array): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    gzip(data, { level: 6, mtime: 0 }, (error, compressed) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(compressed);
    });
  });
}

function bytesAreGzip(data: Uint8Array): boolean {
  return data.length >= 2 && data[0] === 0x1f && data[1] === 0x8b;
}

function gunzipBytes(data: Uint8Array): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    gunzip(data, (error, decompressed) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(decompressed);
    });
  });
}

async function buildSessionBlob(session: BigTreeViewerSessionFile): Promise<Blob> {
  const text = JSON.stringify(session);
  const compressed = await gzipBytes(strToU8(text));
  const bytes = new ArrayBuffer(compressed.byteLength);
  new Uint8Array(bytes).set(compressed);
  return new Blob([bytes], { type: "application/octet-stream" });
}

async function parseSessionBytes(data: Uint8Array): Promise<BigTreeViewerSessionFile> {
  const text = bytesAreGzip(data) ? strFromU8(await gunzipBytes(data)) : strFromU8(data);
  return parseSessionText(text);
}

function fileLooksLikeSession(file: File): boolean {
  return /\.(btvsession|json)$/i.test(file.name) || file.type === "application/json";
}

function restoreRotationDegrees(value: number, treeLabel?: string): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Number(value.toFixed(3)) || 0;
  if (treeLabel === "shared subtree" && Math.abs(value) <= Math.PI && Math.abs(rounded - value) > 1e-9) {
    // Old subtree exports wrote the integer-degree slider's radians into a degrees field.
    const asDegrees = value * 180 / Math.PI;
    if (Math.abs(asDegrees - Math.round(asDegrees)) < 1e-9) return 0;
  }
  return rounded;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function nextAnimationFrame(): Promise<void> {
  if (typeof window === "undefined" || typeof window.requestAnimationFrame !== "function") {
    return sleep(0);
  }
  return new Promise((resolve) => window.requestAnimationFrame(() => resolve()));
}

async function yieldToBrowserPaint(): Promise<void> {
  await nextAnimationFrame();
  await nextAnimationFrame();
}

function readTextFileWithProgress(file: File, onProgress: (progress: number | null) => void): Promise<string> {
  onProgress(null);
  return file.text();
}

function launchLabelFromUrl(url: string, fallback: string): string {
  try {
    const parsed = new URL(url, window.location.href);
    const pathName = parsed.pathname.split("/").filter(Boolean).pop();
    return pathName ? decodeURIComponent(pathName) : fallback;
  } catch {
    return fallback;
  }
}

function normalizeRemoteLaunchUrl(url: string): URL {
  const parsed = new URL(url.trim(), window.location.href);
  if (parsed.hostname === "www.dropbox.com" || parsed.hostname === "dropbox.com") {
    parsed.hostname = "dl.dropboxusercontent.com";
    parsed.searchParams.delete("raw");
    parsed.searchParams.set("dl", "1");
  }
  return parsed;
}

async function fetchRemoteLaunchBytes(url: string, label: string): Promise<Uint8Array> {
  const trimmed = url.trim();
  if (!trimmed) {
    throw new Error(`${label} URL is empty.`);
  }
  const parsed = normalizeRemoteLaunchUrl(trimmed);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`${label} URL must use http or https.`);
  }
  const response = await fetch(parsed.toString(), { credentials: "omit", mode: "cors" });
  if (!response.ok) {
    throw new Error(`Could not fetch ${label} URL (${response.status} ${response.statusText}).`);
  }
  if (label === "session" && /^text\/html\b/i.test(response.headers.get("content-type") ?? "")) {
    void response.body?.cancel().catch(() => undefined);
    throw new Error("The session URL returned a webpage instead of a .btvsession file. Use a public, direct download URL, or download the session and open it with Load Session.");
  }
  const contentLength = response.headers.get("content-length");
  if (contentLength && Number(contentLength) > MAX_REMOTE_LAUNCH_BYTES) {
    throw new Error(`${label} file is too large for URL launch.`);
  }
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > MAX_REMOTE_LAUNCH_BYTES) {
    throw new Error(`${label} file is too large for URL launch.`);
  }
  return new Uint8Array(buffer);
}

async function fetchRemoteLaunchText(url: string, label: string): Promise<string> {
  return new TextDecoder().decode(await fetchRemoteLaunchBytes(url, label));
}

function readLaunchBoolParam(params: URLSearchParams, key: string): boolean | undefined {
  const value = params.get(key);
  if (value === null) {
    return undefined;
  }
  if (/^(1|true|yes|on)$/i.test(value)) {
    return true;
  }
  if (/^(0|false|no|off)$/i.test(value)) {
    return false;
  }
  return undefined;
}

function looksLikeBinomialSpeciesName(name: string): boolean {
  const normalized = name
    .trim()
    .replace(/[_\s]+/g, " ")
    .replace(/^['"]+|['"]+$/g, "");
  const parts = normalized.split(" ").filter(Boolean);
  if (parts.length < 2) {
    return false;
  }
  const [genus, species] = parts;
  const wordLike = /^[\p{L}][\p{L}.-]*$/u;
  return wordLike.test(genus)
    && wordLike.test(species)
    && /[\p{L}]/u.test(genus)
    && /[\p{L}]/u.test(species)
    && !/\d/.test(genus)
    && !/\d/.test(species);
}

function hasTipNamesSuitableForAutomaticGrouping(tree: TreeModel): boolean {
  const tipCount = tree.leafNodes.length;
  const sampleSize = Math.min(tipCount, 64);
  if (sampleSize < 2) return false;
  // Automatic display needs stronger evidence than manual grouping. Accession
  // prefixes (e.g. RS_GCF) and gene symbols can still be grouped on request.
  const binomial = /^[\p{Lu}\p{Ll}]\p{Ll}+[_\s]+\p{Ll}+(?:-\p{Ll}+)*(?=$|[_\s])/u;
  const assemblyAccession = /^(?:(?:GB|RS)[_\s]+)?GC[AF][ _]+\d/i;
  let matches = 0;
  const windowSize = tipCount <= sampleSize ? sampleSize : 8;
  const windowCount = sampleSize / windowSize;
  for (let index = 0; index < sampleSize; index++) {
    // Sample names across the tree, independent of the prefix coverage check.
    const windowStart = windowCount === 1 ? 0
      : Math.floor(Math.floor(index / windowSize) * (tipCount - windowSize) / (windowCount - 1));
    const tipIndex = windowStart + index % windowSize;
    const name = (tree.names[tree.leafNodes[tipIndex]] ?? "").trim().normalize("NFC");
    if (!assemblyAccession.test(name) && binomial.test(name)) matches++;
  }
  return matches >= Math.ceil(sampleSize * 0.75);
}

function scanForDominantTipGroupPrefix(tree: TreeModel): () => boolean | undefined {
  const { leafNodes, names } = tree;
  const threshold = Math.ceil(leafNodes.length / 2);
  const counters = new Map<string, number>();
  let index = 0;
  let verifying = false;
  return () => {
    // A half-or-more prefix survives elimination of triples of distinct
    // prefixes. Verify those two candidates without a tree-sized count map.
    for (let remaining = 4096; remaining > 0; remaining--) {
      if (index === leafNodes.length) {
        if (verifying || counters.size === 0) return false;
        for (const prefix of counters.keys()) counters.set(prefix, 0);
        verifying = true;
        index = 0;
      }
      const prefix = extractGenusToken(names[leafNodes[index++]] ?? "");
      if (prefix === null) continue;
      const count = counters.get(prefix);
      if (count !== undefined) {
        if (count + 1 >= threshold) return true;
        counters.set(prefix, count + 1);
      } else if (!verifying && counters.size < 2) {
        if (threshold === 1) return true;
        counters.set(prefix, 1);
      } else if (!verifying) {
        for (const [candidate, weight] of counters) {
          if (weight === 1) counters.delete(candidate);
          else counters.set(candidate, weight - 1);
        }
      }
    }
    return undefined;
  };
}

function looksLikeSingleTokenTaxonName(name: string): boolean {
  const normalized = name
    .trim()
    .replaceAll("_", " ")
    .replace(/^['"]+|['"]+$/g, "");
  const parts = normalized.split(/\s+/).filter(Boolean);
  if (parts.length !== 1) {
    return false;
  }
  const wordLike = /^[\p{L}][\p{L}.-]*$/u;
  return wordLike.test(parts[0]) && /[\p{L}]/u.test(parts[0]) && !/\d/.test(parts[0]);
}

function buildTaxonomyMappingWarning(tree: TreeModel | null, taxonomyMap: TaxonomyMapPayload | null): string {
  if (!tree || !taxonomyMap || taxonomyMap.totalTips <= 0) {
    return "";
  }
  const unmappedCount = Math.max(0, taxonomyMap.totalTips - taxonomyMap.mappedCount);
  const unmappedFraction = unmappedCount / Math.max(1, taxonomyMap.totalTips);
  if (unmappedCount < 100 && unmappedFraction < 0.1) {
    return "";
  }
  if (taxonomyMap.mappingOrigin) {
    if (taxonomyMap.mappingOrigin === "metadata-display-names") {
      return `${unmappedCount.toLocaleString()} of ${taxonomyMap.totalTips.toLocaleString()} tips were not mapped from their original or metadata display names. Check the matching column and scientific names in the display-name column.`;
    }
    return `${unmappedCount.toLocaleString()} of ${taxonomyMap.totalTips.toLocaleString()} tips were not mapped from the metadata table. Check matching tip IDs and missing ${taxonomyMap.mappingOrigin === "metadata-taxids" ? "or invalid NCBI TaxIDs" : "rank values"}.`;
  }
  const mappedNodes = new Set(taxonomyMap.tipRanks.map((tip) => tip.node));
  const examples: string[] = [];
  let labelsOutsideSupportedShapeCount = 0;
  let singleTokenUnmappedCount = 0;
  for (const node of tree.leafNodes) {
    if (mappedNodes.has(node)) {
      continue;
    }
    const name = tree.names[node] || "";
    const looksSingleToken = looksLikeSingleTokenTaxonName(name);
    if (looksSingleToken) {
      singleTokenUnmappedCount += 1;
    }
    if (!looksLikeBinomialSpeciesName(name) && !looksSingleToken) {
      labelsOutsideSupportedShapeCount += 1;
      if (examples.length < 4 && name.trim()) {
        examples.push(name.trim());
      }
    }
  }
  const sourceName = taxonomyMap.source === "catalogue-of-life" ? "Catalogue of Life" : "NCBI taxonomy";
  const mappingExplanation = taxonomyMap.identifierMode === "ncbi-taxid"
    ? "Big Tree Viewer maps explicit NCBI Taxonomy IDs in labels, such as _taxid_9606, taxid=9606, or a bare numeric TaxID. Tips without a recognized TaxID or with an ID absent from the loaded archive remain unmapped."
    : "Big Tree Viewer maps binomial species names, including labels that begin with Genus_species or Genus species before additional identifiers, and exact single-token taxa such as genus, family, or order names.";
  const base = `${unmappedCount.toLocaleString()} of ${taxonomyMap.totalTips.toLocaleString()} tips (${Math.round(unmappedFraction * 100).toLocaleString()}%) were not mapped to ${sourceName}. ${mappingExplanation}`;
  if (taxonomyMap.identifierMode === "ncbi-taxid") {
    return base;
  }
  const singleTokenNote = singleTokenUnmappedCount > 0
    ? ` ${singleTokenUnmappedCount.toLocaleString()} unmapped single-token labels did not exactly match a supported taxon name.`
    : "";
  if (labelsOutsideSupportedShapeCount >= Math.max(25, unmappedCount * 0.25)) {
    return `${base}${singleTokenNote} At least ${labelsOutsideSupportedShapeCount.toLocaleString()} unmapped labels do not look like either binomial species names or single-token taxon names${examples.length > 0 ? `, for example: ${examples.join(", ")}.` : "."} If your tips combine species names with accession numbers, sample IDs, strain labels, or other identifiers, place the genus and species first, separated by an underscore or space.`;
  }
  return `${base}${singleTokenNote} If your tips combine species names with accession numbers, sample IDs, strain labels, or other identifiers, place the genus and species first, separated by an underscore or space.`;
}

function treeHasNcbiTaxIdLabels(tree: TreeModel | null): boolean {
  if (!tree || tree.leafNodes.length === 0) {
    return false;
  }
  for (let leafIndex = 0; leafIndex < tree.leafNodes.length; leafIndex += 1) {
    const node = tree.leafNodes[leafIndex];
    if (extractNcbiTaxId(tree.names[node] ?? "") !== null) {
      return true;
    }
  }
  return false;
}

function readLaunchNumberParam(params: URLSearchParams, key: string): number | undefined {
  const value = params.get(key);
  if (value === null || value.trim() === "") {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function normalizeLaunchExport(raw: BigTreeViewerLaunchPayload["export"] | undefined): NormalizedLaunchExport | undefined {
  if (!raw || typeof raw !== "object") {
    return undefined;
  }
  const format = raw.format === "png" ? "png" : raw.format === "svg" ? "svg" : undefined;
  if (!format) {
    return undefined;
  }
  const delivery = raw.delivery === "postMessage" ? "postMessage" : "download";
  return {
    format,
    delivery,
    filename: typeof raw.filename === "string" && raw.filename.trim() ? raw.filename.trim() : undefined,
    width: typeof raw.width === "number" && Number.isFinite(raw.width) ? raw.width : undefined,
    height: typeof raw.height === "number" && Number.isFinite(raw.height) ? raw.height : undefined,
    viewportWidth: typeof raw.viewportWidth === "number" && Number.isFinite(raw.viewportWidth) ? raw.viewportWidth : undefined,
    viewportHeight: typeof raw.viewportHeight === "number" && Number.isFinite(raw.viewportHeight) ? raw.viewportHeight : undefined,
  };
}

function filePickerUnavailableInContext(error: unknown): boolean {
  return error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "SecurityError");
}

function chooseTaxonomyArchiveWithFileInput(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = window.document.createElement("input");
    input.type = "file";
    input.accept = ".zip,application/zip,application/octet-stream";
    input.style.display = "none";
    window.document.body.appendChild(input);
    let settled = false;
    const finish = (file: File | null): void => {
      if (settled) {
        return;
      }
      settled = true;
      input.remove();
      resolve(file);
    };
    // Focus can return before the browser updates the selected files.
    input.addEventListener("change", () => finish(input.files?.[0] ?? null), { once: true });
    input.addEventListener("cancel", () => finish(null), { once: true });
    input.click();
  });
}

function normalizeLaunchCamera(raw: unknown): CameraState | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const camera = raw as Record<string, unknown>;
  const readNumber = (key: string): number | null => {
    const value = camera[key];
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  };
  if (camera.kind === "rect") {
    const scaleX = readNumber("scaleX");
    const scaleY = readNumber("scaleY");
    const translateX = readNumber("translateX");
    const translateY = readNumber("translateY");
    if (scaleX !== null && scaleY !== null && translateX !== null && translateY !== null) {
      return { kind: "rect", scaleX, scaleY, translateX, translateY };
    }
  }
  if (camera.kind === "circular") {
    const scale = readNumber("scale");
    const translateX = readNumber("translateX");
    const translateY = readNumber("translateY");
    const rotation = readNumber("rotation");
    const rotationCos = readNumber("rotationCos");
    const rotationSin = readNumber("rotationSin");
    if (scale !== null && translateX !== null && translateY !== null && rotation !== null && rotationCos !== null && rotationSin !== null) {
      return { kind: "circular", scale, translateX, translateY, rotation, rotationCos, rotationSin };
    }
  }
  return null;
}

function normalizeLaunchCanvasState(raw: unknown): TreeCanvasSessionState | null | undefined {
  if (raw === null) {
    return null;
  }
  if (!raw || typeof raw !== "object") {
    return undefined;
  }
  const value = raw as Record<string, unknown>;
  const cleanNodeList = (nodes: unknown): number[] => (
    Array.isArray(nodes)
      ? nodes.filter((node): node is number => Number.isInteger(node) && node >= 0)
      : []
  );
  const cleanColorAssignments = (assignments: unknown): Array<[number, string]> => (
    Array.isArray(assignments)
      ? assignments.filter((entry): entry is [number, string] => (
          Array.isArray(entry)
          && Number.isInteger(entry[0])
          && entry[0] >= 0
          && typeof entry[1] === "string"
          && entry[1].trim() !== ""
        ))
      : []
  );
  const cleanNamedColorAssignments = (assignments: unknown): Array<[string, string]> => (
    Array.isArray(assignments)
      ? assignments.filter((entry): entry is [string, string] => (
          Array.isArray(entry)
          && typeof entry[0] === "string"
          && entry[0].trim() !== ""
          && typeof entry[1] === "string"
          && entry[1].trim() !== ""
        ))
      : []
  );
  const cleanCollapsedNodeModes = (assignments: unknown): Array<[number, CollapsedNodeMode]> => (
    Array.isArray(assignments)
      ? assignments.filter((entry): entry is [number, CollapsedNodeMode] => (
          Array.isArray(entry)
          && Number.isInteger(entry[0])
          && entry[0] >= 0
          && (entry[1] === "preserve-width" || entry[1] === "minimize")
        ))
      : []
  );
  const viewportWidth = typeof value.viewportWidth === "number" && Number.isFinite(value.viewportWidth)
    ? value.viewportWidth
    : undefined;
  const viewportHeight = typeof value.viewportHeight === "number" && Number.isFinite(value.viewportHeight)
    ? value.viewportHeight
    : undefined;
  return {
    camera: normalizeLaunchCamera(value.camera),
    viewportWidth,
    viewportHeight,
    collapsedNodes: cleanNodeList(value.collapsedNodes),
    collapsedNodeModes: cleanCollapsedNodeModes(value.collapsedNodeModes),
    manualBranchColors: cleanColorAssignments(value.manualBranchColors),
    manualSubtreeColors: cleanColorAssignments(value.manualSubtreeColors),
    taxonomyRootColors: cleanNamedColorAssignments(value.taxonomyRootColors),
  };
}

function normalizeLaunchSession(raw: unknown): BigTreeViewerSessionFile | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const session = raw as Partial<BigTreeViewerSessionFile>;
  if (session.format !== "big-tree-viewer-session" || session.version !== 1 || !session.settings) {
    return null;
  }
  return session as BigTreeViewerSessionFile;
}

function normalizeLaunchTaxonomyMap(raw: unknown): TaxonomyMapPayload | null | undefined {
  if (raw === null) {
    return null;
  }
  if (!raw || typeof raw !== "object") {
    return undefined;
  }
  const value = raw as Partial<TaxonomyMapPayload>;
  if (!Array.isArray(value.tipRanks) || !Array.isArray(value.activeRanks)) {
    return undefined;
  }
  return value as TaxonomyMapPayload;
}

function readLaunchExportParam(params: URLSearchParams): NormalizedLaunchExport | undefined {
  const rawFormat = params.get("btv_export");
  const format = rawFormat === "png" ? "png" : rawFormat === "svg" ? "svg" : undefined;
  if (!format) {
    return undefined;
  }
  const rawDelivery = params.get("btv_export_delivery");
  const delivery = rawDelivery === "postMessage" ? "postMessage" : "download";
  return normalizeLaunchExport({
    format,
    delivery,
    filename: params.get("btv_export_filename") ?? undefined,
    width: readLaunchNumberParam(params, "btv_export_width"),
    height: readLaunchNumberParam(params, "btv_export_height"),
    viewportWidth: readLaunchNumberParam(params, "btv_export_viewport_width"),
    viewportHeight: readLaunchNumberParam(params, "btv_export_viewport_height"),
  });
}

function cleanTaxonomyRankVisibility(value: unknown): Partial<Record<TaxonomyRank, boolean>> | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const result: Partial<Record<TaxonomyRank, boolean>> = {};
  for (const rank of TAXONOMY_RANKS) {
    const rankValue = (value as Partial<Record<TaxonomyRank, unknown>>)[rank];
    if (typeof rankValue === "boolean") {
      result[rank] = rankValue;
    }
  }
  return result;
}

function cleanTaxonomyRankDisplayModes(value: unknown): Partial<Record<TaxonomyRank, TaxonomyRankDisplayMode>> | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const result: Partial<Record<TaxonomyRank, TaxonomyRankDisplayMode>> = {};
  for (const rank of TAXONOMY_RANKS) {
    const rankValue = (value as Partial<Record<TaxonomyRank, unknown>>)[rank];
    if (rankValue === "hidden" || rankValue === "label-only" || rankValue === "ribbon") {
      result[rank] = rankValue;
    }
  }
  return result;
}

function deriveTaxonomyRankDisplayModes(
  displayModes: Partial<Record<TaxonomyRank, TaxonomyRankDisplayMode>> | null | undefined,
  visibility: Partial<Record<TaxonomyRank, boolean>> | null | undefined,
  legacyLabelOnlyRank: TaxonomyRank | "none" | null | undefined,
): Partial<Record<TaxonomyRank, TaxonomyRankDisplayMode>> {
  const result: Partial<Record<TaxonomyRank, TaxonomyRankDisplayMode>> = {};
  for (const rank of TAXONOMY_RANKS) {
    const mode = displayModes?.[rank];
    if (mode) {
      result[rank] = mode;
    } else if (typeof visibility?.[rank] === "boolean") {
      result[rank] = visibility[rank] === false ? "hidden" : "ribbon";
    }
  }
  if (legacyLabelOnlyRank && legacyLabelOnlyRank !== "none") {
    result[legacyLabelOnlyRank] = "label-only";
  }
  return result;
}

function taxonomyRankVisibilityFromDisplayModes(
  displayModes: Partial<Record<TaxonomyRank, TaxonomyRankDisplayMode>>,
): Partial<Record<TaxonomyRank, boolean>> {
  const result: Partial<Record<TaxonomyRank, boolean>> = {};
  for (const rank of TAXONOMY_RANKS) {
    const mode = displayModes[rank];
    if (mode) {
      result[rank] = mode !== "hidden";
    }
  }
  return result;
}

function cleanColorRecord(value: unknown): Record<string, string> | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const result: Record<string, string> = {};
  for (const [key, color] of Object.entries(value)) {
    if (typeof key === "string" && typeof color === "string") {
      result[key] = color;
    }
  }
  return result;
}

function cleanMarkerStyleOverrides(value: unknown): Record<string, { color?: string; shape?: MetadataMarkerShape }> | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const result: Record<string, { color?: string; shape?: MetadataMarkerShape }> = {};
  const allowedShapes = new Set<MetadataMarkerShape>(["circle", "square", "triangle", "diamond"]);
  for (const [key, rawStyle] of Object.entries(value)) {
    if (!rawStyle || typeof rawStyle !== "object") {
      continue;
    }
    const source = rawStyle as { color?: unknown; shape?: unknown };
    const style: { color?: string; shape?: MetadataMarkerShape } = {};
    if (typeof source.color === "string") {
      style.color = source.color;
    }
    if (typeof source.shape === "string" && allowedShapes.has(source.shape as MetadataMarkerShape)) {
      style.shape = source.shape as MetadataMarkerShape;
    }
    result[key] = style;
  }
  return result;
}

function normalizeSearchQuery(value: string): string {
  return value.toLowerCase();
}

function normalizeSearchTarget(value: string): string {
  return value.trim().replace(/^['"]+|['"]+$/g, "").replaceAll("_", " ").toLowerCase();
}

function canonicalSearchKey(value: string): string {
  return normalizeSearchTarget(value).replace(/\s+/g, " ");
}

function taxonomyRankLabel(rank: TaxonomyRank): string {
  return rank.charAt(0).toUpperCase() + rank.slice(1);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesSearchQuery(target: string, query: string): boolean {
  const normalizedTarget = target.toLowerCase();
  const normalizedQuery = normalizeSearchQuery(query);
  const trimmedQuery = normalizedQuery.trim();
  if (!trimmedQuery) {
    return false;
  }
  const hasTrailingSeparator = /[_ ]$/.test(normalizedQuery);
  const tokens = trimmedQuery.split(/[_ ]+/).filter(Boolean).map(escapeRegExp);
  if (tokens.length === 0) {
    return false;
  }
  const body = tokens.join("[_ ]+");
  const pattern = hasTrailingSeparator ? `${body}(?:[_ ]+|$)` : body;
  return new RegExp(pattern, "i").test(normalizedTarget);
}

function isNumericInternalLabel(value: string): boolean {
  return /^[+-]?\d+(?:\.\d+)?$/.test(value.trim());
}

function useSessionDisclosure(key: string, defaultOpen: boolean): [boolean, (value: boolean) => void] {
  const storageKey = `big-tree-viewer:${key}:open`;
  const [isOpen, setIsOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") {
      return defaultOpen;
    }
    const stored = window.sessionStorage.getItem(storageKey);
    if (stored === null) {
      return defaultOpen;
    }
    return stored === "true";
  });

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    try {
      window.sessionStorage.setItem(storageKey, isOpen ? "true" : "false");
    } catch {
      // Storage availability must never prevent the viewer from rendering.
    }
  }, [isOpen, storageKey]);

  return [isOpen, setIsOpen];
}

function PanelSection({
  title,
  isOpen,
  onToggle,
  tourId,
  sectionRef,
  children,
}: {
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  tourId?: string;
  sectionRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}): ReactNode {
  return (
    <section ref={sectionRef} className="panel-section" data-tour={tourId}>
      <button
        type="button"
        className="section-toggle"
        aria-expanded={isOpen}
        onClick={onToggle}
      >
        <span className={`section-toggle-mark${isOpen ? " open" : ""}`}>▸</span>
        <span>{title}</span>
      </button>
      {isOpen ? <div className="section-body">{children}</div> : null}
    </section>
  );
}

const DEFAULT_TAXONOMY_COLOR_JITTER = 1;
const DEFAULT_BRANCH_THICKNESS_SCALE = 1;
const DEFAULT_TAXONOMY_BRANCH_COLORING_ENABLED = true;
const DEFAULT_SHOW_INTERMEDIATE_SCALE_TICKS = true;
const DEFAULT_EXTEND_RECT_SCALE_TO_TICK = false;
const DEFAULT_SHOW_SCALE_ZERO_TICK = false;
const DEFAULT_SHOW_MYA_TIME_UNIT = true;
const DEFAULT_CIRCULAR_CENTER_SCALE_ANGLE_DEGREES = -5;
const DEFAULT_SHOW_CIRCULAR_CENTER_RADIAL_SCALE_BAR = false;
const DEFAULT_RADIAL_ANGULAR_SPAN_DEGREES = 360;
const MIN_RADIAL_ANGULAR_SPAN_DEGREES = 30;
const MAX_RADIAL_ANGULAR_SPAN_DEGREES = 360;
const DEFAULT_RADIAL_CENTER_OPENING_RATIO = 0;
const MAX_RADIAL_CENTER_OPENING_RATIO = 0.85;
const DEFAULT_SPIRAL_TURNS = 5.5;
const MIN_SPIRAL_TIP_COUNT = 1000;
const DEFAULT_TIME_STRIPE_STYLE: TimeStripeStyle = "bands";
const DEFAULT_TIME_STRIPE_LINE_WEIGHT = 1.1;
const DEFAULT_TAXONOMY_OVERLAY_STYLE: TaxonomyOverlayStyle = "ribbons";
const DEFAULT_SHOW_NODE_ERROR_BARS = false;
const DEFAULT_ERROR_BAR_STYLE: NodeErrorBarStyle = "rectangle";
const DEFAULT_ERROR_BAR_COLOR = "#166534";
const DEFAULT_ERROR_BAR_OPACITY = 0.38;
const DEFAULT_ERROR_BAR_SHOW_NODE_DOT = false;
const DEFAULT_ERROR_BAR_THICKNESS_PX = 5;
const DEFAULT_ERROR_BAR_CAP_SIZE_PX = 7;
const DEFAULT_METADATA_LABEL_MAX_COUNT = 240;
const DEFAULT_METADATA_LABEL_MIN_SPACING_PX = 10;
const DEFAULT_METADATA_LABEL_OFFSET_X_PX = 0;
const DEFAULT_METADATA_LABEL_OFFSET_Y_PX = 0;
const DEFAULT_METADATA_PIE_SIZE_PX = 50;
const MIN_METADATA_GLYPH_SIZE_PERCENT = 10;
const MAX_METADATA_GLYPH_SIZE_PERCENT = 100;
const TUTORIAL_COMPLETED_STORAGE_KEY = "big-tree-viewer-tutorial-completed";
const TUTORIAL_DISMISSED_STORAGE_KEY = "big-tree-viewer-tutorial-dismissed";
const TUTORIAL_HASH = "#tutorial";
const MOBILE_TUTORIAL_MEDIA_QUERY = "(max-width: 980px), (pointer: coarse)";

function suppressTutorialForCurrentViewport(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return window.matchMedia(MOBILE_TUTORIAL_MEDIA_QUERY).matches;
}

function clampMetadataGlyphSizePercent(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_METADATA_PIE_SIZE_PX;
  }
  return Math.max(MIN_METADATA_GLYPH_SIZE_PERCENT, Math.min(MAX_METADATA_GLYPH_SIZE_PERCENT, Math.round(value)));
}

type TutorialStepId = "data" | "navigation" | "visual" | "taxonomy" | "branchMenu" | "metadata" | "comparison" | "stats" | "sessions";

const TUTORIAL_STEPS: Array<{
  id: TutorialStepId;
  target: string;
  title: string;
  body: string;
}> = [
  {
    id: "data",
    target: "data",
    title: "Load a tree",
    body: "Open a Newick/NEXUS file, drag a tree onto the page, or paste a Newick string. Trees are parsed locally in your browser; Big Tree Viewer does not upload your data.",
  },
  {
    id: "navigation",
    target: "view",
    title: "Navigate the tree",
    body: "Switch between rectangular, radial, and spiral layouts, adjust the radial angular span and inner radius, choose tip ordering, fit the view, and zoom with the wheel, trackpad pinch, +/-, or touch gestures. Rectangular mode can lock zoom to X, Y, or both axes.",
  },
  {
    id: "visual",
    target: "visual",
    title: "Style the figure",
    body: "Visual Options controls tip and internal labels, bootstrap support, node heights and intervals, time stripes, branch thickness, and export styling. Genus/group labels mark neighboring tips with the same opening identifier, such as a genus, strain, or gene family. Gear buttons open detailed display settings.",
  },
  {
    id: "taxonomy",
    target: "taxonomy",
    title: "Map taxonomy",
    body: "Map binomial tip names with NCBI Taxonomy or Catalogue of Life, then display ribbons, color branches, or collapse mapped groups. Additional identifiers may follow a leading Genus_species or Genus species name. When BTV detects explicit NCBI Taxonomy IDs, including labels such as taxid=9606, _taxid_9606, or a bare numeric ID, the Taxonomy panel shows a checked option to use those IDs. The viewer selects ordinary visible ranks automatically. In Taxonomy overlay settings, Additional ranks can expose mapped levels such as superfamily, tribe, or subgenus without cluttering the standard rank controls.",
  },
  {
    id: "branchMenu",
    target: "branch-menu-demo",
    title: "Use the branch menu",
    body: "Right-click or control-click a branch, tip, or taxonomy ribbon to open the context menu. Use it to zoom or open subtrees, collapse clades, inspect subtree statistics, measure path distance, copy names, assign colors, or reroot the tree.",
  },
  {
    id: "metadata",
    target: "metadata",
    title: "Display metadata",
    body: "Open a CSV or TSV table and choose the column that matches tree labels. Other columns can color branches, add labels and markers, draw pie charts, or form tip-aligned bars, heat maps, and categorical tables. Metadata stays local in the browser.",
  },
  {
    id: "comparison",
    target: "comparison",
    title: "Compare two trees",
    body: "Open a second tree to create a rectangular tanglegram. Big Tree Viewer matches shared tip labels, reorders the right tree to reduce crossings, marks incompatible splits, reports Robinson-Foulds distance, and warns when the roots may not be comparable.",
  },
  {
    id: "stats",
    target: "stats",
    title: "Inspect tree statistics",
    body: "The Stats panel summarizes tree size, branch lengths, root-to-tip distances, and balance. A branch or taxonomy context menu can replace the whole-tree summary with statistics for one subtree.",
  },
  {
    id: "sessions",
    target: "sessions",
    title: "Save your work",
    body: "Save Session writes a .btvsession file containing the tree, settings, and annotations. Load Settings keeps the current tree, reuses and completes taxonomy mappings, and carries over colors for groups in both trees.",
  },
];

function tutorialCardPositionForTarget(target: Element, card: HTMLElement | null): CSSProperties {
  const rect = target.getBoundingClientRect();
  const margin = 16;
  const gap = 14;
  const cardWidth = Math.min(card?.offsetWidth || 420, window.innerWidth - (margin * 2));
  const cardHeight = Math.min(card?.offsetHeight || 240, window.innerHeight - (margin * 2));
  let left = rect.right + gap;
  let top = rect.top + (rect.height * 0.5) - (cardHeight * 0.5);

  if (left + cardWidth > window.innerWidth - margin) {
    left = rect.left - cardWidth - gap;
  }
  if (left < margin) {
    left = Math.min(window.innerWidth - margin - cardWidth, Math.max(margin, rect.left));
    top = rect.bottom + gap;
  }
  if (top + cardHeight > window.innerHeight - margin) {
    top = rect.top - cardHeight - gap;
  }

  return {
    top: Math.max(margin, Math.min(window.innerHeight - margin - cardHeight, top)),
    left: Math.max(margin, Math.min(window.innerWidth - margin - cardWidth, left)),
  };
}
const DEFAULT_METADATA_MARKER_SIZE_PX = 50;
const DEFAULT_TAXONOMY_COLLAPSE_RANK: TaxonomyCollapseRank = "species";
const DEFAULT_TIME_AXIS_SCALE: TimeAxisScale = "linear";
const DEFAULT_TAXONOMY_COLOR_ROOT_RANK: TaxonomyRank | "auto" = "auto";
const DEFAULT_TAXONOMY_COLOR_JITTER_RANK: TaxonomyRank = "genus";
const TAXONOMY_ARCHIVE_REFRESH_INTERVAL_MS = 90 * 24 * 60 * 60 * 1000;
const TAXONOMY_SOURCE_CONFIG: Record<TaxonomySource, {
  label: string;
  archiveUrl: string;
  suggestedFileName: string;
  archiveDescription: string;
  pickerId: string;
}> = {
  ncbi: {
    label: "NCBI Taxonomy",
    archiveUrl: "https://ftp.ncbi.nlm.nih.gov/pub/taxonomy/taxdmp.zip",
    suggestedFileName: "taxdmp.zip",
    archiveDescription: "NCBI taxonomy archive",
    pickerId: "btv-taxonomy-ncbi",
  },
  "catalogue-of-life": {
    label: "Catalogue of Life",
    archiveUrl: "https://download.checklistbank.org/col/latest_txtree.zip",
    suggestedFileName: "catalogue-of-life-texttree.zip",
    archiveDescription: "Catalogue of Life TextTree archive",
    pickerId: "btv-taxonomy-col",
  },
};

function taxonomyMapSourceLabel(map: TaxonomyMapPayload): string {
  if (map.mappingOrigin === "metadata-ranks") return "custom metadata taxonomy";
  return TAXONOMY_SOURCE_CONFIG[taxonomyMapSource(map)].label;
}

function taxonomyMapSource(map: TaxonomyMapPayload): TaxonomySource {
  return map.source === "catalogue-of-life" ? "catalogue-of-life" : "ncbi";
}

function taxonomyMapIdentifierMode(map: TaxonomyMapPayload): TaxonomyIdentifierMode {
  return map.identifierMode === "ncbi-taxid" ? "ncbi-taxid" : "scientific-name";
}

type VisualPopoverId =
  | LabelStyleClass
  | "cladogram"
  | "nodeErrorBars"
  | "phylopic"
  | "metadataBranchColors"
  | "metadataLegend"
  | "metadataLabels"
  | "metadataMarkers"
  | "metadataPies"
  | "metadataTipTable"
  | "subtreeRibbons";

function disabledControlTitle(reason?: string): string | undefined {
  return reason ? `Disabled: ${reason}` : undefined;
}

type DiagnosticsEventRecord = {
  at: string;
  kind: string;
  data?: unknown;
};

const DIAGNOSTICS_STORAGE_KEY = "big-tree-viewer:diagnostics:v1";
const DIAGNOSTICS_ACTIVE_SESSION_KEY = "big-tree-viewer:diagnostics:active-session:v1";
const DIAGNOSTICS_MAX_EVENTS = 200;

function diagnosticsTimestamp(): string {
  return new Date().toISOString();
}

function createDiagnosticsSessionId(): string {
  return `diag-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function cloneDiagnosticsValue<T>(value: T): T {
  if (value === undefined) {
    return value;
  }
  try {
    return JSON.parse(JSON.stringify(value)) as T;
  } catch {
    return value;
  }
}

function readDiagnosticsEvents(): DiagnosticsEventRecord[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(DIAGNOSTICS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed as DiagnosticsEventRecord[] : [];
  } catch {
    return [];
  }
}

function writeDiagnosticsEvents(events: DiagnosticsEventRecord[]): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(DIAGNOSTICS_STORAGE_KEY, JSON.stringify(events.slice(-DIAGNOSTICS_MAX_EVENTS)));
  } catch {
    // Ignore local storage failures so diagnostics never break the viewer.
  }
}

function appendDiagnosticsEvent(kind: string, data?: unknown): void {
  const events = readDiagnosticsEvents();
  events.push({
    at: diagnosticsTimestamp(),
    kind,
    data: cloneDiagnosticsValue(data),
  });
  writeDiagnosticsEvents(events);
}

function clearDiagnosticsEvents(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(DIAGNOSTICS_STORAGE_KEY);
  } catch {
    // Ignore local storage failures so diagnostics never break the viewer.
  }
}

function diagnosticsPanelEnabled(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const value = new URLSearchParams(window.location.search).get("diagnostics");
  return value === "1" || value === "true";
}

function useLowMemoryTaxonomyMode(): boolean {
  if (typeof navigator === "undefined" || typeof window === "undefined") {
    return false;
  }
  const userAgent = navigator.userAgent;
  const isAppleMobileDevice = /iPhone|iPad|iPod/.test(userAgent)
    || (userAgent.includes("Macintosh") && "ontouchend" in window);
  const isWebKitBrowser = /AppleWebKit/i.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(userAgent);
  return isAppleMobileDevice && isWebKitBrowser;
}

function LabelStyleSection({
  labelClass,
  settings,
  viewMode,
  isOpen,
  disabled,
  disabledReason,
  tipWidthControlsDisabledReason,
  bandThicknessField = "bandThicknessScale",
  extraControls,
  onToggle,
  onUpdate,
}: {
  labelClass: LabelStyleClass;
  settings: LabelStyleSettings;
  viewMode: ViewMode;
  isOpen: boolean;
  disabled: boolean;
  disabledReason?: string;
  tipWidthControlsDisabledReason?: string;
  bandThicknessField?: ReturnType<typeof taxonomyBandThicknessField>;
  extraControls?: ReactNode;
  onToggle: () => void;
  onUpdate: (
    labelClass: LabelStyleClass,
    field: keyof LabelStyleSettings,
    value: FontFamilyKey | PolarLabelOrientation | TipLabelOverflowMode | number | boolean,
  ) => void;
}): ReactNode {
  const sectionLabel = LABEL_STYLE_CLASS_LABELS[labelClass];
  const isTaxonomy = labelClass === "taxonomy";
  const isScale = labelClass === "scale";
  const supportsAxisOffsets = labelClass === "internalNode"
    || labelClass === "bootstrap"
    || labelClass === "nodeHeight";
  const usePolarOffsets = supportsAxisOffsets && viewMode !== "rectangular";
  return (
    <div className={`label-style-popover-anchor${disabled ? " disabled" : ""}`}>
      <button
        type="button"
        className="label-style-gear"
        aria-expanded={disabled ? false : isOpen}
        aria-haspopup="dialog"
        aria-label={`${sectionLabel} settings`}
        title={disabled && disabledReason ? `${sectionLabel} settings unavailable: ${disabledReason}` : `${sectionLabel} settings`}
        onClick={onToggle}
        disabled={disabled}
      >
        <span aria-hidden="true">⚙</span>
      </button>
      {disabled || !isOpen ? null : (
        <div className="label-style-popover" role="dialog" aria-label={`${sectionLabel} settings`}>
          <div className="label-style-popover-header">
            <strong>{sectionLabel}</strong>
            <button
              type="button"
              className="label-style-popover-close"
              aria-label={`Close ${sectionLabel} settings`}
              onClick={onToggle}
            >
              ×
            </button>
          </div>
          <div className="label-style-body">
          <label>
            Font family
            <select
              value={settings.fontFamily}
              onChange={(event) => onUpdate(labelClass, "fontFamily", event.target.value as FontFamilyKey)}
            >
              {FONT_FAMILY_OPTIONS.map((option) => (
                <option key={option.key} value={option.key}>{option.label}</option>
              ))}
            </select>
          </label>
          <label>
            {isTaxonomy ? "Label size" : "Size scale"}
            <input
              type="range"
              min={isTaxonomy ? TAXONOMY_LABEL_SIZE_SCALE_MIN : 0.6}
              max={isTaxonomy ? TAXONOMY_LABEL_SIZE_SCALE_MAX : 1.8}
              step={0.05}
              value={settings.sizeScale}
              onChange={(event) => onUpdate(labelClass, "sizeScale", Number(event.target.value))}
            />
          </label>
          <div className="figure-style-value">x{settings.sizeScale.toFixed(2)}</div>
          {isTaxonomy ? (
            <>
              <label title="Lower values allow smaller taxonomy labels to appear. 100% uses the usual visibility thresholds. Labels must still fit their bands without overlapping. Small labels may become readable when magnifying a high-resolution PNG or SVG export. Does not enable additional taxonomy ranks.">
                Label visibility threshold
                <input
                  type="range"
                  min={0.1}
                  max={2}
                  step={0.05}
                  value={settings.labelVisibilityThreshold ?? 1}
                  onChange={(event) => onUpdate(labelClass, "labelVisibilityThreshold", Number(event.target.value))}
                />
              </label>
              <div className="figure-style-value">{Math.round((settings.labelVisibilityThreshold ?? 1) * 100)}%</div>
            </>
          ) : null}
          {labelClass === "bootstrap" || labelClass === "nodeHeight" ? (
            <>
              <label>
                Decimal places
                <select
                  value={settings.decimalPlaces ?? -1}
                  onChange={(event) => onUpdate(labelClass, "decimalPlaces", Number(event.target.value))}
                >
                  <option value={-1}>Automatic</option>
                  {Array.from({ length: 7 }, (_, decimalPlaces) => (
                    <option key={decimalPlaces} value={decimalPlaces}>{decimalPlaces}</option>
                  ))}
                </select>
              </label>
            </>
          ) : null}
          {(labelClass === "internalNode" || labelClass === "bootstrap" || labelClass === "nodeHeight")
            && (viewMode === "circular" || viewMode === "fan") ? (
            <label>
              Orientation
              <select
                value={settings.polarOrientation ?? "tangential"}
                onChange={(event) => onUpdate(
                  labelClass,
                  "polarOrientation",
                  event.target.value as PolarLabelOrientation,
                )}
              >
                <option value="tangential">Tangential</option>
                <option value="radial">Radial</option>
              </select>
            </label>
          ) : null}
          {labelClass === "tip" ? (
            <>
              <label className="label-style-inline-toggle">
                <input
                  type="checkbox"
                  checked={Boolean(settings.bold)}
                  onChange={(event) => onUpdate(labelClass, "bold", event.target.checked)}
                />
                Bold
              </label>
              <label className="label-style-inline-toggle">
                <input
                  type="checkbox"
                  checked={Boolean(settings.italic)}
                  onChange={(event) => onUpdate(labelClass, "italic", event.target.checked)}
                />
                Italic
              </label>
            </>
          ) : null}
          {isTaxonomy ? (
            <>
              <label>
                Band thickness
                <input
                  type="range"
                  min={0.05}
                  max={viewMode === "spiral" ? 5 : 2}
                  step={0.05}
                  value={settings[bandThicknessField] ?? 1}
                  onChange={(event) => onUpdate(labelClass, bandThicknessField, Number(event.target.value))}
                />
              </label>
              <div className="figure-style-value">x{(settings[bandThicknessField] ?? 1).toFixed(2)}</div>
              {viewMode !== "spiral" ? (
                <label className="label-style-inline-toggle">
                  <input
                    type="checkbox"
                    checked={settings.thickenOutermostRibbon !== false}
                    onChange={(event) => onUpdate(labelClass, "thickenOutermostRibbon", event.target.checked)}
                  />
                  Thicker outermost ribbon
                </label>
              ) : null}
              <label>
                Ribbon gap
                <input
                  type="range"
                  min={0}
                  max={41}
                  step={0.25}
                  value={settings.taxonomyGap ?? 1}
                  onChange={(event) => onUpdate(labelClass, "taxonomyGap", Number(event.target.value))}
                />
              </label>
              <div className="figure-style-value">{Math.max(0, settings.taxonomyGap ?? 1).toFixed(2)}</div>
            </>
          ) : isScale ? null : supportsAxisOffsets ? (
            <>
              <label>
                {usePolarOffsets ? "Angular offset" : "X offset"}
                <input
                  type="range"
                  min={usePolarOffsets ? -180 : Math.min(-240, settings.offsetXPx - 48)}
                  max={usePolarOffsets ? 180 : Math.max(240, settings.offsetXPx + 48)}
                  step={usePolarOffsets ? 0.5 : 1}
                  value={usePolarOffsets ? settings.angularOffsetDegrees ?? 0 : settings.offsetXPx}
                  onChange={(event) => onUpdate(labelClass, usePolarOffsets ? "angularOffsetDegrees" : "offsetXPx", Number(event.target.value))}
                />
              </label>
              <div className="figure-style-value">{usePolarOffsets ? `${settings.angularOffsetDegrees ?? 0}°` : `${settings.offsetXPx}px`}</div>
              <label>
                {usePolarOffsets ? "Radial offset" : "Y offset"}
                <input
                  type="range"
                  min={Math.min(-240, settings.offsetYPx - 48)}
                  max={Math.max(240, settings.offsetYPx + 48)}
                  step={1}
                  value={settings.offsetYPx}
                  onChange={(event) => onUpdate(labelClass, "offsetYPx", Number(event.target.value))}
                />
              </label>
              <div className="figure-style-value">{settings.offsetYPx}px</div>
            </>
          ) : (
            <>
              <label>
                Offset
                <input
                  type="range"
                  min={-24}
                  max={24}
                  step={1}
                  value={settings.offsetPx}
                  onChange={(event) => onUpdate(labelClass, "offsetPx", Number(event.target.value))}
                />
              </label>
              <div className="figure-style-value">{settings.offsetPx}px</div>
            </>
          )}
          {labelClass === "tip" ? (
            <label className="label-style-inline-toggle" title="Disable the short dashes shown before tip names become visible, in both the view and exported figures. Tip names and alignment leaders are unchanged.">
              <input type="checkbox" checked={settings.showGuideTicks === false} onChange={(event) => onUpdate(labelClass, "showGuideTicks", !event.target.checked)} />
              Disable tip label tick marks
            </label>
          ) : null}
          {labelClass === "tip" && viewMode === "rectangular" ? (
            <>
              <label
                className={`label-style-inline-toggle${tipWidthControlsDisabledReason ? " label-style-disabled-control" : ""}`}
                title={tipWidthControlsDisabledReason ?? "Set a maximum width for tip labels in rectangular views. Choose whether longer labels are truncated or scaled down. Off by default."}
              >
                <input
                  type="checkbox"
                  checked={Boolean(settings.limitWidth)}
                  disabled={Boolean(tipWidthControlsDisabledReason)}
                  onChange={(event) => onUpdate(labelClass, "limitWidth", event.target.checked)}
                />
                Limit label section width
              </label>
              {settings.limitWidth && !tipWidthControlsDisabledReason ? (
                <>
                  <label>
                    Maximum width
                    <input
                      type="number"
                      min={40}
                      max={1200}
                      step={10}
                      value={settings.maxWidthPx ?? 240}
                      onChange={(event) => onUpdate(
                        labelClass,
                        "maxWidthPx",
                        Math.max(40, Math.min(1200, Number(event.target.value) || 40)),
                      )}
                    />
                  </label>
                  <div className="figure-style-value">{Math.round(settings.maxWidthPx ?? 240)}px</div>
                  <label>
                    Labels that exceed limit
                    <select
                      value={settings.overflowMode ?? "truncate"}
                      onChange={(event) => onUpdate(
                        labelClass,
                        "overflowMode",
                        event.target.value as TipLabelOverflowMode,
                      )}
                    >
                      <option value="truncate">Truncate</option>
                      <option value="scale">Scale down</option>
                    </select>
                  </label>
                </>
              ) : null}
            </>
          ) : null}
          {extraControls}
        </div>
        </div>
      )}
    </div>
  );
}

function SettingsPopoverButton({
  title,
  isOpen,
  disabled,
  disabledReason,
  onToggle,
  children,
}: {
  title: string;
  isOpen: boolean;
  disabled: boolean;
  disabledReason?: string;
  onToggle: () => void;
  children: ReactNode;
}): ReactNode {
  return (
    <div className={`label-style-popover-anchor${disabled ? " disabled" : ""}`}>
      <button
        type="button"
        className="label-style-gear"
        aria-expanded={disabled ? false : isOpen}
        aria-haspopup="dialog"
        aria-label={`${title} settings`}
        title={disabled && disabledReason ? `${title} settings unavailable: ${disabledReason}` : `${title} settings`}
        onClick={onToggle}
        disabled={disabled}
      >
        <span aria-hidden="true">⚙</span>
      </button>
      {disabled || !isOpen ? null : (
        <div className="label-style-popover" role="dialog" aria-label={`${title} settings`}>
          <div className="label-style-popover-header">
            <strong>{title}</strong>
            <button
              type="button"
              className="label-style-popover-close"
              aria-label={`Close ${title} settings`}
              onClick={onToggle}
            >
              ×
            </button>
          </div>
          <div className="label-style-body">
            {children}
          </div>
        </div>
      )}
    </div>
  );
}

interface SearchResult {
  kind: "node" | "genus" | "taxonomy";
  node: number;
  displayName: string;
  rank?: TaxonomyRank;
  key?: string;
  tipNodes?: number[];
}

interface MetadataUnmappedRowPreview {
  rowNumber: number;
  key: string;
  values: Array<{ column: string; value: string }>;
}

const METADATA_UNMAPPED_ROW_DISPLAY_LIMIT = 200;
const DEFER_METADATA_OVERLAY_ROW_THRESHOLD = 20_000;
const DEFER_METADATA_OVERLAY_NODE_THRESHOLD = 100_000;

function normalizeMetadataMatchKey(value: string): string {
  return value.trim().replace(/^['"]+|['"]+$/g, "").replaceAll("_", " ").replace(/\s+/g, " ").toLowerCase();
}

function metadataCsvCell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll("\"", "\"\"")}"` : text;
}

function collectMetadataUnmappedRows(
  tree: TreeModel,
  metadataTable: ParsedMetadataTable,
  metadataKeyColumn: string,
  limit = Number.POSITIVE_INFINITY,
): { total: number; rows: MetadataUnmappedRowPreview[] } {
  const matchedKeys = new Set<string>();
  for (let node = 0; node < tree.nodeCount; node += 1) {
    const normalized = normalizeMetadataMatchKey(tree.names[node] ?? "");
    if (normalized) {
      matchedKeys.add(normalized);
    }
  }
  const rows: MetadataUnmappedRowPreview[] = [];
  let total = 0;
  for (let rowIndex = 0; rowIndex < metadataTable.rows.length; rowIndex += 1) {
    const row = metadataTable.rows[rowIndex];
    const rawKey = row[metadataKeyColumn] ?? "";
    const normalizedKey = normalizeMetadataMatchKey(rawKey);
    if (normalizedKey && matchedKeys.has(normalizedKey)) {
      continue;
    }
    total += 1;
    if (rows.length < limit) {
      rows.push({
        rowNumber: rowIndex + (metadataTable.firstRowIsHeader ? 2 : 1),
        key: rawKey,
        values: metadataTable.columns.map((column) => ({
          column,
          value: row[column] ?? "",
        })),
      });
    }
  }
  return { total, rows };
}

const EMPTY_METADATA_OVERLAY: MetadataColorOverlayResult = {
  colors: [],
  values: [],
  hasAny: false,
  matchedRowCount: 0,
  matchedNodeCount: 0,
  coloredNodeCount: 0,
  unmappedRowCount: 0,
  invalidValueRowCount: 0,
  categoryLegend: [],
  continuousLegend: null,
  version: "",
};

const EMPTY_METADATA_LABEL_OVERLAY: MetadataLabelOverlayResult = {
  labels: [],
  hasAny: false,
  labeledNodeCount: 0,
  matchedRowCount: 0,
  unmappedRowCount: 0,
  version: "",
};

const EMPTY_METADATA_MARKER_OVERLAY: MetadataMarkerOverlayResult = {
  markers: [],
  hasAny: false,
  matchedRowCount: 0,
  markedNodeCount: 0,
  unmappedRowCount: 0,
  legend: [],
  version: "",
};

const EMPTY_METADATA_PIE_OVERLAY: MetadataPieOverlayResult = {
  pies: [],
  hasAny: false,
  matchedRowCount: 0,
  pieNodeCount: 0,
  unmappedRowCount: 0,
  invalidValueRowCount: 0,
  legend: [],
  columns: [],
  version: "",
};

const MAX_EAGER_SESSION_TAXONOMY_CACHE_TIPS = 100_000;

function taxonomySearchRankPriority(rank: TaxonomyRank): number {
  return TAXONOMY_RANKS.indexOf(rank);
}

function lowestCommonAncestor(tree: TreeModel, leftNode: number, rightNode: number): number {
  const ancestors = new Set<number>();
  let current = leftNode;
  while (current >= 0 && !ancestors.has(current)) {
    ancestors.add(current);
    current = tree.buffers.parent[current];
  }
  current = rightNode;
  while (current >= 0) {
    if (ancestors.has(current)) {
      return current;
    }
    current = tree.buffers.parent[current];
  }
  return 0;
}

function searchResultLabel(result: SearchResult): string {
  if (result.kind === "taxonomy") {
    return `${result.rank ?? "taxonomy"}: ${result.displayName}`;
  }
  if (result.kind === "genus") {
    return `genus/group: ${result.displayName}`;
  }
  return `match: ${result.displayName}`;
}

interface TaxonomyWorkerResponse {
  type: "taxonomy-progress" | "taxonomy-downloaded" | "taxonomy-mapped" | "taxonomy-error";
  message?: string;
  archive?: ArrayBuffer;
  payload?: TaxonomyMapPayload;
  progress?: TaxonomyWorkProgress;
  activity?: "resolving";
}

function taxonomyToken(name: string): string {
  return normalizeSearchTarget(name).split(/ +/).filter(Boolean)[0] ?? "unknown";
}

function prefixGroup(value: string, length: number, suffix: string): string {
  const base = value.replace(/[^a-z0-9]/gi, "").toLowerCase();
  if (!base) {
    return `unknown-${suffix}`;
  }
  return `${base.slice(0, Math.max(1, Math.min(length, base.length)))}${suffix}`;
}

function buildMockTaxonomyMap(tree: TreeModel): TaxonomyMapPayload {
  return {
    version: 3,
    mappedCount: tree.leafNodes.length,
    totalTips: tree.leafNodes.length,
    activeRanks: ["genus", "family", "order", "class", "phylum"],
    tipRanks: Array.from(tree.leafNodes, (node) => {
      const genus = taxonomyToken(tree.names[node] || "");
      return {
        node,
        ranks: {
          superkingdom: "cellular organisms",
          phylum: prefixGroup(genus, 1, "-phy"),
          class: prefixGroup(genus, 2, "-cls"),
          order: prefixGroup(genus, 3, "-ord"),
          family: prefixGroup(genus, 4, "-fam"),
          genus,
        },
      };
    }),
  };
}

function buildTreeModel(payload: WorkerTreePayload): TreeModel {
  let minPositive = Number.POSITIVE_INFINITY;
  for (let node = 0; node < payload.nodeCount; node += 1) {
    const length = payload.buffers.branchLength[node];
    if (length > 0 && length < minPositive) {
      minPositive = length;
    }
  }
  return {
    ...payload,
    branchLengthMinPositive: Number.isFinite(minPositive) ? minPositive : 1,
  };
}

function filterTaxonomyRanksForCollapse(
  taxonomyMap: TaxonomyMapPayload,
  collapseRank: TaxonomyRank,
): TaxonomyRank[] {
  const activeRanks = new Set<TaxonomyRank>(taxonomyMap.activeRanks);
  const collapseIndex = TAXONOMY_RANKS.indexOf(collapseRank);
  return TAXONOMY_RANKS.filter((rank, rankIndex) => {
    if (!activeRanks.has(rank)) {
      return false;
    }
    if (rank === collapseRank) {
      return false;
    }
    return rankIndex < collapseIndex;
  });
}

async function computeTreeSignature(text: string): Promise<string> {
  const encoded = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function inferMetadataColorMode(table: ParsedMetadataTable, column: string): MetadataColorMode {
  const calendarColumn = /date|year/i.test(column) || table.rows.some(row => /^\d{4}-\d{2}/.test((row[column] ?? "").trim()));
  if (calendarColumn && metadataColumnLooksDate(table.rows, column)) return "date";
  return metadataColumnLooksContinuous(table.rows, column) ? "continuous" : "categorical";
}

async function parseDetachedTree(text: string, description: string): Promise<TreeModel> {
  const normalizedText = normalizeImportedTreeText(text);
  if (!looksLikeTreeText(normalizedText)) {
    throw new Error(`The ${description} does not look like a Newick or NEXUS tree.`);
  }
  if (canParseTreeInline(normalizedText)) {
    return buildTreeModel(parseTreePayload(normalizedText).payload);
  }
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./workers/treeWorker.ts", import.meta.url), { type: "module" });
    const finish = () => worker.terminate();
    worker.addEventListener("message", (event: MessageEvent<WorkerResponse>) => {
      if (event.data.type === "parse-progress") {
        return;
      }
      finish();
      if (event.data.type === "parse-error") {
        reject(new Error(event.data.message));
      } else {
        resolve(buildTreeModel(event.data.payload));
      }
    });
    worker.addEventListener("error", (event) => {
      finish();
      reject(new Error(event.message || `Unable to parse the ${description}.`));
    });
    worker.postMessage({ type: "parse-tree", text: normalizedText });
  });
}

export default function App() {
  const workerRef = useRef<Worker | null>(null);
  const treeParseRequestRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const comparisonFileInputRef = useRef<HTMLInputElement | null>(null);
  const metadataFileInputRef = useRef<HTMLInputElement | null>(null);
  const metadataTableRef = useRef<ParsedMetadataTable | null>(null);
  const taxonomyMappingRevisionRef = useRef(0);
  const metadataTaxIdMappingRef = useRef<{ tree: TreeModel; table: ParsedMetadataTable; key: string; column: string } | null>(null);
  const taxonomyDisplayNameContextRef = useRef<{ table: ParsedMetadataTable | null; key: string; column: string }>({ table: null, key: "", column: "" });
  const metadataDisplayNameMappingRef = useRef<{ tree: TreeModel; table: ParsedMetadataTable | null; key: string; column: string } | null>(null);
  const metadataLegendSettingsRef = useRef<HTMLDivElement | null>(null);
  const metadataTipTableSettingsRef = useRef<HTMLDivElement | null>(null);
  const pendingTipTableSettingsScrollRef = useRef(false);
  const pendingLegendSettingsScrollRef = useRef(false);
  const didAutoloadRef = useRef(false);
  const dragCounterRef = useRef(0);
  const comparisonDragCounterRef = useRef(0);
  const pendingPasteHideRef = useRef(false);
  const pendingTreeSignatureRef = useRef<string | null>(null);
  const pendingTreeLabelRef = useRef("");
  const pendingGenusLabelsOverrideRef = useRef<boolean | undefined>(undefined);
  const taxonomyMappingFailureMessageRef = useRef("");
  const pendingSharedSubtreeTaxonomyRef = useRef<SharedSubtreeTaxonomyPayload | null>(null);
  const pendingSharedSubtreeVisualRef = useRef<SharedSubtreeVisualPayload | null>(null);
  const pendingTreeReplacementTaxonomyRef = useRef<TaxonomyMapPayload | null | undefined>(undefined);
  const pendingTreeReplacementTaxonomyEnabledRef = useRef<boolean | null>(null);
  const pendingSessionTaxonomyRef = useRef<TaxonomyMapPayload | null | undefined>(undefined);
  const pendingSessionTaxonomyEnabledRef = useRef<boolean | null>(null);
  const pendingSessionTaxonomySourceRef = useRef<"session" | "launch payload">("session");
  const pendingCompactLaunchTaxonomyRef = useRef<CompactTaxonomyPayload | null>(null);
  const pendingLaunchTaxonomyMappingRef = useRef<{
    lowMemoryMode: boolean;
    allowDownload: boolean;
    source: TaxonomySource;
    identifierMode: TaxonomyIdentifierMode | null;
    ranks: TaxonomyRank[];
    metadataIdentifiers?: { table: ParsedMetadataTable; key: string; column: string };
    resolve: (payload: TaxonomyMapPayload | null) => void;
  } | null>(null);
  const pendingSessionPhyloPicRef = useRef<BigTreeViewerSessionFile["phylopic"] | undefined>(undefined);
  const pendingSessionCanvasStateRef = useRef<TreeCanvasSessionState | null | undefined>(undefined);
  const pendingSessionRestoreResolverRef = useRef<(() => void) | null>(null);
  const pendingSessionSnapshotResolverRef = useRef<((state: TreeCanvasSessionState | null) => void) | null>(null);
  const pendingCustomCladeRibbonsRef = useRef<CustomCladeRibbon[]>([]);
  const pendingMetadataOverlayCompletionRef = useRef<{
    id: number;
    resolve: () => void;
    reject: (error: Error) => void;
  } | null>(null);
  const metadataOverlayCompletionCounterRef = useRef(0);
  const pendingTreeParseResolverRef = useRef<(() => void) | null>(null);
  const pendingTreeParseRejecterRef = useRef<((error: Error) => void) | null>(null);
  const phylopicCancelRequestedRef = useRef(false);
  const phylopicTriedImageUuidsByKeyRef = useRef<Map<string, Set<string>>>(new Map());
  const appShellRef = useRef<HTMLDivElement | null>(null);
  const controlPanelShellRef = useRef<HTMLDivElement | null>(null);
  const viewerPanelRef = useRef<HTMLElement | null>(null);
  const automationExportRequestCounterRef = useRef(0);
  const automationExportReplyTargetsRef = useRef<Map<number, { target: Window | null; origin: string }>>(new Map());
  const apiReadyAnnouncedRef = useRef(false);
  const [tree, setTree] = useState<TreeModel | null>(null);
  const [treeSignature, setTreeSignature] = useState<string | null>(null);
  const currentTreeRef = useRef<TreeModel | null>(null);
  const currentTreeSignatureRef = useRef<string | null>(null);
  const [loadedTreeLabel, setLoadedTreeLabel] = useState("tree");
  const [loadState, setLoadState] = useState<LoadState>({
    loading: false,
    message: "Load a Newick tree to begin.",
    error: null,
  });
  const [viewMode, setViewMode] = useState<ViewMode>("rectangular");
  const [order, setOrder] = useState<LayoutOrder>("asc");
  const [zoomAxisMode, setZoomAxisMode] = useState<ZoomAxisMode>("both");
  const [circularRotationDegrees, setCircularRotationDegrees] = useState(0);
  const [radialAngularSpanDegrees, setRadialAngularSpanDegrees] = useState(DEFAULT_RADIAL_ANGULAR_SPAN_DEGREES);
  const [radialAngularSpanInput, setRadialAngularSpanInput] = useState(String(DEFAULT_RADIAL_ANGULAR_SPAN_DEGREES));
  const [radialCenterOpeningRatio, setRadialCenterOpeningRatio] = useState(DEFAULT_RADIAL_CENTER_OPENING_RATIO);
  const [showTimeStripes, setShowTimeStripes] = useState(true);
  const [timeAxisScale, setTimeAxisScale] = useState<TimeAxisScale>(DEFAULT_TIME_AXIS_SCALE);
  const [timeAxisLogBase, setTimeAxisLogBase] = useState(DEFAULT_TIME_AXIS_LOG_BASE);
  const [timeAxisLogBaseDraft, setTimeAxisLogBaseDraft] = useState(DEFAULT_TIME_AXIS_LOG_BASE);
  const [showScaleBars, setShowScaleBars] = useState(true);
  const [showCladogram, setShowCladogram] = useState(false);
  const [ultrametricCladogram, setUltrametricCladogram] = useState(false);
  const [ultrametricCladogramMethod, setUltrametricCladogramMethod] = useState<UltrametricCladogramMethod>(DEFAULT_ULTRAMETRIC_CLADOGRAM_METHOD);
  const [cladogramLogStrength, setCladogramLogStrength] = useState(DEFAULT_CLADOGRAM_LOG_STRENGTH);
  const [showIntermediateScaleTicks, setShowIntermediateScaleTicks] = useState(DEFAULT_SHOW_INTERMEDIATE_SCALE_TICKS);
  const [extendRectScaleToTick, setExtendRectScaleToTick] = useState(DEFAULT_EXTEND_RECT_SCALE_TO_TICK);
  const [showScaleZeroTick, setShowScaleZeroTick] = useState(DEFAULT_SHOW_SCALE_ZERO_TICK);
  const [showMyaTimeUnit, setShowMyaTimeUnit] = useState(DEFAULT_SHOW_MYA_TIME_UNIT);
  const [customTimeUnit, setCustomTimeUnit] = useState("");
  const [scaleTickIntervalInput, setScaleTickIntervalInput] = useState("");
  const [useAutomaticTaxonomyRankVisibility, setUseAutomaticTaxonomyRankVisibility] = useState(true);
  const [useAutoCircularCenterScaleAngle, setUseAutoCircularCenterScaleAngle] = useState(true);
  const [circularCenterScaleAngleDegrees, setCircularCenterScaleAngleDegrees] = useState(DEFAULT_CIRCULAR_CENTER_SCALE_ANGLE_DEGREES);
  const [showCircularCenterRadialScaleBar, setShowCircularCenterRadialScaleBar] = useState(DEFAULT_SHOW_CIRCULAR_CENTER_RADIAL_SCALE_BAR);
  const [spiralTurns, setSpiralTurns] = useState(DEFAULT_SPIRAL_TURNS);
  const [timeStripeStyle, setTimeStripeStyle] = useState<TimeStripeStyle>(DEFAULT_TIME_STRIPE_STYLE);
  const [geologicReminderDismissed, setGeologicReminderDismissed] = useState(false);
  const [geologicCaptionVisible, setGeologicCaptionVisible] = useState(false);
  const [timeStripeLineWeight, setTimeStripeLineWeight] = useState(DEFAULT_TIME_STRIPE_LINE_WEIGHT);
  const [showTipLabels, setShowTipLabels] = useState(true);
  const [tipLabelsNeedZoom, setTipLabelsNeedZoom] = useState(false);
  const [comparisonTipLabelsNeedZoom, setComparisonTipLabelsNeedZoom] = useState(false);
  const [alignTipLabels, setAlignTipLabels] = useState(false);
  const [showGenusLabels, setGenusLabelsVisible] = useState(false);
  const pendingAutoGenusLabelsTreeRef = useRef<TreeModel | null>(null);
  const setShowGenusLabels = useCallback((visible: boolean): void => {
    pendingAutoGenusLabelsTreeRef.current = null;
    setGenusLabelsVisible(visible);
  }, []);
  const [showInternalNodeLabels, setShowInternalNodeLabels] = useState(false);
  const [showBootstrapLabels, setShowBootstrapLabels] = useState(false);
  const [showNodeHeightLabels, setShowNodeHeightLabels] = useState(false);
  const [showNodeErrorBars, setShowNodeErrorBars] = useState(DEFAULT_SHOW_NODE_ERROR_BARS);
  const [errorBarStyle, setErrorBarStyle] = useState<NodeErrorBarStyle>(DEFAULT_ERROR_BAR_STYLE);
  const [errorBarColor, setErrorBarColor] = useState(DEFAULT_ERROR_BAR_COLOR);
  const [errorBarOpacity, setErrorBarOpacity] = useState(DEFAULT_ERROR_BAR_OPACITY);
  const [errorBarShowNodeDot, setErrorBarShowNodeDot] = useState(DEFAULT_ERROR_BAR_SHOW_NODE_DOT);
  const [errorBarThicknessPx, setErrorBarThicknessPx] = useState(DEFAULT_ERROR_BAR_THICKNESS_PX);
  const [errorBarCapSizePx, setErrorBarCapSizePx] = useState(DEFAULT_ERROR_BAR_CAP_SIZE_PX);
  const [figureStyles, setFigureStyles] = useState<FigureStyleSettings>(() => cloneDefaultFigureStyles());
  const [taxonomyColorJitter, setTaxonomyColorJitter] = useState(DEFAULT_TAXONOMY_COLOR_JITTER);
  const [taxonomyColorPalette, setTaxonomyColorPalette] = useState<TaxonomyColorPaletteKey>(DEFAULT_TAXONOMY_COLOR_PALETTE);
  const [taxonomyCustomPaletteInput, setTaxonomyCustomPaletteInput] = useState("");
  const [taxonomyColorRootRank, setTaxonomyColorRootRank] = useState<TaxonomyRank | "auto">(DEFAULT_TAXONOMY_COLOR_ROOT_RANK);
  const [taxonomyColorJitterRank, setTaxonomyColorJitterRank] = useState<TaxonomyRank>(DEFAULT_TAXONOMY_COLOR_JITTER_RANK);
  const [taxonomyRankDisplayModes, setTaxonomyRankDisplayModes] = useState<Partial<Record<TaxonomyRank, TaxonomyRankDisplayMode>>>({});
  const [additionalTaxonomyRankDraft, setAdditionalTaxonomyRankDraft] = useState<TaxonomyRank | "">("");
  const [taxonomyBranchColoringEnabled, setTaxonomyBranchColoringEnabled] = useState(DEFAULT_TAXONOMY_BRANCH_COLORING_ENABLED);
  const [branchThicknessScale, setBranchThicknessScale] = useState(DEFAULT_BRANCH_THICKNESS_SCALE);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSearchIndex, setActiveSearchIndex] = useState(0);
  const [searchZoomLocked, setSearchZoomLocked] = useState(false);
  const [fitRequest, setFitRequest] = useState(0);
  const [focusNodeRequest, setFocusNodeRequest] = useState(0);
  const [dataOpen, setDataOpen] = useSessionDisclosure("section-data", true);
  const [viewOpen, setViewOpen] = useSessionDisclosure("section-view", true);
  const [visualOpen, setVisualOpen] = useSessionDisclosure("section-visual", false);
  const [taxonomyOpen, setTaxonomyOpen] = useSessionDisclosure("section-taxonomy", false);
  const [searchOpen, setSearchOpen] = useSessionDisclosure("section-search", false);
  const [comparisonOpen, setComparisonOpen] = useSessionDisclosure("section-comparison", false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useSessionDisclosure("section-diagnostics", false);
  const [statsOpen, setStatsOpen] = useSessionDisclosure("section-stats", false);
  const [subtreeStatisticsTarget, setSubtreeStatisticsTarget] = useState<{ node: number; name: string } | null>(null);
  const statsSectionRef = useRef<HTMLElement | null>(null);
  const [sidebarVisible, setSidebarVisible] = useSessionDisclosure("sidebar-visible", true);
  const [sidebarOverlayMode, setSidebarOverlayMode] = useState(!sidebarVisible);
  const [viewerLeftOcclusionPx, setViewerLeftOcclusionPx] = useState(0);
  const [viewerFullscreen, setViewerFullscreen] = useState(false);
  const [viewerFullscreenFallback, setViewerFullscreenFallback] = useState(false);
  const [pastedTreeText, setPastedTreeText] = useState("");
  const [showPasteInput, setShowPasteInput] = useState(false);
  const [comparisonTree, setComparisonTree] = useState<TreeModel | null>(null);
  const [comparisonTreeLabel, setComparisonTreeLabel] = useState("comparison tree");
  const [comparisonEnabled, setComparisonEnabled] = useState(false);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [comparisonError, setComparisonError] = useState<string | null>(null);
  const [comparisonDragActive, setComparisonDragActive] = useState(false);
  const [showComparisonPasteInput, setShowComparisonPasteInput] = useState(false);
  const [pastedComparisonText, setPastedComparisonText] = useState("");
  const [comparisonStatsTree, setComparisonStatsTree] = useState<"primary" | "comparison">("primary");
  const [comparisonTaxonomyColors, setComparisonTaxonomyColors] = useState<TaxonomyColorByRank | null>(null);
  const [comparisonCamera, setComparisonCamera] = useState<TreeComparisonCameraState | null>(null);
  const [comparisonCameraRestoreState, setComparisonCameraRestoreState] = useState<TreeComparisonCameraState | null>(null);
  const [comparisonCameraRestoreRequest, setComparisonCameraRestoreRequest] = useState(0);
  const [comparisonFitRequest, setComparisonFitRequest] = useState(0);
  const [showIncompatibleComparisonSplits, setShowIncompatibleComparisonSplits] = useState(false);
  const [comparisonConnectorSensitivity, setComparisonConnectorSensitivity] = useState(DEFAULT_COMPARISON_CONNECTOR_SENSITIVITY);
  const [comparisonCenterWidthScale, setComparisonCenterWidthScale] = useState(DEFAULT_COMPARISON_CENTER_WIDTH_SCALE);
  const [dragActive, setDragActive] = useState(false);
  const [exportSvgRequest, setExportSvgRequest] = useState(0);
  const [exportSvgFilename, setExportSvgFilename] = useState("big-tree-view.svg");
  const [exportPngRequest, setExportPngRequest] = useState(0);
  const [exportPngFilename, setExportPngFilename] = useState("big-tree-view.png");
  const [exportPngWidth, setExportPngWidth] = useState(DEFAULT_EXPORT_SQUARE_SIZE_PX);
  const [exportFigureDpi, setExportFigureDpi] = useState(DEFAULT_EXPORT_DPI);
  const exportPngHeight = DEFAULT_EXPORT_SQUARE_SIZE_PX;
  const [automationExportRequest, setAutomationExportRequest] = useState<AutomationExportRequest | null>(null);
  const [showExportOptions, setShowExportOptions] = useState(false);
  const exportOptionsInitializedRef = useRef(false);
  const [exportViewFormat, setExportViewFormat] = useState<ExportViewFormat>("png");
  const [exportViewFilenameInput, setExportViewFilenameInput] = useState("big-tree-view.png");
  const [exportViewWidthInput, setExportViewWidthInput] = useState(String(DEFAULT_EXPORT_SQUARE_SIZE_PX));
  const [exportViewPrintWidthInput, setExportViewPrintWidthInput] = useState(String(DEFAULT_EXPORT_SQUARE_SIZE_PX / DEFAULT_EXPORT_DPI));
  const [exportViewDpiInput, setExportViewDpiInput] = useState(String(DEFAULT_EXPORT_DPI));
  const [exportAdditionalTaxonomyLabels, setExportAdditionalTaxonomyLabels] = useState(false);
  const [sessionStateRequest, setSessionStateRequest] = useState(0);
  const [sessionRestoreRequest, setSessionRestoreRequest] = useState(0);
  const [sessionRestoreState, setSessionRestoreState] = useState<TreeCanvasSessionState | null>(null);
  const [sessionStatus, setSessionStatus] = useState("");
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [hideDownloadNewick, setHideDownloadNewick] = useState(false);
  const [visualResetRequest, setVisualResetRequest] = useState(0);
  const [activeLabelStylePopover, setActiveLabelStylePopover] = useState<VisualPopoverId | null>(null);
  const [metadataOpen, setMetadataOpen] = useSessionDisclosure("section-metadata", false);
  const [metadataTable, setMetadataTable] = useState<ParsedMetadataTable | null>(null);
  const [metadataRawText, setMetadataRawText] = useState("");
  const [metadataFirstRowIsHeader, setMetadataFirstRowIsHeader] = useState(true);
  const [metadataFileName, setMetadataFileName] = useState("");
  const [metadataEnabled, setMetadataEnabled] = useState(false);
  const [metadataLegendEnabled, setMetadataLegendEnabled] = useState(false);
  const [metadataLegendPosition, setMetadataLegendPosition] = useState<MetadataLegendPosition>("top-right");
  const [metadataLegendPlacement, setMetadataLegendPlacement] = useState<MetadataLegendPlacement | null>(null);
  const [metadataLegendComponents, setMetadataLegendComponents] = useState<MetadataLegendComponents>(() => normalizeMetadataLegendComponents());
  const [metadataKeyColumn, setMetadataKeyColumn] = useState("");
  const [tipLabelMetadataColumn, setTipLabelMetadataColumn] = useState("");
  const [metadataCollapseColumn, setMetadataCollapseColumn] = useState("");
  const [metadataTaxIdColumn, setMetadataTaxIdColumn] = useState("");
  const [metadataRankColumns, setMetadataRankColumns] = useState<Partial<Record<TaxonomyRank, string>>>({});
  const [customTaxonomySelected, setCustomTaxonomySelected] = useState(false);
  const [customCladeRibbons, setCustomCladeRibbons] = useState<CustomCladeRibbon[]>([]);
  const [metadataValueColumn, setMetadataValueColumn] = useState("");
  const [metadataColorMode, setMetadataColorMode] = useState<MetadataColorMode>("categorical");
  const [metadataApplyScope, setMetadataApplyScope] = useState<MetadataApplyScope>("branch");
  const [metadataReverseScale, setMetadataReverseScale] = useState(false);
  const [metadataContinuousPalette, setMetadataContinuousPalette] = useState<MetadataContinuousPalette>("blueOrange");
  const [metadataContinuousTransform, setMetadataContinuousTransform] = useState<MetadataContinuousTransform>("linear");
  const [metadataContinuousMinInput, setMetadataContinuousMinInput] = useState("");
  const [metadataContinuousMaxInput, setMetadataContinuousMaxInput] = useState("");
  const [metadataLabelsEnabled, setMetadataLabelsEnabled] = useState(false);
  const [metadataLabelColumn, setMetadataLabelColumn] = useState("");
  const [metadataMarkersEnabled, setMetadataMarkersEnabled] = useState(false);
  const [metadataMarkerColumn, setMetadataMarkerColumn] = useState("");
  const [metadataPiesEnabled, setMetadataPiesEnabled] = useState(false);
  const [metadataPieStartColumn, setMetadataPieStartColumn] = useState("");
  const [metadataPieEndColumn, setMetadataPieEndColumn] = useState("");
  const [metadataPiePalette, setMetadataPiePalette] = useState<MetadataPiePalette>("categorical");
  const [metadataPieColorOverrides, setMetadataPieColorOverrides] = useState<Record<string, string>>({});
  const [metadataPieSizePx, setMetadataPieSizePx] = useState(DEFAULT_METADATA_PIE_SIZE_PX);
  const [metadataTipTableEnabled, setMetadataTipTableEnabled] = useState(false);
  const [metadataTipTableMode, setMetadataTipTableMode] = useState<MetadataTipTableMode>("heatmap");
  const [metadataTipTableCellStyle, setMetadataTipTableCellStyle] = useState<MetadataTipTableCellStyle>("filled");
  const [metadataTipTableBinaryStyle, setMetadataTipTableBinaryStyle] = useState<MetadataTipTableCellStyle>("filled");
  const [metadataTipTableTextStyle, setMetadataTipTableTextStyle] = useState<MetadataTipTableCellStyle>("text");
  const [metadataTipTableColumnSearch, setMetadataTipTableColumnSearch] = useState("");
  const [metadataTipTableColumns, setMetadataTipTableColumns] = useState<MetadataTipTableColumn[]>([]);
  const [metadataTipTablePalette, setMetadataTipTablePalette] = useState<MetadataContinuousPalette>("viridis");
  const [metadataTipTableBarWidthPx, setMetadataTipTableBarWidthPx] = useState(180);
  const [metadataTipTableCellWidthPx, setMetadataTipTableCellWidthPx] = useState(24);
  const [metadataTipTableHeaderFontSizePx, setMetadataTipTableHeaderFontSizePx] = useState(11);
  const [metadataTipTablePlacement, setMetadataTipTablePlacement] = useState<MetadataTipTablePlacement>("outside");
  const [metadataCategoryColorOverrides, setMetadataCategoryColorOverrides] = useState<Record<string, string>>({});
  const [metadataMarkerStyleOverrides, setMetadataMarkerStyleOverrides] = useState<Record<string, { color?: string; shape?: MetadataMarkerShape }>>({});
  const [metadataMarkerSizePx, setMetadataMarkerSizePx] = useState(DEFAULT_METADATA_MARKER_SIZE_PX);
  const [metadataLabelMaxCount, setMetadataLabelMaxCount] = useState(DEFAULT_METADATA_LABEL_MAX_COUNT);
  const [metadataLabelMinSpacingPx, setMetadataLabelMinSpacingPx] = useState(DEFAULT_METADATA_LABEL_MIN_SPACING_PX);
  const [metadataLabelOffsetXPx, setMetadataLabelOffsetXPx] = useState(DEFAULT_METADATA_LABEL_OFFSET_X_PX);
  const [metadataLabelOffsetYPx, setMetadataLabelOffsetYPx] = useState(DEFAULT_METADATA_LABEL_OFFSET_Y_PX);
  const [metadataStatus, setMetadataStatus] = useState("");
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [metadataOverlay, setMetadataOverlay] = useState<MetadataColorOverlayResult>(EMPTY_METADATA_OVERLAY);
  const [metadataOverlayProcessing, setMetadataOverlayProcessing] = useState(false);
  const [metadataOverlayCompletionRequest, setMetadataOverlayCompletionRequest] = useState(0);
  const calendarDateFit = useMemo(() => inferCalendarRootYear(
    tree, metadataColorMode === "date" && metadataApplyScope === "branch" ? metadataOverlay.values : [],
  ), [tree, metadataColorMode, metadataApplyScope, metadataOverlay.values]);
  const [metadataReadProgress, setMetadataReadProgress] = useState<number | null>(null);
  const [taxonomySource, setTaxonomySource] = useState<TaxonomySource>("ncbi");
  const [taxonomyIdentifierMode, setTaxonomyIdentifierMode] = useState<TaxonomyIdentifierMode>("scientific-name");
  const [taxonomyCached, setTaxonomyCached] = useState<boolean | null>(null);
  const [taxonomyArchiveFileName, setTaxonomyArchiveFileName] = useState("");
  const [taxonomyLinkedFilePermission, setTaxonomyLinkedFilePermission] = useState<PermissionState | null>(null);
  const [taxonomyArchiveMetadata, setTaxonomyArchiveMetadata] = useState<TaxonomyArchiveMetadata | null>(null);
  const [taxonomyLoading, setTaxonomyLoading] = useState(false);
  const [taxonomyMappingActionPending, setTaxonomyMappingActionPending] = useState(false);
  const [taxonomyProgress, setTaxonomyProgress] = useState<TaxonomyWorkProgress | "resolving" | null>(null);
  const [taxonomyStatus, setTaxonomyStatus] = useState("");
  const [taxonomyError, setTaxonomyError] = useState<string | null>(null);
  const [taxonomyMappingWarning, setTaxonomyMappingWarning] = useState("");
  const [taxonomyMappingWarningCollapsed, setTaxonomyMappingWarningCollapsed] = useState(false);
  const [taxonomyEnabled, setTaxonomyEnabled] = useState(false);
  const [taxonomyOverlayStyle, setTaxonomyOverlayStyle] = useState<TaxonomyOverlayStyle>(DEFAULT_TAXONOMY_OVERLAY_STYLE);
  const [taxonomyRankVisibility, setTaxonomyRankVisibility] = useState<Partial<Record<TaxonomyRank, boolean>>>({});
  const [taxonomyCollapseRank, setTaxonomyCollapseRank] = useState<TaxonomyCollapseRank>(DEFAULT_TAXONOMY_COLLAPSE_RANK);
  const [taxonomyMap, setTaxonomyMap] = useState<TaxonomyMapPayload | null>(null);
  const [selectedSourceCachedTaxonomyMap, setSelectedSourceCachedTaxonomyMap] = useState<TaxonomyMapPayload | null>(null);
  const [selectedSourceMappingCacheChecked, setSelectedSourceMappingCacheChecked] = useState(false);
  const [phylopicEnabled, setPhyloPicEnabled] = useState(false);
  const [phylopicOpen, setPhyloPicOpen] = useSessionDisclosure("taxonomy-phylopic", false);
  const [phylopicRetrieving, setPhyloPicRetrieving] = useState(false);
  const [phylopicStatus, setPhyloPicStatus] = useState("");
  const [phylopicError, setPhyloPicError] = useState<string | null>(null);
  const [phylopicRankSelection, setPhyloPicRankSelection] = useState<Partial<Record<TaxonomyRank, boolean>>>({});
  const [phylopicViewportRanks, setPhyloPicViewportRanks] = useState<TaxonomyRank[]>([]);
  const [phylopicPlacement, setPhyloPicPlacement] = useState<"after-label" | "outside-ribbon">("after-label");
  const [phylopicSizeScale, setPhyloPicSizeScale] = useState(1.35);
  const [phylopicOffsetXPx, setPhyloPicOffsetXPx] = useState(0);
  const [phylopicOffsetYPx, setPhyloPicOffsetYPx] = useState(0);
  const [phylopicSilhouettes, setPhyloPicSilhouettes] = useState<PhyloPicSilhouette[]>([]);
  const [phylopicCaptionVisible, setPhyloPicCaptionVisible] = useState(false);
  const [phylopicReminderDismissed, setPhyloPicReminderDismissed] = useState(false);
  const [diagnosticsRevision, setDiagnosticsRevision] = useState(0);
  const [diagnosticsStatus, setDiagnosticsStatus] = useState("");
  const [unexpectedDiagnosticsSessionId, setUnexpectedDiagnosticsSessionId] = useState<string | null>(null);
  const diagnosticsSessionIdRef = useRef<string>(createDiagnosticsSessionId());
  const showDiagnosticsPanel = useMemo(() => diagnosticsPanelEnabled(), []);
  const useLowMemoryTaxonomyMapping = useMemo(() => useLowMemoryTaxonomyMode(), []);
  const hasDetectedNcbiTaxIds = useMemo(() => treeHasNcbiTaxIdLabels(tree), [tree]);
  const shouldShowTutorialPrompt = useMemo(() => {
    if (typeof window === "undefined") {
      return false;
    }
    if (window.bigTreeViewerDesktop) {
      return false;
    }
    if (suppressTutorialForCurrentViewport()) {
      return false;
    }
    return window.localStorage.getItem(TUTORIAL_COMPLETED_STORAGE_KEY) !== "true"
      && window.localStorage.getItem(TUTORIAL_DISMISSED_STORAGE_KEY) !== "true";
  }, []);
  const [tutorialPromptVisible, setTutorialPromptVisible] = useState(shouldShowTutorialPrompt);
  const [tutorialActive, setTutorialActive] = useState(false);
  const [tutorialStepIndex, setTutorialStepIndex] = useState(0);
  const [tutorialCardPosition, setTutorialCardPosition] = useState<CSSProperties | undefined>(undefined);
  const [tutorialCardReady, setTutorialCardReady] = useState(false);
  const [tutorialSuppressedForMobile, setTutorialSuppressedForMobile] = useState(() => suppressTutorialForCurrentViewport());
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const queries = [
      window.matchMedia("(max-width: 980px)"),
      window.matchMedia("(pointer: coarse)"),
    ];
    const updateSuppression = (): void => {
      setTutorialSuppressedForMobile(queries.some((query) => query.matches));
    };
    updateSuppression();
    queries.forEach((query) => {
      if (typeof query.addEventListener === "function") {
        query.addEventListener("change", updateSuppression);
      } else {
        query.addListener(updateSuppression);
      }
    });
    return () => {
      queries.forEach((query) => {
        if (typeof query.removeEventListener === "function") {
          query.removeEventListener("change", updateSuppression);
        } else {
          query.removeListener(updateSuppression);
        }
      });
    };
  }, []);
  useEffect(() => {
    setTaxonomyIdentifierMode(
      taxonomySource === "ncbi" && hasDetectedNcbiTaxIds
        ? "ncbi-taxid"
        : "scientific-name",
    );
  }, [hasDetectedNcbiTaxIds, taxonomySource, tree]);
  useEffect(() => {
    if (!tutorialSuppressedForMobile) {
      return;
    }
    setTutorialPromptVisible(false);
    setTutorialActive(false);
    setTutorialCardReady(false);
  }, [tutorialSuppressedForMobile]);
  useEffect(() => {
    if (tree && tree.leafCount < MIN_SPIRAL_TIP_COUNT && viewMode === "spiral") {
      setViewMode("circular");
    }
  }, [tree, viewMode]);
  useEffect(() => {
    if (comparisonEnabled && comparisonTree && viewMode !== "rectangular") {
      setViewMode("rectangular");
    }
  }, [comparisonEnabled, comparisonTree, viewMode]);
  useEffect(() => {
    setRadialAngularSpanInput(String(radialAngularSpanDegrees));
  }, [radialAngularSpanDegrees]);
  const selectViewMode = useCallback((nextMode: ViewMode): void => {
    if (comparisonEnabled && comparisonTree && nextMode !== "rectangular") {
      return;
    }
    if (nextMode === "spiral" && tree && tree.leafCount < MIN_SPIRAL_TIP_COUNT) {
      setViewMode("circular");
      return;
    }
    setViewMode(nextMode);
  }, [comparisonEnabled, comparisonTree, tree]);

  const openSectionForTutorialStep = useCallback((stepIndex: number): void => {
    const step = TUTORIAL_STEPS[stepIndex];
    if (!step) {
      return;
    }
    if (step.id === "data" || step.id === "sessions") {
      setDataOpen(true);
    } else if (step.id === "navigation") {
      setViewOpen(true);
    } else if (step.id === "branchMenu") {
      setDataOpen(false);
      setViewOpen(false);
      setVisualOpen(false);
      setTaxonomyOpen(false);
      setMetadataOpen(false);
    } else if (step.id === "visual") {
      setVisualOpen(true);
    } else if (step.id === "taxonomy") {
      setTaxonomyOpen(true);
    } else if (step.id === "metadata") {
      setMetadataOpen(true);
    } else if (step.id === "comparison") {
      setComparisonOpen(true);
    } else if (step.id === "stats") {
      setStatsOpen(true);
    }
  }, [setComparisonOpen, setDataOpen, setMetadataOpen, setStatsOpen, setTaxonomyOpen, setViewOpen, setVisualOpen]);

  const showTutorialStep = useCallback((stepIndex: number): void => {
    const boundedIndex = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, stepIndex));
    setTutorialCardReady(false);
    openSectionForTutorialStep(boundedIndex);
    setTutorialStepIndex(boundedIndex);
  }, [openSectionForTutorialStep]);

  const completeTutorial = useCallback((remember = true): void => {
    setTutorialActive(false);
    setTutorialPromptVisible(false);
    setTutorialCardReady(false);
    setTutorialStepIndex(0);
    if (remember && typeof window !== "undefined") {
      window.localStorage.setItem(TUTORIAL_COMPLETED_STORAGE_KEY, "true");
      window.localStorage.removeItem(TUTORIAL_DISMISSED_STORAGE_KEY);
    }
  }, []);

  const dismissTutorial = useCallback((dontShowAgain = false): void => {
    setTutorialActive(false);
    setTutorialPromptVisible(false);
    setTutorialCardReady(false);
    setTutorialStepIndex(0);
    if (dontShowAgain && typeof window !== "undefined") {
      window.localStorage.setItem(TUTORIAL_DISMISSED_STORAGE_KEY, "true");
    }
  }, []);

  const startTutorial = useCallback((): void => {
    if (tutorialSuppressedForMobile) {
      return;
    }
    setTutorialPromptVisible(false);
    showTutorialStep(0);
    setTutorialActive(true);
  }, [showTutorialStep, tutorialSuppressedForMobile]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const maybeStartTutorialFromHash = (): void => {
      if (window.location.hash !== TUTORIAL_HASH) {
        return;
      }
      startTutorial();
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    };
    maybeStartTutorialFromHash();
    window.addEventListener("hashchange", maybeStartTutorialFromHash);
    return () => {
      window.removeEventListener("hashchange", maybeStartTutorialFromHash);
    };
  }, [startTutorial]);

  useLayoutEffect(() => {
    if (!tutorialActive) {
      window.document.querySelectorAll(".tour-highlight").forEach((element) => element.classList.remove("tour-highlight"));
      setTutorialCardPosition(undefined);
      setTutorialCardReady(false);
      return;
    }
    const step = TUTORIAL_STEPS[tutorialStepIndex];
    if (!step) {
      return;
    }
    const positionCardNearTarget = (target: Element): void => {
      setTutorialCardPosition(tutorialCardPositionForTarget(
        target,
        window.document.querySelector<HTMLElement>(".tutorial-card"),
      ));
      setTutorialCardReady(true);
    };

    window.document.querySelectorAll(".tour-highlight").forEach((element) => element.classList.remove("tour-highlight"));
    let retryFrame: number | null = null;
    let retryCount = 0;
    const attachToTarget = (): void => {
      const target = window.document.querySelector(`[data-tour="${step.target}"]`);
      if (!target) {
        if (retryCount < 60) {
          retryCount += 1;
          retryFrame = window.requestAnimationFrame(attachToTarget);
        }
        return;
      }
      target.classList.add("tour-highlight");
      target.scrollIntoView({ block: "center", inline: "nearest", behavior: "auto" });
      positionCardNearTarget(target);
    };
    attachToTarget();
    const handleResize = (): void => {
      const currentTarget = window.document.querySelector(`[data-tour="${step.target}"]`);
      if (currentTarget) {
        positionCardNearTarget(currentTarget);
      }
    };
    window.addEventListener("resize", handleResize);
    window.addEventListener("scroll", handleResize, true);
    return () => {
      if (retryFrame !== null) {
        window.cancelAnimationFrame(retryFrame);
      }
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", handleResize, true);
      window.document.querySelectorAll(".tour-highlight").forEach((element) => element.classList.remove("tour-highlight"));
    };
  }, [
    tutorialActive,
    tutorialStepIndex,
  ]);
  const appendDiagnostic = useCallback((kind: string, data?: unknown): void => {
    appendDiagnosticsEvent(kind, data);
    setDiagnosticsRevision((value) => value + 1);
  }, []);
  const collapsibleTaxonomyRanks = useMemo<TaxonomyRank[]>(
    () => taxonomyMap
      ? deriveCollapsibleTaxonomyRanks(taxonomyMap.tipRanks).filter((rank) => (
        isDefaultTaxonomyRank(rank) || taxonomyRankDisplayModes[rank] !== undefined
      ))
      : [],
    [taxonomyMap, taxonomyRankDisplayModes],
  );
  const taxonomyCollapseActiveRank = useMemo<TaxonomyRank | null>(() => {
    if (!taxonomyMap || taxonomyCollapseRank === "species") {
      return null;
    }
    return collapsibleTaxonomyRanks.includes(taxonomyCollapseRank) ? taxonomyCollapseRank : null;
  }, [collapsibleTaxonomyRanks, taxonomyCollapseRank, taxonomyMap]);
  const collapsedTaxonomyView = useMemo(() => {
    if (!tree || !taxonomyMap || !taxonomyCollapseActiveRank) {
      return null;
    }
    const collapsedPayload = buildTaxonomyCollapsedTreePayload(tree, taxonomyMap, taxonomyCollapseActiveRank, order);
    if (!collapsedPayload?.taxonomyMap) {
      return null;
    }
    return {
      tree: buildTreeModel(collapsedPayload.payload),
      taxonomyMap: {
        ...collapsedPayload.taxonomyMap,
        activeRanks: filterTaxonomyRanksForCollapse(
          collapsedPayload.taxonomyMap,
          taxonomyCollapseActiveRank,
        ),
      },
      sourceNodeByNode: collapsedPayload.sourceNodeByNode,
      hasLowerRankFallbackLabels: collapsedPayload.hasLowerRankFallbackLabels,
    };
  }, [order, taxonomyCollapseActiveRank, taxonomyMap, tree]);
  const viewTree = collapsedTaxonomyView?.tree ?? tree;
  const showTipLabelsZoomHint = Boolean(viewTree && showTipLabels
    && (comparisonEnabled && comparisonTree ? comparisonTipLabelsNeedZoom : tipLabelsNeedZoom));
  const tipLabelsZoomHelp = "The view is too far zoomed out for tip labels to be readable. Zoom in and they will appear automatically.";
  const tipGroupLabelsDisabledReason = comparisonEnabled && comparisonTree
    ? "Tip group ribbons are not shown in comparison mode."
    : taxonomyEnabled ? "Turn off taxonomy overlays to show genus/group labels." : undefined;
  const cladogramActive = showCladogram && viewMode !== "spiral" && !(comparisonEnabled && comparisonTree);
  const fanEdgeScaleOnly = viewMode === "fan" || radialAngularSpanDegrees <= FAN_EDGE_SCALE_MAX_DEGREES;
  const geologicPeriodsAvailable = !!viewTree?.isUltrametric && viewTree.rootAge > 0
    && !(viewMode === "rectangular" && timeAxisScale === "linear"
      && figureStyles.scale.calendarAxis === true && Number.isFinite(figureStyles.scale.calendarRootYear));
  const geologicBandOpacity = normalizeGeologicBandOpacity(figureStyles.scale.geologicBandOpacity);
  const showGeologicReminder = geologicPeriodsAvailable && timeStripeStyle === "geologic-periods"
    && showScaleBars && showTimeStripes && !cladogramActive && !(comparisonEnabled && comparisonTree)
    && !geologicReminderDismissed;
  const showPhyloPicReminder = phylopicEnabled && phylopicSilhouettes.length > 0 && !phylopicReminderDismissed;
  const viewTreeStatistics = useMemo(
    () => viewTree ? computeTreeStatistics(viewTree) : null,
    [viewTree],
  );
  const comparisonTreeStatistics = useMemo(
    () => comparisonTree ? computeTreeStatistics(comparisonTree) : null,
    [comparisonTree],
  );
  const treeComparisonStatistics = useMemo(
    () => viewTree && comparisonTree ? computeTreeComparisonStatistics(viewTree, comparisonTree) : null,
    [comparisonTree, viewTree],
  );
  const treeComparisonTopology = useMemo(
    () => viewTree && comparisonTree ? analyzeTreeComparisonTopology(viewTree, comparisonTree) : null,
    [comparisonTree, viewTree],
  );
  const subtreeStatistics = useMemo(() => (
    viewTree && subtreeStatisticsTarget
      ? computeTreeStatistics(viewTree, subtreeStatisticsTarget.node)
      : null
  ), [subtreeStatisticsTarget, viewTree]);
  useEffect(() => {
    setSubtreeStatisticsTarget(null);
  }, [viewTree]);
  const showSidebar = useCallback((): void => {
    if (!sidebarVisible) {
      setSidebarOverlayMode(true);
    }
    setSidebarVisible(true);
  }, [setSidebarVisible, sidebarVisible]);
  const hideSidebar = useCallback((): void => {
    setSidebarOverlayMode(true);
    setSidebarVisible(false);
  }, [setSidebarVisible]);
  useLayoutEffect(() => {
    const panel = controlPanelShellRef.current;
    const viewer = viewerPanelRef.current;
    if (!panel || !viewer) {
      return undefined;
    }
    const updateOcclusion = (): void => {
      const panelBounds = panel.getBoundingClientRect();
      const viewerBounds = viewer.getBoundingClientRect();
      const verticallyOverlaps = panelBounds.bottom > viewerBounds.top && panelBounds.top < viewerBounds.bottom;
      const overlap = sidebarVisible && verticallyOverlaps
        ? Math.max(0, Math.min(viewerBounds.right, panelBounds.right) - viewerBounds.left)
        : 0;
      setViewerLeftOcclusionPx((current) => Math.abs(current - overlap) < 0.5 ? current : overlap);
    };
    updateOcclusion();
    const observer = new ResizeObserver(updateOcclusion);
    observer.observe(panel);
    observer.observe(viewer);
    window.addEventListener("resize", updateOcclusion);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateOcclusion);
    };
  }, [sidebarOverlayMode, sidebarVisible, viewerFullscreen, viewerFullscreenFallback]);
  const handleSubtreeStatisticsRequest = useCallback((target: { node: number; name: string }) => {
    setSubtreeStatisticsTarget(target);
    setStatsOpen(true);
    showSidebar();
    window.requestAnimationFrame(() => {
      statsSectionRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  }, [setStatsOpen, showSidebar]);
  const hideMetadataLegend = useCallback(() => setMetadataLegendEnabled(false), []);
  const metadataTooltipColumns = useMemo(() => ({ branchColor: metadataValueColumn, label: metadataLabelColumn, marker: metadataMarkerColumn }),
    [metadataValueColumn, metadataLabelColumn, metadataMarkerColumn]);
  const openMetadataLegendSettings = useCallback(() => {
    pendingLegendSettingsScrollRef.current = true;
    setMetadataOpen(true);
    setActiveLabelStylePopover("metadataLegend");
    showSidebar();
  }, [setMetadataOpen, showSidebar]);
  const openMetadataTipTableSettings = useCallback(() => {
    pendingTipTableSettingsScrollRef.current = true;
    setMetadataOpen(true);
    setActiveLabelStylePopover("metadataTipTable");
    showSidebar();
  }, [setMetadataOpen, showSidebar]);
  useLayoutEffect(() => {
    if (!pendingTipTableSettingsScrollRef.current || !metadataOpen || !sidebarVisible || activeLabelStylePopover !== "metadataTipTable") return;
    pendingTipTableSettingsScrollRef.current = false;
    metadataTipTableSettingsRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
  }, [metadataOpen, sidebarVisible, activeLabelStylePopover]);
  useLayoutEffect(() => {
    if (!pendingLegendSettingsScrollRef.current || !metadataOpen || !sidebarVisible || activeLabelStylePopover !== "metadataLegend") return;
    pendingLegendSettingsScrollRef.current = false;
    metadataLegendSettingsRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
  }, [metadataOpen, sidebarVisible, activeLabelStylePopover]);
  const viewTaxonomyMap = collapsedTaxonomyView?.taxonomyMap ?? taxonomyMap;
  const treeCanvasTreeRef = useRef(viewTree);
  const treeCanvasTaxonomyMapRef = useRef(viewTaxonomyMap);
  const treeCanvasSourceTreeRef = useRef(tree);
  const treeCanvasSourceTaxonomyMapRef = useRef(taxonomyMap);
  treeCanvasTreeRef.current = viewTree;
  treeCanvasTaxonomyMapRef.current = viewTaxonomyMap;
  treeCanvasSourceTreeRef.current = tree;
  treeCanvasSourceTaxonomyMapRef.current = taxonomyMap;
  const taxonomyMappingWarningSummary = useMemo(() => {
    if (!taxonomyMap) {
      return "";
    }
    const unmappedCount = Math.max(0, taxonomyMap.totalTips - taxonomyMap.mappedCount);
    const unmappedPercent = taxonomyMap.totalTips > 0
      ? Math.round((unmappedCount / taxonomyMap.totalTips) * 100)
      : 0;
    return `${unmappedCount.toLocaleString()} of ${taxonomyMap.totalTips.toLocaleString()} tips (${unmappedPercent.toLocaleString()}%) were unmapped.`;
  }, [taxonomyMap]);
  const taxonomyCollapseIsSynthetic = collapsedTaxonomyView !== null;
  const taxonomyCollapseHasLowerRankFallbackLabels = Boolean(collapsedTaxonomyView?.hasLowerRankFallbackLabels);
  const handleHoverChange = useCallback(() => {}, []);

  useEffect(() => {
    setTaxonomyMappingWarningCollapsed(false);
  }, [taxonomyMappingWarning]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const recordDiagnostic = (kind: string, data?: unknown): void => {
      appendDiagnosticsEvent(kind, data);
      setDiagnosticsRevision((value) => value + 1);
    };
    const sessionId = diagnosticsSessionIdRef.current;
    let previousSessionId: string | null = null;
    try {
      previousSessionId = window.localStorage.getItem(DIAGNOSTICS_ACTIVE_SESSION_KEY);
    } catch {
      // Diagnostics are optional when browser storage is unavailable.
    }
    if (previousSessionId && previousSessionId !== sessionId) {
      setUnexpectedDiagnosticsSessionId(previousSessionId);
      recordDiagnostic("session-recovered-after-unclean-exit", {
        previousSessionId,
      });
    }
    try {
      window.localStorage.setItem(DIAGNOSTICS_ACTIVE_SESSION_KEY, sessionId);
    } catch {
      // A full storage quota must not blank the application at startup.
    }
    recordDiagnostic("session-started", {
      sessionId,
      href: window.location.href,
      userAgent: navigator.userAgent,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight,
        devicePixelRatio: window.devicePixelRatio,
      },
    });

    const onError = (event: ErrorEvent): void => {
      recordDiagnostic("window-error", {
        message: event.message,
        filename: event.filename,
        line: event.lineno,
        column: event.colno,
      });
    };
    const onUnhandledRejection = (event: PromiseRejectionEvent): void => {
      recordDiagnostic("unhandled-rejection", {
        reason: typeof event.reason === "string" ? event.reason : String(event.reason),
      });
    };
    const onVisibilityChange = (): void => {
      recordDiagnostic("visibility-change", {
        state: document.visibilityState,
      });
    };
    const onPageShow = (event: PageTransitionEvent): void => {
      recordDiagnostic("page-show", {
        persisted: event.persisted,
      });
    };
    const markSessionClosed = (): void => {
      appendDiagnosticsEvent("session-closing", {
        sessionId,
      });
      try {
        if (window.localStorage.getItem(DIAGNOSTICS_ACTIVE_SESSION_KEY) === sessionId) {
          window.localStorage.removeItem(DIAGNOSTICS_ACTIVE_SESSION_KEY);
        }
      } catch {
        // Ignore cleanup failures for unavailable browser storage.
      }
    };

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("pagehide", markSessionClosed);
    window.addEventListener("beforeunload", markSessionClosed);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("pagehide", markSessionClosed);
      window.removeEventListener("beforeunload", markSessionClosed);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      markSessionClosed();
    };
  }, []);

  const diagnosticsReport = useMemo(() => JSON.stringify({
    version: 1,
    generatedAt: diagnosticsTimestamp(),
    current: {
      treeLoaded: tree !== null,
      treeSignature,
      viewMode,
      order,
      taxonomyCached,
      taxonomyLoading,
      taxonomyStatus,
      taxonomyError,
      taxonomyEnabled,
      taxonomyMappedCount: viewTaxonomyMap?.mappedCount ?? 0,
      loadState,
      unexpectedPreviousSessionId: unexpectedDiagnosticsSessionId,
      renderDebug: typeof window !== "undefined" ? window.__BIG_TREE_VIEWER_RENDER_DEBUG__ ?? null : null,
    },
    events: readDiagnosticsEvents(),
  }, null, 2), [
    diagnosticsRevision,
    loadState,
    order,
    taxonomyCached,
    taxonomyEnabled,
    taxonomyError,
    taxonomyLoading,
    taxonomyStatus,
    tree,
    treeSignature,
    unexpectedDiagnosticsSessionId,
    viewMode,
    viewTaxonomyMap,
  ]);

  const copyDiagnosticsReport = useCallback(async (): Promise<void> => {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable.");
      }
      await navigator.clipboard.writeText(diagnosticsReport);
      setDiagnosticsStatus("Diagnostics copied to the clipboard.");
      appendDiagnostic("diagnostics-copied", {
        characters: diagnosticsReport.length,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setDiagnosticsStatus(`Copy failed. Use the text box below. ${message}`);
      appendDiagnostic("diagnostics-copy-failed", {
        message,
      });
    }
  }, [appendDiagnostic, diagnosticsReport]);

  const clearDiagnosticsReport = useCallback((): void => {
    clearDiagnosticsEvents();
    setUnexpectedDiagnosticsSessionId(null);
    setDiagnosticsStatus("Diagnostics cleared for this device.");
    setDiagnosticsRevision((value) => value + 1);
  }, []);

  const applySharedSubtreeVisualSettings = useCallback((visual: SharedSubtreeVisualPayload): void => {
    setCustomCladeRibbons(normalizeCustomCladeRibbons(visual.customCladeRibbons));
    setViewMode(visual.viewMode);
    setOrder(visual.order);
    setZoomAxisMode(visual.zoomAxisMode);
    setCircularRotationDegrees(restoreRotationDegrees(visual.circularRotationDegrees));
    setRadialAngularSpanDegrees(visual.radialAngularSpanDegrees ?? (visual.viewMode === "fan" ? 180 : DEFAULT_RADIAL_ANGULAR_SPAN_DEGREES));
    setRadialCenterOpeningRatio(visual.radialCenterOpeningRatio ?? DEFAULT_RADIAL_CENTER_OPENING_RATIO);
    setSpiralTurns(visual.spiralTurns);
    setShowTimeStripes(visual.showTimeStripes);
    setTimeAxisScale(visual.timeAxisScale);
    setTimeAxisLogBase(visual.timeAxisLogBase);
    setTimeStripeStyle(visual.timeStripeStyle);
    setTimeStripeLineWeight(visual.timeStripeLineWeight);
    setShowScaleBars(visual.showScaleBars);
    setShowCladogram(visual.showCladogram ?? false);
    setUltrametricCladogram(visual.ultrametricCladogram ?? false);
    setUltrametricCladogramMethod(isUltrametricCladogramMethod(visual.ultrametricCladogramMethod) ? visual.ultrametricCladogramMethod : DEFAULT_ULTRAMETRIC_CLADOGRAM_METHOD);
    setCladogramLogStrength(normalizeCladogramLogStrength(visual.cladogramLogStrength));
    setScaleTickIntervalInput(visual.scaleTickInterval === null ? "" : String(visual.scaleTickInterval));
    setShowIntermediateScaleTicks(visual.showIntermediateScaleTicks);
    setExtendRectScaleToTick(visual.extendRectScaleToTick);
    setShowScaleZeroTick(visual.showScaleZeroTick);
    setShowMyaTimeUnit(visual.showMyaTimeUnit);
    setCustomTimeUnit(visual.customTimeUnit);
    setUseAutoCircularCenterScaleAngle(visual.useAutoCircularCenterScaleAngle);
    setCircularCenterScaleAngleDegrees(visual.circularCenterScaleAngleDegrees);
    setShowCircularCenterRadialScaleBar(visual.showCircularCenterRadialScaleBar);
    setShowTipLabels(visual.showTipLabels);
    setAlignTipLabels(visual.alignTipLabels);
    setShowGenusLabels(visual.showGenusLabels);
    setShowInternalNodeLabels(visual.showInternalNodeLabels);
    setShowBootstrapLabels(visual.showBootstrapLabels);
    setShowNodeHeightLabels(visual.showNodeHeightLabels);
    setShowNodeErrorBars(visual.showNodeErrorBars);
    setErrorBarStyle(visual.errorBarStyle);
    setErrorBarColor(visual.errorBarColor);
    setErrorBarOpacity(visual.errorBarOpacity);
    setErrorBarShowNodeDot(visual.errorBarShowNodeDot);
    setErrorBarThicknessPx(visual.errorBarThicknessPx);
    setErrorBarCapSizePx(visual.errorBarCapSizePx);
    setFigureStyles(visual.figureStyles);
    setTaxonomyEnabled(visual.taxonomyEnabled);
    setTaxonomyOverlayStyle(visual.taxonomyOverlayStyle === "strands" ? "strands" : "ribbons");
    setTaxonomyBranchColoringEnabled(visual.taxonomyBranchColoringEnabled);
    setUseAutomaticTaxonomyRankVisibility(visual.useAutomaticTaxonomyRankVisibility);
    {
      const displayModes = deriveTaxonomyRankDisplayModes(
        visual.taxonomyRankDisplayModes,
        visual.taxonomyRankVisibility,
        visual.taxonomyLabelOnlyStrandRank ?? "none",
      );
      setTaxonomyRankDisplayModes(displayModes);
      setTaxonomyRankVisibility(taxonomyRankVisibilityFromDisplayModes(displayModes));
    }
    setTaxonomyCollapseRank(visual.taxonomyCollapseRank);
    setTaxonomyColorJitter(visual.taxonomyColorJitter);
    setTaxonomyColorPalette(visual.taxonomyColorPalette);
    setTaxonomyCustomPaletteInput(visual.taxonomyCustomPaletteInput);
    setTaxonomyColorRootRank(visual.taxonomyColorRootRank);
    setTaxonomyColorJitterRank(visual.taxonomyColorJitterRank);
    setBranchThicknessScale(visual.branchThicknessScale);
  }, [setShowGenusLabels]);

  const applyLaunchVisualSettings = useCallback((visual: BigTreeViewerLaunchPayload["visual"] | undefined): void => {
    if (!visual) {
      return;
    }
    if (visual.customCladeRibbons !== undefined) setCustomCladeRibbons(normalizeCustomCladeRibbons(visual.customCladeRibbons));
    const requestedViewMode = normalizeRequestedViewMode(visual.viewMode);
    if (requestedViewMode) {
      setViewMode(requestedViewMode);
    }
    if (visual.order === "asc" || visual.order === "desc" || visual.order === "input") {
      setOrder(visual.order);
    }
    if (visual.zoomAxisMode === "both" || visual.zoomAxisMode === "x" || visual.zoomAxisMode === "y") {
      setZoomAxisMode(visual.zoomAxisMode);
    }
    if (typeof visual.circularRotationDegrees === "number" && Number.isFinite(visual.circularRotationDegrees)) {
      setCircularRotationDegrees(visual.circularRotationDegrees);
    }
    if (typeof visual.radialAngularSpanDegrees === "number" && Number.isFinite(visual.radialAngularSpanDegrees)) {
      setRadialAngularSpanDegrees(Math.max(MIN_RADIAL_ANGULAR_SPAN_DEGREES, Math.min(MAX_RADIAL_ANGULAR_SPAN_DEGREES, visual.radialAngularSpanDegrees)));
    } else if (visual.viewMode === "fan") {
      setRadialAngularSpanDegrees(180);
    }
    if (typeof visual.radialCenterOpeningRatio === "number" && Number.isFinite(visual.radialCenterOpeningRatio)) {
      setRadialCenterOpeningRatio(Math.max(0, Math.min(MAX_RADIAL_CENTER_OPENING_RATIO, visual.radialCenterOpeningRatio)));
    }
    if (typeof visual.spiralTurns === "number" && Number.isFinite(visual.spiralTurns)) {
      setSpiralTurns(visual.spiralTurns);
    }
    if (typeof visual.showTipLabels === "boolean") {
      setShowTipLabels(visual.showTipLabels);
    }
    if (typeof visual.alignTipLabels === "boolean") {
      setAlignTipLabels(visual.alignTipLabels);
    }
    if (typeof visual.showGenusLabels === "boolean") {
      setShowGenusLabels(visual.showGenusLabels);
    }
    if (typeof visual.showTimeStripes === "boolean") {
      setShowTimeStripes(visual.showTimeStripes);
    }
    if (isTimeStripeStyle(visual.timeStripeStyle)) {
      setTimeStripeStyle(visual.timeStripeStyle);
    }
    if (typeof visual.timeStripeLineWeight === "number" && Number.isFinite(visual.timeStripeLineWeight)) {
      setTimeStripeLineWeight(visual.timeStripeLineWeight);
    }
    if (typeof visual.showScaleBars === "boolean") {
      setShowScaleBars(visual.showScaleBars);
    }
    if (typeof visual.showCladogram === "boolean") setShowCladogram(visual.showCladogram);
    if (typeof visual.ultrametricCladogram === "boolean") setUltrametricCladogram(visual.ultrametricCladogram);
    if (isUltrametricCladogramMethod(visual.ultrametricCladogramMethod)) setUltrametricCladogramMethod(visual.ultrametricCladogramMethod);
    if (visual.cladogramLogStrength !== undefined) setCladogramLogStrength(normalizeCladogramLogStrength(visual.cladogramLogStrength));
    if (typeof visual.showIntermediateScaleTicks === "boolean") {
      setShowIntermediateScaleTicks(visual.showIntermediateScaleTicks);
    }
    if (typeof visual.extendRectScaleToTick === "boolean") {
      setExtendRectScaleToTick(visual.extendRectScaleToTick);
    }
    if (typeof visual.showScaleZeroTick === "boolean") {
      setShowScaleZeroTick(visual.showScaleZeroTick);
    }
    if (typeof visual.showMyaTimeUnit === "boolean") {
      setShowMyaTimeUnit(visual.showMyaTimeUnit);
    }
    if (typeof visual.customTimeUnit === "string") {
      setCustomTimeUnit(visual.customTimeUnit);
    }
    if (typeof visual.scaleTickIntervalInput === "string") {
      setScaleTickIntervalInput(visual.scaleTickIntervalInput);
    }
    if (typeof visual.useAutoCircularCenterScaleAngle === "boolean") {
      setUseAutoCircularCenterScaleAngle(visual.useAutoCircularCenterScaleAngle);
    }
    if (typeof visual.circularCenterScaleAngleDegrees === "number" && Number.isFinite(visual.circularCenterScaleAngleDegrees)) {
      setCircularCenterScaleAngleDegrees(visual.circularCenterScaleAngleDegrees);
    }
    if (typeof visual.showCircularCenterRadialScaleBar === "boolean") {
      setShowCircularCenterRadialScaleBar(visual.showCircularCenterRadialScaleBar);
    }
    if (visual.timeAxisScale === "linear" || visual.timeAxisScale === "log") {
      setTimeAxisScale(visual.timeAxisScale);
    }
    if (typeof visual.timeAxisLogBase === "number" && Number.isFinite(visual.timeAxisLogBase)) {
      setTimeAxisLogBase(Math.max(MIN_TIME_AXIS_LOG_BASE, Math.min(MAX_TIME_AXIS_LOG_BASE, visual.timeAxisLogBase)));
    }
    if (typeof visual.branchThicknessScale === "number" && Number.isFinite(visual.branchThicknessScale)) {
      setBranchThicknessScale(visual.branchThicknessScale);
    }
    if (typeof visual.showInternalNodeLabels === "boolean") {
      setShowInternalNodeLabels(visual.showInternalNodeLabels);
    }
    if (typeof visual.showBootstrapLabels === "boolean") {
      setShowBootstrapLabels(visual.showBootstrapLabels);
    }
    if (typeof visual.showNodeHeightLabels === "boolean") {
      setShowNodeHeightLabels(visual.showNodeHeightLabels);
    }
    if (typeof visual.showNodeErrorBars === "boolean") {
      setShowNodeErrorBars(visual.showNodeErrorBars);
    }
    if (visual.errorBarStyle === "rectangle" || visual.errorBarStyle === "capped-line") {
      setErrorBarStyle(visual.errorBarStyle);
    }
    if (typeof visual.errorBarColor === "string" && CSS.supports("color", visual.errorBarColor)) {
      setErrorBarColor(visual.errorBarColor);
    }
    if (typeof visual.errorBarOpacity === "number" && Number.isFinite(visual.errorBarOpacity)) {
      setErrorBarOpacity(Math.max(0.05, Math.min(1, visual.errorBarOpacity)));
    }
    if (typeof visual.errorBarShowNodeDot === "boolean") {
      setErrorBarShowNodeDot(visual.errorBarShowNodeDot);
    }
    if (typeof visual.errorBarThicknessPx === "number" && Number.isFinite(visual.errorBarThicknessPx)) {
      setErrorBarThicknessPx(visual.errorBarThicknessPx);
    }
    if (typeof visual.errorBarCapSizePx === "number" && Number.isFinite(visual.errorBarCapSizePx)) {
      setErrorBarCapSizePx(visual.errorBarCapSizePx);
    }
    if (visual.figureStyles && typeof visual.figureStyles === "object") {
      setFigureStyles((current) => {
        const next = { ...current };
        for (const labelClass of Object.keys(current) as Array<keyof FigureStyleSettings>) {
          const source = visual.figureStyles?.[labelClass];
          if (source && typeof source === "object") {
            const overrides = labelClass === "taxonomy"
              ? migrateLegacyTaxonomyBandThickness(source, taxonomyBandThicknessField(visual.viewMode === "spiral" ? "spiral" : "rectangular"))
              : source;
            next[labelClass] = { ...current[labelClass], ...overrides };
            if (labelClass === "taxonomy") {
              const sourceGap = source.taxonomyGap;
              const legacyExtraGapPx = source.taxonomyGapPx;
              next.taxonomy.taxonomyGap = typeof sourceGap === "number" && Number.isFinite(sourceGap)
                ? sourceGap
                : typeof legacyExtraGapPx === "number" && Number.isFinite(legacyExtraGapPx)
                  ? legacyExtraGapPx + 1
                  : current.taxonomy.taxonomyGap;
              next.taxonomy.taxonomyGapPx = 0;
            }
          }
        }
        return next;
      });
    }
    if (typeof visual.taxonomyEnabled === "boolean") {
      setTaxonomyEnabled(visual.taxonomyEnabled);
    }
    if (visual.taxonomyOverlayStyle === "strands" || visual.taxonomyOverlayStyle === "ribbons") {
      setTaxonomyOverlayStyle(visual.taxonomyOverlayStyle);
    }
    if (typeof visual.taxonomyBranchColoringEnabled === "boolean") {
      setTaxonomyBranchColoringEnabled(visual.taxonomyBranchColoringEnabled);
    }
    if (typeof visual.useAutomaticTaxonomyRankVisibility === "boolean") {
      setUseAutomaticTaxonomyRankVisibility(visual.useAutomaticTaxonomyRankVisibility);
    }
    const rankVisibility = cleanTaxonomyRankVisibility(visual.taxonomyRankVisibility);
    if (rankVisibility) {
      setTaxonomyRankVisibility(rankVisibility);
    }
    const rankDisplayModes = deriveTaxonomyRankDisplayModes(
      cleanTaxonomyRankDisplayModes(visual.taxonomyRankDisplayModes),
      rankVisibility,
      visual.taxonomyLabelOnlyStrandRank === "none" || (typeof visual.taxonomyLabelOnlyStrandRank === "string" && (TAXONOMY_RANKS as readonly string[]).includes(visual.taxonomyLabelOnlyStrandRank))
        ? visual.taxonomyLabelOnlyStrandRank as TaxonomyRank | "none"
        : "none",
    );
    if (Object.keys(rankDisplayModes).length > 0) {
      setTaxonomyRankDisplayModes(rankDisplayModes);
      setTaxonomyRankVisibility(taxonomyRankVisibilityFromDisplayModes(rankDisplayModes));
    }
    if (visual.taxonomyCollapseRank === "species" || (typeof visual.taxonomyCollapseRank === "string" && (TAXONOMY_RANKS as readonly string[]).includes(visual.taxonomyCollapseRank))) {
      setTaxonomyCollapseRank(visual.taxonomyCollapseRank as TaxonomyCollapseRank);
    }
    if (typeof visual.taxonomyColorJitter === "number" && Number.isFinite(visual.taxonomyColorJitter)) {
      setTaxonomyColorJitter(visual.taxonomyColorJitter);
    }
    if (visual.taxonomyColorPalette && (TAXONOMY_COLOR_PALETTE_KEYS as readonly string[]).includes(visual.taxonomyColorPalette)) {
      setTaxonomyColorPalette(visual.taxonomyColorPalette);
    }
    if (typeof visual.taxonomyCustomPaletteInput === "string") {
      setTaxonomyCustomPaletteInput(visual.taxonomyCustomPaletteInput);
    }
    if (visual.taxonomyColorRootRank === "auto" || (typeof visual.taxonomyColorRootRank === "string" && (TAXONOMY_RANKS as readonly string[]).includes(visual.taxonomyColorRootRank))) {
      setTaxonomyColorRootRank(visual.taxonomyColorRootRank as TaxonomyRank | "auto");
    }
    if (typeof visual.taxonomyColorJitterRank === "string" && (TAXONOMY_RANKS as readonly string[]).includes(visual.taxonomyColorJitterRank)) {
      setTaxonomyColorJitterRank(visual.taxonomyColorJitterRank as TaxonomyRank);
    }
    if (typeof visual.phylopicEnabled === "boolean") {
      setPhyloPicEnabled(visual.phylopicEnabled);
    }
    const phylopicRankSelection = cleanTaxonomyRankVisibility(visual.phylopicRankSelection);
    if (phylopicRankSelection) {
      setPhyloPicRankSelection(phylopicRankSelection);
    }
    if (visual.phylopicPlacement === "after-label" || visual.phylopicPlacement === "outside-ribbon") {
      setPhyloPicPlacement(visual.phylopicPlacement);
    }
    if (typeof visual.phylopicSizeScale === "number" && Number.isFinite(visual.phylopicSizeScale)) {
      setPhyloPicSizeScale(visual.phylopicSizeScale);
    }
    if (typeof visual.phylopicOffsetXPx === "number" && Number.isFinite(visual.phylopicOffsetXPx)) {
      setPhyloPicOffsetXPx(visual.phylopicOffsetXPx);
    }
    if (typeof visual.phylopicOffsetYPx === "number" && Number.isFinite(visual.phylopicOffsetYPx)) {
      setPhyloPicOffsetYPx(visual.phylopicOffsetYPx);
    }
    if (typeof visual.metadataFirstRowIsHeader === "boolean") {
      setMetadataFirstRowIsHeader(visual.metadataFirstRowIsHeader);
    }
    if (typeof visual.metadataEnabled === "boolean") {
      setMetadataEnabled(visual.metadataEnabled);
    }
    if (typeof visual.metadataLegendEnabled === "boolean") setMetadataLegendEnabled(visual.metadataLegendEnabled);
    if (typeof visual.metadataLegendPosition === "string") setMetadataLegendPosition(normalizeMetadataLegendPosition(visual.metadataLegendPosition));
    if (visual.metadataLegendPlacement !== undefined) setMetadataLegendPlacement(normalizeMetadataLegendPlacement(visual.metadataLegendPlacement));
    if (visual.metadataLegendComponents) setMetadataLegendComponents(normalizeMetadataLegendComponents(visual.metadataLegendComponents));
    if (typeof visual.metadataKeyColumn === "string") {
      setMetadataKeyColumn(visual.metadataKeyColumn);
    }
    if (typeof visual.tipLabelMetadataColumn === "string") setTipLabelMetadataColumn(visual.tipLabelMetadataColumn);
    if (typeof visual.metadataCollapseColumn === "string") setMetadataCollapseColumn(visual.metadataCollapseColumn);
    if (typeof visual.metadataTaxIdColumn === "string") setMetadataTaxIdColumn(visual.metadataTaxIdColumn);
    if (visual.metadataRankColumns) setMetadataRankColumns(visual.metadataRankColumns);
    if (typeof visual.metadataValueColumn === "string") {
      setMetadataValueColumn(visual.metadataValueColumn);
    }
    if (visual.metadataColorMode === "categorical" || visual.metadataColorMode === "continuous" || visual.metadataColorMode === "date") {
      setMetadataColorMode(visual.metadataColorMode);
    }
    if (visual.metadataApplyScope === "branch" || visual.metadataApplyScope === "subtree") {
      setMetadataApplyScope(visual.metadataApplyScope);
    }
    if (typeof visual.metadataReverseScale === "boolean") {
      setMetadataReverseScale(visual.metadataReverseScale);
    }
    if (
      visual.metadataContinuousPalette === "blueOrange"
      || visual.metadataContinuousPalette === "viridis"
      || visual.metadataContinuousPalette === "redBlue"
      || visual.metadataContinuousPalette === "tealRose"
    ) {
      setMetadataContinuousPalette(visual.metadataContinuousPalette);
    }
    if (
      visual.metadataContinuousTransform === "linear"
      || visual.metadataContinuousTransform === "sqrt"
      || visual.metadataContinuousTransform === "log"
    ) {
      setMetadataContinuousTransform(visual.metadataContinuousTransform);
    }
    if (typeof visual.metadataContinuousMinInput === "string") {
      setMetadataContinuousMinInput(visual.metadataContinuousMinInput);
    }
    if (typeof visual.metadataContinuousMaxInput === "string") {
      setMetadataContinuousMaxInput(visual.metadataContinuousMaxInput);
    }
    if (typeof visual.metadataLabelsEnabled === "boolean") {
      setMetadataLabelsEnabled(visual.metadataLabelsEnabled);
    }
    if (typeof visual.metadataLabelColumn === "string") {
      setMetadataLabelColumn(visual.metadataLabelColumn);
    }
    if (typeof visual.metadataMarkersEnabled === "boolean") {
      setMetadataMarkersEnabled(visual.metadataMarkersEnabled);
    }
    if (typeof visual.metadataMarkerColumn === "string") {
      setMetadataMarkerColumn(visual.metadataMarkerColumn);
    }
    if (typeof visual.metadataPiesEnabled === "boolean") {
      setMetadataPiesEnabled(visual.metadataPiesEnabled);
    }
    if (typeof visual.metadataPieStartColumn === "string") {
      setMetadataPieStartColumn(visual.metadataPieStartColumn);
    }
    if (typeof visual.metadataPieEndColumn === "string") {
      setMetadataPieEndColumn(visual.metadataPieEndColumn);
    }
    if (visual.metadataPiePalette === "categorical" || visual.metadataPiePalette === "viridis" || visual.metadataPiePalette === "warm") {
      setMetadataPiePalette(visual.metadataPiePalette);
    }
    const pieColorOverrides = cleanColorRecord(visual.metadataPieColorOverrides);
    if (pieColorOverrides) {
      setMetadataPieColorOverrides(pieColorOverrides);
    }
    if (typeof visual.metadataPieSizePx === "number" && Number.isFinite(visual.metadataPieSizePx)) {
      setMetadataPieSizePx(clampMetadataGlyphSizePercent(visual.metadataPieSizePx));
    }
    if (typeof visual.metadataTipTableEnabled === "boolean") {
      setMetadataTipTableEnabled(visual.metadataTipTableEnabled);
    }
    if (visual.metadataTipTableMode === "bars" || visual.metadataTipTableMode === "heatmap" || visual.metadataTipTableMode === "categorical") {
      setMetadataTipTableMode(visual.metadataTipTableMode);
    }
    if (
      visual.metadataTipTableCellStyle === "filled"
      || visual.metadataTipTableCellStyle === "circle"
      || visual.metadataTipTableCellStyle === "square"
      || visual.metadataTipTableCellStyle === "check"
      || visual.metadataTipTableCellStyle === "check-cross"
      || visual.metadataTipTableCellStyle === "text"
    ) {
      const checks = visual.metadataTipTableCellStyle === "check" || visual.metadataTipTableCellStyle === "check-cross";
      setMetadataTipTableCellStyle(checks ? "filled" : visual.metadataTipTableCellStyle);
      if (checks && visual.metadataTipTableBinaryStyle === undefined) setMetadataTipTableBinaryStyle(visual.metadataTipTableCellStyle);
    }
    if (Array.isArray(visual.metadataTipTableColumns)) {
      // Column labels are display-only; metadata joins always use source headers.
      setMetadataTipTableColumns(visual.metadataTipTableColumns.filter((column) => (
        column && typeof column.column === "string"
      )).map((column) => ({
        column: column.column,
        label: typeof column.label === "string" ? column.label : column.column,
        ...(column.valueType === "date" ? { valueType: "date" as const } : column.valueType === "number" ? { valueType: "number" as const } : {}),
      })));
    }
    if (visual.metadataTipTableBinaryStyle !== undefined) setMetadataTipTableBinaryStyle(normalizeMetadataTipTableCellStyle(visual.metadataTipTableBinaryStyle, "filled"));
    if (visual.metadataTipTableTextStyle !== undefined) setMetadataTipTableTextStyle(normalizeMetadataTipTableCellStyle(visual.metadataTipTableTextStyle, "text"));
    if (visual.metadataTipTablePalette && METADATA_CONTINUOUS_PALETTES[visual.metadataTipTablePalette]) {
      setMetadataTipTablePalette(visual.metadataTipTablePalette);
    }
    if (typeof visual.metadataTipTableBarWidthPx === "number" && Number.isFinite(visual.metadataTipTableBarWidthPx)) {
      setMetadataTipTableBarWidthPx(Math.max(80, Math.min(480, visual.metadataTipTableBarWidthPx)));
    }
    if (typeof visual.metadataTipTableCellWidthPx === "number" && Number.isFinite(visual.metadataTipTableCellWidthPx)) {
      setMetadataTipTableCellWidthPx(Math.max(12, Math.min(240, visual.metadataTipTableCellWidthPx)));
    }
    if (visual.metadataTipTablePlacement === "inside" || visual.metadataTipTablePlacement === "outside") setMetadataTipTablePlacement(visual.metadataTipTablePlacement);
    if (typeof visual.metadataTipTableHeaderFontSizePx === "number" && Number.isFinite(visual.metadataTipTableHeaderFontSizePx)) setMetadataTipTableHeaderFontSizePx(Math.max(8, Math.min(32, visual.metadataTipTableHeaderFontSizePx)));
    const categoryColorOverrides = cleanColorRecord(visual.metadataCategoryColorOverrides);
    if (categoryColorOverrides) {
      setMetadataCategoryColorOverrides(categoryColorOverrides);
    }
    const markerStyleOverrides = cleanMarkerStyleOverrides(visual.metadataMarkerStyleOverrides);
    if (markerStyleOverrides) {
      setMetadataMarkerStyleOverrides(markerStyleOverrides);
    }
    if (typeof visual.metadataMarkerSizePx === "number" && Number.isFinite(visual.metadataMarkerSizePx)) {
      setMetadataMarkerSizePx(clampMetadataGlyphSizePercent(visual.metadataMarkerSizePx));
    }
    if (typeof visual.metadataLabelMaxCount === "number" && Number.isFinite(visual.metadataLabelMaxCount)) {
      setMetadataLabelMaxCount(visual.metadataLabelMaxCount);
    }
    if (typeof visual.metadataLabelMinSpacingPx === "number" && Number.isFinite(visual.metadataLabelMinSpacingPx)) {
      setMetadataLabelMinSpacingPx(visual.metadataLabelMinSpacingPx);
    }
    if (typeof visual.metadataLabelOffsetXPx === "number" && Number.isFinite(visual.metadataLabelOffsetXPx)) {
      setMetadataLabelOffsetXPx(visual.metadataLabelOffsetXPx);
    }
    if (typeof visual.metadataLabelOffsetYPx === "number" && Number.isFinite(visual.metadataLabelOffsetYPx)) {
      setMetadataLabelOffsetYPx(visual.metadataLabelOffsetYPx);
    }
  }, [setShowGenusLabels]);

  const addCladeRibbon = useCallback((node: number): void => {
    if (!tree || !Number.isInteger(node) || node < 0 || node >= tree.nodeCount || tree.buffers.firstChild[node] < 0) return;
    if (customCladeRibbons.length >= 200) {
      setMetadataError("A tree can have up to 200 clade ribbons.");
      return;
    }
    const id = crypto.randomUUID();
    setCustomCladeRibbons(current => [...current, {
      id, node, label: tree.names[node]?.trim() || `Clade ${current.length + 1}`,
      color: ["#2b8cbe", "#d95f0e", "#31a354", "#756bb1", "#de2d26"][current.length % 5],
      placement: "outside", enabled: true,
      widthPx: customCladeRibbons[0]?.widthPx ?? 22,
      labelSizePx: customCladeRibbons[0]?.labelSizePx ?? 12,
    }]);
  }, [tree, customCladeRibbons]);

  const rerootCurrentTree = useCallback((node: number, mode: RerootMode): void => {
    if (!tree) {
      return;
    }
    const rerootedPayload = rerootTreePayload(tree, node, mode);
    if (!rerootedPayload) {
      return;
    }
    const nextTree = buildTreeModel(rerootedPayload);
    setCustomCladeRibbons(current => remapCladeRibbonsForTree(tree, nextTree, current));
    const nextTaxonomyMap = taxonomyMap
      ? rebuildSharedSubtreeTaxonomyMap(nextTree, {
        version: taxonomyMap.version,
        mappingOrigin: taxonomyMap.mappingOrigin,
        metadataRankColumns: taxonomyMap.metadataRankColumns,
        source: taxonomyMap.source,
        identifierMode: taxonomyMap.identifierMode,
        sourceVersion: taxonomyMap.sourceVersion,
        sourceDoi: taxonomyMap.sourceDoi,
        mappedCount: taxonomyMap.tipRanks.length,
        totalTips: taxonomyMap.totalTips,
        activeRanks: [...taxonomyMap.activeRanks],
        tipEntries: taxonomyMap.tipRanks.map((tip) => ({
          name: tree.names[tip.node] ?? "",
          ranks: tip.ranks,
          taxIds: tip.taxIds,
          collapseFallbacks: tip.collapseFallbacks,
        })),
      })
      : null;
    pendingTreeReplacementTaxonomyRef.current = nextTaxonomyMap;
    pendingTreeReplacementTaxonomyEnabledRef.current = taxonomyEnabled && Boolean(nextTaxonomyMap);
    const nextSignature = `${treeSignature ?? "tree"}:reroot:${mode}:${node}:${Date.now()}`;
    currentTreeRef.current = nextTree;
    currentTreeSignatureRef.current = nextSignature;
    // Rerooting changes root-to-tip distances; the previous calendar origin is no longer valid.
    setFigureStyles(current => ({
      ...current,
      scale: { ...current.scale, calendarAxis: false, calendarRootYear: undefined },
    }));
    setTree(nextTree);
    setTreeSignature(nextSignature);
    setLoadedTreeLabel((current) => (current.includes("(rerooted)") ? current : `${current} (rerooted)`));
    setLoadState({
      loading: false,
      message: `Tree rerooted on the ${mode}.`,
      error: null,
    });
  }, [taxonomyEnabled, taxonomyMap, tree, treeSignature]);

  useEffect(() => {
    if (taxonomyEnabled && showGenusLabels) {
      setShowGenusLabels(false);
    }
  }, [setShowGenusLabels, showGenusLabels, taxonomyEnabled]);

  useEffect(() => {
    if (!tree || taxonomyEnabled || pendingAutoGenusLabelsTreeRef.current !== tree) return;
    let secondFrame = 0;
    let cancelEvaluation: (() => void) | undefined;
    let scan: ReturnType<typeof scanForDominantTipGroupPrefix> | undefined;
    const evaluate = () => {
      if (currentTreeRef.current !== tree || pendingAutoGenusLabelsTreeRef.current !== tree) return;
      if (!scan && !hasTipNamesSuitableForAutomaticGrouping(tree)) {
        pendingAutoGenusLabelsTreeRef.current = null;
        return;
      }
      scan ??= scanForDominantTipGroupPrefix(tree);
      const hasDominantPrefix = scan();
      if (hasDominantPrefix === undefined) {
        scheduleEvaluation();
        return;
      }
      pendingAutoGenusLabelsTreeRef.current = null;
      setGenusLabelsVisible(!hasDominantPrefix);
    };
    const scheduleEvaluation = () => {
      if (typeof window.requestIdleCallback === "function") {
        const request = window.requestIdleCallback(evaluate);
        cancelEvaluation = () => window.cancelIdleCallback(request);
      } else {
        const request = window.setTimeout(evaluate, 0);
        cancelEvaluation = () => window.clearTimeout(request);
      }
    };
    // Paint the new tree with grouping off before doing any automatic label work.
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(scheduleEvaluation);
    });
    return () => {
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
      cancelEvaluation?.();
    };
  }, [taxonomyEnabled, tree, visualResetRequest]);

  useEffect(() => {
    if (typeof document === "undefined" || activeLabelStylePopover === null) {
      return;
    }
    const handlePointerDown = (event: PointerEvent): void => {
      const target = event.target as HTMLElement | null;
      if (target?.closest(".label-style-popover-anchor")) {
        return;
      }
      if (!target?.closest(".control-panel")) {
        return;
      }
      setActiveLabelStylePopover(null);
    };
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setActiveLabelStylePopover(null);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeLabelStylePopover]);

  const searchResults = useMemo(() => {
    const query = normalizeSearchQuery(searchQuery);
    const queryKey = canonicalSearchKey(searchQuery);
    if (!viewTree || !searchQuery.trim()) {
      return [] as SearchResult[];
    }
    const exactTaxonomyResults: SearchResult[] = [];
    const partialTaxonomyResults: Array<SearchResult & { rankOrder: number; orderIndex: number }> = [];
    const pushTaxonomyResult = (
      rank: TaxonomyRank,
      label: string,
      key: string,
      tipNodes: number[],
      orderIndex: number,
      focusTipNodes: number[] = tipNodes,
    ): void => {
      if (!matchesSearchQuery(label, query) || tipNodes.length === 0) {
        return;
      }
      const focusNodes = focusTipNodes.length > 0 ? focusTipNodes : tipNodes;
      const result = {
        kind: "taxonomy",
        node: focusNodes.reduce((ancestor, node) => lowestCommonAncestor(viewTree, ancestor, node)),
        displayName: label,
        rank,
        key,
        tipNodes,
      } satisfies SearchResult;
      if (canonicalSearchKey(label) === queryKey) {
        exactTaxonomyResults.push(result);
        return;
      }
      partialTaxonomyResults.push({
        ...result,
        rankOrder: taxonomySearchRankPriority(rank),
        orderIndex,
      });
    };

    if (taxonomyEnabled && viewTaxonomyMap) {
      const orderedLeaves = computeOrderedLeaves(viewTree, order);
      const searchTaxonomyRanks = TAXONOMY_RANKS.filter((rank) => (
        isDefaultTaxonomyRank(rank) || taxonomyRankDisplayModes[rank] !== undefined
      ));
      const taxonomyBlocks = buildTaxonomyBlocksForOrderedLeaves(
        orderedLeaves,
        viewTaxonomyMap,
        null,
        undefined,
        searchTaxonomyRanks,
      );
      const taxonomyTipByNode = new Map(viewTaxonomyMap.tipRanks.map((tip) => [tip.node, tip] as const));
      for (let rankIndex = 0; rankIndex < searchTaxonomyRanks.length; rankIndex += 1) {
        const rank = searchTaxonomyRanks[rankIndex];
        const blocks = [...(taxonomyBlocks[rank] ?? [])].sort((left, right) => (
          (left.labelStartIndex ?? left.startIndex ?? 0) - (right.labelStartIndex ?? right.startIndex ?? 0)
        ));
        const blocksByEntity = new Map<string, typeof blocks>();
        for (const block of blocks) {
          const entityKey = block.entityKey ?? taxonomyEntityKey(block.label, block.taxId ?? null);
          const entityBlocks = blocksByEntity.get(entityKey) ?? [];
          entityBlocks.push(block);
          blocksByEntity.set(entityKey, entityBlocks);
        }
        for (const [entityKey, entityBlocks] of blocksByEntity) {
          const firstBlock = entityBlocks[0];
          const blockTipNodes: number[] = [];
          let dominantSegmentTipNodes: number[] = [];
          let dominantBlock = firstBlock;
          const seenTipNodes = new Set<number>();
          for (const block of entityBlocks) {
            const blockSegments = block.segments ?? [{
              startIndex: block.startIndex ?? 0,
              endIndex: block.endIndex ?? 0,
            }];
            for (const segment of blockSegments) {
              const segmentTipNodes: number[] = [];
              const end = segment.endIndex >= segment.startIndex
                ? segment.endIndex
                : segment.endIndex + orderedLeaves.length;
              for (let leafIndex = segment.startIndex; leafIndex < end; leafIndex += 1) {
                const node = orderedLeaves[leafIndex % orderedLeaves.length];
                const tip = taxonomyTipByNode.get(node);
                const tipEntityKey = taxonomyEntityKey(tip?.ranks[rank] ?? "", tip?.taxIds?.[rank] ?? null);
                if (tipEntityKey !== entityKey) {
                  continue;
                }
                if (!seenTipNodes.has(node)) {
                  seenTipNodes.add(node);
                  blockTipNodes.push(node);
                  segmentTipNodes.push(node);
                }
              }
              if (segmentTipNodes.length > dominantSegmentTipNodes.length) {
                dominantSegmentTipNodes = segmentTipNodes;
                dominantBlock = block;
              }
            }
          }
          if (blockTipNodes.length <= 1) {
            continue;
          }
          const labelStartIndex = firstBlock.labelStartIndex ?? firstBlock.startIndex ?? firstBlock.segments?.[0]?.startIndex ?? 0;
          pushTaxonomyResult(
            rank,
            firstBlock.label,
            `${rank}:${entityKey}:${dominantBlock.centerNode}`,
            blockTipNodes,
            labelStartIndex,
            dominantSegmentTipNodes,
          );
        }
      }
    } else {
      const exactGenusResults: SearchResult[] = [];
      const partialGenusResults: Array<SearchResult & { rankOrder: number; orderIndex: number }> = [];
      const orderedLeaves = computeOrderedLeaves(viewTree, order);
      const orderedLeafIndex = new Map(orderedLeaves.map((node, index) => [node, index] as const));
      const genusBlocks = computeGenusBlocks(viewTree, orderedLeaves, "linear");
      for (let index = 0; index < genusBlocks.length; index += 1) {
        const block = genusBlocks[index];
        if (!matchesSearchQuery(block.label, query)) {
          continue;
        }
        const result = {
          kind: "genus",
          node: block.centerNode,
          displayName: block.label,
          tipNodes: orderedLeaves.slice(
            orderedLeafIndex.get(block.firstNode) ?? 0,
            (orderedLeafIndex.get(block.lastNode) ?? 0) + 1,
          ),
        } satisfies SearchResult;
        if (canonicalSearchKey(block.label) === queryKey) {
          exactGenusResults.push(result);
        } else {
          partialGenusResults.push({
            ...result,
            rankOrder: taxonomySearchRankPriority("genus"),
            orderIndex: index,
          });
        }
      }
      exactTaxonomyResults.push(...exactGenusResults);
      partialTaxonomyResults.push(...partialGenusResults);
    }

    const exactLeafMatches: number[] = [];
    const exactInternalMatches: number[] = [];
    const partialNodeMatches: number[] = [];
    for (let node = 0; node < viewTree.nodeCount; node += 1) {
      const rawName = (viewTree.names[node] || "").trim();
      if (!rawName) {
        continue;
      }
      const isInternal = viewTree.buffers.firstChild[node] >= 0;
      if (isInternal && isNumericInternalLabel(rawName)) {
        continue;
      }
      if (matchesSearchQuery(rawName, query)) {
        const isExact = canonicalSearchKey(rawName) === queryKey;
        if (isExact && !isInternal) {
          exactLeafMatches.push(node);
        } else if (isExact) {
          exactInternalMatches.push(node);
        } else {
          partialNodeMatches.push(node);
        }
      }
    }
    const sortNodes = (nodes: number[]): void => {
      nodes.sort((left, right) => (
        viewTree.layouts[order].center[left] - viewTree.layouts[order].center[right]
        || viewTree.buffers.depth[left] - viewTree.buffers.depth[right]
        || left - right
      ));
    };
    sortNodes(exactLeafMatches);
    sortNodes(exactInternalMatches);
    sortNodes(partialNodeMatches);
    exactTaxonomyResults.sort((left, right) => (
      taxonomySearchRankPriority(left.rank ?? "genus") - taxonomySearchRankPriority(right.rank ?? "genus")
      || left.displayName.localeCompare(right.displayName)
      || left.node - right.node
    ));
    partialTaxonomyResults.sort((left, right) => (
      left.rankOrder - right.rankOrder
      || left.orderIndex - right.orderIndex
      || left.displayName.localeCompare(right.displayName)
      || left.node - right.node
    ));
    const nodeResults = [...exactLeafMatches, ...exactInternalMatches, ...partialNodeMatches];
    const results = [
      ...exactTaxonomyResults,
      ...partialTaxonomyResults.map(({ rankOrder: _rankOrder, orderIndex: _orderIndex, ...result }) => result),
    ];
    for (let index = 0; index < nodeResults.length; index += 1) {
      const node = nodeResults[index];
      results.push({
        kind: "node",
        node,
        displayName: normalizeSearchTarget(viewTree.names[node] || "").replaceAll("_", " ") || `node-${node}`,
      });
    }
    return results;
  }, [order, searchQuery, taxonomyEnabled, taxonomyRankDisplayModes, viewTaxonomyMap, viewTree]);

  const searchMatches = useMemo(
    () => searchResults.filter((result) => result.kind === "node").map((result) => result.node),
    [searchResults],
  );

  const activeSearchResult = searchResults.length > 0
    ? searchResults[Math.min(activeSearchIndex, searchResults.length - 1)]
    : null;
  const activeSearchNode = activeSearchResult?.kind === "node" ? activeSearchResult.node : null;
  const activeSearchGenusCenterNode = activeSearchResult?.kind === "genus" ? activeSearchResult.node : null;
  const activeSearchTaxonomyNode = activeSearchResult?.kind === "taxonomy" ? activeSearchResult.node : null;
  const activeSearchTaxonomyKey = activeSearchResult?.kind === "taxonomy" ? (activeSearchResult.key ?? null) : null;
  const visibleSearchResults = useMemo(
    () => searchZoomLocked && activeSearchResult ? [activeSearchResult] : searchResults,
    [activeSearchResult, searchResults, searchZoomLocked],
  );
  const visibleSearchMatches = useMemo(
    () => searchZoomLocked
      ? activeSearchNode !== null ? [activeSearchNode] : []
      : searchMatches,
    [activeSearchNode, searchMatches, searchZoomLocked],
  );
  const visibleSearchQuery = searchZoomLocked ? "" : searchQuery;
  const releaseSearchZoom = useCallback(() => {
    setSearchZoomLocked(false);
  }, []);
  const toggleSearchZoom = useCallback(() => {
    if (!activeSearchResult) {
      return;
    }
    if (searchZoomLocked) {
      setSearchZoomLocked(false);
      return;
    }
    setSearchZoomLocked(true);
    setFocusNodeRequest((value) => value + 1);
  }, [activeSearchResult, searchZoomLocked]);
  const scaleTickInterval = useMemo(() => {
    const trimmed = scaleTickIntervalInput.trim();
    if (!trimmed) {
      return null;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [scaleTickIntervalInput]);
  const effectiveCircularCenterScaleAngleDegrees = useMemo(
    () => (useAutoCircularCenterScaleAngle ? (order === "asc" ? 5 : -5) : circularCenterScaleAngleDegrees),
    [circularCenterScaleAngleDegrees, order, useAutoCircularCenterScaleAngle],
  );
  const handleCircularCenterScaleAngleAutoChange = useCallback((enabled: boolean) => {
    if (!enabled) {
      setCircularCenterScaleAngleDegrees(effectiveCircularCenterScaleAngleDegrees);
    }
    setUseAutoCircularCenterScaleAngle(enabled);
  }, [effectiveCircularCenterScaleAngleDegrees]);
  const metadataColumns = metadataTable?.columns ?? [];
  const customTaxonomyRankColumns = useMemo(() => ({
    ...inferMetadataTaxonomyRankColumns(metadataTable?.columns ?? []), ...metadataRankColumns,
  }), [metadataTable, metadataRankColumns]);
  useEffect(() => {
    setCustomTaxonomySelected(taxonomyMap?.mappingOrigin === "metadata-ranks");
  }, [taxonomyMap]);
  const metadataDerivedView = useMemo(() => {
    if (!tree || !metadataTable || !metadataKeyColumn) return { labels: null, groups: [], error: "" };
    try {
      return {
        labels: tipLabelMetadataColumn && metadataTable.columns.includes(tipLabelMetadataColumn)
          ? buildMetadataTipDisplayLabels(tree, metadataTable.rows, metadataKeyColumn, tipLabelMetadataColumn) : null,
        groups: metadataCollapseColumn && metadataTable.columns.includes(metadataCollapseColumn)
          ? buildMetadataCollapseGroups(tree, metadataTable.rows, metadataKeyColumn, metadataCollapseColumn) : [],
        error: "",
      };
    } catch (error) {
      return { labels: null, groups: [], error: error instanceof Error ? error.message : String(error) };
    }
  }, [tree, metadataTable, metadataKeyColumn, tipLabelMetadataColumn, metadataCollapseColumn]);
  const taxonomyMappingCacheKey = useMemo(() => !treeSignature ? null : metadataDerivedView.labels && taxonomyIdentifierMode === "scientific-name"
    ? metadataDisplayNameCacheKey(treeSignature, metadataDerivedView.labels) : Promise.resolve(treeSignature),
  [treeSignature, metadataDerivedView.labels, taxonomyIdentifierMode]);
  useLayoutEffect(() => {
    taxonomyDisplayNameContextRef.current = { table: metadataTable, key: metadataKeyColumn, column: tipLabelMetadataColumn };
  }, [metadataTable, metadataKeyColumn, tipLabelMetadataColumn]);
  const metadataPieColumns = useMemo(() => {
    if (metadataColumns.length === 0 || !metadataPieStartColumn || !metadataPieEndColumn) {
      return [];
    }
    const startIndex = metadataColumns.indexOf(metadataPieStartColumn);
    const endIndex = metadataColumns.indexOf(metadataPieEndColumn);
    if (startIndex < 0 || endIndex < 0) {
      return [];
    }
    const left = Math.min(startIndex, endIndex);
    const right = Math.max(startIndex, endIndex);
    return metadataColumns.slice(left, right + 1).filter((column) => column !== metadataKeyColumn);
  }, [metadataColumns, metadataKeyColumn, metadataPieEndColumn, metadataPieStartColumn]);
  const metadataValueColumnSupportsContinuous = useMemo(
    () => (metadataTable && metadataValueColumn ? metadataColumnLooksContinuous(metadataTable.rows, metadataValueColumn) : false),
    [metadataTable, metadataValueColumn],
  );
  const metadataTipTableData = useMemo(() => {
    if (!metadataTipTableEnabled || !tree || !metadataTable || !metadataKeyColumn || metadataTipTableColumns.length === 0) {
      return null;
    }
    return buildMetadataTipTableData(tree, metadataTable.rows, metadataKeyColumn, metadataTipTableColumns);
  }, [metadataKeyColumn, metadataTable, metadataTipTableColumns, metadataTipTableEnabled, tree]);
  const metadataContinuousMin = useMemo(() => {
    const trimmed = metadataContinuousMinInput.trim();
    if (!trimmed) {
      return null;
    }
    const parsed = metadataColorMode === "date" ? parseMetadataDate(trimmed) : Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }, [metadataColorMode, metadataContinuousMinInput]);
  const metadataContinuousMax = useMemo(() => {
    const trimmed = metadataContinuousMaxInput.trim();
    if (!trimmed) {
      return null;
    }
    const parsed = metadataColorMode === "date" ? parseMetadataDate(trimmed) : Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }, [metadataColorMode, metadataContinuousMaxInput]);
  useEffect(() => {
    let cancelled = false;
    let timeoutId: number | null = null;
    const pendingCompletion = pendingMetadataOverlayCompletionRef.current;
    const settlePendingCompletion = (error?: Error): void => {
      if (!pendingCompletion || pendingMetadataOverlayCompletionRef.current !== pendingCompletion) {
        return;
      }
      pendingMetadataOverlayCompletionRef.current = null;
      if (error) {
        pendingCompletion.reject(error);
      } else {
        pendingCompletion.resolve();
      }
    };
    if (!metadataEnabled || !tree || !metadataTable || !metadataKeyColumn || !metadataValueColumn) {
      setMetadataOverlay(EMPTY_METADATA_OVERLAY);
      setMetadataOverlayProcessing(false);
      settlePendingCompletion();
      return () => {
        cancelled = true;
      };
    }
    const buildOverlay = (): void => {
      if (cancelled) {
        return;
      }
      try {
        const nextOverlay = buildMetadataColorOverlay(
          tree,
          metadataTable.rows,
          metadataKeyColumn,
          metadataValueColumn,
          {
            mode: metadataColorMode,
            scope: metadataApplyScope,
            reverseScale: metadataReverseScale,
            continuousPalette: metadataContinuousPalette,
            continuousTransform: metadataContinuousTransform,
            continuousMin: metadataContinuousMin,
            continuousMax: metadataContinuousMax,
            categoricalColorOverrides: metadataCategoryColorOverrides,
          },
        );
        if (!cancelled) {
          setMetadataOverlay(nextOverlay);
          setMetadataError(null);
          settlePendingCompletion();
        }
      } catch (error) {
        if (!cancelled) {
          const metadataBuildError = error instanceof Error ? error : new Error(String(error));
          setMetadataOverlay(EMPTY_METADATA_OVERLAY);
          setMetadataError(metadataBuildError.message);
          settlePendingCompletion(metadataBuildError);
        }
      } finally {
        if (!cancelled) {
          setMetadataOverlayProcessing(false);
        }
      }
    };
    const shouldDefer = metadataTable.rows.length >= DEFER_METADATA_OVERLAY_ROW_THRESHOLD
      || tree.nodeCount >= DEFER_METADATA_OVERLAY_NODE_THRESHOLD;
    if (shouldDefer) {
      setMetadataOverlay(EMPTY_METADATA_OVERLAY);
      setMetadataOverlayProcessing(true);
      timeoutId = window.setTimeout(buildOverlay, 0);
    } else {
      buildOverlay();
    }
    return () => {
      cancelled = true;
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [
    metadataApplyScope,
    metadataColorMode,
    metadataContinuousMax,
    metadataContinuousMin,
    metadataContinuousPalette,
    metadataContinuousTransform,
    metadataCategoryColorOverrides,
    metadataEnabled,
    metadataKeyColumn,
    metadataOverlayCompletionRequest,
    metadataReverseScale,
    metadataTable,
    metadataValueColumn,
    tree,
  ]);
  const waitForMetadataOverlayCompletion = useCallback(async (): Promise<void> => {
    const previous = pendingMetadataOverlayCompletionRef.current;
    if (previous) {
      previous.reject(new Error("Metadata overlay preparation was superseded by another launch request."));
    }
    const id = metadataOverlayCompletionCounterRef.current + 1;
    metadataOverlayCompletionCounterRef.current = id;
    await new Promise<void>((resolve, reject) => {
      pendingMetadataOverlayCompletionRef.current = { id, resolve, reject };
      setMetadataOverlayCompletionRequest(id);
    });
  }, []);
  const metadataUnmappedRows = useMemo<{
    total: number;
    rows: MetadataUnmappedRowPreview[];
  }>(() => {
    if (metadataOverlayProcessing || !tree || !metadataTable || !metadataKeyColumn) {
      return { total: 0, rows: [] };
    }
    return collectMetadataUnmappedRows(tree, metadataTable, metadataKeyColumn, METADATA_UNMAPPED_ROW_DISPLAY_LIMIT);
  }, [metadataKeyColumn, metadataOverlayProcessing, metadataTable, tree]);
  const exportUnmappedMetadataRows = useCallback((): void => {
    if (!tree || !metadataTable || !metadataKeyColumn || typeof window === "undefined") {
      return;
    }
    const { total, rows } = collectMetadataUnmappedRows(tree, metadataTable, metadataKeyColumn);
    if (total === 0) {
      return;
    }
    const header = ["row_number", ...metadataTable.columns];
    const lines = [
      header.map(metadataCsvCell).join(","),
      ...rows.map((row) => {
        const valuesByColumn = new Map(row.values.map(({ column, value }) => [column, value]));
        return [
          row.rowNumber,
          ...metadataTable.columns.map((column) => valuesByColumn.get(column) ?? ""),
        ].map(metadataCsvCell).join(",");
      }),
    ];
    const blob = new Blob([`${lines.join("\n")}\n`], { type: "text/csv;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    const baseLabel = sanitizeExportBaseLabel(metadataFileName || loadedTreeLabel || "metadata");
    link.href = url;
    link.download = `${baseLabel}-unmapped-rows.csv`;
    window.document.body.appendChild(link);
    link.click();
    window.document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }, [loadedTreeLabel, metadataFileName, metadataKeyColumn, metadataTable, tree]);
  const metadataLabelOverlay = useMemo<MetadataLabelOverlayResult>(() => {
    if (!metadataLabelsEnabled || !tree || !metadataTable || !metadataKeyColumn || !metadataLabelColumn) {
      return EMPTY_METADATA_LABEL_OVERLAY;
    }
    return buildMetadataLabelOverlay(
      tree,
      metadataTable.rows,
      metadataKeyColumn,
      metadataLabelColumn,
      metadataApplyScope,
    );
  }, [metadataApplyScope, metadataKeyColumn, metadataLabelColumn, metadataLabelsEnabled, metadataTable, tree]);
  const metadataMarkerOverlay = useMemo<MetadataMarkerOverlayResult>(() => {
    if (!metadataMarkersEnabled || !tree || !metadataTable || !metadataKeyColumn || !metadataMarkerColumn) {
      return EMPTY_METADATA_MARKER_OVERLAY;
    }
    return buildMetadataMarkerOverlay(
      tree,
      metadataTable.rows,
      metadataKeyColumn,
      metadataMarkerColumn,
      {
        categoryStyleOverrides: metadataMarkerStyleOverrides,
      },
    );
  }, [metadataKeyColumn, metadataMarkerColumn, metadataMarkerStyleOverrides, metadataMarkersEnabled, metadataTable, tree]);
  const metadataPieOverlay = useMemo<MetadataPieOverlayResult>(() => {
    if (!metadataPiesEnabled || !tree || !metadataTable || !metadataKeyColumn || metadataPieColumns.length === 0) {
      return EMPTY_METADATA_PIE_OVERLAY;
    }
    return buildMetadataPieOverlay(
      tree,
      metadataTable.rows,
      metadataKeyColumn,
      {
        columns: metadataPieColumns,
        palette: metadataPiePalette,
        colorOverrides: metadataPieColorOverrides,
      },
    );
  }, [metadataKeyColumn, metadataPieColorOverrides, metadataPieColumns, metadataPiePalette, metadataPiesEnabled, metadataTable, tree]);
  const metadataOverlaysSuppressed = taxonomyCollapseIsSynthetic;
  const metadataLegendSections = useMemo<MetadataLegendSection[]>(() => {
    if (!metadataLegendEnabled || metadataOverlaysSuppressed) return [];
    const sections: MetadataLegendSection[] = [];
    if (metadataLegendComponents.branchColors && metadataEnabled && metadataOverlay.hasAny) {
      sections.push({ kind: "branchColors", title: `Branch colors: ${metadataValueColumn}`, entries: metadataOverlay.categoryLegend,
        continuous: metadataOverlay.continuousLegend ?? undefined });
    }
    if (metadataLegendComponents.markers && metadataMarkersEnabled && metadataMarkerOverlay.hasAny) {
      sections.push({ kind: "markers", title: `Markers: ${metadataMarkerColumn}`, entries: metadataMarkerOverlay.legend });
    }
    if (metadataLegendComponents.pies && metadataPiesEnabled && metadataPieOverlay.hasAny) {
      sections.push({ kind: "pies", title: "Pie charts", entries: metadataPieOverlay.legend });
    }
    if (metadataLegendComponents.tipTables !== false && metadataTipTableEnabled && viewMode !== "spiral") {
      sections.push(...buildMetadataTipTableLegend(metadataTipTableData, metadataTipTableMode, metadataTipTablePalette, metadataTipTableCellStyle, metadataTipTableBinaryStyle, metadataTipTableTextStyle));
    }
    return sections;
  }, [metadataLegendEnabled, metadataLegendComponents, metadataOverlaysSuppressed, metadataEnabled, metadataOverlay, metadataValueColumn, metadataMarkersEnabled, metadataMarkerOverlay, metadataMarkerColumn, metadataPiesEnabled, metadataPieOverlay, metadataTipTableEnabled, metadataTipTableData, metadataTipTableMode, metadataTipTablePalette, metadataTipTableCellStyle, metadataTipTableBinaryStyle, metadataTipTableTextStyle, viewMode]);
  const mappedTaxonomyRanks = useMemo<TaxonomyRank[]>(
    () => [...(viewTaxonomyMap?.activeRanks ?? [])].sort(
      (left, right) => TAXONOMY_RANKS.indexOf(left) - TAXONOMY_RANKS.indexOf(right),
    ),
    [viewTaxonomyMap],
  );
  const optionalMappedTaxonomyRanks = useMemo<TaxonomyRank[]>(
    () => [...OPTIONAL_TAXONOMY_RANKS],
    [],
  );
  const selectedAdditionalTaxonomyRanks = useMemo<TaxonomyRank[]>(
    () => optionalMappedTaxonomyRanks.filter((rank) => taxonomyRankDisplayModes[rank] !== undefined),
    [optionalMappedTaxonomyRanks, taxonomyRankDisplayModes],
  );
  const availableTaxonomyRanks = useMemo<TaxonomyRank[]>(
    () => TAXONOMY_RANKS.filter((rank) => (
      (isDefaultTaxonomyRank(rank) && mappedTaxonomyRanks.includes(rank))
      || taxonomyRankDisplayModes[rank] !== undefined
    )),
    [mappedTaxonomyRanks, taxonomyRankDisplayModes],
  );
  const phylopicSelectableRanks = useMemo<TaxonomyRank[]>(
    () => availableTaxonomyRanks.filter((rank) => {
      if (useAutomaticTaxonomyRankVisibility) {
        return true;
      }
      return (taxonomyRankDisplayModes[rank] ?? (taxonomyRankVisibility[rank] === false ? "hidden" : "ribbon")) !== "hidden";
    }),
    [availableTaxonomyRanks, taxonomyRankDisplayModes, taxonomyRankVisibility, useAutomaticTaxonomyRankVisibility],
  );
  const phylopicViewportRankSet = useMemo(() => new Set(phylopicViewportRanks), [phylopicViewportRanks]);
  const canExportAdditionalTaxonomyLabels = taxonomyEnabled && Boolean(viewTaxonomyMap)
    && taxonomyOverlayStyle === "ribbons" && availableTaxonomyRanks.some(rank => (
      useAutomaticTaxonomyRankVisibility && isAutomaticTaxonomyRank(rank) ? true
        : (taxonomyRankDisplayModes[rank] ?? (useAutomaticTaxonomyRankVisibility || taxonomyRankVisibility[rank] === false ? "hidden" : "ribbon")) === "ribbon"
    ));
  const canExportAdditionalLabels = canExportAdditionalTaxonomyLabels || customCladeRibbons.some(ribbon => ribbon.enabled)
    || (showScaleBars && !cladogramActive && (figureStyles.scale.showScaleBarLabels !== false
      || (showTimeStripes && (figureStyles.scale.showTimeGuideLabels === true
        || (timeStripeStyle === "geologic-periods" && figureStyles.scale.showGeologicPeriodLabels !== false)))));
  const phylopicHasViewportRankInfo = phylopicViewportRanks.length > 0;
  const phylopicHasSelectedVisibleRank = phylopicSelectableRanks.some((rank) => (
    phylopicRankSelection[rank] && (!phylopicHasViewportRankInfo || phylopicViewportRankSet.has(rank))
  ));
  const phylopicCaption = useMemo(
    () => buildPhyloPicAttributionCaption(phylopicSilhouettes),
    [phylopicSilhouettes],
  );
  const phylopicLicenseDetails = useMemo(
    () => buildPhyloPicLicenseDetails(phylopicSilhouettes),
    [phylopicSilhouettes],
  );
  const customTaxonomyPaletteColors = useMemo(
    () => parseCustomTaxonomyPalette(taxonomyCustomPaletteInput),
    [taxonomyCustomPaletteInput],
  );
  useEffect(() => {
    setTimeAxisLogBaseDraft(timeAxisLogBase);
  }, [timeAxisLogBase]);
  const commitTimeAxisLogBaseDraft = useCallback((): void => {
    const clamped = Math.max(
      MIN_TIME_AXIS_LOG_BASE,
      Math.min(MAX_TIME_AXIS_LOG_BASE, Number.isFinite(timeAxisLogBaseDraft) ? timeAxisLogBaseDraft : DEFAULT_TIME_AXIS_LOG_BASE),
    );
    setTimeAxisLogBaseDraft(clamped);
    setTimeAxisLogBase((current) => Math.abs(current - clamped) < 1e-9 ? current : clamped);
  }, [timeAxisLogBaseDraft]);
  const taxonomyColorPaletteOptions = useMemo(
    () => TAXONOMY_COLOR_PALETTE_KEYS.filter((paletteKey) => (
      paletteKey !== SPIRAL_TTOL_TAXONOMY_COLOR_PALETTE
      || viewMode === "spiral"
      || taxonomyColorPalette === SPIRAL_TTOL_TAXONOMY_COLOR_PALETTE
    )),
    [taxonomyColorPalette, viewMode],
  );
  useEffect(() => {
    if (availableTaxonomyRanks.length === 0) {
      return;
    }
    if (taxonomyColorRootRank !== "auto" && !availableTaxonomyRanks.includes(taxonomyColorRootRank)) {
      setTaxonomyColorRootRank(DEFAULT_TAXONOMY_COLOR_ROOT_RANK);
    }
    if (!availableTaxonomyRanks.includes(taxonomyColorJitterRank)) {
      setTaxonomyColorJitterRank(availableTaxonomyRanks.includes(DEFAULT_TAXONOMY_COLOR_JITTER_RANK)
        ? DEFAULT_TAXONOMY_COLOR_JITTER_RANK
        : availableTaxonomyRanks[availableTaxonomyRanks.length - 1]);
    }
    setTaxonomyRankDisplayModes((current) => {
      let changed = false;
      const next: Partial<Record<TaxonomyRank, TaxonomyRankDisplayMode>> = {};
      for (const rank of availableTaxonomyRanks) {
        if (current[rank]) {
          next[rank] = current[rank];
        }
      }
      for (const rank of TAXONOMY_RANKS) {
        if (current[rank] && !availableTaxonomyRanks.includes(rank)) {
          changed = true;
        }
      }
      return changed ? next : current;
    });
  }, [availableTaxonomyRanks, taxonomyColorJitterRank, taxonomyColorRootRank]);
  const handleAutomaticTaxonomyRankVisibilityChange = useCallback((enabled: boolean) => {
    if (!enabled) {
      const renderDebug = (window as typeof window & {
        __BIG_TREE_VIEWER_RENDER_DEBUG__?: {
          rect?: { taxonomyVisibleRanks?: string[] };
          circular?: { taxonomyVisibleRanks?: string[] };
          spiral?: { visibleTaxonomyRanks?: string[] };
        } | null;
      }).__BIG_TREE_VIEWER_RENDER_DEBUG__;
      const visibleRanks = (
        viewMode === "circular" || viewMode === "fan"
          ? renderDebug?.circular?.taxonomyVisibleRanks
          : viewMode === "spiral"
            ? renderDebug?.spiral?.visibleTaxonomyRanks
          : renderDebug?.rect?.taxonomyVisibleRanks
      ) ?? [];
      const nextVisibility: Partial<Record<TaxonomyRank, boolean>> = {};
      const nextDisplayModes: Partial<Record<TaxonomyRank, TaxonomyRankDisplayMode>> = {};
      for (let index = 0; index < availableTaxonomyRanks.length; index += 1) {
        const rank = availableTaxonomyRanks[index];
        const visible = visibleRanks.includes(rank);
        nextVisibility[rank] = visible;
        nextDisplayModes[rank] = visible ? "ribbon" : "hidden";
      }
      setTaxonomyRankVisibility(nextVisibility);
      setTaxonomyRankDisplayModes(nextDisplayModes);
    }
    setUseAutomaticTaxonomyRankVisibility(enabled);
  }, [availableTaxonomyRanks, viewMode]);
  useEffect(() => {
    if (metadataColorMode === "continuous" && !metadataValueColumnSupportsContinuous) {
      setMetadataColorMode("categorical");
    }
  }, [metadataColorMode, metadataValueColumnSupportsContinuous]);
  useEffect(() => {
    if (!taxonomyMap || taxonomyCollapseRank === "species") {
      return;
    }
    if (!collapsibleTaxonomyRanks.includes(taxonomyCollapseRank)) {
      setTaxonomyCollapseRank(DEFAULT_TAXONOMY_COLLAPSE_RANK);
    }
  }, [collapsibleTaxonomyRanks, taxonomyCollapseRank, taxonomyMap]);

  useEffect(() => {
    setPhyloPicRankSelection((current) => {
      if (phylopicSelectableRanks.length === 0) {
        return current;
      }
      const next: Partial<Record<TaxonomyRank, boolean>> = {};
      const visibleRankSet = new Set(phylopicViewportRanks);
      let hasSelectedRank = false;
      for (const rank of phylopicSelectableRanks) {
        const selected = current[rank] ?? false;
        next[rank] = selected;
        hasSelectedRank ||= selected;
      }
      const defaultRank = phylopicSelectableRanks.find((rank) => (
        phylopicViewportRanks.length === 0 || visibleRankSet.has(rank)
      )) ?? phylopicSelectableRanks[0];
      if (!hasSelectedRank && defaultRank) {
        next[defaultRank] = true;
      }
      return next;
    });
  }, [phylopicSelectableRanks, phylopicViewportRanks]);

  useEffect(() => {
    if (!taxonomyMap || !taxonomyEnabled) {
      setPhyloPicViewportRanks([]);
      return;
    }
    const readVisibleRanks = (): void => {
      const renderDebug = window.__BIG_TREE_VIEWER_CANVAS_TEST__?.getRenderDebug?.() as {
        rect?: { taxonomyVisibleRanks?: TaxonomyRank[] };
        circular?: { taxonomyVisibleRanks?: TaxonomyRank[] };
        spiral?: { visibleTaxonomyRanks?: TaxonomyRank[] };
      } | null | undefined;
      const rawRanks = (
        viewMode === "circular" || viewMode === "fan"
          ? renderDebug?.circular?.taxonomyVisibleRanks
          : viewMode === "spiral"
            ? renderDebug?.spiral?.visibleTaxonomyRanks
            : renderDebug?.rect?.taxonomyVisibleRanks
      ) ?? [];
      const nextRanks = rawRanks.filter((rank): rank is TaxonomyRank => TAXONOMY_RANKS.includes(rank));
      setPhyloPicViewportRanks((current) => {
        if (current.length === nextRanks.length && current.every((rank, index) => rank === nextRanks[index])) {
          return current;
        }
        return nextRanks;
      });
    };
    readVisibleRanks();
    const interval = window.setInterval(readVisibleRanks, 350);
    return () => window.clearInterval(interval);
  }, [taxonomyEnabled, taxonomyMap, viewMode]);

  const restoreSessionPhyloPic = useCallback((sessionPhyloPic: BigTreeViewerSessionFile["phylopic"]): void => {
    if (sessionPhyloPic) {
      const silhouettes = Array.isArray(sessionPhyloPic.silhouettes)
        ? sessionPhyloPic.silhouettes.filter((silhouette) => (
          silhouette
          && typeof silhouette.key === "string"
          && typeof silhouette.taxonLabel === "string"
          && TAXONOMY_RANKS.includes(silhouette.rank)
          && typeof silhouette.dataUrl === "string"
          && silhouette.dataUrl.startsWith("data:image/")
          && typeof silhouette.imageUuid === "string"
          && isUsablePhyloPicSilhouette(silhouette)
        ))
        : [];
      for (const silhouette of silhouettes) {
        writeCachedPhyloPicSilhouette({
          key: silhouette.key,
          taxonLabel: silhouette.taxonLabel,
          rank: silhouette.rank,
          taxId: typeof silhouette.taxId === "number" ? silhouette.taxId : null,
        }, silhouette);
      }
      setPhyloPicEnabled(sessionPhyloPic.enabled && silhouettes.length > 0);
      setPhyloPicSilhouettes(silhouettes);
      phylopicTriedImageUuidsByKeyRef.current = new Map(silhouettes.map((silhouette) => [
        silhouette.key,
        new Set([silhouette.imageUuid]),
      ]));
      setPhyloPicStatus(silhouettes.length > 0
        ? `Loaded ${silhouettes.length.toLocaleString()} PhyloPic silhouette${silhouettes.length === 1 ? "" : "s"} from session.`
        : "");
      setPhyloPicError(null);
      setPhyloPicCaptionVisible(false);
      setPhyloPicReminderDismissed(false);
      return;
    }
    setPhyloPicEnabled(false);
    setPhyloPicSilhouettes([]);
    phylopicTriedImageUuidsByKeyRef.current.clear();
    setPhyloPicStatus("");
    setPhyloPicError(null);
    setPhyloPicCaptionVisible(false);
    setPhyloPicReminderDismissed(false);
  }, []);

  useEffect(() => {
    const sessionPhyloPic = pendingSessionPhyloPicRef.current;
    pendingSessionPhyloPicRef.current = undefined;
    restoreSessionPhyloPic(sessionPhyloPic);
  }, [restoreSessionPhyloPic, treeSignature]);

  useEffect(() => {
    if (searchResults.length === 0) {
      setActiveSearchIndex(0);
      setSearchZoomLocked(false);
      return;
    }
    setActiveSearchIndex((current) => Math.min(current, searchResults.length - 1));
  }, [searchResults]);

  const handleParseResponse = useCallback((data: WorkerResponse): void => {
    if (data.type === "parse-progress") {
      setLoadState((current) => ({
        ...current,
        loading: true,
        message: data.message,
      }));
      return;
    }
    if (data.type === "parse-error") {
      pendingPasteHideRef.current = false;
      pendingTreeSignatureRef.current = null;
      pendingTreeLabelRef.current = "";
      pendingGenusLabelsOverrideRef.current = undefined;
      pendingSharedSubtreeTaxonomyRef.current = null;
      const rejectParse = pendingTreeParseRejecterRef.current;
      pendingTreeParseResolverRef.current = null;
      pendingTreeParseRejecterRef.current = null;
      setLoadState({
        loading: false,
        message: "Failed to parse tree.",
        error: data.message,
      });
      rejectParse?.(new Error(data.message));
      return;
    }
    const nextTree = buildTreeModel(data.payload);
    const pendingCompactTaxonomy = pendingCompactLaunchTaxonomyRef.current;
    if (pendingCompactTaxonomy) {
      try {
        pendingSessionTaxonomyRef.current = compactTaxonomyToMap(nextTree, pendingCompactTaxonomy);
      } catch (error) {
        pendingCompactLaunchTaxonomyRef.current = null;
        pendingSessionTaxonomyRef.current = undefined;
        pendingSessionTaxonomyEnabledRef.current = null;
        const compactError = error instanceof Error ? error : new Error(String(error));
        const rejectParse = pendingTreeParseRejecterRef.current;
        pendingTreeParseResolverRef.current = null;
        pendingTreeParseRejecterRef.current = null;
        pendingTreeSignatureRef.current = null;
        pendingTreeLabelRef.current = "";
        pendingGenusLabelsOverrideRef.current = undefined;
        setLoadState({
          loading: false,
          message: "Failed to apply compact taxonomy.",
          error: compactError.message,
        });
        rejectParse?.(compactError);
        return;
      }
      pendingCompactLaunchTaxonomyRef.current = null;
    }
    const nextSignature = pendingTreeSignatureRef.current;
    // Commit a replacement tree without any tree-specific taxonomy state from
    // the previous tree. Pending session, launch, shared-subtree, or cached
    // mappings are applied by the tree/signature effect after this commit.
    setTaxonomyMap(null);
    setTaxonomyEnabled(false);
    setTaxonomyStatus("");
    setTaxonomyError(null);
    setTaxonomyMappingWarning("");
    setSelectedSourceCachedTaxonomyMap(null);
    setSelectedSourceMappingCacheChecked(false);
    // New raw trees get their own label defaults; saved views can override them.
    setCustomCladeRibbons(normalizeCustomCladeRibbons(pendingCustomCladeRibbonsRef.current, nextTree.nodeCount));
    pendingCustomCladeRibbonsRef.current = [];
    const genusLabelsOverride = pendingGenusLabelsOverrideRef.current;
    setGenusLabelsVisible(genusLabelsOverride ?? false);
    pendingAutoGenusLabelsTreeRef.current = genusLabelsOverride === undefined ? nextTree : null;
    pendingGenusLabelsOverrideRef.current = undefined;
    currentTreeRef.current = nextTree;
    currentTreeSignatureRef.current = nextSignature;
    setTree(nextTree);
    setTreeSignature(nextSignature);
    setLoadedTreeLabel(pendingTreeLabelRef.current || "tree");
    pendingTreeSignatureRef.current = null;
    pendingTreeLabelRef.current = "";
    setLoadState({
      loading: false,
      message: "",
      error: null,
    });
    if (pendingPasteHideRef.current) {
      pendingPasteHideRef.current = false;
      setShowPasteInput(false);
      setPastedTreeText("");
    }
    setFitRequest((value) => value + 1);
    const resolveParse = pendingTreeParseResolverRef.current;
    pendingTreeParseResolverRef.current = null;
    pendingTreeParseRejecterRef.current = null;
    resolveParse?.();
  }, []);

  const handleWorkerMessage = useCallback((event: MessageEvent<WorkerResponse>): void => {
    if (event.currentTarget !== workerRef.current) return;
    handleParseResponse(event.data);
  }, [handleParseResponse]);

  const handleWorkerError = useCallback((event: ErrorEvent): void => {
    if (event.currentTarget !== workerRef.current) return;
    const rejectParse = pendingTreeParseRejecterRef.current;
    pendingTreeParseResolverRef.current = null;
    pendingTreeParseRejecterRef.current = null;
    pendingPasteHideRef.current = false;
    pendingTreeSignatureRef.current = null;
    pendingTreeLabelRef.current = "";
    pendingGenusLabelsOverrideRef.current = undefined;
    pendingSharedSubtreeTaxonomyRef.current = null;
    setLoadState({
      loading: false,
      message: "Tree worker failed.",
      error: event.message || "Unknown worker error.",
    });
    rejectParse?.(new Error(event.message || "Tree worker failed."));
  }, []);

  const handleWorkerMessageError = useCallback((event: MessageEvent): void => {
    if (event.currentTarget !== workerRef.current) return;
    const rejectParse = pendingTreeParseRejecterRef.current;
    pendingTreeParseResolverRef.current = null;
    pendingTreeParseRejecterRef.current = null;
    pendingPasteHideRef.current = false;
    pendingTreeSignatureRef.current = null;
    pendingTreeLabelRef.current = "";
    pendingGenusLabelsOverrideRef.current = undefined;
    pendingSharedSubtreeTaxonomyRef.current = null;
    setLoadState({
      loading: false,
      message: "Tree worker message transfer failed.",
      error: "The browser could not deserialize the parsed tree payload.",
    });
    rejectParse?.(new Error("The browser could not deserialize the parsed tree payload."));
  }, []);

  const ensureWorker = useCallback((): Worker => {
    const worker = workerRef.current
      ?? new Worker(new URL("./workers/treeWorker.ts", import.meta.url), { type: "module" });
    // A dev-server refresh can replace these callbacks without replacing the worker.
    worker.onmessage = handleWorkerMessage;
    worker.onerror = handleWorkerError;
    worker.onmessageerror = handleWorkerMessageError;
    workerRef.current = worker;
    return worker;
  }, [handleWorkerError, handleWorkerMessage, handleWorkerMessageError]);

  useEffect(() => () => {
    const worker = workerRef.current;
    if (!worker) {
      return;
    }
    worker.terminate();
    workerRef.current = null;
  }, []);

  const parseText = useCallback(async (text: string, label: string, genusLabelsOverride?: boolean, ribbons?: CustomCladeRibbon[]): Promise<void> => {
    const request = ++treeParseRequestRef.current;
    if (pendingTreeParseRejecterRef.current && workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    pendingTreeParseRejecterRef.current?.(new Error("Tree parsing was superseded by another load request."));
    pendingTreeParseResolverRef.current = null;
    pendingTreeParseRejecterRef.current = null;
    setLoadState({
      loading: true,
      message: `Preparing ${label}...`,
      error: null,
    });
    const normalizedText = normalizeImportedTreeText(text);
    if (!looksLikeTreeText(normalizedText)) {
      setLoadState({
        loading: false,
        message: "",
        error: `${label} does not look like a Newick or NEXUS tree.`,
      });
      throw new Error(`${label} does not look like a Newick or NEXUS tree.`);
    }
    const signature = await computeTreeSignature(normalizedText);
    if (request !== treeParseRequestRef.current) throw new Error("Tree parsing was superseded by another load request.");
    pendingCustomCladeRibbonsRef.current = normalizeCustomCladeRibbons(ribbons);
    pendingTreeSignatureRef.current = signature;
    pendingTreeLabelRef.current = label;
    pendingGenusLabelsOverrideRef.current = genusLabelsOverride;
    setLoadState({
      loading: true,
      message: `Parsing ${label}...`,
      error: null,
    });
    const parseDone = new Promise<void>((resolve, reject) => {
      pendingTreeParseResolverRef.current = resolve;
      pendingTreeParseRejecterRef.current = reject;
    });
    if (canParseTreeInline(normalizedText)) {
      try {
        handleParseResponse({ type: "parsed-tree", payload: parseTreePayload(normalizedText).payload });
      } catch (error) {
        handleParseResponse({ type: "parse-error", message: error instanceof Error ? error.message : String(error) });
      }
    } else {
      ensureWorker().postMessage({ type: "parse-tree", text: normalizedText });
    }
    await parseDone;
  }, [ensureWorker, handleParseResponse]);

  const runTaxonomyWorker = useCallback((request:
    | { type: "download-taxonomy"; source?: TaxonomySource }
    | { type: "map-taxonomy"; source?: TaxonomySource; identifierMode?: TaxonomyIdentifierMode; archive: Blob | ArrayBuffer; tips: Array<{ node: number; name: string }>; lowMemoryMode?: boolean; ranks?: TaxonomyRank[] }
    | { type: "enrich-taxonomy"; source?: TaxonomySource; archive: Blob | ArrayBuffer; tips: Array<{ node: number; name: string }>; existingMap: TaxonomyMapPayload; lowMemoryMode?: boolean; ranks: TaxonomyRank[] }
  ): Promise<TaxonomyWorkerResponse> => {
    return new Promise((resolve, reject) => {
      setTaxonomyProgress(null);
      const worker = new Worker(new URL("./workers/taxonomyWorker.ts", import.meta.url), { type: "module" });
      let lastStage: string | undefined;
      const cleanup = (): void => {
        worker.terminate();
        setTaxonomyProgress(null);
      };
      worker.addEventListener("message", (event: MessageEvent<TaxonomyWorkerResponse>) => {
        const data = event.data;
        if (data.type === "taxonomy-progress") {
          setTaxonomyStatus(data.message ?? "");
          setTaxonomyProgress(data.progress ?? data.activity ?? null);
          if (data.message !== lastStage) {
            lastStage = data.message;
            appendDiagnostic("taxonomy-worker-progress", { message: data.message ?? "" });
          }
          return;
        }
        cleanup();
        resolve(data);
      });
      worker.addEventListener("error", (event) => {
        cleanup();
        reject(event.error ?? new Error(event.message || "Taxonomy worker failed."));
      });
      worker.postMessage(
        request,
        request.type !== "download-taxonomy" && request.archive instanceof ArrayBuffer ? [request.archive] : [],
      );
    });
  }, [appendDiagnostic]);

  useEffect(() => {
    let cancelled = false;
    setTaxonomyCached(null);
    void (async () => {
      try {
        const linkedStatus = await getLinkedTaxonomyArchiveStatus(taxonomySource);
        if (cancelled) {
          return;
        }
        setTaxonomyArchiveFileName(linkedStatus?.name ?? "");
        setTaxonomyLinkedFilePermission(linkedStatus?.permission ?? null);
        const [cached, archiveMetadata] = await Promise.all([
          getCachedTaxonomyArchive(taxonomySource),
          getTaxonomyArchiveMetadata(taxonomySource),
        ]);
        if (cancelled) {
          return;
        }
        setTaxonomyCached(cached !== null);
        setTaxonomyArchiveMetadata(archiveMetadata);
      } catch {
        if (!cancelled) {
          setTaxonomyCached(false);
          setTaxonomyArchiveMetadata(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [taxonomySource]);

  const ensureTaxonomyArchive = useCallback(async (
    allowDownload = false,
    source: TaxonomySource = "ncbi",
  ): Promise<Blob | ArrayBuffer> => {
    setTaxonomyLoading(true);
    setTaxonomyError(null);
    setTaxonomyStatus("Checking local taxonomy cache...");
    appendDiagnostic("taxonomy-download-started", {
      treeLoaded: tree !== null,
    });
    const sourceConfig = TAXONOMY_SOURCE_CONFIG[source];
    const cached = await getCachedTaxonomyArchive(source);
    if (cached) {
      const linkedStatus = await getLinkedTaxonomyArchiveStatus(source);
      setTaxonomyCached(true);
      setTaxonomyArchiveFileName(linkedStatus?.name ?? "");
      setTaxonomyLinkedFilePermission(linkedStatus?.permission ?? null);
      setTaxonomyStatus(
        linkedStatus?.permission === "granted"
          ? `Using taxonomy file ${linkedStatus.name}.`
          : "Taxonomy data is ready.",
      );
      appendDiagnostic("taxonomy-download-skipped-cache-found", {});
      return cached;
    }
    if (!allowDownload) {
      throw new Error(`No ${sourceConfig.label} archive is available. Download or load its taxonomy archive in Big Tree Viewer before running automated taxonomy mapping.`);
    }
    setTaxonomyStatus("Preparing taxonomy download...");
    setTaxonomyStatus(`Downloading ${sourceConfig.label}...`);
    const response = await fetch(sourceConfig.archiveUrl);
    if (!response.ok) {
      throw new Error(`Taxonomy download failed with HTTP ${response.status}.`);
    }
    const archive = await response.blob();
    const downloadedAt = Date.now();
    const cacheMode = await putCachedTaxonomyArchive(source, archive, downloadedAt);
    setTaxonomyCached(true);
    setTaxonomyArchiveMetadata({ version: 1, source, acquiredAt: downloadedAt });
    setTaxonomyArchiveFileName("");
    setTaxonomyLinkedFilePermission(null);
    setTaxonomyStatus(
      cacheMode === "persistent"
        ? "Taxonomy download cached locally."
        : "Taxonomy download available for this session. Safari could not persist the archive locally.",
    );
    appendDiagnostic("taxonomy-download-completed", {
      cacheMode,
      sizeBytes: archive.size,
    });
    return archive;
  }, [appendDiagnostic, tree]);

  const runStandardTaxonomyMappingForTree = useCallback(async (
    targetTree: TreeModel,
    targetTreeSignature: string | null,
    lowMemoryMode: boolean,
    allowDownload = true,
    source: TaxonomySource = "ncbi",
    identifierMode: TaxonomyIdentifierMode = "scientific-name",
    requestedRanks: TaxonomyRank[] = [...DEFAULT_TAXONOMY_RANKS],
    metadataTips?: Array<{ node: number; name: string }>,
  ): Promise<TaxonomyMapPayload | null> => {
    if (source !== "ncbi" && identifierMode === "ncbi-taxid") {
      throw new Error("NCBI TaxID tip labels can only be mapped with NCBI Taxonomy.");
    }
    taxonomyMappingRevisionRef.current += 1;
    setTaxonomySource(source);
    setTaxonomyIdentifierMode(identifierMode);
    setTaxonomyLoading(true);
    setTaxonomyError(null);
    taxonomyMappingFailureMessageRef.current = "";
    setTaxonomyStatus("Loading taxonomy cache...");
    appendDiagnostic("taxonomy-mapping-started", {
      tipCount: targetTree.leafCount,
      treeSignature: targetTreeSignature,
      lowMemoryMode,
      source,
      identifierMode,
      requestedRanks,
    });
    const sourceConfig = TAXONOMY_SOURCE_CONFIG[source];
    try {
      const archive = await ensureTaxonomyArchive(allowDownload, source);
      setTaxonomyStatus(`Mapping tree tips to ${TAXONOMY_SOURCE_CONFIG[source].label}...`);
      const displayContext = taxonomyDisplayNameContextRef.current;
      const displayNames = !metadataTips && identifierMode === "scientific-name" && displayContext.table && displayContext.column
        ? buildMetadataTipDisplayLabels(targetTree, displayContext.table.rows, displayContext.key, displayContext.column) : null;
      const tips = metadataTips ?? Array.from(targetTree.leafNodes)
        .sort((left, right) => targetTree.layouts.input.center[left] - targetTree.layouts.input.center[right])
        .map((node) => ({
          node,
          name: targetTree.names[node] || "",
          ...(displayNames?.[node] ? { displayName: displayNames[node]! } : {}),
        }));
      const response = await runTaxonomyWorker({
        type: "map-taxonomy",
        source,
        identifierMode,
        archive,
        tips,
        lowMemoryMode,
        ranks: requestedRanks,
      });
      if (response.type !== "taxonomy-mapped" || !response.payload) {
        throw new Error(response.message || "Taxonomy mapping did not complete.");
      }
      if (metadataTips) response.payload.mappingOrigin = "metadata-taxids";
      else if (displayNames) {
        response.payload.mappingOrigin = "metadata-display-names";
        metadataDisplayNameMappingRef.current = { tree: targetTree, ...displayContext };
      }
      if (targetTreeSignature && !lowMemoryMode && !metadataTips) {
        try {
          const cacheKey = displayNames ? await metadataDisplayNameCacheKey(targetTreeSignature, displayNames) : targetTreeSignature;
          await putCachedTaxonomyMapping(cacheKey, response.payload, source);
        } catch (error) {
          appendDiagnostic("taxonomy-mapping-cache-failed", {
            message: error instanceof Error ? error.message : String(error),
            source,
          });
        }
      }
      setTaxonomyMap(response.payload);
      setTaxonomyEnabled(true);
      setTaxonomyMappingWarning(buildTaxonomyMappingWarning(targetTree, response.payload));
      setTaxonomyStatus(
        lowMemoryMode
          ? `Mapped ${response.payload.mappedCount.toLocaleString()} of ${response.payload.totalTips.toLocaleString()} tips with ${sourceConfig.label} in low-memory mobile mode.`
          : `Mapped ${response.payload.mappedCount.toLocaleString()} of ${response.payload.totalTips.toLocaleString()} tips with ${sourceConfig.label}.`,
      );
      appendDiagnostic("taxonomy-mapping-completed", {
        mappedCount: response.payload.mappedCount,
        totalTips: response.payload.totalTips,
        activeRanks: response.payload.activeRanks,
        lowMemoryMode,
        source,
      });
      return response.payload;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      taxonomyMappingFailureMessageRef.current = message;
      setTaxonomyError(message);
      setTaxonomyStatus("");
      setTaxonomyMappingWarning("");
      appendDiagnostic("taxonomy-mapping-failed", {
        message,
      });
      return null;
    } finally {
      setTaxonomyLoading(false);
    }
  }, [appendDiagnostic, ensureTaxonomyArchive, runTaxonomyWorker]);

  const enrichCurrentTaxonomyRanks = useCallback(async (
    requestedRanks: TaxonomyRank[],
  ): Promise<TaxonomyMapPayload | null> => {
    if (!tree || !taxonomyMap) {
      return null;
    }
    if (taxonomyMap.mappingOrigin === "metadata-ranks") return taxonomyMap;
    const uniqueRanks = TAXONOMY_RANKS.filter((rank) => requestedRanks.includes(rank));
    const alreadyResolved = new Set(taxonomyMap.resolvedRanks ?? taxonomyMap.activeRanks);
    if (uniqueRanks.every((rank) => alreadyResolved.has(rank))) {
      return taxonomyMap;
    }
    setTaxonomyLoading(true);
    setTaxonomyError(null);
    try {
      const source = taxonomyMapSource(taxonomyMap);
      const archive = await ensureTaxonomyArchive(false, source);
      const tips = Array.from(tree.leafNodes)
        .sort((left, right) => tree.layouts.input.center[left] - tree.layouts.input.center[right])
        .map((node) => ({ node, name: tree.names[node] || "" }));
      setTaxonomyStatus(`Adding ${uniqueRanks.filter((rank) => !alreadyResolved.has(rank)).map(taxonomyRankLabel).join(", ")} from ${TAXONOMY_SOURCE_CONFIG[source].label}...`);
      const response = await runTaxonomyWorker({
        type: "enrich-taxonomy",
        source,
        archive,
        tips,
        existingMap: taxonomyMap,
        lowMemoryMode: useLowMemoryTaxonomyMapping,
        ranks: uniqueRanks,
      });
      if (response.type !== "taxonomy-mapped" || !response.payload) {
        throw new Error(response.message || "The additional taxonomy rank could not be mapped.");
      }
      response.payload.mappingOrigin = taxonomyMap.mappingOrigin;
      if (treeSignature && !useLowMemoryTaxonomyMapping && !taxonomyMap.mappingOrigin) {
        await putCachedTaxonomyMapping(treeSignature, response.payload, source);
      }
      setTaxonomyMap(response.payload);
      setTaxonomyMappingWarning(buildTaxonomyMappingWarning(tree, response.payload));
      setTaxonomyStatus(`Added taxonomy rank data from ${TAXONOMY_SOURCE_CONFIG[source].label}.`);
      return response.payload;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setTaxonomyError(message);
      return null;
    } finally {
      setTaxonomyLoading(false);
    }
  }, [ensureTaxonomyArchive, runTaxonomyWorker, taxonomyMap, tree, treeSignature, useLowMemoryTaxonomyMapping]);

  const addAdditionalTaxonomyRank = useCallback(async (): Promise<void> => {
    const rank = additionalTaxonomyRankDraft;
    if (!rank || !OPTIONAL_TAXONOMY_RANKS.includes(rank as typeof OPTIONAL_TAXONOMY_RANKS[number])) {
      return;
    }
    const requestedRanks = [...DEFAULT_TAXONOMY_RANKS, ...selectedAdditionalTaxonomyRanks, rank];
    const enriched = await enrichCurrentTaxonomyRanks(requestedRanks);
    if (!enriched) {
      return;
    }
    setTaxonomyRankDisplayModes((current) => ({ ...current, [rank]: current[rank] ?? "hidden" }));
    setTaxonomyRankVisibility((current) => ({ ...current, [rank]: current[rank] ?? false }));
    setAdditionalTaxonomyRankDraft("");
  }, [additionalTaxonomyRankDraft, enrichCurrentTaxonomyRanks, selectedAdditionalTaxonomyRanks]);

  const removeAdditionalTaxonomyRank = useCallback((rank: TaxonomyRank): void => {
    setTaxonomyRankDisplayModes((current) => {
      const next = { ...current };
      delete next[rank];
      return next;
    });
    setTaxonomyRankVisibility((current) => {
      const next = { ...current };
      delete next[rank];
      return next;
    });
    setAdditionalTaxonomyRankDraft((current) => current === rank ? "" : current);
  }, []);

  const loadSubtreeFromUrl = useCallback(async (): Promise<boolean> => {
    if (typeof window === "undefined") {
      return false;
    }
    const params = new URLSearchParams(window.location.search);
    const subtreeKey = params.get("subtree");
    if (!subtreeKey) {
      return false;
    }
    const localPayload = window.localStorage.getItem(subtreeKey);
    const sharedPayload = localPayload ? null : await getSharedSubtreePayload(subtreeKey);
    const raw = localPayload ?? (sharedPayload ? JSON.stringify(sharedPayload) : null);
    if (!raw) {
      setLoadState({
        loading: false,
        message: "Unable to load shared subtree.",
        error: "The requested subtree payload is not available in local storage.",
      });
      return true;
    }
    const payload = parseSharedSubtreeStoragePayload(raw);
    pendingSharedSubtreeTaxonomyRef.current = payload.taxonomy ?? null;
    pendingSharedSubtreeVisualRef.current = payload.visual ?? null;
    if (payload.visual) {
      applySharedSubtreeVisualSettings(payload.visual);
    }
    setHideDownloadNewick(payload.controls?.hideDownloadNewick === true);
    await parseText(payload.newick, "shared subtree", payload.visual?.showGenusLabels, payload.visual?.customCladeRibbons);
    return true;
  }, [applySharedSubtreeVisualSettings, parseText]);

  const downloadCurrentTreeNewick = useCallback(async (): Promise<void> => {
    if (!tree || typeof window === "undefined") {
      return;
    }
    const newick = serializeSubtreeToNewick(tree, tree.root);
    const baseLabel = sanitizeExportBaseLabel(loadedTreeLabel);
    if (window.bigTreeViewerDesktop) {
      await window.bigTreeViewerDesktop.saveFile(`${baseLabel}.nwk`, new TextEncoder().encode(newick).buffer);
      return;
    }
    const blob = new Blob([newick], { type: "text/plain;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `${baseLabel}.nwk`;
    window.document.body.appendChild(link);
    link.click();
    window.document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }, [loadedTreeLabel, tree]);

  const resetExportOptions = useCallback((): void => {
    const baseLabel = sanitizeExportBaseLabel(loadedTreeLabel);
    const defaultWidth = defaultExportPixelSizeForMode(viewMode).width;
    setExportViewFormat("png");
    setExportViewFilenameInput(`${baseLabel}-${viewMode}-view.png`);
    setExportViewWidthInput(String(defaultWidth));
    setExportViewPrintWidthInput(String(defaultWidth / DEFAULT_EXPORT_DPI));
    setExportViewDpiInput(String(DEFAULT_EXPORT_DPI));
    setExportAdditionalTaxonomyLabels(false);
    exportOptionsInitializedRef.current = true;
  }, [loadedTreeLabel, viewMode]);

  const updateExportWidthInches = (value: string, commit = false): void => {
    setExportViewPrintWidthInput(value);
    const inches = Number(value);
    if (!commit && (!value.trim() || !Number.isFinite(inches) || inches <= 0)) return;
    const dpi = Number(exportViewDpiInput) || DEFAULT_EXPORT_DPI;
    const requested = inches > 0 && Number.isFinite(inches) ? inches * dpi : Number(exportViewWidthInput);
    const width = Math.max(1, Math.min(10000, Math.round(requested || defaultExportPixelSizeForMode(viewMode).width)));
    setExportViewWidthInput(String(width));
    if (commit) setExportViewPrintWidthInput(String(Number((width / dpi).toPrecision(12))));
  };
  const updateExportDpi = (value: string, commit = false): void => {
    setExportViewDpiInput(value);
    let dpi = Number(value);
    if (!commit && (!value.trim() || !Number.isFinite(dpi) || dpi <= 0)) return;
    dpi = Math.max(1, Math.min(2400, Math.round(dpi || DEFAULT_EXPORT_DPI)));
    const inches = Number(exportViewPrintWidthInput) || Number(exportViewWidthInput) / dpi;
    const width = Math.max(1, Math.min(10000, Math.round(inches * dpi)));
    setExportViewWidthInput(String(width));
    if (commit) {
      setExportViewDpiInput(String(dpi));
      setExportViewPrintWidthInput(String(Number((width / dpi).toPrecision(12))));
    }
  };
  const updateExportWidthPixels = (value: string, commit = false): void => {
    setExportViewWidthInput(value);
    let width = Number(value);
    if (!commit && (!value.trim() || !Number.isFinite(width) || width <= 0)) return;
    const dpi = Number(exportViewDpiInput) || DEFAULT_EXPORT_DPI;
    width = Math.max(1, Math.min(10000, Math.round(width || Number(exportViewPrintWidthInput) * dpi || defaultExportPixelSizeForMode(viewMode).width)));
    setExportViewPrintWidthInput(String(Number((width / dpi).toPrecision(12))));
    if (commit) setExportViewWidthInput(String(width));
  };

  const openExportOptions = useCallback((): void => {
    if (!tree) {
      return;
    }
    if (!exportOptionsInitializedRef.current) {
      resetExportOptions();
    }
    setShowExportOptions((value) => !value);
  }, [resetExportOptions, tree]);

  const exportCurrentView = useCallback((): void => {
    if (!tree || typeof window === "undefined") {
      return;
    }
    const baseLabel = sanitizeExportBaseLabel(loadedTreeLabel);
    const width = Math.max(1, Math.min(10000, Math.round(Number(exportViewWidthInput) || defaultExportPixelSizeForMode(viewMode).width)));
    const dpi = Math.max(1, Math.min(2400, Math.round(Number(exportViewDpiInput) || DEFAULT_EXPORT_DPI)));
    setExportViewWidthInput(String(width));
    setExportViewPrintWidthInput(String(Number((width / dpi).toPrecision(12))));
    setExportViewDpiInput(String(dpi));
    setExportPngWidth(width);
    setExportFigureDpi(dpi);
    if (exportViewFormat === "svg") {
      setExportSvgFilename(normalizeSvgExportFilename(exportViewFilenameInput, `${baseLabel}-${viewMode}-view`));
      setExportSvgRequest((value) => value + 1);
      return;
    }
    setExportPngFilename(normalizePngExportFilename(exportViewFilenameInput, `${baseLabel}-${viewMode}-view`));
    setExportPngRequest((value) => value + 1);
  }, [
    exportViewFilenameInput,
    exportViewFormat,
    exportViewWidthInput,
    exportViewDpiInput,
    loadedTreeLabel,
    tree,
    viewMode,
  ]);

  const desktopExportRepliesRef = useRef(new Map<number, string>());

  const queueAutomationExport = useCallback((
    request: BigTreeViewerLaunchPayload["export"],
    replyTarget?: { target: Window | null; origin: string },
    viewModeOverride?: ViewMode,
    labelOverride?: string,
  ): void => {
    const normalized = normalizeLaunchExport(request);
    if (!normalized) {
      return;
    }
    const id = automationExportRequestCounterRef.current + 1;
    automationExportRequestCounterRef.current = id;
    const exportViewMode = viewModeOverride ?? viewMode;
    const baseLabel = sanitizeExportBaseLabel(labelOverride || loadedTreeLabel || "big-tree-viewer");
    const defaultFilename = `${baseLabel}-${exportViewMode}-view.${normalized.format}`;
    if (replyTarget && normalized.delivery === "postMessage") {
      automationExportReplyTargetsRef.current.set(id, replyTarget);
    }
    setAutomationExportRequest({
      id,
      format: normalized.format,
      delivery: normalized.delivery ?? "download",
      filename: normalized.filename || defaultFilename,
      width: normalized.width,
      height: normalized.height,
      viewportWidth: normalized.viewportWidth,
      viewportHeight: normalized.viewportHeight,
    });
  }, [loadedTreeLabel, viewMode]);

  const handleAutomationExportComplete = useCallback((result: AutomationExportResult): void => {
    const desktopRequest = desktopExportRepliesRef.current.get(result.id);
    if (desktopRequest) {
      desktopExportRepliesRef.current.delete(result.id);
      window.bigTreeViewerDesktop?.agentResult({ id: desktopRequest, ok: result.ok, result, message: result.message });
      return;
    }
    const replyTarget = automationExportReplyTargetsRef.current.get(result.id);
    automationExportReplyTargetsRef.current.delete(result.id);
    if (result.delivery !== "postMessage") {
      return;
    }
    const message = {
      type: result.ok ? "big-tree-viewer:exported" : "big-tree-viewer:export-error",
      version: 1,
      ...result,
    };
    if (replyTarget?.target) {
      replyTarget.target.postMessage(message, replyTarget.origin || "*");
      return;
    }
    window.opener?.postMessage(message, "*");
    if (window.parent !== window) {
      window.parent.postMessage(message, "*");
    }
  }, []);

  const handleSessionStateSnapshot = useCallback((state: TreeCanvasSessionState): void => {
    const resolver = pendingSessionSnapshotResolverRef.current;
    pendingSessionSnapshotResolverRef.current = null;
    resolver?.(state);
  }, []);

  const handleSessionRestoreComplete = useCallback((): void => {
    const resolver = pendingSessionRestoreResolverRef.current;
    pendingSessionRestoreResolverRef.current = null;
    resolver?.();
  }, []);

  const requestCanvasSessionState = useCallback(async (): Promise<TreeCanvasSessionState | null> => {
    if (!tree || typeof window === "undefined") {
      return null;
    }
    return await new Promise<TreeCanvasSessionState | null>((resolve) => {
      pendingSessionSnapshotResolverRef.current = resolve;
      window.setTimeout(() => {
        if (pendingSessionSnapshotResolverRef.current === resolve) {
          pendingSessionSnapshotResolverRef.current = null;
          resolve(null);
        }
      }, 500);
      setSessionStateRequest((value) => value + 1);
    });
  }, [tree]);

  const captureSessionSettings = useCallback((): BigTreeViewerSessionSettings => ({
    customCladeRibbons,
    viewMode,
    order,
    zoomAxisMode,
    circularRotationDegrees: restoreRotationDegrees(circularRotationDegrees),
    radialAngularSpanDegrees,
    radialCenterOpeningRatio,
    spiralTurns,
    showCladogram,
    ultrametricCladogram,
    ultrametricCladogramMethod,
    cladogramLogStrength,
    showTimeStripes,
    timeStripeStyle,
    timeStripeLineWeight,
    timeAxisScale,
    timeAxisLogBase,
    showScaleBars,
    showIntermediateScaleTicks,
    extendRectScaleToTick,
    showScaleZeroTick,
    showMyaTimeUnit,
    customTimeUnit,
    scaleTickIntervalInput,
    useAutoCircularCenterScaleAngle,
    circularCenterScaleAngleDegrees,
    showCircularCenterRadialScaleBar,
    showTipLabels,
    alignTipLabels,
    showGenusLabels,
    showInternalNodeLabels,
    showBootstrapLabels,
    showNodeHeightLabels,
    showNodeErrorBars,
    errorBarStyle,
    errorBarColor,
    errorBarOpacity,
    errorBarShowNodeDot,
    errorBarThicknessPx,
    errorBarCapSizePx,
    figureStyles,
    taxonomyEnabled,
    taxonomyOverlayStyle,
    taxonomyRankVisibility,
    taxonomyRankDisplayModes,
    taxonomyCollapseRank,
    useAutomaticTaxonomyRankVisibility,
    taxonomyBranchColoringEnabled,
    taxonomyColorJitter,
    taxonomyColorPalette,
    taxonomyCustomPaletteInput,
    taxonomyColorRootRank,
    taxonomyColorJitterRank,
    phylopicEnabled,
    phylopicRankSelection,
    phylopicPlacement,
    phylopicSizeScale,
    phylopicOffsetXPx,
    phylopicOffsetYPx,
    branchThicknessScale,
    metadataEnabled,
    metadataLegendEnabled,
    metadataLegendPosition,
    metadataLegendPlacement,
    metadataLegendComponents,
    metadataFirstRowIsHeader,
    metadataKeyColumn,
    tipLabelMetadataColumn,
    metadataCollapseColumn,
    metadataTaxIdColumn,
    metadataRankColumns,
    metadataValueColumn,
    metadataColorMode,
    metadataApplyScope,
    metadataReverseScale,
    metadataContinuousPalette,
    metadataContinuousTransform,
    metadataContinuousMinInput,
    metadataContinuousMaxInput,
    metadataLabelsEnabled,
    metadataLabelColumn,
    metadataMarkersEnabled,
    metadataMarkerColumn,
    metadataPiesEnabled,
    metadataPieStartColumn,
    metadataPieEndColumn,
    metadataPiePalette,
    metadataPieColorOverrides,
    metadataPieSizePx,
    metadataTipTableEnabled,
    metadataTipTableMode,
    metadataTipTableCellStyle,
    metadataTipTableBinaryStyle,
    metadataTipTableTextStyle,
    metadataTipTableColumns,
    metadataTipTablePalette,
    metadataTipTableBarWidthPx,
    metadataTipTableCellWidthPx,
    metadataTipTableHeaderFontSizePx,
    metadataTipTablePlacement,
    metadataCategoryColorOverrides,
    metadataMarkerStyleOverrides,
    metadataMarkerSizePx,
    metadataLabelMaxCount,
    metadataLabelMinSpacingPx,
    metadataLabelOffsetXPx,
    metadataLabelOffsetYPx,
  }), [
    branchThicknessScale,
    customCladeRibbons,
    circularCenterScaleAngleDegrees,
    circularRotationDegrees,
    errorBarColor,
    errorBarCapSizePx,
    errorBarOpacity,
    errorBarShowNodeDot,
    errorBarStyle,
    errorBarThicknessPx,
    extendRectScaleToTick,
    figureStyles,
    metadataApplyScope,
    metadataCategoryColorOverrides,
    metadataColorMode,
    metadataContinuousMaxInput,
    metadataContinuousMinInput,
    metadataContinuousPalette,
    metadataContinuousTransform,
    metadataEnabled,
    metadataLegendEnabled,
    metadataLegendPosition,
    metadataLegendPlacement,
    metadataLegendComponents,
    metadataFirstRowIsHeader,
    metadataKeyColumn,
    tipLabelMetadataColumn,
    metadataCollapseColumn,
    metadataTaxIdColumn,
    metadataRankColumns,
    metadataLabelColumn,
    metadataLabelMaxCount,
    metadataLabelMinSpacingPx,
    metadataLabelOffsetXPx,
    metadataLabelOffsetYPx,
    metadataLabelsEnabled,
    metadataMarkerColumn,
    metadataPieColorOverrides,
    metadataPieEndColumn,
    metadataPiePalette,
    metadataPiesEnabled,
    metadataPieSizePx,
    metadataPieStartColumn,
    metadataTipTableBarWidthPx,
    metadataTipTableCellStyle,
    metadataTipTableCellWidthPx,
    metadataTipTableHeaderFontSizePx,
    metadataTipTableBinaryStyle,
    metadataTipTableTextStyle,
    metadataTipTableColumns,
    metadataTipTableEnabled,
    metadataTipTableMode,
    metadataTipTablePalette,
    metadataTipTablePlacement,
    metadataMarkerSizePx,
    metadataMarkerStyleOverrides,
    metadataMarkersEnabled,
    metadataReverseScale,
    metadataValueColumn,
    order,
    phylopicEnabled,
    phylopicOffsetXPx,
    phylopicOffsetYPx,
    phylopicRankSelection,
    phylopicPlacement,
    phylopicSizeScale,
    radialAngularSpanDegrees,
    radialCenterOpeningRatio,
    scaleTickIntervalInput,
    showBootstrapLabels,
    showCircularCenterRadialScaleBar,
    showGenusLabels,
    showIntermediateScaleTicks,
    showInternalNodeLabels,
    showNodeErrorBars,
    showNodeHeightLabels,
    showScaleBars,
    showScaleZeroTick,
    showCladogram,
    ultrametricCladogram,
    ultrametricCladogramMethod,
    showMyaTimeUnit,
    cladogramLogStrength,
    customTimeUnit,
    showTimeStripes,
    showTipLabels,
    alignTipLabels,
    spiralTurns,
    taxonomyBranchColoringEnabled,
    taxonomyCollapseRank,
    taxonomyColorJitter,
    taxonomyColorJitterRank,
    taxonomyRankDisplayModes,
    taxonomyColorPalette,
    taxonomyColorRootRank,
    taxonomyCustomPaletteInput,
    taxonomyEnabled,
    taxonomyOverlayStyle,
    taxonomyRankVisibility,
    timeAxisLogBase,
    timeAxisScale,
    timeStripeLineWeight,
    timeStripeStyle,
    useAutoCircularCenterScaleAngle,
    useAutomaticTaxonomyRankVisibility,
    viewMode,
    zoomAxisMode,
  ]);

  const applySessionSettings = useCallback((settings: BigTreeViewerSessionSettings, comparison = false, treeLabel?: string): void => {
    setCustomCladeRibbons(normalizeCustomCladeRibbons(settings.customCladeRibbons));
    if (settings.viewMode === "rectangular" || settings.viewMode === "circular" || settings.viewMode === "fan" || settings.viewMode === "spiral") {
      setViewMode(settings.viewMode);
    }
    if (settings.order === "input" || settings.order === "asc" || settings.order === "desc") {
      setOrder(settings.order);
    }
    if (settings.zoomAxisMode === "both" || settings.zoomAxisMode === "x" || settings.zoomAxisMode === "y") {
      setZoomAxisMode(settings.zoomAxisMode);
    }
    setCircularRotationDegrees(restoreRotationDegrees(settings.circularRotationDegrees, treeLabel));
    setRadialAngularSpanDegrees(
      typeof settings.radialAngularSpanDegrees === "number" && Number.isFinite(settings.radialAngularSpanDegrees)
        ? Math.max(MIN_RADIAL_ANGULAR_SPAN_DEGREES, Math.min(MAX_RADIAL_ANGULAR_SPAN_DEGREES, settings.radialAngularSpanDegrees))
        : settings.viewMode === "fan" ? 180 : DEFAULT_RADIAL_ANGULAR_SPAN_DEGREES,
    );
    setRadialCenterOpeningRatio(
      typeof settings.radialCenterOpeningRatio === "number" && Number.isFinite(settings.radialCenterOpeningRatio)
        ? Math.max(0, Math.min(MAX_RADIAL_CENTER_OPENING_RATIO, settings.radialCenterOpeningRatio))
        : DEFAULT_RADIAL_CENTER_OPENING_RATIO,
    );
    setSpiralTurns(settings.spiralTurns);
    setShowTimeStripes(settings.showTimeStripes);
    setTimeStripeStyle(isTimeStripeStyle(settings.timeStripeStyle) ? settings.timeStripeStyle : DEFAULT_TIME_STRIPE_STYLE);
    setTimeStripeLineWeight(settings.timeStripeLineWeight);
    setTimeAxisScale(settings.timeAxisScale);
    setTimeAxisLogBase(settings.timeAxisLogBase);
    setShowScaleBars(settings.showScaleBars);
    setShowCladogram(settings.showCladogram ?? false);
    setUltrametricCladogram(settings.ultrametricCladogram ?? false);
    setUltrametricCladogramMethod(isUltrametricCladogramMethod(settings.ultrametricCladogramMethod) ? settings.ultrametricCladogramMethod : DEFAULT_ULTRAMETRIC_CLADOGRAM_METHOD);
    setCladogramLogStrength(normalizeCladogramLogStrength(settings.cladogramLogStrength));
    setShowIntermediateScaleTicks(settings.showIntermediateScaleTicks);
    setExtendRectScaleToTick(settings.extendRectScaleToTick);
    setShowScaleZeroTick(settings.showScaleZeroTick);
    setShowMyaTimeUnit(settings.showMyaTimeUnit ?? DEFAULT_SHOW_MYA_TIME_UNIT);
    setCustomTimeUnit(settings.customTimeUnit ?? "");
    setScaleTickIntervalInput(settings.scaleTickIntervalInput);
    setUseAutoCircularCenterScaleAngle(settings.useAutoCircularCenterScaleAngle);
    setCircularCenterScaleAngleDegrees(settings.circularCenterScaleAngleDegrees);
    setShowCircularCenterRadialScaleBar(settings.showCircularCenterRadialScaleBar);
    setShowTipLabels(settings.showTipLabels);
    setAlignTipLabels(Boolean(settings.alignTipLabels));
    setShowGenusLabels(settings.showGenusLabels);
    setShowInternalNodeLabels(settings.showInternalNodeLabels);
    setShowBootstrapLabels(settings.showBootstrapLabels);
    setShowNodeHeightLabels(settings.showNodeHeightLabels);
    setShowNodeErrorBars(settings.showNodeErrorBars);
    const isLegacyErrorBarSettings = settings.errorBarStyle === undefined;
    setErrorBarStyle(settings.errorBarStyle ?? "capped-line");
    setErrorBarColor(settings.errorBarColor ?? (isLegacyErrorBarSettings ? "#64748b" : DEFAULT_ERROR_BAR_COLOR));
    setErrorBarOpacity(settings.errorBarOpacity ?? (isLegacyErrorBarSettings ? 0.82 : DEFAULT_ERROR_BAR_OPACITY));
    setErrorBarShowNodeDot(settings.errorBarShowNodeDot ?? DEFAULT_ERROR_BAR_SHOW_NODE_DOT);
    setErrorBarThicknessPx(settings.errorBarThicknessPx ?? DEFAULT_ERROR_BAR_THICKNESS_PX);
    setErrorBarCapSizePx(settings.errorBarCapSizePx ?? DEFAULT_ERROR_BAR_CAP_SIZE_PX);
    setFigureStyles(() => {
      const next = cloneDefaultFigureStyles();
      if (settings.figureStyles && typeof settings.figureStyles === "object") {
        for (const labelClass of Object.keys(next) as Array<keyof FigureStyleSettings>) {
          const source = settings.figureStyles[labelClass];
          if (source && typeof source === "object") {
            const overrides = labelClass === "taxonomy"
              ? migrateLegacyTaxonomyBandThickness(source, taxonomyBandThicknessField(settings.viewMode, comparison))
              : source;
            next[labelClass] = { ...next[labelClass], ...overrides };
            if (labelClass === "taxonomy") {
              const sourceGap = source.taxonomyGap;
              const legacyExtraGapPx = source.taxonomyGapPx;
              next.taxonomy.taxonomyGap = typeof sourceGap === "number" && Number.isFinite(sourceGap)
                ? sourceGap
                : typeof legacyExtraGapPx === "number" && Number.isFinite(legacyExtraGapPx)
                  ? legacyExtraGapPx + 1
                  : next.taxonomy.taxonomyGap;
              next.taxonomy.taxonomyGapPx = 0;
            }
          }
        }
      }
      return next;
    });
    setTaxonomyEnabled(settings.taxonomyEnabled);
    setTaxonomyOverlayStyle(settings.taxonomyOverlayStyle === "strands" ? "strands" : "ribbons");
    {
      const displayModes = deriveTaxonomyRankDisplayModes(
        settings.taxonomyRankDisplayModes,
        settings.taxonomyRankVisibility,
        settings.taxonomyLabelOnlyStrandRank ?? "none",
      );
      setTaxonomyRankDisplayModes(displayModes);
      setTaxonomyRankVisibility(taxonomyRankVisibilityFromDisplayModes(displayModes));
    }
    setTaxonomyCollapseRank(settings.taxonomyCollapseRank);
    setUseAutomaticTaxonomyRankVisibility(settings.useAutomaticTaxonomyRankVisibility);
    setTaxonomyBranchColoringEnabled(settings.taxonomyBranchColoringEnabled);
    setTaxonomyColorJitter(settings.taxonomyColorJitter);
    setTaxonomyColorPalette(settings.taxonomyColorPalette);
    setTaxonomyCustomPaletteInput(settings.taxonomyCustomPaletteInput);
    setTaxonomyColorRootRank(settings.taxonomyColorRootRank);
    setTaxonomyColorJitterRank(settings.taxonomyColorJitterRank);
    if (typeof settings.phylopicEnabled === "boolean") {
      setPhyloPicEnabled(settings.phylopicEnabled);
    }
    if (settings.phylopicRankSelection) {
      setPhyloPicRankSelection(settings.phylopicRankSelection);
    }
    if (settings.phylopicPlacement === "after-label" || settings.phylopicPlacement === "outside-ribbon") {
      setPhyloPicPlacement(settings.phylopicPlacement);
    }
    if (typeof settings.phylopicSizeScale === "number" && Number.isFinite(settings.phylopicSizeScale)) {
      setPhyloPicSizeScale(settings.phylopicSizeScale);
    }
    if (typeof settings.phylopicOffsetXPx === "number" && Number.isFinite(settings.phylopicOffsetXPx)) {
      setPhyloPicOffsetXPx(settings.phylopicOffsetXPx);
    }
    if (typeof settings.phylopicOffsetYPx === "number" && Number.isFinite(settings.phylopicOffsetYPx)) {
      setPhyloPicOffsetYPx(settings.phylopicOffsetYPx);
    }
    setBranchThicknessScale(settings.branchThicknessScale);
    setMetadataFirstRowIsHeader(settings.metadataFirstRowIsHeader);
    setMetadataEnabled(settings.metadataEnabled);
    setMetadataLegendEnabled(settings.metadataLegendEnabled === true);
    setMetadataLegendPosition(normalizeMetadataLegendPosition(settings.metadataLegendPosition));
    setMetadataLegendPlacement(normalizeMetadataLegendPlacement(settings.metadataLegendPlacement));
    setMetadataLegendComponents(normalizeMetadataLegendComponents(settings.metadataLegendComponents));
    setMetadataKeyColumn(settings.metadataKeyColumn);
    setTipLabelMetadataColumn(settings.tipLabelMetadataColumn ?? "");
    setMetadataCollapseColumn(settings.metadataCollapseColumn ?? "");
    setMetadataTaxIdColumn(settings.metadataTaxIdColumn ?? "");
    setMetadataRankColumns(settings.metadataRankColumns ?? {});
    setMetadataValueColumn(settings.metadataValueColumn);
    setMetadataColorMode(settings.metadataColorMode);
    setMetadataApplyScope(settings.metadataApplyScope);
    setMetadataReverseScale(settings.metadataReverseScale);
    setMetadataContinuousPalette(settings.metadataContinuousPalette);
    setMetadataContinuousTransform(settings.metadataContinuousTransform);
    setMetadataContinuousMinInput(settings.metadataContinuousMinInput);
    setMetadataContinuousMaxInput(settings.metadataContinuousMaxInput);
    setMetadataLabelsEnabled(settings.metadataLabelsEnabled);
    setMetadataLabelColumn(settings.metadataLabelColumn);
    setMetadataMarkersEnabled(settings.metadataMarkersEnabled);
    setMetadataMarkerColumn(settings.metadataMarkerColumn);
    setMetadataPiesEnabled(settings.metadataPiesEnabled === true);
    setMetadataPieStartColumn(settings.metadataPieStartColumn ?? "");
    setMetadataPieEndColumn(settings.metadataPieEndColumn ?? "");
    setMetadataPiePalette(settings.metadataPiePalette === "viridis" || settings.metadataPiePalette === "warm" ? settings.metadataPiePalette : "categorical");
    setMetadataPieColorOverrides(settings.metadataPieColorOverrides ?? {});
    setMetadataPieSizePx(clampMetadataGlyphSizePercent(typeof settings.metadataPieSizePx === "number" && Number.isFinite(settings.metadataPieSizePx) ? settings.metadataPieSizePx : DEFAULT_METADATA_PIE_SIZE_PX));
    setMetadataTipTableEnabled(settings.metadataTipTableEnabled === true);
    setMetadataTipTablePlacement(settings.metadataTipTablePlacement === "inside" ? "inside" : "outside");
    setMetadataTipTableHeaderFontSizePx(typeof settings.metadataTipTableHeaderFontSizePx === "number" ? Math.max(8, Math.min(32, settings.metadataTipTableHeaderFontSizePx)) : 11);
    setMetadataTipTableBinaryStyle(normalizeMetadataTipTableCellStyle(settings.metadataTipTableBinaryStyle
      ?? (settings.metadataTipTableCellStyle === "check" || settings.metadataTipTableCellStyle === "check-cross" ? settings.metadataTipTableCellStyle : undefined), "filled"));
    setMetadataTipTableTextStyle(normalizeMetadataTipTableCellStyle(settings.metadataTipTableTextStyle, "text"));
    setMetadataTipTableMode(settings.metadataTipTableMode === "bars" || settings.metadataTipTableMode === "categorical" ? settings.metadataTipTableMode : "heatmap");
    setMetadataTipTableCellStyle(
      settings.metadataTipTableCellStyle === "circle"
      || settings.metadataTipTableCellStyle === "square"
      || settings.metadataTipTableCellStyle === "text"
        ? settings.metadataTipTableCellStyle
        : "filled",
    );
    setMetadataTipTableColumns(Array.isArray(settings.metadataTipTableColumns)
      ? settings.metadataTipTableColumns.filter((column) => column && typeof column.column === "string").map((column) => ({
        column: column.column,
        label: typeof column.label === "string" ? column.label : column.column,
        ...(column.valueType === "date" ? { valueType: "date" as const } : column.valueType === "number" ? { valueType: "number" as const } : {}),
      }))
      : []);
    setMetadataTipTablePalette(settings.metadataTipTablePalette && METADATA_CONTINUOUS_PALETTES[settings.metadataTipTablePalette]
      ? settings.metadataTipTablePalette
      : "viridis");
    setMetadataTipTableBarWidthPx(typeof settings.metadataTipTableBarWidthPx === "number" ? Math.max(80, Math.min(480, settings.metadataTipTableBarWidthPx)) : 180);
    setMetadataTipTableCellWidthPx(typeof settings.metadataTipTableCellWidthPx === "number" ? Math.max(12, Math.min(240, settings.metadataTipTableCellWidthPx)) : 24);
    setMetadataCategoryColorOverrides(settings.metadataCategoryColorOverrides);
    setMetadataMarkerStyleOverrides(settings.metadataMarkerStyleOverrides);
    setMetadataMarkerSizePx(clampMetadataGlyphSizePercent(settings.metadataMarkerSizePx));
    setMetadataLabelMaxCount(settings.metadataLabelMaxCount);
    setMetadataLabelMinSpacingPx(settings.metadataLabelMinSpacingPx);
    setMetadataLabelOffsetXPx(settings.metadataLabelOffsetXPx);
    setMetadataLabelOffsetYPx(settings.metadataLabelOffsetYPx);
  }, [setShowGenusLabels]);

  const createSessionFileWriter = useCallback(async (): Promise<((blob: Blob) => Promise<boolean>) | null> => {
    if (typeof window === "undefined") {
      return null;
    }
    const baseLabel = sanitizeExportBaseLabel(loadedTreeLabel ?? "big-tree-viewer");
    const suggestedName = `${baseLabel}.btvsession`;
    const desktop = window.bigTreeViewerDesktop;
    if (desktop) {
      return async (blob: Blob) => await desktop.saveFile(suggestedName, await blob.arrayBuffer());
    }
    const pickerWindow = window as Window & {
      showSaveFilePicker?: (options: unknown) => Promise<{
        createWritable: () => Promise<{ write: (data: Blob) => Promise<void>; close: () => Promise<void> }>;
      }>;
    };
    if (typeof pickerWindow.showSaveFilePicker === "function") {
      try {
        const handle = await pickerWindow.showSaveFilePicker({
          id: "big-tree-viewer-sessions",
          suggestedName,
          types: [{
            description: "Big Tree Viewer session",
            accept: { "application/octet-stream": [".btvsession"] },
          }],
        });
        return async (blob: Blob) => {
          const writable = await handle.createWritable();
          await writable.write(blob);
          await writable.close();
          return true;
        };
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return null;
        }
        if (!filePickerUnavailableInContext(error)) {
          throw error;
        }
      }
    }
    return async (blob: Blob) => {
      const url = window.URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = suggestedName;
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      return true;
    };
  }, [loadedTreeLabel]);

  const writeSessionFile = useCallback(async (session: BigTreeViewerSessionFile, writer: (blob: Blob) => Promise<boolean>): Promise<boolean> => {
    const blob = await buildSessionBlob(session);
    return await writer(blob);
  }, []);

  const readSessionFile = useCallback(async (): Promise<File | null> => {
    if (typeof window === "undefined") {
      return null;
    }
    const pickerWindow = window as Window & {
      showOpenFilePicker?: (options: unknown) => Promise<Array<{ getFile: () => Promise<File> }>>;
    };
    if (typeof pickerWindow.showOpenFilePicker === "function") {
      try {
        const [handle] = await pickerWindow.showOpenFilePicker({
          id: "big-tree-viewer-sessions",
          multiple: false,
          types: [{
            description: "Big Tree Viewer session",
            accept: { "application/octet-stream": [".btvsession"], "application/json": [".json"] },
          }],
        });
        return handle ? await handle.getFile() : null;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return null;
        }
        if (!filePickerUnavailableInContext(error)) {
          throw error;
        }
      }
    }
    return await new Promise<File | null>((resolve) => {
      const input = window.document.createElement("input");
      input.type = "file";
      input.accept = ".btvsession,.json,application/json,application/octet-stream";
      input.onchange = () => resolve(input.files?.[0] ?? null);
      input.click();
    });
  }, []);

  const parseSessionFile = useCallback(async (file: File): Promise<BigTreeViewerSessionFile> => await parseSessionBytes(new Uint8Array(await file.arrayBuffer())), []);

  const buildCurrentSession = useCallback(async (): Promise<BigTreeViewerSessionFile> => {
    const canvas = await requestCanvasSessionState();
    const session: BigTreeViewerSessionFile = {
      format: "big-tree-viewer-session",
      version: 1,
      savedAt: new Date().toISOString(),
      settings: captureSessionSettings(),
      tree: tree ? {
        label: loadedTreeLabel,
        newick: serializeSubtreeToNewick(tree, tree.root),
        signature: treeSignature,
      } : undefined,
      controls: hideDownloadNewick ? { hideDownloadNewick: true } : undefined,
      metadata: metadataRawText ? {
        text: metadataRawText,
        label: metadataFileName || "metadata.csv",
        firstRowIsHeader: metadataFirstRowIsHeader,
      } : undefined,
      taxonomy: tree ? {
        map: filterTaxonomyMapToRanks(taxonomyMap, [
          ...DEFAULT_TAXONOMY_RANKS,
          ...selectedAdditionalTaxonomyRanks,
        ], true),
      } : undefined,
      phylopic: phylopicSilhouettes.length > 0 ? {
        enabled: phylopicEnabled,
        silhouettes: phylopicSilhouettes,
      } : undefined,
      canvas,
      comparison: comparisonTree ? {
        enabled: comparisonEnabled,
        label: comparisonTreeLabel,
        newick: serializeSubtreeToNewick(comparisonTree, comparisonTree.root),
        camera: comparisonCamera,
        showIncompatibleSplits: showIncompatibleComparisonSplits,
        connectorSensitivity: comparisonConnectorSensitivity,
        centerWidthScale: comparisonCenterWidthScale,
      } : undefined,
    };
    return session;
  }, [
    captureSessionSettings,
    comparisonCamera,
    comparisonCenterWidthScale,
    comparisonConnectorSensitivity,
    comparisonEnabled,
    comparisonTree,
    comparisonTreeLabel,
    loadedTreeLabel,
    hideDownloadNewick,
    metadataFileName,
    metadataFirstRowIsHeader,
    metadataRawText,
    phylopicEnabled,
    phylopicSilhouettes,
    showIncompatibleComparisonSplits,
    requestCanvasSessionState,
    selectedAdditionalTaxonomyRanks,
    taxonomyMap,
    tree,
    treeSignature,
  ]);

  const saveSession = useCallback(async (): Promise<void> => {
    try {
      setSessionError(null);
      const writer = await createSessionFileWriter();
      if (!writer) {
        setSessionStatus("");
        return;
      }
      setSessionStatus("Preparing session file...");
      const session = await buildCurrentSession();
      const saved = await writeSessionFile(session, writer);
      setSessionStatus(saved ? "Session saved." : "");
    } catch (error) {
      setSessionStatus("");
      setSessionError(error instanceof Error ? error.message : String(error));
    }
  }, [buildCurrentSession, createSessionFileWriter, writeSessionFile]);

  useEffect(() => {
    if (!tree || !treeSignature) {
      setTaxonomyMap(null);
      setTaxonomyEnabled(false);
      setTaxonomyStatus("");
      setTaxonomyError(null);
      setTaxonomyMappingWarning("");
      pendingLaunchTaxonomyMappingRef.current?.resolve(null);
      pendingLaunchTaxonomyMappingRef.current = null;
      return;
    }
    setFitRequest((value) => value + 1);
    const runPendingLaunchTaxonomyMapping = (): boolean => {
      const pending = pendingLaunchTaxonomyMappingRef.current;
      if (!pending) {
        return false;
      }
      pendingLaunchTaxonomyMappingRef.current = null;
      void Promise.resolve().then(() => runStandardTaxonomyMappingForTree(
        tree,
        treeSignature,
        pending.lowMemoryMode,
        pending.allowDownload,
        pending.source,
        pending.source === "ncbi"
          ? pending.metadataIdentifiers ? "ncbi-taxid" : pending.identifierMode ?? (treeHasNcbiTaxIdLabels(tree) ? "ncbi-taxid" : "scientific-name")
          : "scientific-name",
        pending.ranks,
        pending.metadataIdentifiers ? buildMetadataTaxIdTips(tree, pending.metadataIdentifiers.table.rows, pending.metadataIdentifiers.key, pending.metadataIdentifiers.column) : undefined,
      ))
        .then((payload) => pending.resolve(payload))
        .catch(error => {
          taxonomyMappingFailureMessageRef.current = error instanceof Error ? error.message : String(error);
          setTaxonomyError(taxonomyMappingFailureMessageRef.current);
          pending.resolve(null);
        });
      return true;
    };
    if (pendingTreeReplacementTaxonomyRef.current !== undefined) {
      const replacementTaxonomy = pendingTreeReplacementTaxonomyRef.current;
      const replacementEnabled = pendingTreeReplacementTaxonomyEnabledRef.current;
      pendingTreeReplacementTaxonomyRef.current = undefined;
      pendingTreeReplacementTaxonomyEnabledRef.current = null;
      setTaxonomyMap(replacementTaxonomy ?? null);
      setTaxonomyEnabled(replacementEnabled ?? false);
      setTaxonomyStatus(replacementTaxonomy
        ? `Updated taxonomy mapping after reroot (${replacementTaxonomy.mappedCount.toLocaleString()} mapped tips).`
        : "");
      setTaxonomyError(null);
      setTaxonomyMappingWarning(buildTaxonomyMappingWarning(tree, replacementTaxonomy ?? null));
      return;
    }
    if (pendingSessionTaxonomyRef.current !== undefined || pendingSessionCanvasStateRef.current !== undefined) {
      const sessionTaxonomy = pendingSessionTaxonomyRef.current;
      const sessionTaxonomyEnabled = pendingSessionTaxonomyEnabledRef.current;
      const sessionTaxonomySource = pendingSessionTaxonomySourceRef.current;
      const hasPendingCanvasState = pendingSessionCanvasStateRef.current !== undefined;
      const resolveSessionRestore = pendingSessionRestoreResolverRef.current;
      pendingSessionTaxonomyRef.current = undefined;
      pendingSessionTaxonomyEnabledRef.current = null;
      pendingSessionTaxonomySourceRef.current = "session";
      setTaxonomyMap(sessionTaxonomy ?? null);
      if (sessionTaxonomy) {
        const source = taxonomyMapSource(sessionTaxonomy);
        setTaxonomySource(source);
        setTaxonomyIdentifierMode(taxonomyMapIdentifierMode(sessionTaxonomy));
        if (!sessionTaxonomy.mappingOrigin && sessionTaxonomy.totalTips <= MAX_EAGER_SESSION_TAXONOMY_CACHE_TIPS) {
          void putCachedTaxonomyMapping(treeSignature, sessionTaxonomy, source).catch(() => {
            // Session loading must still succeed if browser storage is unavailable or full.
          });
        }
      }
      setTaxonomyEnabled(sessionTaxonomy ? sessionTaxonomyEnabled ?? true : false);
      setTaxonomyStatus(sessionTaxonomy
        ? `Loaded ${taxonomyMapSourceLabel(sessionTaxonomy)} mapping from ${sessionTaxonomySource} (${sessionTaxonomy.mappedCount.toLocaleString()} mapped tips).`
        : "");
      setTaxonomyError(null);
      setTaxonomyMappingWarning(buildTaxonomyMappingWarning(tree, sessionTaxonomy ?? null));
      if (hasPendingCanvasState) {
        setSessionRestoreState(pendingSessionCanvasStateRef.current ?? null);
        setSessionRestoreRequest((value) => value + 1);
        pendingSessionCanvasStateRef.current = undefined;
      } else if (resolveSessionRestore) {
        pendingSessionRestoreResolverRef.current = null;
        resolveSessionRestore();
      }
      runPendingLaunchTaxonomyMapping();
      return;
    }
    if (runPendingLaunchTaxonomyMapping()) {
      return;
    }
    const inheritedSubtreeTaxonomy = pendingSharedSubtreeTaxonomyRef.current;
    const inheritedSubtreeVisual = pendingSharedSubtreeVisualRef.current;
    if (inheritedSubtreeTaxonomy) {
      pendingSharedSubtreeTaxonomyRef.current = null;
      pendingSharedSubtreeVisualRef.current = null;
      const rebuilt = rebuildSharedSubtreeTaxonomyMap(tree, inheritedSubtreeTaxonomy);
      if (rebuilt) {
        setTaxonomySource(taxonomyMapSource(rebuilt));
        setTaxonomyIdentifierMode(taxonomyMapIdentifierMode(rebuilt));
        setTaxonomyMap(rebuilt);
        setTaxonomyEnabled(inheritedSubtreeVisual?.taxonomyEnabled ?? true);
        setTaxonomyStatus(`Loaded shared ${taxonomyMapSourceLabel(rebuilt)} mapping for this subtree (${rebuilt.mappedCount.toLocaleString()} mapped tips).`);
        setTaxonomyError(null);
        setTaxonomyMappingWarning(buildTaxonomyMappingWarning(tree, rebuilt));
        if (!rebuilt.mappingOrigin) void putCachedTaxonomyMapping(treeSignature, rebuilt).catch(() => {
          // Shared subtree loading must still succeed if browser storage is unavailable or full.
        });
        return;
      }
    }
    const inheritedTaxonomyEnabled = inheritedSubtreeVisual?.taxonomyEnabled;
    pendingSharedSubtreeVisualRef.current = null;
    setTaxonomyMap(null);
    setTaxonomyEnabled(false);
    setTaxonomyStatus("");
    setTaxonomyError(null);
    setTaxonomyMappingWarning("");
    let cancelled = false;
    const mappingRevision = taxonomyMappingRevisionRef.current;
    const expectedMetadataContext = taxonomyDisplayNameContextRef.current;
    void (async () => {
      const cacheKey = await taxonomyMappingCacheKey ?? treeSignature;
      const cached = await getMostRecentCachedTaxonomyMapping(cacheKey);
      if (cancelled || !cached || mappingRevision !== taxonomyMappingRevisionRef.current
        || expectedMetadataContext !== taxonomyDisplayNameContextRef.current) {
        return;
      }
      setTaxonomySource(cached.source);
      if (cached.payload.mappingOrigin === "metadata-display-names") metadataDisplayNameMappingRef.current = { tree, ...taxonomyDisplayNameContextRef.current };
      setTaxonomyIdentifierMode(taxonomyMapIdentifierMode(cached.payload));
      setTaxonomyMap(cached.payload);
      setTaxonomyEnabled(inheritedTaxonomyEnabled ?? true);
      setTaxonomyStatus(`Loaded cached ${taxonomyMapSourceLabel(cached.payload)} mapping for this tree (${cached.payload.mappedCount.toLocaleString()} mapped tips).`);
      setTaxonomyError(null);
      setTaxonomyMappingWarning(buildTaxonomyMappingWarning(tree, cached.payload));
      void touchCachedTaxonomyMapping(cacheKey, cached.source, taxonomyMapIdentifierMode(cached.payload)).catch(() => {
        // A failed recency update does not invalidate a readable cached mapping.
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [runStandardTaxonomyMappingForTree, tree, treeSignature]);

  useEffect(() => {
    let cancelled = false;
    setSelectedSourceCachedTaxonomyMap(null);
    setSelectedSourceMappingCacheChecked(false);
    if (!treeSignature) {
      setSelectedSourceMappingCacheChecked(true);
      return;
    }
    if (
      taxonomyMap
      && !taxonomyMap.mappingOrigin
      && !metadataDerivedView.labels
      && taxonomyMapSource(taxonomyMap) === taxonomySource
      && taxonomyMapIdentifierMode(taxonomyMap) === taxonomyIdentifierMode
    ) {
      setSelectedSourceMappingCacheChecked(true);
      return;
    }
    void Promise.resolve(taxonomyMappingCacheKey ?? treeSignature).then(key => getCachedTaxonomyMapping(key, taxonomySource, taxonomyIdentifierMode))
      .then((cached) => {
        if (!cancelled) {
          setSelectedSourceCachedTaxonomyMap(cached);
          setSelectedSourceMappingCacheChecked(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSelectedSourceMappingCacheChecked(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [taxonomyIdentifierMode, taxonomyMap, taxonomySource, treeSignature, taxonomyMappingCacheKey]);

  const clearMetadata = useCallback((): void => {
    metadataTableRef.current = null;
    setTipLabelMetadataColumn("");
    setMetadataCollapseColumn("");
    setMetadataTaxIdColumn("");
    setMetadataRankColumns({});
    setMetadataTable(null);
    setMetadataRawText("");
    setMetadataFirstRowIsHeader(true);
    setMetadataFileName("");
    setMetadataEnabled(false);
    setMetadataKeyColumn("");
    setMetadataValueColumn("");
    setMetadataColorMode("categorical");
    setMetadataApplyScope("branch");
    setMetadataReverseScale(false);
    setMetadataContinuousPalette("blueOrange");
    setMetadataContinuousTransform("linear");
    setMetadataContinuousMinInput("");
    setMetadataContinuousMaxInput("");
    setMetadataLabelsEnabled(false);
    setMetadataLabelColumn("");
    setMetadataMarkersEnabled(false);
    setMetadataMarkerColumn("");
    setMetadataPiesEnabled(false);
    setMetadataPieStartColumn("");
    setMetadataPieEndColumn("");
    setMetadataPiePalette("categorical");
    setMetadataPieColorOverrides({});
    setMetadataPieSizePx(DEFAULT_METADATA_PIE_SIZE_PX);
    setMetadataTipTableEnabled(false);
    setMetadataTipTableMode("heatmap");
    setMetadataTipTableCellStyle("filled");
    setMetadataTipTableBinaryStyle("filled");
    setMetadataTipTableTextStyle("text");
    setMetadataTipTableColumns([]);
    setMetadataTipTablePalette("viridis");
    setMetadataTipTableBarWidthPx(180);
    setMetadataTipTableCellWidthPx(24);
    setMetadataTipTableHeaderFontSizePx(11);
    setMetadataTipTablePlacement("outside");
    setMetadataCategoryColorOverrides({});
    setMetadataMarkerStyleOverrides({});
    setMetadataMarkerSizePx(DEFAULT_METADATA_MARKER_SIZE_PX);
    setMetadataLabelMaxCount(DEFAULT_METADATA_LABEL_MAX_COUNT);
    setMetadataLabelMinSpacingPx(DEFAULT_METADATA_LABEL_MIN_SPACING_PX);
    setMetadataLabelOffsetXPx(DEFAULT_METADATA_LABEL_OFFSET_X_PX);
    setMetadataLabelOffsetYPx(DEFAULT_METADATA_LABEL_OFFSET_Y_PX);
    setMetadataStatus("");
    setMetadataError(null);
    setMetadataOverlay(EMPTY_METADATA_OVERLAY);
    setMetadataOverlayProcessing(false);
    setMetadataReadProgress(null);
  }, []);

  const applyMetadataText = useCallback((text: string, label: string, firstRowIsHeader: boolean): Error | null => {
    setMetadataOverlayProcessing(true);
    setMetadataReadProgress(null);
    try {
      const table = parseMetadataTable(text, firstRowIsHeader);
      if (table.columns.length < 2) {
        throw new Error("Metadata file must include at least two columns: one key column and one value column.");
      }
      const defaultKeyColumn = table.columns[0];
      const defaultValueColumn = table.columns[1];
      setMetadataTable(table);
      metadataTableRef.current = table;
      setTipLabelMetadataColumn("");
      setMetadataCollapseColumn("");
      setMetadataTaxIdColumn("");
      setMetadataRankColumns({});
      setMetadataRawText(text);
      setMetadataFirstRowIsHeader(firstRowIsHeader);
      setMetadataFileName(label);
      setMetadataEnabled(false);
      setMetadataKeyColumn(defaultKeyColumn);
      setMetadataValueColumn(defaultValueColumn);
      setMetadataLabelColumn(table.columns[2] ?? defaultValueColumn);
      setMetadataLabelsEnabled(false);
      setMetadataColorMode(inferMetadataColorMode(table, defaultValueColumn));
      setMetadataApplyScope("branch");
      setMetadataReverseScale(false);
      setMetadataContinuousPalette("blueOrange");
      setMetadataContinuousTransform("linear");
      setMetadataContinuousMinInput("");
      setMetadataContinuousMaxInput("");
      setMetadataMarkersEnabled(false);
      setMetadataMarkerColumn(table.columns[3] ?? table.columns[1]);
      setMetadataPiesEnabled(false);
      setMetadataPieStartColumn(table.columns[1] ?? "");
      setMetadataPieEndColumn(table.columns[table.columns.length - 1] ?? table.columns[1] ?? "");
      setMetadataPiePalette("categorical");
      setMetadataPieColorOverrides({});
      setMetadataPieSizePx(DEFAULT_METADATA_PIE_SIZE_PX);
      setMetadataTipTableEnabled(false);
      setMetadataTipTableMode("heatmap");
      setMetadataTipTableCellStyle("filled");
      setMetadataTipTableBinaryStyle("filled");
      setMetadataTipTableTextStyle("text");
      setMetadataTipTableColumnSearch("");
      setMetadataTipTableColumns(table.columns.slice(1).map(column => ({ column, label: metadataTipTableDisplayLabel(column) })));
      setMetadataTipTablePalette("viridis");
      setMetadataTipTableBarWidthPx(180);
      setMetadataTipTablePlacement("outside");
      setMetadataTipTableHeaderFontSizePx(11);
      setMetadataTipTableCellWidthPx(Math.max(12, Math.min(24, Math.floor(600 / Math.max(1, table.columns.length - 1)))));
      setMetadataCategoryColorOverrides({});
      setMetadataMarkerStyleOverrides({});
      setMetadataMarkerSizePx(DEFAULT_METADATA_MARKER_SIZE_PX);
      setMetadataLabelMaxCount(DEFAULT_METADATA_LABEL_MAX_COUNT);
      setMetadataLabelMinSpacingPx(DEFAULT_METADATA_LABEL_MIN_SPACING_PX);
      setMetadataLabelOffsetXPx(DEFAULT_METADATA_LABEL_OFFSET_X_PX);
      setMetadataLabelOffsetYPx(DEFAULT_METADATA_LABEL_OFFSET_Y_PX);
      setMetadataStatus("");
      setMetadataError(null);
      setMetadataOverlayProcessing(false);
      return null;
    } catch (error) {
      const metadataParseError = error instanceof Error ? error : new Error(String(error));
      clearMetadata();
      setMetadataError(metadataParseError.message);
      setMetadataStatus("");
      setMetadataOverlayProcessing(false);
      return metadataParseError;
    }
  }, [clearMetadata]);

  const importMetadataText = useCallback((text: string, label: string): void => {
    applyMetadataText(text, label, metadataFirstRowIsHeader);
  }, [applyMetadataText, metadataFirstRowIsHeader]);

  const loadFullSessionFromObject = useCallback(async (session: BigTreeViewerSessionFile, label: string): Promise<boolean> => {
    setSessionStatus(`Restoring session from ${label}...`);
    if (session.metadata?.text) {
      const metadataParseError = applyMetadataText(session.metadata.text, session.metadata.label, session.metadata.firstRowIsHeader);
      if (metadataParseError) {
        throw metadataParseError;
      }
    } else {
      clearMetadata();
    }
    applySessionSettings(session.settings, Boolean(session.comparison?.enabled && session.comparison.newick), session.tree?.label);
    setHideDownloadNewick(session.controls?.hideDownloadNewick === true);
    if (session.tree?.newick) {
      setSessionStatus(`Parsing tree from ${label}...`);
      pendingSessionTaxonomyRef.current = session.taxonomy?.map ?? null;
      pendingSessionTaxonomyEnabledRef.current = session.settings.taxonomyEnabled;
      pendingSessionTaxonomySourceRef.current = "session";
      pendingSessionPhyloPicRef.current = session.phylopic;
      pendingSessionCanvasStateRef.current = session.canvas ?? null;
      const restoreApplied = new Promise<void>((resolve) => {
        pendingSessionRestoreResolverRef.current = resolve;
      });
      currentTreeRef.current = null;
      currentTreeSignatureRef.current = null;
      setTree(null);
      setTreeSignature(null);
      try {
        await parseText(session.tree.newick, session.tree.label || label, session.settings.showGenusLabels, session.settings.customCladeRibbons);
        setSessionStatus(session.taxonomy?.map
          ? `Applying taxonomy mapping and saved view from ${label}...`
          : `Applying saved view from ${label}...`);
        await restoreApplied;
        if (session.comparison?.newick) {
          setSessionStatus(`Parsing comparison tree from ${label}...`);
          const parsedComparison = await parseDetachedTree(session.comparison.newick, "comparison tree");
          setComparisonTree(parsedComparison);
          setComparisonTreeLabel(session.comparison.label || "comparison tree");
          setComparisonEnabled(session.comparison.enabled);
          setShowIncompatibleComparisonSplits(session.comparison.showIncompatibleSplits === true);
          setComparisonConnectorSensitivity(
            typeof session.comparison.connectorSensitivity === "number"
              ? Math.max(0.05, Math.min(10, session.comparison.connectorSensitivity))
              : DEFAULT_COMPARISON_CONNECTOR_SENSITIVITY,
          );
          setComparisonCenterWidthScale(
            typeof session.comparison.centerWidthScale === "number"
              ? Math.max(0.25, Math.min(1, session.comparison.centerWidthScale))
              : DEFAULT_COMPARISON_CENTER_WIDTH_SCALE,
          );
          setComparisonCameraRestoreState(session.comparison.camera ?? null);
          if (session.comparison.camera) {
            setComparisonCameraRestoreRequest((current) => current + 1);
          }
          if (session.comparison.enabled) {
            setViewMode("rectangular");
          }
        } else {
          setComparisonTree(null);
          setComparisonEnabled(false);
          setComparisonCamera(null);
          setComparisonCameraRestoreState(null);
          setShowIncompatibleComparisonSplits(false);
          setComparisonConnectorSensitivity(DEFAULT_COMPARISON_CONNECTOR_SENSITIVITY);
          setComparisonCenterWidthScale(DEFAULT_COMPARISON_CENTER_WIDTH_SCALE);
        }
      } catch (error) {
        pendingSessionRestoreResolverRef.current = null;
        throw error;
      }
      return true;
    }
    setSessionStatus(`Loaded settings from ${label}.`);
    return false;
  }, [
    applyMetadataText,
    applySessionSettings,
    clearMetadata,
    parseText,
  ]);

  const loadExample = useCallback(async (): Promise<void> => {
    setHideDownloadNewick(true);
    setSessionLoading(true);
    setLoadState({
      loading: true,
      message: "Loading bundled example tree...",
      error: null,
    });
    try {
      const sessionResponse = await fetch(`${import.meta.env.BASE_URL}example_tree.btvsession`);
      if (!sessionResponse.ok) {
        throw new Error(`HTTP ${sessionResponse.status}`);
      }
      const session = await parseSessionBytes(new Uint8Array(await sessionResponse.arrayBuffer()));
      if (!session.tree?.newick) {
        throw new Error("The bundled example session did not include a tree.");
      }
      pendingSessionTaxonomyRef.current = session.taxonomy?.map ?? null;
      pendingSessionTaxonomyEnabledRef.current = Boolean(session.taxonomy?.map);
      pendingSessionTaxonomySourceRef.current = "session";
      pendingSessionPhyloPicRef.current = undefined;
      pendingSessionCanvasStateRef.current = undefined;
      const restoreApplied = new Promise<void>((resolve) => {
        pendingSessionRestoreResolverRef.current = resolve;
      });
      currentTreeRef.current = null;
      currentTreeSignatureRef.current = null;
      setTree(null);
      setTreeSignature(null);
      try {
        await parseText(session.tree.newick, session.tree.label || "example tree");
        await restoreApplied;
      } catch (error) {
        pendingSessionRestoreResolverRef.current = null;
        throw error;
      }
      setSessionStatus("");
    } catch (error) {
      pendingSessionTaxonomyRef.current = undefined;
      pendingSessionTaxonomyEnabledRef.current = null;
      pendingSessionRestoreResolverRef.current = null;
      setLoadState({
        loading: false,
        message: "Unable to load bundled example tree.",
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setSessionLoading(false);
    }
  }, [parseText]);

  const mapMissingSessionTaxonomy = useCallback(async (
    target: TreeModel, signature: string | null, session: BigTreeViewerSessionFile, saved: TaxonomyMapPayload, reused: TaxonomyMapPayload | null,
  ): Promise<TaxonomyMapPayload | null> => {
    const mapped = new Set(reused?.tipRanks.map(tip => tip.node));
    const leafNodes = target.leafNodes.filter(node => !mapped.has(node));
    if (!leafNodes.length) return reused;
    const source = taxonomyMapSource(saved);
    const identifierMode = taxonomyMapIdentifierMode(saved);
    const ranks = TAXONOMY_RANKS.filter(rank => isDefaultTaxonomyRank(rank)
      || saved.resolvedRanks?.includes(rank) || saved.activeRanks.includes(rank)
      || session.settings.taxonomyRankDisplayModes?.[rank] !== undefined);
    const table = metadataTableRef.current;
    const key = session.settings.metadataKeyColumn;
    const subset = { ...target, leafNodes };
    if (saved.mappingOrigin === "metadata-ranks") {
      const columns = saved.metadataRankColumns ?? session.settings.metadataRankColumns;
      if (!table || !key || !table.columns.includes(key) || !columns || !Object.values(columns).some(column => table.columns.includes(column))) {
        throw new Error("Load a metadata table with the saved key and taxonomy columns to map the remaining tips.");
      }
      const additional = buildMetadataTaxonomyMap(subset, table.rows, key, columns);
      return combineSessionTaxonomy(saved, target, reused?.tipRanks ?? [], additional.tipRanks);
    }

    const missing = new Set(leafNodes);
    const cached = !saved.mappingOrigin && signature ? await getCachedTaxonomyMapping(signature, source, identifierMode) : null;
    const cachedRows = cached && ranks.every(rank => (cached.resolvedRanks ?? cached.activeRanks).includes(rank))
      ? cached.tipRanks.filter(tip => missing.delete(tip.node)) : [];
    if (!missing.size) return combineSessionTaxonomy(saved, target, reused?.tipRanks ?? [], cachedRows);

    let tips: Array<{ node: number; name: string; displayName?: string }>;
    if (saved.mappingOrigin === "metadata-taxids") {
      const column = session.settings.metadataTaxIdColumn;
      if (!table || !key || !table.columns.includes(key) || !column || !table.columns.includes(column)) {
        throw new Error("Load a metadata table with the saved key and NCBI TaxID columns to map the remaining tips.");
      }
      tips = buildMetadataTaxIdTips(subset, table.rows, key, column).filter(tip => Boolean(tip.name));
    } else {
      const column = session.settings.tipLabelMetadataColumn;
      const displayNames = saved.mappingOrigin === "metadata-display-names" && table && key && column
        ? buildMetadataTipDisplayLabels(subset, table.rows, key, column) : null;
      tips = Array.from(missing, node => ({ node, name: target.names[node], ...(displayNames?.[node] ? { displayName: displayNames[node]! } : {}) }));
    }
    if (!tips.length) return reused;
    const archive = await ensureTaxonomyArchive(true, source);
    const response = await runTaxonomyWorker({ type: "map-taxonomy", source, identifierMode, archive, tips, lowMemoryMode: useLowMemoryTaxonomyMapping, ranks });
    if (response.type !== "taxonomy-mapped" || !response.payload) {
      throw new Error(response.message || "The remaining tips could not be mapped.");
    }
    return combineSessionTaxonomy(saved, target, reused?.tipRanks ?? [], [...cachedRows, ...response.payload.tipRanks]);
  }, [ensureTaxonomyArchive, runTaxonomyWorker, useLowMemoryTaxonomyMapping]);

  const loadSession = useCallback(async (mode: "full" | "settings"): Promise<void> => {
    if (mode === "full" && window.bigTreeViewerDesktop) {
      await window.bigTreeViewerDesktop.openFiles();
      return;
    }
    try {
      setSessionError(null);
      setSessionLoading(true);
      setSessionStatus(mode === "full" ? "Choose a session file to load..." : "Choose a session file for settings...");
      const file = await readSessionFile();
      if (!file) {
        setSessionLoading(false);
        setSessionStatus("");
        return;
      }
      setSessionStatus(`Reading ${file.name}...`);
      const session = await parseSessionFile(file);
      setSessionStatus(mode === "full" ? `Loading session from ${file.name}...` : `Loading settings from ${file.name}...`);
      if (mode === "full" && await loadFullSessionFromObject(session, file.name)) {
        setSessionStatus(`Loaded session from ${file.name}.`);
        return;
      }
      if (mode === "full") return;

      const savedTaxonomy = session.taxonomy?.map;
      const exactTree = Boolean(tree && session.tree?.signature && session.tree.signature === treeSignature);
      let match: ReturnType<typeof matchSessionTree> | null = exactTree ? { sameTips: true, sameTopology: true, node: node => node } : null;
      if (tree && !exactTree && session.tree?.newick && (savedTaxonomy
        || session.canvas || session.phylopic || session.settings.customCladeRibbons?.length)) {
        setSessionStatus(`Matching tips with ${file.name}...`);
        match = matchSessionTree(await parseDetachedTree(session.tree.newick, "saved session tree"), tree);
      }

      const reusedTaxonomy = tree && match && savedTaxonomy ? remapSessionTaxonomy(savedTaxonomy, match, tree) : null;
      let restoredTaxonomy = reusedTaxonomy;
      let mappingError = "";
      const needsMapping = Boolean(tree && savedTaxonomy && (!match?.sameTips || !reusedTaxonomy));
      if (tree && savedTaxonomy && needsMapping) {
        setSessionStatus(`Mapping tips without saved taxonomy from ${file.name}...`);
        setTaxonomyLoading(true);
        try {
          restoredTaxonomy = await mapMissingSessionTaxonomy(tree, treeSignature, session, savedTaxonomy, reusedTaxonomy);
        } catch (error) {
          mappingError = error instanceof Error ? error.message : String(error);
        } finally {
          setTaxonomyLoading(false);
        }
      }

      const savedCanvas = session.canvas;
      const savedStyles = session.settings;
      const palette = savedStyles.taxonomyColorPalette ?? DEFAULT_TAXONOMY_COLOR_PALETTE;
      const activeRanks = savedTaxonomy?.activeRanks.filter(rank => isDefaultTaxonomyRank(rank)
        || savedStyles.taxonomyRankDisplayModes?.[rank] !== undefined || savedStyles.taxonomyRankVisibility?.[rank] !== undefined) ?? [];
      const paletteAnchor = savedTaxonomy && !exactTree && TAXONOMY_COLOR_PALETTE_KEYS.includes(palette)
        ? captureTaxonomyPaletteAnchor(savedTaxonomy, palette, parseCustomTaxonomyPalette(savedStyles.taxonomyCustomPaletteInput ?? ""),
          savedStyles.taxonomyColorRootRank ?? "auto", activeRanks, savedCanvas?.taxonomyPaletteAnchor)
        : savedCanvas?.taxonomyPaletteAnchor;
      let canvas = exactTree ? session.canvas : null;
      let ribbons = customCladeRibbons;
      if (exactTree) {
        ribbons = session.settings.customCladeRibbons ?? [];
      } else if (match?.sameTopology) {
        const remapNode = match.node;
        const remapEntries = <T,>(entries: Array<[number, T]>): Array<[number, T]> => entries.map(([node, value]) => [remapNode(node), value]);
        ribbons = (session.settings.customCladeRibbons ?? []).map(ribbon => ({ ...ribbon, node: remapNode(ribbon.node) }));
        if (session.canvas) {
          canvas = {
            camera: null,
            collapsedNodes: session.canvas.collapsedNodes.map(remapNode),
            collapsedNodeModes: remapEntries(session.canvas.collapsedNodeModes ?? []),
            manualBranchColors: remapEntries(session.canvas.manualBranchColors),
            manualSubtreeColors: remapEntries(session.canvas.manualSubtreeColors),
            taxonomyRootColors: session.canvas.taxonomyRootColors,
            taxonomyPaletteAnchor: paletteAnchor,
          };
        }
      }
      if (!canvas && tree && savedTaxonomy && (paletteAnchor || savedCanvas?.taxonomyRootColors)) {
        // Shared taxonomy styling does not replace the current branch edits.
        const currentCanvas = await requestCanvasSessionState();
        if (currentCanvas) canvas = { ...currentCanvas, camera: null, taxonomyRootColors: savedCanvas?.taxonomyRootColors, taxonomyPaletteAnchor: paletteAnchor };
      }

      if (tree !== currentTreeRef.current) {
        throw new Error("The current tree changed while loading settings. Try Load Settings again.");
      }
      const rankDisplayModes = { ...savedStyles.taxonomyRankDisplayModes };
      if (!savedStyles.useAutomaticTaxonomyRankVisibility && savedTaxonomy && restoredTaxonomy) {
        // Fresh mappings can include ranks absent from the saved display.
        for (const rank of restoredTaxonomy.activeRanks) {
          if (!savedTaxonomy.activeRanks.includes(rank) && rankDisplayModes[rank] === undefined
            && savedStyles.taxonomyRankVisibility?.[rank] === undefined && savedStyles.taxonomyLabelOnlyStrandRank !== rank) {
            rankDisplayModes[rank] = "hidden";
          }
        }
      }
      applySessionSettings({
        ...savedStyles,
        customCladeRibbons: ribbons,
        taxonomyEnabled: savedTaxonomy && !restoredTaxonomy ? taxonomyEnabled : savedStyles.taxonomyEnabled,
        taxonomyRankDisplayModes: rankDisplayModes,
      }, Boolean(session.comparison?.enabled && session.comparison.newick), session.tree?.label);
      const reusedCount = reusedTaxonomy?.mappedCount ?? 0;
      const addedCount = (restoredTaxonomy?.mappedCount ?? 0) - reusedCount;
      const mappingSummary = `Reused ${reusedCount.toLocaleString()} saved ${reusedCount === 1 ? "assignment" : "assignments"} and mapped ${addedCount.toLocaleString()} additional ${addedCount === 1 ? "tip" : "tips"}.`;
      if (restoredTaxonomy && tree) {
        taxonomyMappingRevisionRef.current += 1;
        setTaxonomyMap(restoredTaxonomy);
        setTaxonomySource(taxonomyMapSource(restoredTaxonomy));
        setCustomTaxonomySelected(restoredTaxonomy.mappingOrigin === "metadata-ranks");
        setTaxonomyIdentifierMode(taxonomyMapIdentifierMode(restoredTaxonomy));
        setTaxonomyStatus(needsMapping
          ? mappingSummary
          : `Reused ${taxonomyMapSourceLabel(restoredTaxonomy)} mapping from session (${restoredTaxonomy.mappedCount.toLocaleString()} mapped tips).`);
        setTaxonomyError(null);
        setTaxonomyMappingWarning(buildTaxonomyMappingWarning(tree, restoredTaxonomy));
      }
      if ((match?.sameTips || restoredTaxonomy) && session.phylopic) restoreSessionPhyloPic(session.phylopic);
      if (canvas) {
        setSessionRestoreState(canvas);
        setSessionRestoreRequest((value) => value + 1);
      }
      const result = needsMapping && restoredTaxonomy ? "Loaded settings and mapped taxonomy for the current tree"
        : restoredTaxonomy ? "Loaded settings and reused saved taxonomy"
        : canvas && match?.sameTopology ? "Loaded settings and tree-specific view state" : "Loaded reusable settings";
      const skipped = !match?.sameTopology ? " Branch-specific state was skipped." : "";
      const mappingNote = mappingError ? ` Couldn't map the remaining tips: ${mappingError}`
        : needsMapping && !restoredTaxonomy ? " No tips could be mapped." : "";
      setSessionStatus(`${result} from ${file.name}.${skipped}${needsMapping && restoredTaxonomy ? ` ${mappingSummary}` : ""}${mappingNote}`);
    } catch (error) {
      setSessionStatus("");
      setSessionError(error instanceof Error ? error.message : String(error));
    } finally {
      setSessionLoading(false);
    }
  }, [
    applySessionSettings,
    customCladeRibbons,
    loadFullSessionFromObject,
    mapMissingSessionTaxonomy,
    parseSessionFile,
    readSessionFile,
    requestCanvasSessionState,
    restoreSessionPhyloPic,
    taxonomyEnabled,
    tree,
    treeSignature,
  ]);

  const loadFileAsTreeOrSession = useCallback(async (file: File): Promise<void> => {
    const rememberDesktopFile = async (): Promise<void> => {
      if (!window.bigTreeViewerDesktop) return;
      try {
        await window.bigTreeViewerDesktop.rememberOpenedFile(file);
      } catch {
        // Loading the file is more important than updating the convenience menu.
      }
    };
    setSessionError(null);
    setLoadState((current) => ({ ...current, error: null }));
    if (fileLooksLikeSession(file)) {
      try {
        setSessionLoading(true);
        setSessionStatus(`Reading ${file.name}...`);
        const session = await parseSessionFile(file);
        setSessionStatus(`Loading session from ${file.name}...`);
        if (!await loadFullSessionFromObject(session, file.name)) {
          throw new Error("The session file did not include a tree.");
        }
        await rememberDesktopFile();
        setSessionStatus(`Loaded session from ${file.name}.`);
      } catch (error) {
        setSessionStatus("");
        setSessionError(error instanceof Error ? error.message : String(error));
      } finally {
        setSessionLoading(false);
      }
      return;
    }
    const text = await file.text();
    try {
      await parseText(text, file.name);
      await rememberDesktopFile();
      setHideDownloadNewick(false);
    } catch {
      // parseText has already populated the user-facing load error.
    }
  }, [loadFullSessionFromObject, parseSessionFile, parseText]);

  useEffect(() => {
    const desktop = window.bigTreeViewerDesktop;
    if (!desktop) {
      return;
    }
    const openPaths = async (paths: string[]): Promise<void> => {
      for (const filePath of paths) {
        try {
          const payload = await desktop.grantFile(filePath);
          const response = await fetch(payload.url);
          if (!response.ok) {
            throw new Error(`Unable to read ${payload.name}.`);
          }
          await loadFileAsTreeOrSession(new File([await response.blob()], payload.name));
        } catch (error) {
          setSessionError(error instanceof Error ? error.message : String(error));
        }
      }
    };
    void desktop.consumePendingOpenPaths().then(openPaths).catch((error: unknown) => {
      setSessionError(error instanceof Error ? error.message : String(error));
    });
    const unsubscribe = desktop.onOpenPaths((paths) => void openPaths(paths));
    return () => {
      unsubscribe();
    };
  }, [loadFileAsTreeOrSession]);

  const onFileChange = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    await loadFileAsTreeOrSession(file);
    event.target.value = "";
  };

  const installCustomMetadataTaxonomy = useCallback((targetTree: TreeModel, table: ParsedMetadataTable, key: string, ranks: Partial<Record<TaxonomyRank, string>>): TaxonomyMapPayload => {
    const map = buildMetadataTaxonomyMap(targetTree, table.rows, key, ranks);
    if (!map.mappedCount) throw new Error("No tree tips matched the selected metadata rank columns.");
    taxonomyMappingRevisionRef.current += 1;
    setTaxonomyMap(map);
    setTaxonomyEnabled(true);
    setTaxonomyOverlayStyle("ribbons");
    setTaxonomyCollapseRank(DEFAULT_TAXONOMY_COLLAPSE_RANK);
    setUseAutomaticTaxonomyRankVisibility(false);
    setTaxonomyRankDisplayModes(Object.fromEntries(map.activeRanks.map(rank => [rank, "ribbon"])));
    setTaxonomyRankVisibility(Object.fromEntries(map.activeRanks.map(rank => [rank, true])));
    setTaxonomyError(null);
    setTaxonomyMappingWarning(buildTaxonomyMappingWarning(targetTree, map));
    setTaxonomyStatus(`Loaded custom metadata taxonomy (${map.mappedCount.toLocaleString()} mapped tips).`);
    return map;
  }, []);

  const applyLaunchMetadataMappings = useCallback((targetTree: TreeModel, metadata: BigTreeViewerLaunchPayload["metadata"]): void => {
    if (!metadata) return;
    const table = metadataTableRef.current;
    if (!table) throw new Error("Load a metadata table before applying metadata mappings.");
    const key = metadata.keyColumn || table.columns[0];
    if (!table.columns.includes(key)) throw new Error(`Unknown metadata key column: ${key}`);
    const ranks = metadata.autoRankColumns
      ? { ...inferMetadataTaxonomyRankColumns(table.columns), ...metadata.rankColumns }
      : metadata.rankColumns;
    if (ranks) {
      if (!Object.values(ranks).some(Boolean)) throw new Error("No taxonomy rank columns were detected or assigned.");
      setMetadataRankColumns(ranks);
      installCustomMetadataTaxonomy(targetTree, table, key, ranks);
    }
    if (metadata.cladeRibbons) {
      const { labelColumn, mode } = metadata.cladeRibbons;
      if (!table.columns.includes(labelColumn)) throw new Error(`Unknown ribbon label column: ${labelColumn}`);
      if (mode !== "nodes" && mode !== "tips") throw new Error("Ribbon mode must be nodes or tips.");
      const imported = buildMetadataCladeRibbons(targetTree, table.rows, key, labelColumn, mode);
      if (!imported.length) throw new Error("No clades matched the selected ribbon columns.");
      if (customCladeRibbons.filter(ribbon => !ribbon.id.startsWith("metadata-ribbon:")).length + imported.length > 200) {
        throw new Error("A tree can have up to 200 subtree ribbons.");
      }
      setCustomCladeRibbons(previous => normalizeCustomCladeRibbons([
        ...previous.filter(ribbon => !ribbon.id.startsWith("metadata-ribbon:")),
        ...imported.map(ribbon => ({ ...ribbon,
          widthPx: metadata.cladeRibbons?.widthPx ?? 22,
          labelSizePx: metadata.cladeRibbons?.labelSizePx ?? 12,
        })),
      ], targetTree.nodeCount));
    }
  }, [customCladeRibbons, installCustomMetadataTaxonomy]);

  const applyLaunchMetadata = useCallback(async (metadata: BigTreeViewerLaunchPayload["metadata"] | undefined): Promise<void> => {
    const metadataUrl = typeof metadata?.url === "string" && metadata.url.trim() ? metadata.url.trim() : "";
    if (!metadata) {
      return;
    }
    if (metadata.text || metadataUrl) {
      const metadataText = metadata.text ?? await fetchRemoteLaunchText(metadataUrl, "metadata");
      const metadataLabel = metadata.label ?? (metadataUrl ? launchLabelFromUrl(metadataUrl, "remote metadata") : "launch-metadata.csv");
      const metadataParseError = applyMetadataText(metadataText, metadataLabel, metadata.firstRowIsHeader ?? true);
      if (metadataParseError) throw metadataParseError;
    } else if (!metadataTableRef.current) {
      throw new Error("Load a CSV or TSV metadata table before configuring metadata columns.");
    }
    if (typeof metadata.enabled === "boolean") {
      setMetadataEnabled(metadata.enabled);
    }
    if (metadata.keyColumn) {
      setMetadataKeyColumn(metadata.keyColumn);
    }
    if (typeof metadata.tipLabelColumn === "string") setTipLabelMetadataColumn(metadata.tipLabelColumn);
    taxonomyDisplayNameContextRef.current = {
      table: metadataTableRef.current,
      key: metadata.keyColumn || ((metadata.text || metadataUrl) ? metadataTableRef.current?.columns[0] ?? "" : taxonomyDisplayNameContextRef.current.key),
      column: metadata.tipLabelColumn ?? ((metadata.text || metadataUrl) ? "" : taxonomyDisplayNameContextRef.current.column),
    };
    if (typeof metadata.collapseColumn === "string") setMetadataCollapseColumn(metadata.collapseColumn);
    if (typeof metadata.taxIdColumn === "string") setMetadataTaxIdColumn(metadata.taxIdColumn);
    if (metadata.rankColumns) setMetadataRankColumns(metadata.rankColumns);
    if (metadata.valueColumn) {
      setMetadataValueColumn(metadata.valueColumn);
    }
    if (metadata.colorMode === "categorical" || metadata.colorMode === "continuous" || metadata.colorMode === "date") {
      setMetadataColorMode(metadata.colorMode);
    }
    if (metadata.applyScope === "branch" || metadata.applyScope === "subtree") {
      setMetadataApplyScope(metadata.applyScope);
    }
    if (typeof metadata.labelsEnabled === "boolean") {
      setMetadataLabelsEnabled(metadata.labelsEnabled);
    }
    if (metadata.labelColumn) {
      setMetadataLabelColumn(metadata.labelColumn);
    }
    if (typeof metadata.markersEnabled === "boolean") {
      setMetadataMarkersEnabled(metadata.markersEnabled);
    }
    if (metadata.markerColumn) {
      setMetadataMarkerColumn(metadata.markerColumn);
    }
    if (typeof metadata.piesEnabled === "boolean") {
      setMetadataPiesEnabled(metadata.piesEnabled);
    }
    if (metadata.pieStartColumn) {
      setMetadataPieStartColumn(metadata.pieStartColumn);
    }
    if (metadata.pieEndColumn) {
      setMetadataPieEndColumn(metadata.pieEndColumn);
    }
    if (
      metadata.piePalette === "categorical"
      || metadata.piePalette === "viridis"
      || metadata.piePalette === "warm"
    ) {
      setMetadataPiePalette(metadata.piePalette);
    }
    const pieColorOverrides = cleanColorRecord(metadata.pieColorOverrides);
    if (pieColorOverrides) {
      setMetadataPieColorOverrides(pieColorOverrides);
    }
    if (typeof metadata.pieSizePx === "number" && Number.isFinite(metadata.pieSizePx)) {
      setMetadataPieSizePx(clampMetadataGlyphSizePercent(metadata.pieSizePx));
    }
    if (typeof metadata.reverseScale === "boolean") {
      setMetadataReverseScale(metadata.reverseScale);
    }
    if (
      metadata.continuousPalette === "blueOrange"
      || metadata.continuousPalette === "viridis"
      || metadata.continuousPalette === "redBlue"
      || metadata.continuousPalette === "tealRose"
    ) {
      setMetadataContinuousPalette(metadata.continuousPalette);
    }
    if (
      metadata.continuousTransform === "linear"
      || metadata.continuousTransform === "sqrt"
      || metadata.continuousTransform === "log"
    ) {
      setMetadataContinuousTransform(metadata.continuousTransform);
    }
    if (typeof metadata.continuousMinInput === "string") {
      setMetadataContinuousMinInput(metadata.continuousMinInput);
    }
    if (typeof metadata.continuousMaxInput === "string") {
      setMetadataContinuousMaxInput(metadata.continuousMaxInput);
    }
    const categoryColorOverrides = cleanColorRecord(metadata.categoryColorOverrides);
    if (categoryColorOverrides) {
      setMetadataCategoryColorOverrides(categoryColorOverrides);
    }
    const markerStyleOverrides = cleanMarkerStyleOverrides(metadata.markerStyleOverrides);
    if (markerStyleOverrides) {
      setMetadataMarkerStyleOverrides(markerStyleOverrides);
    }
    if (typeof metadata.markerSizePx === "number" && Number.isFinite(metadata.markerSizePx)) {
      setMetadataMarkerSizePx(clampMetadataGlyphSizePercent(metadata.markerSizePx));
    }
    if (typeof metadata.labelMaxCount === "number" && Number.isFinite(metadata.labelMaxCount)) {
      setMetadataLabelMaxCount(metadata.labelMaxCount);
    }
    if (typeof metadata.labelMinSpacingPx === "number" && Number.isFinite(metadata.labelMinSpacingPx)) {
      setMetadataLabelMinSpacingPx(metadata.labelMinSpacingPx);
    }
    if (typeof metadata.labelOffsetXPx === "number" && Number.isFinite(metadata.labelOffsetXPx)) {
      setMetadataLabelOffsetXPx(metadata.labelOffsetXPx);
    }
    if (typeof metadata.labelOffsetYPx === "number" && Number.isFinite(metadata.labelOffsetYPx)) {
      setMetadataLabelOffsetYPx(metadata.labelOffsetYPx);
    }
  }, [applyMetadataText]);

  const loadLaunchPayload = useCallback(async (payload: BigTreeViewerLaunchPayload, sourceLabel = "launch API"): Promise<LaunchLoadResult> => {
    if (typeof payload.controls?.hideDownloadNewick === "boolean") {
      setHideDownloadNewick(payload.controls.hideDownloadNewick);
    } else {
      setHideDownloadNewick(false);
    }
    const launchTaxonomyMap = normalizeLaunchTaxonomyMap(payload.taxonomy?.map);
    const launchTaxonomyProvided = launchTaxonomyMap !== undefined;
    const launchCompactTaxonomy = payload.taxonomy?.compact;
    const launchCompactTaxonomyProvided = launchCompactTaxonomy !== undefined;
    const launchTaxonomyRunMapping = payload.taxonomy?.runMapping === true;
    if ((payload.metadata?.rankColumns || payload.metadata?.autoRankColumns) && (launchTaxonomyRunMapping || launchTaxonomyProvided || launchCompactTaxonomyProvided)) {
      throw new Error("Custom metadata rank columns cannot be combined with a database or supplied taxonomy mapping.");
    }
    const metadataIdentifiers = (): { table: ParsedMetadataTable; key: string; column: string } | undefined => {
      if (!payload.metadata?.taxIdColumn) return undefined;
      if (payload.taxonomy?.source === "catalogue-of-life") throw new Error("NCBI TaxID columns require NCBI Taxonomy.");
      const table = metadataTableRef.current;
      if (!table) throw new Error("Load a metadata table before using a TaxID column.");
      return { table, key: payload.metadata.keyColumn || table.columns[0], column: payload.metadata.taxIdColumn };
    };
    const applyLaunchRankColumns = (): void => {
      const targetTree = currentTreeRef.current;
      if (!targetTree) return;
      applyLaunchMetadataMappings(targetTree, payload.metadata);
    };
    if (launchCompactTaxonomyProvided && (launchTaxonomyProvided || launchTaxonomyRunMapping)) {
      throw new Error("taxonomy.compact cannot be combined with taxonomy.map or taxonomy.runMapping.");
    }
    const launchTaxonomyLowMemoryMode = payload.taxonomy?.lowMemoryMode ?? useLowMemoryTaxonomyMapping;
    const launchTaxonomyAllowDownload = payload.taxonomy?.allowDownload === true;
    const launchTaxonomySource: TaxonomySource = payload.taxonomy?.source === "catalogue-of-life"
      ? "catalogue-of-life"
      : "ncbi";
    const launchTaxonomyIdentifierMode: TaxonomyIdentifierMode | null = launchTaxonomySource === "ncbi"
      ? payload.taxonomy?.identifierMode === "ncbi-taxid"
        ? "ncbi-taxid"
        : payload.taxonomy?.identifierMode === "scientific-name"
          ? "scientific-name"
          : null
      : "scientific-name";
    const launchTaxonomyRanks = TAXONOMY_RANKS.filter((rank) => (
      DEFAULT_TAXONOMY_RANKS.includes(rank as typeof DEFAULT_TAXONOMY_RANKS[number])
      || payload.taxonomy?.ranks?.includes(rank)
    ));
    const waitForLaunchTaxonomyMapping = (): Promise<TaxonomyMapPayload | null> | null => {
      if (!launchTaxonomyRunMapping) {
        return null;
      }
      return new Promise<TaxonomyMapPayload | null>((resolve) => {
        pendingLaunchTaxonomyMappingRef.current = {
          lowMemoryMode: launchTaxonomyLowMemoryMode,
          allowDownload: launchTaxonomyAllowDownload,
          source: launchTaxonomySource,
          identifierMode: launchTaxonomyIdentifierMode,
          ranks: launchTaxonomyRanks,
          metadataIdentifiers: metadataIdentifiers(),
          resolve,
        };
      });
    };
    const launchSession = normalizeLaunchSession(payload.session);
    const sessionUrl = typeof payload.sessionUrl === "string" && payload.sessionUrl.trim() ? payload.sessionUrl.trim() : "";
    if (launchSession || sessionUrl) {
      const session = launchSession ?? await parseSessionBytes(await fetchRemoteLaunchBytes(sessionUrl, "session"));
      const label = payload.label?.trim() || (sessionUrl ? launchLabelFromUrl(sessionUrl, "remote session") : "launch session");
      const effectiveViewMode = normalizeRequestedViewMode(payload.visual?.viewMode) ?? session.settings.viewMode;
      if (!await loadFullSessionFromObject(session, label)) {
        return { loaded: false, viewMode: effectiveViewMode, label };
      }
      await applyLaunchMetadata(payload.metadata);
      applyLaunchVisualSettings(payload.visual);
      if (launchTaxonomyProvided || launchCompactTaxonomyProvided) {
        const restoredTree = currentTreeRef.current;
        if (launchCompactTaxonomyProvided && !restoredTree) {
          throw new Error("The compact taxonomy could not be applied because the session did not load a tree.");
        }
        const suppliedTaxonomyMap = launchCompactTaxonomyProvided
          ? compactTaxonomyToMap(restoredTree!, launchCompactTaxonomy)
          : launchTaxonomyMap ?? null;
        if (suppliedTaxonomyMap) {
          setTaxonomySource(taxonomyMapSource(suppliedTaxonomyMap));
          setTaxonomyIdentifierMode(taxonomyMapIdentifierMode(suppliedTaxonomyMap));
        }
        setTaxonomyMap(suppliedTaxonomyMap);
        setTaxonomyEnabled(suppliedTaxonomyMap ? payload.visual?.taxonomyEnabled ?? true : false);
        setTaxonomyStatus(suppliedTaxonomyMap
          ? `Loaded taxonomy mapping from launch payload (${suppliedTaxonomyMap.mappedCount.toLocaleString()} mapped tips).`
          : "");
        setTaxonomyError(null);
        setTaxonomyMappingWarning(buildTaxonomyMappingWarning(restoredTree, suppliedTaxonomyMap));
      }
      const canvas = normalizeLaunchCanvasState(payload.canvas);
      if (canvas !== undefined) {
        await new Promise<void>((resolve) => {
          pendingSessionRestoreResolverRef.current = resolve;
          setSessionRestoreState(canvas);
          setSessionRestoreRequest((value) => value + 1);
        });
      }
      if (launchTaxonomyRunMapping) {
        const restoredTree = currentTreeRef.current;
        if (restoredTree) {
          const taxonomyPayload = await runStandardTaxonomyMappingForTree(
            restoredTree,
            currentTreeSignatureRef.current,
            launchTaxonomyLowMemoryMode,
            launchTaxonomyAllowDownload,
            launchTaxonomySource,
            metadataIdentifiers() ? "ncbi-taxid" : launchTaxonomyIdentifierMode ?? (treeHasNcbiTaxIdLabels(restoredTree) ? "ncbi-taxid" : "scientific-name"),
            launchTaxonomyRanks,
            metadataIdentifiers() ? buildMetadataTaxIdTips(restoredTree, metadataIdentifiers()!.table.rows, metadataIdentifiers()!.key, metadataIdentifiers()!.column) : undefined,
          );
          if (!taxonomyPayload) {
            throw new Error(taxonomyMappingFailureMessageRef.current || "Taxonomy mapping did not complete.");
          }
        }
      }
      await waitForMetadataOverlayCompletion();
      applyLaunchRankColumns();
      return { loaded: true, viewMode: effectiveViewMode, label };
    }
    await applyLaunchMetadata(payload.metadata);
    applyLaunchVisualSettings(payload.visual);
    const treeText = payload.newick?.trim()
      ? payload.newick
      : typeof payload.newickUrl === "string" && payload.newickUrl.trim()
        ? await fetchRemoteLaunchText(payload.newickUrl.trim(), "Newick")
        : "";
    if (!treeText.trim()) {
      return { loaded: false, viewMode, label: sourceLabel };
    }
    const label = payload.label?.trim()
      || (typeof payload.newickUrl === "string" && payload.newickUrl.trim()
        ? launchLabelFromUrl(payload.newickUrl.trim(), "remote Newick")
        : sourceLabel);
    const effectiveViewMode = normalizeRequestedViewMode(payload.visual?.viewMode) ?? viewMode;
    const canvas = normalizeLaunchCanvasState(payload.canvas);
    const taxonomyMappingDone = waitForLaunchTaxonomyMapping();
    const restoreApplied = canvas !== undefined || launchTaxonomyProvided || launchCompactTaxonomyProvided
      ? new Promise<void>((resolve) => {
          if (launchTaxonomyProvided) {
            pendingSessionTaxonomyRef.current = launchTaxonomyMap ?? null;
            pendingSessionTaxonomyEnabledRef.current = launchTaxonomyMap ? payload.visual?.taxonomyEnabled ?? true : false;
            pendingSessionTaxonomySourceRef.current = "launch payload";
          } else if (launchCompactTaxonomyProvided) {
            pendingCompactLaunchTaxonomyRef.current = launchCompactTaxonomy;
            pendingSessionTaxonomyEnabledRef.current = payload.visual?.taxonomyEnabled ?? true;
            pendingSessionTaxonomySourceRef.current = "launch payload";
          }
          pendingSessionCanvasStateRef.current = canvas;
          pendingSessionRestoreResolverRef.current = resolve;
        })
      : null;
    try {
      await parseText(treeText, label, payload.visual?.showGenusLabels, payload.visual?.customCladeRibbons);
      if (restoreApplied) {
        await restoreApplied;
      }
      if (taxonomyMappingDone) {
        const taxonomyPayload = await taxonomyMappingDone;
        if (!taxonomyPayload) {
          throw new Error(taxonomyMappingFailureMessageRef.current || "Taxonomy mapping did not complete.");
        }
      }
      await waitForMetadataOverlayCompletion();
      applyLaunchRankColumns();
    } catch (error) {
      if (restoreApplied) {
        pendingCompactLaunchTaxonomyRef.current = null;
        pendingSessionTaxonomyRef.current = undefined;
        pendingSessionTaxonomyEnabledRef.current = null;
        pendingSessionTaxonomySourceRef.current = "session";
        pendingSessionCanvasStateRef.current = undefined;
        pendingSessionRestoreResolverRef.current = null;
      }
      if (taxonomyMappingDone) {
        pendingLaunchTaxonomyMappingRef.current?.resolve(null);
        pendingLaunchTaxonomyMappingRef.current = null;
      }
      throw error;
    }
    return { loaded: true, viewMode: effectiveViewMode, label };
  }, [applyLaunchMetadata, applyLaunchMetadataMappings, applyLaunchVisualSettings, installCustomMetadataTaxonomy, loadFullSessionFromObject, parseText, runStandardTaxonomyMappingForTree, useLowMemoryTaxonomyMapping, viewMode, waitForMetadataOverlayCompletion]);

  const readLaunchPayloadFromUrl = useCallback((): {
    payload: BigTreeViewerLaunchPayload | null;
    waitForMessage: boolean;
    newickUrl?: string;
    sessionUrl?: string;
    hideDownloadNewick: boolean;
  } => {
    if (typeof window === "undefined") {
      return { payload: null, waitForMessage: false, hideDownloadNewick: false };
    }
    const params = new URLSearchParams(window.location.search);
    const newickUrl = params.get("btv_newick_url") ?? undefined;
    const sessionUrl = params.get("btv_session_url") ?? undefined;
    const metadataUrl = params.get("btv_metadata_url") ?? undefined;
    const hideDownloadNewick = readLaunchBoolParam(params, "btv_hide_download_newick") ?? false;
    const payload: BigTreeViewerLaunchPayload = {
      ...(parseLaunchJsonParam(params.get("btv_payload")) ?? {}),
    };
    const urlExport = readLaunchExportParam(params);
    const payloadExport = normalizeLaunchExport(payload.export);
    if (urlExport || payloadExport) {
      payload.export = urlExport ?? payloadExport;
    }
    const canvas = normalizeLaunchCanvasState(payload.canvas);
    if (canvas !== undefined) {
      payload.canvas = canvas;
    } else {
      delete payload.canvas;
    }
    const session = normalizeLaunchSession(payload.session);
    if (session) {
      payload.session = session;
    } else {
      delete payload.session;
    }
    if (payload.taxonomy && typeof payload.taxonomy === "object") {
      const taxonomyPayload = { ...payload.taxonomy };
      if ("map" in taxonomyPayload) {
        const taxonomyMap = normalizeLaunchTaxonomyMap(taxonomyPayload.map);
        if (taxonomyMap !== undefined) {
          taxonomyPayload.map = taxonomyMap;
        } else {
          delete taxonomyPayload.map;
        }
      }
      if (taxonomyPayload.runMapping === true || taxonomyPayload.map !== undefined) {
        payload.taxonomy = taxonomyPayload;
      } else {
        delete payload.taxonomy;
      }
    }
    if (sessionUrl) {
      payload.sessionUrl = sessionUrl;
    }
    if (hideDownloadNewick) {
      payload.controls = {
        ...payload.controls,
        hideDownloadNewick: true,
      };
    }
    const mapTaxonomy = readLaunchBoolParam(params, "btv_map_taxonomy");
    const allowTaxonomyDownload = readLaunchBoolParam(params, "btv_taxonomy_allow_download");
    const taxonomySourceParam = params.get("btv_taxonomy_source");
    const taxonomyIdentifierModeParam = params.get("btv_taxonomy_identifier_mode");
    if (mapTaxonomy !== undefined || params.has("btv_taxonomy_low_memory") || allowTaxonomyDownload !== undefined || taxonomySourceParam !== null || taxonomyIdentifierModeParam !== null) {
      payload.taxonomy = {
        ...payload.taxonomy,
        runMapping: mapTaxonomy ?? payload.taxonomy?.runMapping,
        lowMemoryMode: readLaunchBoolParam(params, "btv_taxonomy_low_memory") ?? payload.taxonomy?.lowMemoryMode,
        allowDownload: allowTaxonomyDownload ?? payload.taxonomy?.allowDownload,
        source: taxonomySourceParam === "catalogue-of-life"
          ? "catalogue-of-life"
          : taxonomySourceParam === "ncbi"
            ? "ncbi"
            : payload.taxonomy?.source,
        identifierMode: taxonomyIdentifierModeParam === "ncbi-taxid"
          ? "ncbi-taxid"
          : taxonomyIdentifierModeParam === "scientific-name"
            ? "scientific-name"
            : payload.taxonomy?.identifierMode,
      };
    }
    const newick = readLaunchTextParam(params, "btv_newick", "btv_newick_b64");
    const metadataText = readLaunchTextParam(params, "btv_metadata", "btv_metadata_b64");
    if (newick) {
      payload.newick = newick;
    }
    if (newickUrl) {
      payload.newickUrl = newickUrl;
    }
    if (params.get("btv_label")) {
      payload.label = params.get("btv_label") ?? undefined;
    }
    const viewModeParam = params.get("btv_view");
    const orderParam = params.get("btv_order");
    const zoomAxisModeParam = params.get("btv_zoom_axis");
    const timeAxisScaleParam = params.get("btv_time_axis");
    const cladogramMethodParam = params.get("btv_cladogram_method");
    const paletteParam = params.get("btv_palette");
    const visualParamsPresent = Boolean(
      viewModeParam
      || orderParam
      || zoomAxisModeParam
      || timeAxisScaleParam
      || paletteParam
      || params.has("btv_tip_labels")
      || params.has("btv_align_tip_labels")
      || params.has("btv_genus_labels")
      || params.has("btv_time_stripes")
      || params.has("btv_scale_bars")
      || params.has("btv_cladogram")
      || params.has("btv_cladogram_ultrametric")
      || params.has("btv_cladogram_method")
      || params.has("btv_cladogram_log_strength")
      || params.has("btv_taxonomy")
      || params.has("btv_taxonomy_branch_colors")
      || params.has("btv_rotation")
      || params.has("btv_radial_span")
      || params.has("btv_radial_opening")
      || params.has("btv_spiral_turns")
      || params.has("btv_branch_thickness")
      || params.has("btv_time_axis_log_base"),
    );
    if (visualParamsPresent) {
      payload.visual = {
        ...payload.visual,
        viewMode: viewModeParam === "radial"
          ? "circular"
          : viewModeParam === "rectangular" || viewModeParam === "circular" || viewModeParam === "fan" || viewModeParam === "spiral"
            ? viewModeParam
          : payload.visual?.viewMode,
        order: orderParam === "asc" || orderParam === "desc" || orderParam === "input"
          ? orderParam
          : payload.visual?.order,
        zoomAxisMode: zoomAxisModeParam === "both" || zoomAxisModeParam === "x" || zoomAxisModeParam === "y"
          ? zoomAxisModeParam
          : payload.visual?.zoomAxisMode,
        circularRotationDegrees: readLaunchNumberParam(params, "btv_rotation") ?? payload.visual?.circularRotationDegrees,
        radialAngularSpanDegrees: readLaunchNumberParam(params, "btv_radial_span") ?? payload.visual?.radialAngularSpanDegrees,
        radialCenterOpeningRatio: readLaunchNumberParam(params, "btv_radial_opening") ?? payload.visual?.radialCenterOpeningRatio,
        spiralTurns: readLaunchNumberParam(params, "btv_spiral_turns") ?? payload.visual?.spiralTurns,
        showTipLabels: readLaunchBoolParam(params, "btv_tip_labels") ?? payload.visual?.showTipLabels,
        alignTipLabels: readLaunchBoolParam(params, "btv_align_tip_labels") ?? payload.visual?.alignTipLabels,
        showGenusLabels: readLaunchBoolParam(params, "btv_genus_labels") ?? payload.visual?.showGenusLabels,
        showTimeStripes: readLaunchBoolParam(params, "btv_time_stripes") ?? payload.visual?.showTimeStripes,
        showScaleBars: readLaunchBoolParam(params, "btv_scale_bars") ?? payload.visual?.showScaleBars,
        showCladogram: readLaunchBoolParam(params, "btv_cladogram") ?? payload.visual?.showCladogram,
        ultrametricCladogram: readLaunchBoolParam(params, "btv_cladogram_ultrametric") ?? payload.visual?.ultrametricCladogram,
        ultrametricCladogramMethod: isUltrametricCladogramMethod(cladogramMethodParam) ? cladogramMethodParam : payload.visual?.ultrametricCladogramMethod,
        cladogramLogStrength: params.has("btv_cladogram_log_strength")
          ? normalizeCladogramLogStrength(Number(params.get("btv_cladogram_log_strength")))
          : payload.visual?.cladogramLogStrength,
        timeAxisScale: timeAxisScaleParam === "linear" || timeAxisScaleParam === "log"
          ? timeAxisScaleParam
          : payload.visual?.timeAxisScale,
        timeAxisLogBase: readLaunchNumberParam(params, "btv_time_axis_log_base") ?? payload.visual?.timeAxisLogBase,
        branchThicknessScale: readLaunchNumberParam(params, "btv_branch_thickness") ?? payload.visual?.branchThicknessScale,
        taxonomyEnabled: readLaunchBoolParam(params, "btv_taxonomy") ?? payload.visual?.taxonomyEnabled,
        taxonomyBranchColoringEnabled: readLaunchBoolParam(params, "btv_taxonomy_branch_colors") ?? payload.visual?.taxonomyBranchColoringEnabled,
        taxonomyColorPalette: paletteParam && (TAXONOMY_COLOR_PALETTE_KEYS as readonly string[]).includes(paletteParam)
          ? paletteParam as TaxonomyColorPaletteKey
          : payload.visual?.taxonomyColorPalette,
      };
    }
    const metadataColorModeParam = params.get("btv_metadata_color_mode");
    const metadataScopeParam = params.get("btv_metadata_scope");
    const metadataParamsPresent = Boolean(
      metadataText
      || metadataUrl
      || params.has("btv_metadata_label")
      || params.has("btv_metadata_header")
      || params.has("btv_metadata_enabled")
      || params.has("btv_metadata_key")
      || params.has("btv_metadata_value")
      || metadataColorModeParam
      || metadataScopeParam
      || params.has("btv_metadata_labels")
      || params.has("btv_metadata_label_column")
      || params.has("btv_metadata_markers")
      || params.has("btv_metadata_marker_column")
      || params.has("btv_metadata_pies")
      || params.has("btv_metadata_pie_start")
      || params.has("btv_metadata_pie_end")
      || params.has("btv_metadata_pie_palette")
      || params.has("btv_metadata_pie_size"),
    );
    if (metadataParamsPresent) {
      const metadataPiePaletteParam = params.get("btv_metadata_pie_palette");
      payload.metadata = {
        ...payload.metadata,
        text: metadataText ?? payload.metadata?.text,
        url: metadataUrl ?? payload.metadata?.url,
        label: params.get("btv_metadata_label") ?? payload.metadata?.label,
        firstRowIsHeader: readLaunchBoolParam(params, "btv_metadata_header") ?? payload.metadata?.firstRowIsHeader,
        enabled: readLaunchBoolParam(params, "btv_metadata_enabled") ?? payload.metadata?.enabled,
        keyColumn: params.get("btv_metadata_key") ?? payload.metadata?.keyColumn,
        valueColumn: params.get("btv_metadata_value") ?? payload.metadata?.valueColumn,
        colorMode: metadataColorModeParam === "categorical" || metadataColorModeParam === "continuous" || metadataColorModeParam === "date"
          ? metadataColorModeParam
          : payload.metadata?.colorMode,
        applyScope: metadataScopeParam === "branch" || metadataScopeParam === "subtree"
          ? metadataScopeParam
          : payload.metadata?.applyScope,
        labelsEnabled: readLaunchBoolParam(params, "btv_metadata_labels") ?? payload.metadata?.labelsEnabled,
        labelColumn: params.get("btv_metadata_label_column") ?? payload.metadata?.labelColumn,
        markersEnabled: readLaunchBoolParam(params, "btv_metadata_markers") ?? payload.metadata?.markersEnabled,
        markerColumn: params.get("btv_metadata_marker_column") ?? payload.metadata?.markerColumn,
        piesEnabled: readLaunchBoolParam(params, "btv_metadata_pies") ?? payload.metadata?.piesEnabled,
        pieStartColumn: params.get("btv_metadata_pie_start") ?? payload.metadata?.pieStartColumn,
        pieEndColumn: params.get("btv_metadata_pie_end") ?? payload.metadata?.pieEndColumn,
        piePalette: metadataPiePaletteParam === "categorical" || metadataPiePaletteParam === "viridis" || metadataPiePaletteParam === "warm"
          ? metadataPiePaletteParam
          : payload.metadata?.piePalette,
        pieSizePx: readLaunchNumberParam(params, "btv_metadata_pie_size") ?? payload.metadata?.pieSizePx,
      };
    }
    const effectiveHideDownloadNewick = hideDownloadNewick || payload.controls?.hideDownloadNewick === true;
    const hasPayload = Boolean(payload.newick || payload.newickUrl || payload.session || payload.sessionUrl || payload.metadata?.text || payload.metadata?.url || payload.taxonomy || payload.visual || payload.controls || payload.export);
    return {
      payload: hasPayload ? payload : null,
      waitForMessage: params.get("btv_api") === "1" || params.get("btv_launch") === "1",
      newickUrl,
      sessionUrl,
      hideDownloadNewick: effectiveHideDownloadNewick,
    };
  }, []);

  useEffect(() => {
    if (didAutoloadRef.current) {
      return;
    }
    didAutoloadRef.current = true;
    void (async () => {
      void deleteExpiredStagedLaunchPayloads().catch(() => undefined);
      const stagedLaunchParams = new URLSearchParams(window.location.search);
      // Older subtree links may still contain their parent's launch payload.
      // The explicitly requested subtree must win over every other launch source.
      if (stagedLaunchParams.get("subtree")) {
        await loadSubtreeFromUrl();
        return;
      }
      const windowLaunchRequested = stagedLaunchParams.get("btv_window_launch") === "1";
      if (windowLaunchRequested) {
        stagedLaunchParams.delete("btv_window_launch");
        const remainingSearch = stagedLaunchParams.toString();
        window.history.replaceState(
          window.history.state,
          "",
          `${window.location.pathname}${remainingSearch ? `?${remainingSearch}` : ""}${window.location.hash}`,
        );
        const serializedPayload = window.name;
        window.name = "";
        try {
          if (!serializedPayload.startsWith(WINDOW_LAUNCH_PREFIX)) {
            throw new Error("The one-use Big Tree Viewer launch payload was unavailable.");
          }
          const rawPayload = JSON.parse(serializedPayload.slice(WINDOW_LAUNCH_PREFIX.length)) as unknown;
          if (!rawPayload || typeof rawPayload !== "object" || Array.isArray(rawPayload)) {
            throw new Error("The one-use Big Tree Viewer launch payload was invalid.");
          }
          const payload = rawPayload as BigTreeViewerLaunchPayload;
          const result = await loadLaunchPayload(payload, "local file launch");
          if (!result.loaded) {
            throw new Error("The local file launch did not include a tree or session.");
          }
          if (payload.export) {
            queueAutomationExport(payload.export, undefined, result.viewMode, result.label);
          }
          return;
        } catch (error) {
          setLoadState({
            loading: false,
            message: "",
            error: error instanceof Error ? error.message : String(error),
          });
          return;
        }
      }
      const stagedLaunchKey = stagedLaunchParams.get("btv_staged_launch");
      if (stagedLaunchKey) {
        stagedLaunchParams.delete("btv_staged_launch");
        const remainingSearch = stagedLaunchParams.toString();
        window.history.replaceState(
          window.history.state,
          "",
          `${window.location.pathname}${remainingSearch ? `?${remainingSearch}` : ""}${window.location.hash}`,
        );
        try {
          const rawPayload = await consumeStagedLaunchPayload(stagedLaunchKey);
          if (!rawPayload || typeof rawPayload !== "object" || Array.isArray(rawPayload)) {
            throw new Error("The one-use Big Tree Viewer launch payload was unavailable or had expired.");
          }
          const payload = rawPayload as BigTreeViewerLaunchPayload;
          const result = await loadLaunchPayload(payload, "local file launch");
          if (!result.loaded) {
            throw new Error("The staged launch did not include a tree or session.");
          }
          if (payload.export) {
            queueAutomationExport(payload.export, undefined, result.viewMode, result.label);
          }
          return;
        } catch (error) {
          setLoadState({
            loading: false,
            message: "",
            error: error instanceof Error ? error.message : String(error),
          });
          return;
        }
      }
      const launch = readLaunchPayloadFromUrl();
      setHideDownloadNewick(launch.hideDownloadNewick);
      if (launch.payload) {
        try {
          const result = await loadLaunchPayload(launch.payload, "URL launch");
          if (result.loaded) {
            if (launch.payload.export) {
              queueAutomationExport(launch.payload.export, undefined, result.viewMode, result.label);
            }
            return;
          }
        } catch (error) {
          setLoadState({
            loading: false,
            message: "",
            error: error instanceof Error ? error.message : String(error),
          });
          return;
        }
      }
      if (launch.waitForMessage) {
        setLoadState({
          loading: false,
          message: "Waiting for Big Tree Viewer launch payload...",
          error: null,
        });
        return;
      }
      if (new URLSearchParams(window.location.search).get("btv_desktop_open") === "1") {
        return;
      }
      if (window.bigTreeViewerDesktop) {
        setLoadState({ loading: false, message: "", error: null });
        return;
      }
      await loadExample();
    })();
  }, [
    loadExample,
    loadLaunchPayload,
    loadSubtreeFromUrl,
    queueAutomationExport,
    readLaunchPayloadFromUrl,
  ]);

  useEffect(() => {
    if (typeof window === "undefined" || apiReadyAnnouncedRef.current) {
      return undefined;
    }
    apiReadyAnnouncedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const windowNameProbeToken = params.get("btv_window_name_probe");
    const windowNameProbe = Boolean(
      windowNameProbeToken
      && window.name === `${WINDOW_NAME_PROBE_PREFIX}${windowNameProbeToken}`,
    );
    if (windowNameProbeToken) {
      window.name = "";
      params.delete("btv_window_name_probe");
      const remainingSearch = params.toString();
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${remainingSearch ? `?${remainingSearch}` : ""}${window.location.hash}`,
      );
    }
    window.__BIG_TREE_VIEWER_API_READY__ = true;
    const readyMessage = {
      type: "big-tree-viewer:ready",
      version: 1,
      capabilities: ["window-name-launch"],
      windowNameProbe,
    };
    window.opener?.postMessage(readyMessage, "*");
    window.parent !== window && window.parent.postMessage(readyMessage, "*");
    return undefined;
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return undefined;
    }
    const handleMessage = (event: MessageEvent): void => {
      const data = event.data as { type?: string; payload?: BigTreeViewerLaunchPayload | BigTreeViewerLaunchPayload["export"] | { lowMemoryMode?: boolean; allowDownload?: boolean; source?: TaxonomySource; identifierMode?: TaxonomyIdentifierMode } } | null;
      if (!data || typeof data !== "object") {
        return;
      }
      if (data.type === "big-tree-viewer:stage-launch") {
        const replyOrigin = event.origin && event.origin !== "null" ? event.origin : "*";
        const payload = data.payload && typeof data.payload === "object"
          ? data.payload as BigTreeViewerLaunchPayload
          : null;
        if (!payload) {
          (event.source as Window | null)?.postMessage(
            { type: "big-tree-viewer:launch-stage-error", version: 1, message: "No launch payload was provided." },
            replyOrigin,
          );
          return;
        }
        void stageLaunchPayload(payload)
          .then((key) => {
            (event.source as Window | null)?.postMessage(
              { type: "big-tree-viewer:launch-staged", version: 1, key },
              replyOrigin,
            );
          })
          .catch((error) => {
            (event.source as Window | null)?.postMessage(
              { type: "big-tree-viewer:launch-stage-error", version: 1, message: error instanceof Error ? error.message : String(error) },
              replyOrigin,
            );
          });
        return;
      }
      if (data.type === "big-tree-viewer:map-taxonomy") {
        const replyOrigin = event.origin && event.origin !== "null" ? event.origin : "*";
        const request = data.payload && typeof data.payload === "object"
          ? data.payload as { lowMemoryMode?: boolean; allowDownload?: boolean; source?: TaxonomySource; identifierMode?: TaxonomyIdentifierMode; ranks?: TaxonomyRank[] }
          : {};
        if (!tree) {
          (event.source as Window | null)?.postMessage(
            { type: "big-tree-viewer:taxonomy-error", version: 1, message: "No tree is loaded." },
            replyOrigin,
          );
          return;
        }
        void runStandardTaxonomyMappingForTree(
          tree,
          treeSignature,
          request.lowMemoryMode ?? useLowMemoryTaxonomyMapping,
          request.allowDownload === true,
          request.source === "catalogue-of-life" ? "catalogue-of-life" : "ncbi",
          request.source === "catalogue-of-life"
            ? "scientific-name"
            : request.identifierMode ?? (treeHasNcbiTaxIdLabels(tree) ? "ncbi-taxid" : "scientific-name"),
          TAXONOMY_RANKS.filter((rank) => (
            DEFAULT_TAXONOMY_RANKS.includes(rank as typeof DEFAULT_TAXONOMY_RANKS[number])
            || request.ranks?.includes(rank)
          )),
        )
          .then((taxonomyMap) => {
            (event.source as Window | null)?.postMessage(
              taxonomyMap
                ? { type: "big-tree-viewer:taxonomy-mapped", version: 1, taxonomy: { map: taxonomyMap } }
                : { type: "big-tree-viewer:taxonomy-error", version: 1, message: taxonomyMappingFailureMessageRef.current || "Taxonomy mapping did not complete." },
              replyOrigin,
            );
          });
        return;
      }
      if (data.type === "big-tree-viewer:export") {
        const request = data.payload && typeof data.payload === "object"
          ? data.payload as BigTreeViewerLaunchPayload["export"]
          : data as BigTreeViewerLaunchPayload["export"];
        queueAutomationExport(request, {
          target: event.source as Window | null,
          origin: event.origin || "*",
        });
        return;
      }
      if (data.type !== "big-tree-viewer:load") {
        return;
      }
      const payload = (data.payload && typeof data.payload === "object"
        ? data.payload
        : data) as BigTreeViewerLaunchPayload;
      const replyOrigin = event.origin && event.origin !== "null" ? event.origin : "*";
      void loadLaunchPayload(payload, "message launch")
        .then((result) => {
          (event.source as Window | null)?.postMessage(
            { type: result.loaded ? "big-tree-viewer:loaded" : "big-tree-viewer:error", version: 1, message: result.loaded ? undefined : "No Newick string was provided." },
            replyOrigin,
          );
          if (result.loaded && payload.export) {
            queueAutomationExport(payload.export, {
              target: event.source as Window | null,
              origin: replyOrigin,
            }, result.viewMode, result.label);
          }
        })
        .catch((error) => {
          (event.source as Window | null)?.postMessage(
            { type: "big-tree-viewer:error", version: 1, message: error instanceof Error ? error.message : String(error) },
            replyOrigin,
          );
        });
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [loadLaunchPayload, queueAutomationExport, runStandardTaxonomyMappingForTree, tree, treeSignature, useLowMemoryTaxonomyMapping]);

  // The desktop transport calls the same application operations directly through
  // the isolated preload bridge. No external browser or public message transport.
  useEffect(() => {
    const desktop = window.bigTreeViewerDesktop;
    if (!desktop?.onAgentRequest) return;
    return desktop.onAgentRequest(request => {
      const complete = (result: unknown) => desktop.agentResult({ id: request.id, ok: true, result });
      const settle = async () => {
        await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      };
      void (async () => {
        const payload = request.payload as BigTreeViewerLaunchPayload;
        if (request.operation === "load" || request.operation === "update") {
          const defaults = captureSessionSettings() as unknown as Record<string, unknown>;
          for (const [key, value] of Object.entries(payload.visual || {})) {
            if (!(key in defaults)) throw new Error(`Unknown visual setting: ${key}`);
            if (defaults[key] !== null && defaults[key] !== undefined && typeof value !== typeof defaults[key]) {
              throw new Error(`Invalid type for visual setting: ${key}`);
            }
          }
          if (payload.visual?.viewMode && !["rectangular", "circular", "radial", "fan", "spiral"].includes(payload.visual.viewMode)) throw new Error("Unknown tree layout.");
          if (request.operation === "load") {
            // Local capabilities are resolved only on this desktop IPC path;
            // the public website API continues to accept HTTP(S) URLs only.
            if (payload.newickUrl?.startsWith("btv-file://open/")) {
              const response = await fetch(payload.newickUrl);
              if (!response.ok) throw new Error("Could not read the granted local tree file.");
              payload.newick = await response.text();
              delete payload.newickUrl;
            }
            if (payload.sessionUrl?.startsWith("btv-file://open/")) {
              const response = await fetch(payload.sessionUrl);
              if (!response.ok) throw new Error("Could not read the granted local session file.");
              payload.session = await parseSessionBytes(new Uint8Array(await response.arrayBuffer()));
              delete payload.sessionUrl;
            }
            const result = await loadLaunchPayload(payload, "desktop agent");
            if (!result.loaded) throw new Error("No tree was loaded. Supply a Newick/NEXUS tree or BTV session.");
            if (payload.visual?.viewMode === "spiral" && (currentTreeRef.current?.leafCount ?? 0) < 1000) throw new Error("Spiral layout requires at least 1,000 tips. Use circular or rectangular for this tree.");
            await settle();
            complete(result);
          } else {
            if (!tree) throw new Error("No tree is loaded.");
            if (payload.visual?.viewMode === "spiral" && tree.leafCount < 1000) throw new Error("Spiral layout requires at least 1,000 tips.");
            await applyLaunchMetadata(payload.metadata);
            applyLaunchVisualSettings(payload.visual);
            const table = metadataTableRef.current;
            if (payload.metadata?.rankColumns || payload.metadata?.autoRankColumns) {
              if (payload.taxonomy?.runMapping) throw new Error("Custom metadata ranks cannot be combined with database mapping.");
            }
            applyLaunchMetadataMappings(tree, payload.metadata);
            const metadataTaxIdColumn = payload.metadata?.taxIdColumn;
            if (metadataTaxIdColumn && payload.taxonomy?.source === "catalogue-of-life") throw new Error("NCBI TaxID columns require NCBI Taxonomy.");
            if (payload.taxonomy?.runMapping) {
              const mapped = await runStandardTaxonomyMappingForTree(tree, treeSignature,
                payload.taxonomy.lowMemoryMode ?? useLowMemoryTaxonomyMapping,
                payload.taxonomy.allowDownload === true,
                payload.taxonomy.source === "catalogue-of-life" ? "catalogue-of-life" : "ncbi",
                payload.taxonomy.source === "catalogue-of-life"
                  ? "scientific-name"
                  : metadataTaxIdColumn ? "ncbi-taxid" : payload.taxonomy.identifierMode ?? (treeHasNcbiTaxIdLabels(tree) ? "ncbi-taxid" : "scientific-name"),
                TAXONOMY_RANKS.filter((rank) => (
                  DEFAULT_TAXONOMY_RANKS.includes(rank as typeof DEFAULT_TAXONOMY_RANKS[number])
                  || payload.taxonomy?.ranks?.includes(rank)
                )), metadataTaxIdColumn && table ? buildMetadataTaxIdTips(tree, table.rows, payload.metadata?.keyColumn || table.columns[0], metadataTaxIdColumn) : undefined);
              if (!mapped) throw new Error(taxonomyMappingFailureMessageRef.current || "Taxonomy mapping failed.");
            }
            if (payload.canvas) {
              const canvas = normalizeLaunchCanvasState(payload.canvas);
              if (!canvas) throw new Error("Invalid canvas state.");
              await new Promise<void>(resolve => {
                pendingSessionRestoreResolverRef.current = resolve;
                setSessionRestoreState(canvas);
                setSessionRestoreRequest(value => value + 1);
              });
            }
            await waitForMetadataOverlayCompletion();
            await settle();
            complete({ updated: true });
          }
          return;
        }
        if (request.operation === "inspect") {
          complete({ label: loadedTreeLabel, tips: tree?.leafCount ?? 0, nodes: tree?.nodeCount ?? 0,
            layout: viewMode, ultrametric: tree?.isUltrametric, settings: captureSessionSettings(),
            taxonomy: { mappedTips: taxonomyMap?.mappedCount ?? 0, status: taxonomyStatus, warning: taxonomyMappingWarning, error: taxonomyError },
            metadata: { status: metadataStatus, error: metadataError,
              rowCount: metadataTable?.rows.length ?? 0, columns: metadataTable?.columns ?? [],
              matchedNodes: metadataOverlay.matchedNodeCount, coloredNodes: metadataOverlay.coloredNodeCount,
              collapseGroupCount: metadataDerivedView.groups.length,
              tipTableMatchedTips: metadataTipTableData?.matchedTipCount ?? 0,
              tipTableColumns: metadataTipTableData?.columns.map(column => ({ column: column.column,
                kind: column.kind, min: column.min, max: column.max, hasOtherCategories: column.hasOtherCategories })) ?? [],
              enabledCladeRibbonCount: customCladeRibbons.filter(ribbon => ribbon.enabled).length,
            },
          });
          return;
        }
        if (!tree) throw new Error("No tree is loaded.");
        if (request.operation === "export") {
          const exportRequest = request.payload as BigTreeViewerLaunchPayload["export"];
          desktopExportRepliesRef.current.set(automationExportRequestCounterRef.current + 1, request.id);
          queueAutomationExport({ ...exportRequest, delivery: "postMessage" });
          return;
        }
        if (request.operation === "save-session") {
          complete({ session: await buildCurrentSession() });
          return;
        }
        throw new Error(`Unknown desktop operation: ${request.operation}`);
      })().catch(error => desktop.agentResult({ id: request.id, ok: false, message: error instanceof Error ? error.message : String(error) }));
    });
  });

  const onMetadataFileChange = useCallback(async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setMetadataOverlayProcessing(true);
    setMetadataReadProgress(null);
    setMetadataError(null);
    setMetadataStatus(`Reading metadata from ${file.name}...`);
    await yieldToBrowserPaint();
    try {
      const text = await readTextFileWithProgress(file, setMetadataReadProgress);
      setMetadataStatus(`Parsing metadata from ${file.name}...`);
      await yieldToBrowserPaint();
      importMetadataText(text, file.name);
    } catch (error) {
      setMetadataOverlayProcessing(false);
      setMetadataReadProgress(null);
      setMetadataStatus("");
      setMetadataError(error instanceof Error ? error.message : String(error));
    } finally {
      event.target.value = "";
    }
  }, [importMetadataText]);

  const loadPastedTree = useCallback(async (): Promise<void> => {
    const text = pastedTreeText.trim();
    if (!text) {
      setLoadState({
        loading: false,
        message: "Paste a tree string first.",
        error: "No pasted tree text was provided.",
      });
      return;
    }
    pendingPasteHideRef.current = true;
    await parseText(text, "pasted tree");
    setHideDownloadNewick(false);
  }, [parseText, pastedTreeText]);

  const loadComparisonTreeText = useCallback(async (text: string, label: string): Promise<void> => {
    setComparisonLoading(true);
    setComparisonError(null);
    try {
      const parsed = await parseDetachedTree(text, "comparison tree");
      setComparisonTree(parsed);
      setComparisonTreeLabel(label);
      setComparisonEnabled(true);
      setShowIncompatibleComparisonSplits(false);
      setShowComparisonPasteInput(false);
      setPastedComparisonText("");
      setComparisonOpen(true);
    } catch (error) {
      setComparisonError(error instanceof Error ? error.message : String(error));
    } finally {
      setComparisonLoading(false);
    }
  }, [setComparisonOpen]);

  const onComparisonFileChange = useCallback(async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    await loadComparisonTreeText(await file.text(), file.name);
  }, [loadComparisonTreeText]);

  const loadPastedComparisonTree = useCallback(async (): Promise<void> => {
    const text = pastedComparisonText.trim();
    if (!text) {
      setComparisonError("Paste a Newick or NEXUS comparison tree first.");
      return;
    }
    await loadComparisonTreeText(text, "pasted comparison tree");
  }, [loadComparisonTreeText, pastedComparisonText]);

  const handleComparisonDrop = useCallback(async (event: DragEvent<HTMLDivElement>): Promise<void> => {
    event.preventDefault();
    event.stopPropagation();
    comparisonDragCounterRef.current = 0;
    setComparisonDragActive(false);
    if (comparisonLoading) {
      return;
    }
    const file = event.dataTransfer.files?.[0];
    if (file) {
      await loadComparisonTreeText(await file.text(), file.name);
      return;
    }
    const text = event.dataTransfer.getData("text/plain").trim();
    if (text) {
      await loadComparisonTreeText(text, "dropped comparison tree text");
    }
  }, [comparisonLoading, loadComparisonTreeText]);

  const rerootComparisonToMatchPrimary = useCallback((): void => {
    const candidateNode = treeComparisonTopology?.root.bestCandidateNode ?? null;
    if (!comparisonTree || candidateNode === null) {
      return;
    }
    const rerootedPayload = treeComparisonTopology?.root.bestCandidateKind === "node"
      ? rerootTreePayloadAtNode(comparisonTree, candidateNode)
      : rerootTreePayload(comparisonTree, candidateNode, "branch");
    if (!rerootedPayload) {
      setComparisonError("The comparison tree could not be rerooted on the selected matching edge.");
      return;
    }
    setComparisonTree(buildTreeModel(rerootedPayload));
    const rerootSuffix = treeComparisonTopology?.root.exactMatchAvailable
      ? "(rerooted to match)"
      : "(rerooted to closest match)";
    setComparisonTreeLabel((current) => (
      current.includes(rerootSuffix) ? current : `${current} ${rerootSuffix}`
    ));
    setComparisonError(null);
  }, [comparisonTree, treeComparisonTopology]);

  const handleDrop = useCallback(async (event: DragEvent<HTMLDivElement>): Promise<void> => {
    event.preventDefault();
    dragCounterRef.current = 0;
    setDragActive(false);
    const dataTransfer = "dataTransfer" in event ? event.dataTransfer : null;
    if (!dataTransfer) {
      return;
    }
    const file = dataTransfer.files?.[0];
    if (file) {
      if (/\.(csv|tsv)$/i.test(file.name)) {
        setMetadataOverlayProcessing(true);
        setMetadataReadProgress(null);
        setMetadataError(null);
        setMetadataStatus(`Reading metadata from ${file.name}...`);
        await yieldToBrowserPaint();
        try {
          const text = await readTextFileWithProgress(file, setMetadataReadProgress);
          setMetadataStatus(`Parsing metadata from ${file.name}...`);
          await yieldToBrowserPaint();
          importMetadataText(text, file.name);
        } catch (error) {
          setMetadataOverlayProcessing(false);
          setMetadataReadProgress(null);
          setMetadataStatus("");
          setMetadataError(error instanceof Error ? error.message : String(error));
        }
        return;
      }
      await loadFileAsTreeOrSession(file);
      return;
    }
    const plainText = dataTransfer.getData("text/plain");
    if (plainText.trim()) {
      setPastedTreeText(plainText);
      try {
        await parseText(plainText, "dropped tree text");
        setHideDownloadNewick(false);
      } catch {
        // parseText has already populated the user-facing load error.
      }
    }
  }, [importMetadataText, loadFileAsTreeOrSession, parseText]);

  const activateTaxonomyArchiveFile = useCallback(async (
    file: File,
    handle?: TaxonomyArchiveFileHandle,
    acquiredAt = file.lastModified || Date.now(),
  ): Promise<void> => {
    if (file.size <= 0) {
      throw new Error("The selected taxonomy archive is empty.");
    }
    useTaxonomyArchiveForSession(taxonomySource, file);
    const handleStorage = handle ? await linkTaxonomyArchiveFile(taxonomySource, handle) : null;
    const archiveMetadata: TaxonomyArchiveMetadata = {
      version: 1,
      source: taxonomySource,
      acquiredAt: Number.isFinite(acquiredAt) && acquiredAt > 0 ? acquiredAt : Date.now(),
      fileName: file.name || TAXONOMY_SOURCE_CONFIG[taxonomySource].suggestedFileName,
    };
    try {
      await recordTaxonomyArchiveMetadata(
        taxonomySource,
        archiveMetadata.acquiredAt,
        archiveMetadata.fileName,
      );
    } catch {
      // The archive remains usable for this session when browser storage is unavailable.
    }
    setTaxonomyCached(true);
    setTaxonomyArchiveMetadata(archiveMetadata);
    setTaxonomyArchiveFileName(file.name || TAXONOMY_SOURCE_CONFIG[taxonomySource].suggestedFileName);
    setTaxonomyLinkedFilePermission(handleStorage === "persistent" ? "granted" : null);
    setTaxonomyStatus(
      handleStorage === "persistent"
        ? `Using taxonomy file ${file.name}. Big Tree Viewer will reuse the file without storing another archive copy.`
        : handle
          ? `Using taxonomy file ${file.name} for this session. Big Tree Viewer could not retain access, so select the same file again next time.`
          : `Using taxonomy file ${file.name} for this session. Select the same file again after reloading.`,
    );
    appendDiagnostic("taxonomy-file-loaded", {
      fileName: file.name,
      sizeBytes: file.size,
      handleStorage,
      source: taxonomySource,
    });
  }, [appendDiagnostic, taxonomySource]);

  const chooseTaxonomyArchiveFile = useCallback(async (): Promise<void> => {
    setTaxonomyError(null);
    setTaxonomyLoading(true);
    try {
      const pickerWindow = window as Window & {
        showOpenFilePicker?: (options: unknown) => Promise<TaxonomyArchiveFileHandle[]>;
      };
      let handle: TaxonomyArchiveFileHandle | undefined;
      let file: File | null = null;
      if (typeof pickerWindow.showOpenFilePicker === "function") {
        try {
          [handle] = await pickerWindow.showOpenFilePicker({
            id: TAXONOMY_SOURCE_CONFIG[taxonomySource].pickerId,
            multiple: false,
            types: [{
              description: TAXONOMY_SOURCE_CONFIG[taxonomySource].archiveDescription,
              accept: { "application/zip": [".zip"], "application/octet-stream": [".zip"] },
            }],
          });
          file = handle ? await handle.getFile() : null;
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") {
            return;
          }
          if (!filePickerUnavailableInContext(error)) {
            throw error;
          }
        }
      }
      if (!file) {
        file = await chooseTaxonomyArchiveWithFileInput();
        handle = undefined;
      }
      if (file) {
        await activateTaxonomyArchiveFile(file, handle);
      }
    } catch (error) {
      setTaxonomyError(error instanceof Error ? error.message : String(error));
    } finally {
      setTaxonomyLoading(false);
    }
  }, [activateTaxonomyArchiveFile, taxonomySource]);

  const loadSavedTaxonomyArchiveFile = useCallback(async (): Promise<void> => {
    setTaxonomyError(null);
    setTaxonomyLoading(true);
    try {
      const file = await readLinkedTaxonomyArchive(taxonomySource, true);
      if (!file) {
        setTaxonomyArchiveFileName("");
        setTaxonomyLinkedFilePermission(null);
        throw new Error("Big Tree Viewer could not access the saved taxonomy file. Choose the file again or download the latest taxonomy.");
      }
      useTaxonomyArchiveForSession(taxonomySource, file);
      setTaxonomyCached(true);
      setTaxonomyArchiveFileName(file.name);
      setTaxonomyLinkedFilePermission("granted");
      setTaxonomyStatus(`Using taxonomy file ${file.name}.`);
    } catch (error) {
      setTaxonomyError(error instanceof Error ? error.message : String(error));
    } finally {
      setTaxonomyLoading(false);
    }
  }, [taxonomySource]);

  const downloadTaxonomy = useCallback(async (): Promise<void> => {
    type WritableTaxonomyFileHandle = TaxonomyArchiveFileHandle & {
      createWritable: () => Promise<{
        write: (data: Blob) => Promise<void>;
        close: () => Promise<void>;
      }>;
    };
    const pickerWindow = window as Window & {
      showSaveFilePicker?: (options: unknown) => Promise<WritableTaxonomyFileHandle>;
    };
    let saveHandle: WritableTaxonomyFileHandle | undefined;
    setTaxonomyError(null);
    try {
      if (typeof pickerWindow.showSaveFilePicker === "function") {
        try {
          saveHandle = await pickerWindow.showSaveFilePicker({
            id: TAXONOMY_SOURCE_CONFIG[taxonomySource].pickerId,
            suggestedName: TAXONOMY_SOURCE_CONFIG[taxonomySource].suggestedFileName,
            types: [{
              description: TAXONOMY_SOURCE_CONFIG[taxonomySource].archiveDescription,
              accept: { "application/zip": [".zip"], "application/octet-stream": [".zip"] },
            }],
          });
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") {
            return;
          }
          if (!filePickerUnavailableInContext(error)) {
            throw error;
          }
        }
      }
      setTaxonomyLoading(true);
      const sourceConfig = TAXONOMY_SOURCE_CONFIG[taxonomySource];
      setTaxonomyStatus(`Downloading a new ${sourceConfig.label} archive...`);
      const response = await fetch(sourceConfig.archiveUrl, { cache: "no-cache" });
      if (!response.ok) {
        throw new Error(`Taxonomy download failed with HTTP ${response.status}.`);
      }
      const archive = await response.blob();
      if (saveHandle) {
        const writable = await saveHandle.createWritable();
        await writable.write(archive);
        await writable.close();
        await activateTaxonomyArchiveFile(await saveHandle.getFile(), saveHandle, Date.now());
      } else {
        const file = new File([archive], sourceConfig.suggestedFileName, { type: archive.type || "application/zip" });
        await activateTaxonomyArchiveFile(file, undefined, Date.now());
        const url = window.URL.createObjectURL(file);
        const link = window.document.createElement("a");
        link.href = url;
        link.download = file.name;
        window.document.body.appendChild(link);
        link.click();
        window.document.body.removeChild(link);
        window.setTimeout(() => window.URL.revokeObjectURL(url), 0);
        setTaxonomyStatus(
          `Downloaded ${sourceConfig.suggestedFileName} and loaded it for this session. Select that saved file next time so another copy is not downloaded.`,
        );
      }
      appendDiagnostic("taxonomy-download-completed", {
        cacheMode: saveHandle ? "linked-file" : "session-and-download",
        sizeBytes: archive.size,
        source: taxonomySource,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setTaxonomyError(message);
      appendDiagnostic("taxonomy-download-failed", {
        message,
      });
    } finally {
      setTaxonomyLoading(false);
    }
  }, [activateTaxonomyArchiveFile, appendDiagnostic, taxonomySource]);

  const runTaxonomyMapping = useCallback(async (sourceOverride?: TaxonomySource): Promise<TaxonomyMapPayload | null> => {
    if (!tree) {
      return null;
    }
    const mappingSource = sourceOverride ?? taxonomySource;
    const requestedRanks = [...DEFAULT_TAXONOMY_RANKS, ...selectedAdditionalTaxonomyRanks];
    if (mappingSource === "ncbi" && metadataTaxIdColumn && metadataTable) {
      try {
        const tips = buildMetadataTaxIdTips(tree, metadataTable.rows, metadataKeyColumn, metadataTaxIdColumn);
        const result = await runStandardTaxonomyMappingForTree(tree, treeSignature, useLowMemoryTaxonomyMapping, true, "ncbi", "ncbi-taxid", requestedRanks, tips);
        if (result) metadataTaxIdMappingRef.current = { tree, table: metadataTable, key: metadataKeyColumn, column: metadataTaxIdColumn };
        return result;
      } catch (error) {
        setTaxonomyError(error instanceof Error ? error.message : String(error));
        return null;
      }
    }
    return await runStandardTaxonomyMappingForTree(tree, treeSignature, useLowMemoryTaxonomyMapping, true, mappingSource, taxonomyIdentifierMode, requestedRanks);
  }, [metadataTaxIdColumn, metadataTable, metadataKeyColumn, runStandardTaxonomyMappingForTree, selectedAdditionalTaxonomyRanks, taxonomyIdentifierMode, taxonomySource, tree, treeSignature, useLowMemoryTaxonomyMapping]);

  const applyCustomMetadataTaxonomy = useCallback((): void => {
    if (!tree || !metadataTable) return;
    try {
      installCustomMetadataTaxonomy(tree, metadataTable, metadataKeyColumn, customTaxonomyRankColumns);
    } catch (error) {
      setTaxonomyError(error instanceof Error ? error.message : String(error));
    }
  }, [installCustomMetadataTaxonomy, tree, metadataTable, metadataKeyColumn, customTaxonomyRankColumns]);

  const hasTaxonomyDisplayNames = Boolean(metadataTable && tipLabelMetadataColumn);
  const selectedSourceTaxonomyLoaded = Boolean(
    tree
    && taxonomyMap
    && (metadataTaxIdColumn && taxonomySource === "ncbi"
      ? taxonomyMap.mappingOrigin === "metadata-taxids" && metadataTaxIdMappingRef.current?.tree === tree
        && metadataTaxIdMappingRef.current?.table === metadataTable && metadataTaxIdMappingRef.current?.key === metadataKeyColumn
        && metadataTaxIdMappingRef.current?.column === metadataTaxIdColumn
      : hasTaxonomyDisplayNames
        ? taxonomyMap.mappingOrigin === "metadata-display-names" && metadataDisplayNameMappingRef.current?.tree === tree
          && metadataDisplayNameMappingRef.current?.table === metadataTable && metadataDisplayNameMappingRef.current?.key === metadataKeyColumn
          && metadataDisplayNameMappingRef.current?.column === tipLabelMetadataColumn
        : !taxonomyMap.mappingOrigin)
    && taxonomyMapSource(taxonomyMap) === taxonomySource
    && taxonomyMapIdentifierMode(taxonomyMap) === taxonomyIdentifierMode,
  );
  const canRemapTaxonomy = Boolean(tree && taxonomyCached && taxonomyMap
    && taxonomyMap.mappingOrigin !== "metadata-ranks" && taxonomyMapSource(taxonomyMap) === taxonomySource);
  const canLoadSelectedCachedTaxonomyMapping = Boolean(tree && !metadataTaxIdColumn
    && selectedSourceCachedTaxonomyMap && !selectedSourceTaxonomyLoaded && !canRemapTaxonomy);
  const taxonomyArchiveIsStale = Boolean(
    taxonomyCached
    && taxonomyArchiveMetadata
    && Date.now() - taxonomyArchiveMetadata.acquiredAt >= TAXONOMY_ARCHIVE_REFRESH_INTERVAL_MS,
  );

  const loadOrRunTaxonomyMapping = useCallback(async (): Promise<TaxonomyMapPayload | null> => {
    if (!tree || !treeSignature) {
      return null;
    }
    if (canLoadSelectedCachedTaxonomyMapping && selectedSourceCachedTaxonomyMap) {
      if (selectedSourceCachedTaxonomyMap.mappingOrigin === "metadata-display-names") metadataDisplayNameMappingRef.current = { tree, ...taxonomyDisplayNameContextRef.current };
      setTaxonomyMap(selectedSourceCachedTaxonomyMap);
      setTaxonomyEnabled(true);
      setTaxonomyStatus(`Loaded cached ${taxonomyMapSourceLabel(selectedSourceCachedTaxonomyMap)} mapping for this tree (${selectedSourceCachedTaxonomyMap.mappedCount.toLocaleString()} mapped tips).`);
      setTaxonomyError(null);
      setTaxonomyMappingWarning(buildTaxonomyMappingWarning(tree, selectedSourceCachedTaxonomyMap));
      void touchCachedTaxonomyMapping(await taxonomyMappingCacheKey ?? treeSignature, taxonomySource, taxonomyIdentifierMode).catch(() => {
        // A failed recency update does not invalidate a readable cached mapping.
      });
      return selectedSourceCachedTaxonomyMap;
    }
    setTaxonomyMappingActionPending(true);
    try {
      return await runTaxonomyMapping();
    } finally {
      setTaxonomyMappingActionPending(false);
    }
  }, [canLoadSelectedCachedTaxonomyMapping, runTaxonomyMapping, selectedSourceCachedTaxonomyMap, taxonomyIdentifierMode, taxonomySource, tree, treeSignature, taxonomyMappingCacheKey]);

  const selectTaxonomySource = useCallback((source: TaxonomySource): void => {
    if (source === taxonomySource) {
      return;
    }
    setTaxonomySource(source);
    if (source !== "ncbi") {
      setTaxonomyIdentifierMode("scientific-name");
    }
    setTaxonomyCached(null);
    setTaxonomyArchiveFileName("");
    setTaxonomyLinkedFilePermission(null);
    setTaxonomyError(null);
  }, [taxonomySource]);

  const selectTaxonomyIdentifierMode = useCallback((identifierMode: TaxonomyIdentifierMode): void => {
    if (identifierMode === taxonomyIdentifierMode) {
      return;
    }
    setTaxonomyIdentifierMode(identifierMode);
    setTaxonomyError(null);
    setTaxonomyStatus("");
  }, [taxonomyIdentifierMode]);

  const retrievePhyloPicForVisibleTaxa = useCallback(async (): Promise<void> => {
    if (!taxonomyEnabled || !viewTaxonomyMap) {
      setPhyloPicError("Run taxonomy mapping and show taxonomy overlays before retrieving silhouettes.");
      return;
    }
    const renderDebug = window.__BIG_TREE_VIEWER_CANVAS_TEST__?.getRenderDebug?.() as {
      width?: number;
      height?: number;
    } | null | undefined;
    const viewportWidth = Number.isFinite(renderDebug?.width) ? Number(renderDebug?.width) : 0;
    const viewportHeight = Number.isFinite(renderDebug?.height) ? Number(renderDebug?.height) : 0;
    const hitboxIntersectsCanvas = (hitbox: Record<string, unknown>): boolean => {
      if (viewportWidth <= 0 || viewportHeight <= 0) {
        return true;
      }
      const width = typeof hitbox.width === "number" ? hitbox.width : 0;
      const height = typeof hitbox.height === "number" ? hitbox.height : 0;
      if (width <= 0 || height <= 0) {
        return false;
      }
      let left = 0;
      let right = 0;
      let top = 0;
      let bottom = 0;
      if (hitbox.kind === "rotated") {
        const x = typeof hitbox.x === "number" ? hitbox.x : 0;
        const y = typeof hitbox.y === "number" ? hitbox.y : 0;
        const radius = Math.hypot(width, height) * 0.5;
        left = x - radius;
        right = x + radius;
        top = y - radius;
        bottom = y + radius;
      } else {
        left = typeof hitbox.x === "number" ? hitbox.x : 0;
        top = typeof hitbox.y === "number" ? hitbox.y : 0;
        right = left + width;
        bottom = top + height;
      }
      const margin = 4;
      return right >= -margin
        && left <= viewportWidth + margin
        && bottom >= -margin
        && top <= viewportHeight + margin;
    };
    const hitboxes = window.__BIG_TREE_VIEWER_CANVAS_TEST__?.getLabelHitboxes() ?? [];
    const taxonomyLabels = hitboxes.filter((hitbox): hitbox is Record<string, unknown> & {
      text: string;
      taxonomyRank: TaxonomyRank;
    } => (
      hitbox.labelKind === "taxonomy"
      && typeof hitbox.text === "string"
      && hitbox.text.trim().length > 0
      && typeof hitbox.taxonomyRank === "string"
      && TAXONOMY_RANKS.includes(hitbox.taxonomyRank as TaxonomyRank)
      && typeof hitbox.width === "number"
      && typeof hitbox.height === "number"
      && hitbox.width >= 18
      && hitbox.height >= 4
      && hitboxIntersectsCanvas(hitbox)
    ));
    const selectedRanks = TAXONOMY_RANKS.filter((rank) => phylopicRankSelection[rank]);
    if (selectedRanks.length === 0) {
      setPhyloPicError("Select at least one taxonomy rank before retrieving silhouettes.");
      return;
    }
    const visibleRankSet = new Set(phylopicViewportRanks);
    const targetRanks = selectedRanks.filter((rank) => (
      phylopicViewportRanks.length === 0
        ? viewTaxonomyMap.activeRanks.includes(rank)
        : visibleRankSet.has(rank)
    ));
    if (targetRanks.length === 0) {
      setPhyloPicError("None of the selected taxonomy ranks is currently visible in the taxonomy overlays.");
      return;
    }
    const candidateByKey = new Map<string, { candidate: PhyloPicCandidate; priority: number }>();
    for (const hitbox of taxonomyLabels) {
      const rank = hitbox.taxonomyRank;
      if (!targetRanks.includes(rank)) {
        continue;
      }
      const taxId = viewTaxonomyMap.source !== "catalogue-of-life"
        && typeof hitbox.taxonomyTaxId === "number"
        && Number.isFinite(hitbox.taxonomyTaxId)
        ? hitbox.taxonomyTaxId
        : null;
      const taxonLabel = hitbox.text.trim();
      const key = `${rank}:${taxonLabel}:${taxId ?? ""}`;
      const width = typeof hitbox.width === "number" ? hitbox.width : 0;
      const height = typeof hitbox.height === "number" ? hitbox.height : 0;
      const priority = width * height;
      const current = candidateByKey.get(key);
      if (!current || priority > current.priority) {
        candidateByKey.set(key, {
          candidate: { key, taxonLabel, rank, taxId },
          priority,
        });
      }
    }
    if (candidateByKey.size === 0) {
      setPhyloPicError("No visible taxonomy labels were found for the selected taxonomy ranks.");
      return;
    }
    const existingKeys = new Set(phylopicSilhouettes.map((silhouette) => silhouette.key));
    const candidates = Array.from(candidateByKey.values())
      .sort((left, right) => right.priority - left.priority)
      .map((entry) => entry.candidate)
      .filter((candidate) => !existingKeys.has(candidate.key));
    const alreadyShownCount = candidateByKey.size - candidates.length;
    if (candidates.length === 0) {
      setPhyloPicEnabled(true);
      setPhyloPicStatus(`All ${candidateByKey.size.toLocaleString()} visible target taxon label${candidateByKey.size === 1 ? "" : "s"} already have silhouettes in the current view.`);
      setPhyloPicError(null);
      return;
    }
    setPhyloPicRetrieving(true);
    setPhyloPicEnabled(true);
    setPhyloPicError(null);
    phylopicCancelRequestedRef.current = false;
    try {
      const cached: PhyloPicSilhouette[] = [];
      const uncached: PhyloPicCandidate[] = [];
      for (const candidate of candidates) {
        const cachedSilhouette = readCachedPhyloPicSilhouette(candidate);
        if (cachedSilhouette) {
          cached.push(cachedSilhouette);
        } else {
          uncached.push(candidate);
        }
      }
      const toFetch = uncached.slice(0, PHYLOPIC_MAX_RETRIEVE_PER_CLICK);
      setPhyloPicStatus(
        uncached.length > toFetch.length
          ? `Found ${candidateByKey.size.toLocaleString()} visible target label${candidateByKey.size === 1 ? "" : "s"}: ${alreadyShownCount.toLocaleString()} already shown, ${cached.length.toLocaleString()} cache hit${cached.length === 1 ? "" : "s"}, ${uncached.length.toLocaleString()} uncached. Retrieving ${toFetch.length.toLocaleString()} this batch.`
          : `Found ${candidateByKey.size.toLocaleString()} visible target label${candidateByKey.size === 1 ? "" : "s"}: ${alreadyShownCount.toLocaleString()} already shown, ${cached.length.toLocaleString()} cache hit${cached.length === 1 ? "" : "s"}. Retrieving ${toFetch.length.toLocaleString()} uncached silhouette${toFetch.length === 1 ? "" : "s"}...`,
      );
      const retrieved: PhyloPicSilhouette[] = [];
      const noResultLabels: string[] = [];
      const failedLabels: string[] = [];
      let rateLimited = false;
      let cancelled = false;
      for (let index = 0; index < toFetch.length; index += 1) {
        if (phylopicCancelRequestedRef.current) {
          cancelled = true;
          break;
        }
        const candidate = toFetch[index];
        setPhyloPicStatus(`Retrieving PhyloPic silhouettes (${index + 1}/${toFetch.length}): ${candidate.taxonLabel}`);
        if (index > 0 && toFetch.length > 25) {
          await sleep(index % 25 === 0 ? 800 : 120);
          if (phylopicCancelRequestedRef.current) {
            cancelled = true;
            break;
          }
        }
        try {
          const silhouette = await retrievePhyloPicSilhouette(candidate);
          if (silhouette) {
            retrieved.push(silhouette);
          } else {
            noResultLabels.push(candidate.taxonLabel);
          }
        } catch (error) {
          if (error instanceof PhyloPicRateLimitError) {
            rateLimited = true;
            setPhyloPicStatus(`PhyloPic rate limit reached. Pausing for ${Math.ceil(error.retryAfterMs / 1000).toLocaleString()} seconds before stopping this batch.`);
            await sleep(error.retryAfterMs);
            break;
          }
          failedLabels.push(candidate.taxonLabel);
        }
      }
      const additions = [...cached, ...retrieved];
      if (additions.length > 0) {
        setPhyloPicSilhouettes((current) => {
          const byKey = new Map(current.map((silhouette) => [silhouette.key, silhouette]));
          for (const silhouette of additions) {
            byKey.set(silhouette.key, silhouette);
            const tried = phylopicTriedImageUuidsByKeyRef.current.get(silhouette.key) ?? new Set<string>();
            tried.add(silhouette.imageUuid);
            phylopicTriedImageUuidsByKeyRef.current.set(silhouette.key, tried);
          }
          return Array.from(byKey.values());
        });
      }
      setPhyloPicStatus(
        cancelled
          ? `Cancelled PhyloPic retrieval${additions.length > 0 ? ` after adding ${additions.length.toLocaleString()} silhouette${additions.length === 1 ? "" : "s"}.` : "."}`
          : additions.length > 0
          ? `Visible targets: ${candidateByKey.size.toLocaleString()}; already shown: ${alreadyShownCount.toLocaleString()}; cache hits: ${cached.length.toLocaleString()}; fetched: ${retrieved.length.toLocaleString()}; no result: ${noResultLabels.length.toLocaleString()}; failed: ${failedLabels.length.toLocaleString()}${rateLimited ? "; stopped after the PhyloPic rate limit paused this batch." : "."}`
          : `No publication-compatible PhyloPic silhouettes were found for the visible target taxa${noResultLabels.length > 0 ? ` (${noResultLabels.slice(0, 6).join(", ")}${noResultLabels.length > 6 ? ", ..." : ""})` : ""}${failedLabels.length > 0 ? `; failed requests: ${failedLabels.slice(0, 6).join(", ")}${failedLabels.length > 6 ? ", ..." : ""}` : ""}.`,
      );
    } finally {
      setPhyloPicRetrieving(false);
      phylopicCancelRequestedRef.current = false;
    }
  }, [phylopicRankSelection, phylopicSilhouettes, phylopicViewportRanks, taxonomyEnabled, viewTaxonomyMap]);

  const removePhyloPicSilhouette = useCallback((silhouette: PhyloPicSilhouette): void => {
    deleteCachedPhyloPicSilhouette({
      key: silhouette.key,
      taxonLabel: silhouette.taxonLabel,
      rank: silhouette.rank,
      taxId: typeof silhouette.taxId === "number" ? silhouette.taxId : null,
    });
    setPhyloPicSilhouettes((current) => current.filter((item) => item.key !== silhouette.key));
    phylopicTriedImageUuidsByKeyRef.current.delete(silhouette.key);
    setPhyloPicStatus(`Removed PhyloPic silhouette for ${silhouette.taxonLabel}.`);
    setPhyloPicError(null);
  }, []);

  const tryAnotherPhyloPicSilhouette = useCallback((silhouette: PhyloPicSilhouette): void => {
    if (phylopicRetrieving) {
      setPhyloPicError("PhyloPic retrieval is already running.");
      return;
    }
    const candidate: PhyloPicCandidate = {
      key: silhouette.key,
      taxonLabel: silhouette.taxonLabel,
      rank: silhouette.rank,
      taxId: typeof silhouette.taxId === "number" ? silhouette.taxId : null,
    };
    void (async () => {
      setPhyloPicRetrieving(true);
      setPhyloPicError(null);
      setPhyloPicStatus(`Trying another PhyloPic silhouette for ${silhouette.taxonLabel}...`);
      try {
        const triedImageUuids = phylopicTriedImageUuidsByKeyRef.current.get(candidate.key) ?? new Set<string>();
        triedImageUuids.add(silhouette.imageUuid);
        phylopicTriedImageUuidsByKeyRef.current.set(candidate.key, triedImageUuids);
        const replacement = await retrievePhyloPicSilhouette(candidate, triedImageUuids);
        if (!replacement) {
          setPhyloPicStatus(`No alternate publication-compatible PhyloPic silhouette was found for ${silhouette.taxonLabel}.`);
          return;
        }
        triedImageUuids.add(replacement.imageUuid);
        setPhyloPicSilhouettes((current) => {
          const byKey = new Map(current.map((item) => [item.key, item]));
          byKey.set(replacement.key, replacement);
          return Array.from(byKey.values());
        });
        setPhyloPicStatus(`Replaced PhyloPic silhouette for ${silhouette.taxonLabel}.`);
      } catch (error) {
        setPhyloPicStatus("");
        setPhyloPicError(error instanceof Error ? error.message : String(error));
      } finally {
        setPhyloPicRetrieving(false);
      }
    })();
  }, [phylopicRetrieving]);

  const stepSearch = (direction: -1 | 1): void => {
    if (searchResults.length === 0) {
      return;
    }
    setSearchZoomLocked(false);
    setActiveSearchIndex((current) => {
      const next = current + direction;
      if (next < 0) {
        return searchResults.length - 1;
      }
      if (next >= searchResults.length) {
        return 0;
      }
      return next;
    });
  };

  const updateFigureStyle = useCallback((
    labelClass: LabelStyleClass,
    field: keyof FigureStyleSettings[LabelStyleClass],
    value: FontFamilyKey | PolarLabelOrientation | TipLabelOverflowMode | number | boolean,
  ): void => {
    setFigureStyles((current) => ({
      ...current,
      [labelClass]: {
        ...current[labelClass],
        [field]: value,
      },
    }));
  }, []);

  const resetFigureStyles = useCallback((): void => {
    setFigureStyles(cloneDefaultFigureStyles());
    setShowTipLabels(true);
    setGenusLabelsVisible(false);
    pendingAutoGenusLabelsTreeRef.current = taxonomyEnabled ? null : tree;
    setShowInternalNodeLabels(false);
    setShowBootstrapLabels(false);
    setShowNodeHeightLabels(false);
    setShowScaleBars(true);
    setShowCladogram(false);
    setUltrametricCladogram(false);
    setUltrametricCladogramMethod(DEFAULT_ULTRAMETRIC_CLADOGRAM_METHOD);
    setCladogramLogStrength(DEFAULT_CLADOGRAM_LOG_STRENGTH);
    setShowTimeStripes(true);
    setTaxonomyColorJitter(DEFAULT_TAXONOMY_COLOR_JITTER);
    setTaxonomyColorPalette(DEFAULT_TAXONOMY_COLOR_PALETTE);
    setTaxonomyCustomPaletteInput("");
    setTaxonomyColorRootRank(DEFAULT_TAXONOMY_COLOR_ROOT_RANK);
    setTaxonomyColorJitterRank(DEFAULT_TAXONOMY_COLOR_JITTER_RANK);
    setTaxonomyBranchColoringEnabled(DEFAULT_TAXONOMY_BRANCH_COLORING_ENABLED);
    setTaxonomyOverlayStyle(DEFAULT_TAXONOMY_OVERLAY_STYLE);
    setUseAutomaticTaxonomyRankVisibility(true);
    setTaxonomyRankVisibility({});
    setTaxonomyRankDisplayModes({});
    setTaxonomyCollapseRank(DEFAULT_TAXONOMY_COLLAPSE_RANK);
    setBranchThicknessScale(DEFAULT_BRANCH_THICKNESS_SCALE);
    setShowIntermediateScaleTicks(DEFAULT_SHOW_INTERMEDIATE_SCALE_TICKS);
    setTimeAxisScale(DEFAULT_TIME_AXIS_SCALE);
    setTimeAxisLogBase(DEFAULT_TIME_AXIS_LOG_BASE);
    setTimeAxisLogBaseDraft(DEFAULT_TIME_AXIS_LOG_BASE);
    setExtendRectScaleToTick(DEFAULT_EXTEND_RECT_SCALE_TO_TICK);
    setShowScaleZeroTick(DEFAULT_SHOW_SCALE_ZERO_TICK);
    setShowMyaTimeUnit(DEFAULT_SHOW_MYA_TIME_UNIT);
    setCustomTimeUnit("");
    setScaleTickIntervalInput("");
    setUseAutoCircularCenterScaleAngle(true);
    setCircularCenterScaleAngleDegrees(DEFAULT_CIRCULAR_CENTER_SCALE_ANGLE_DEGREES);
    setShowCircularCenterRadialScaleBar(DEFAULT_SHOW_CIRCULAR_CENTER_RADIAL_SCALE_BAR);
    setRadialAngularSpanDegrees(DEFAULT_RADIAL_ANGULAR_SPAN_DEGREES);
    setRadialCenterOpeningRatio(DEFAULT_RADIAL_CENTER_OPENING_RATIO);
    setSpiralTurns(DEFAULT_SPIRAL_TURNS);
    setTimeStripeStyle(DEFAULT_TIME_STRIPE_STYLE);
    setTimeStripeLineWeight(DEFAULT_TIME_STRIPE_LINE_WEIGHT);
    setShowNodeErrorBars(DEFAULT_SHOW_NODE_ERROR_BARS);
    setErrorBarStyle(DEFAULT_ERROR_BAR_STYLE);
    setErrorBarColor(DEFAULT_ERROR_BAR_COLOR);
    setErrorBarOpacity(DEFAULT_ERROR_BAR_OPACITY);
    setErrorBarShowNodeDot(DEFAULT_ERROR_BAR_SHOW_NODE_DOT);
    setErrorBarThicknessPx(DEFAULT_ERROR_BAR_THICKNESS_PX);
    setErrorBarCapSizePx(DEFAULT_ERROR_BAR_CAP_SIZE_PX);
    setAlignTipLabels(false);
    setTipLabelMetadataColumn("");
    setActiveLabelStylePopover(null);
    setVisualResetRequest((current) => current + 1);
  }, [taxonomyEnabled, tree]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    window.__BIG_TREE_VIEWER_APP_TEST__ = {
      getState: () => ({
        treeLoaded: tree !== null && !sessionLoading,
        treeSignature,
        loading: loadState.loading || sessionLoading,
        loadError: loadState.error,
        viewMode,
        order,
        timeAxisScale,
        showTipLabels,
        alignTipLabels,
        showGenusLabels,
        taxonomySource,
        taxonomyEnabled,
        taxonomyStatus,
        taxonomyError,
        taxonomyCached,
        selectedSourceMappingCacheChecked,
        canLoadSelectedCachedTaxonomyMapping,
        selectedSourceTaxonomyLoaded,
        taxonomyLoading,
        taxonomyLowMemoryMode: useLowMemoryTaxonomyMapping,
        taxonomyBranchColoringEnabled,
        taxonomyRankVisibility,
        collapsibleTaxonomyRanks,
        taxonomyCollapseRank,
        taxonomyCollapseHasLowerRankFallbackLabels,
        taxonomyColorJitter,
        taxonomyColorPalette,
        taxonomyCustomPaletteColorCount: customTaxonomyPaletteColors.length,
        taxonomyColorRootRank,
        taxonomyColorJitterRank,
        taxonomyMappedCount: viewTaxonomyMap?.mappedCount ?? 0,
        customCladeRibbons,
        metadataEnabled,
        metadataLegendEnabled,
        metadataLegendPosition,
        metadataLegendPlacement,
        metadataLegendComponents,
        metadataFileName,
        metadataRowCount: metadataTable?.rows.length ?? 0,
        metadataKeyColumn,
        tipLabelMetadataColumn,
        metadataCollapseColumn,
        metadataCollapseGroupCount: metadataDerivedView.groups.length,
        metadataTaxIdColumn,
        metadataRankColumns,
        metadataValueColumn,
        metadataColorMode,
        metadataApplyScope,
        metadataContinuousPalette,
        metadataContinuousTransform,
        metadataContinuousMin,
        metadataContinuousMax,
        metadataContinuousLegend: metadataOverlay.continuousLegend,
        metadataOverlayProcessing,
        metadataLabelsEnabled,
        metadataLabelColumn,
        metadataMarkersEnabled,
        metadataMarkerColumn,
        metadataMarkerSizePx,
        metadataPiesEnabled,
        metadataPieNodeCount: metadataPieOverlay.pieNodeCount,
        metadataPieStartColumn,
        metadataPieEndColumn,
        metadataPiePalette,
        metadataPieSizePx,
        metadataTipTableEnabled,
        metadataTipTableMode,
        metadataTipTableCellStyle,
        metadataTipTableBinaryStyle,
        metadataTipTableTextStyle,
        metadataTipTableColumns,
        metadataTipTablePalette,
        metadataTipTableBarWidthPx,
        metadataTipTableCellWidthPx,
        metadataTipTableHeaderFontSizePx,
        metadataTipTablePlacement,
        metadataTipTableMatchedTipCount: metadataTipTableData?.matchedTipCount ?? 0,
        metadataLabelMaxCount,
        metadataLabelMinSpacingPx,
        metadataLabelOffsetXPx,
        metadataLabelOffsetYPx,
        metadataMatchedRowCount: metadataOverlay.matchedRowCount,
        metadataMatchedNodeCount: metadataOverlay.matchedNodeCount,
        metadataColoredNodeCount: metadataOverlay.coloredNodeCount,
        metadataLabeledNodeCount: metadataLabelOverlay.labeledNodeCount,
        metadataMarkedNodeCount: metadataMarkerOverlay.markedNodeCount,
        showInternalNodeLabels,
        showBootstrapLabels,
        showNodeHeightLabels,
        showCladogram,
        ultrametricCladogram,
        ultrametricCladogramMethod,
        cladogramLogStrength,
        figureStyles,
        branchThicknessScale,
        showIntermediateScaleTicks,
        extendRectScaleToTick,
        showScaleZeroTick,
        scaleTickInterval,
        circularCenterScaleAngleDegrees: effectiveCircularCenterScaleAngleDegrees,
        circularCenterScaleAngleAuto: useAutoCircularCenterScaleAngle,
        showCircularCenterRadialScaleBar,
        radialAngularSpanDegrees,
        radialCenterOpeningRatio,
        spiralTurns,
        viewerLeftOcclusionPx,
        taxonomyRankVisibilityAuto: useAutomaticTaxonomyRankVisibility,
        taxonomyRankDisplayModes,
        timeStripeStyle,
        timeStripeLineWeight,
        showNodeErrorBars,
        errorBarStyle,
        errorBarColor,
        errorBarOpacity,
        errorBarShowNodeDot,
        errorBarThicknessPx,
        errorBarCapSizePx,
        nodeIntervalCount: viewTree?.nodeIntervalCount ?? 0,
        maxDepth: viewTree?.maxDepth ?? null,
        rootAge: viewTree?.rootAge ?? null,
        isUltrametric: viewTree?.isUltrametric ?? false,
        searchQuery,
        activeSearchIndex,
        activeSearchResult: activeSearchResult
          ? {
            kind: activeSearchResult.kind,
            displayName: activeSearchResult.displayName,
            rank: activeSearchResult.rank ?? null,
            key: activeSearchResult.key ?? null,
            node: activeSearchResult.node,
          }
          : null,
        searchResults: searchResults.map((result) => ({
          kind: result.kind,
          displayName: result.displayName,
          rank: result.rank ?? null,
          key: result.key ?? null,
          node: result.node,
        })),
      }),
      setViewMode: selectViewMode,
      setRadialAngularSpanDegreesForTest: (value: number) => {
        setViewMode("circular");
        setRadialAngularSpanDegrees(Math.max(MIN_RADIAL_ANGULAR_SPAN_DEGREES, Math.min(MAX_RADIAL_ANGULAR_SPAN_DEGREES, value)));
      },
      setRadialCenterOpeningRatioForTest: (value: number) => {
        setViewMode("circular");
        setRadialCenterOpeningRatio(Math.max(0, Math.min(MAX_RADIAL_CENTER_OPENING_RATIO, value)));
      },
      setOrder,
      setShowTipLabels,
      setAlignTipLabels,
      setShowGenusLabels,
      setShowInternalNodeLabels,
      setShowBootstrapLabels,
      setShowNodeHeightLabels,
      setTaxonomyEnabled,
      setTaxonomyBranchColoringEnabled,
      setTaxonomyRankVisibilityForTest: (rank: TaxonomyRank, visible: boolean) => {
        setUseAutomaticTaxonomyRankVisibility(false);
        setTaxonomyRankDisplayModes((current) => ({
          ...current,
          [rank]: visible ? "ribbon" : "hidden",
        }));
        setTaxonomyRankVisibility((current) => ({
          ...current,
          [rank]: visible,
        }));
      },
      setTaxonomyRankDisplayModeForTest: (rank: TaxonomyRank, mode: TaxonomyRankDisplayMode) => {
        setUseAutomaticTaxonomyRankVisibility(false);
        setTaxonomyRankDisplayModes((current) => ({
          ...current,
          [rank]: mode,
        }));
        setTaxonomyRankVisibility((current) => ({
          ...current,
          [rank]: mode !== "hidden",
        }));
      },
      setTaxonomyRankVisibilityAutoForTest: (enabled: boolean) => {
        setUseAutomaticTaxonomyRankVisibility(enabled);
      },
      setTaxonomyCollapseRankForTest: setTaxonomyCollapseRank,
      setTaxonomyColorJitterForTest: setTaxonomyColorJitter,
      setTaxonomyColorPaletteForTest: setTaxonomyColorPalette,
      setTaxonomyColorRootRankForTest: setTaxonomyColorRootRank,
      setTaxonomyColorJitterRankForTest: setTaxonomyColorJitterRank,
      setBranchThicknessScaleForTest: setBranchThicknessScale,
      setShowIntermediateScaleTicks,
      setShowTimeStripes,
      setExtendRectScaleToTick,
      setShowScaleZeroTick,
      setShowMyaTimeUnit,
      setCustomTimeUnit,
      setScaleTickIntervalInput,
      setCircularCenterScaleAngleDegrees: (value: number) => {
        setUseAutoCircularCenterScaleAngle(false);
        setCircularCenterScaleAngleDegrees(value);
      },
      setUseAutoCircularCenterScaleAngle: (enabled: boolean) => {
        if (!enabled) {
          setCircularCenterScaleAngleDegrees(effectiveCircularCenterScaleAngleDegrees);
        }
        setUseAutoCircularCenterScaleAngle(enabled);
      },
      setShowCircularCenterRadialScaleBar,
      setSpiralTurnsForTest: setSpiralTurns,
      setTimeStripeStyle,
      setTimeAxisScale,
      setTimeAxisLogBase,
      setTimeStripeLineWeight,
      setShowNodeErrorBars,
      setErrorBarStyle,
      setErrorBarColor,
      setErrorBarOpacity,
      setErrorBarShowNodeDot,
      setErrorBarThicknessPx,
      setErrorBarCapSizePx,
      setMetadataEnabled,
      setSearchQuery,
      setCircularRotationDegreesForTest: setCircularRotationDegrees,
      setTaxonomyMapForTest: (payload: TaxonomyMapPayload | null) => {
        setTaxonomyMap(payload);
        setTaxonomyEnabled(Boolean(payload));
      },
      importMetadataTextForTest: (text: string, label = "test-metadata.csv") => {
        importMetadataText(text, label);
        setMetadataEnabled(true);
      },
      clearMetadataForTest: () => {
        clearMetadata();
      },
      setMetadataKeyColumn,
      setMetadataValueColumn,
      setMetadataColorMode,
      setMetadataCategoryColorOverridesForTest: setMetadataCategoryColorOverrides,
      setMetadataApplyScope,
      setMetadataReverseScale,
      setMetadataContinuousPalette,
      setMetadataContinuousTransform,
      setMetadataContinuousMinInput,
      setMetadataContinuousMaxInput,
      setMetadataLabelsEnabled,
      setMetadataLabelColumn,
      setMetadataMarkersEnabled,
      setMetadataMarkerColumn,
      setMetadataMarkerSizePx,
      setMetadataPiesEnabled,
      setMetadataPieStartColumn,
      setMetadataPieEndColumn,
      setMetadataTipTableEnabled,
      setMetadataTipTableMode,
      setMetadataTipTableCellStyle,
      setMetadataTipTableBinaryStyle,
      setMetadataTipTableTextStyle,
      setMetadataTipTableColumns,
      setMetadataLabelMaxCount,
      setMetadataLabelMinSpacingPx,
      setMetadataLabelOffsetXPx,
      setMetadataLabelOffsetYPx,
      setFigureStyleForTest: (labelClass: LabelStyleClass, field: keyof LabelStyleSettings, value: string | number | boolean) => {
        updateFigureStyle(labelClass, field, value as FontFamilyKey | PolarLabelOrientation | TipLabelOverflowMode | number | boolean);
      },
      runRealTaxonomyMappingForTest: async () => {
        const archive = await getCachedTaxonomyArchive(taxonomySource);
        if (!archive) {
          await downloadTaxonomy();
        }
        await runTaxonomyMapping();
      },
      downloadTaxonomyForTest: async () => {
        await downloadTaxonomy();
      },
      runTaxonomyMappingForTest: async () => {
        await runTaxonomyMapping();
      },
      getTaxonomyMapForTest: () => viewTaxonomyMap,
      setMockTaxonomy: () => {
        if (!tree) {
          return;
        }
        setTaxonomyMap(buildMockTaxonomyMap(tree));
        setTaxonomyEnabled(true);
      },
      cacheMockTaxonomy: async () => {
        if (!tree || !treeSignature) {
          return;
        }
        await putCachedTaxonomyMapping(treeSignature, buildMockTaxonomyMap(tree));
      },
      cacheCurrentTaxonomyForTest: async (source: TaxonomySource) => {
        if (!taxonomyMap || !treeSignature) {
          return;
        }
        await putCachedTaxonomyMapping(treeSignature, { ...taxonomyMap, source }, source);
      },
      clearTaxonomy: () => {
        setTaxonomyMap(null);
        setTaxonomyEnabled(false);
      },
      rerootOnNodeForTest: (node: number, mode: RerootMode) => {
        rerootCurrentTree(node, mode);
      },
      requestSearchFocus: () => setFocusNodeRequest((value) => value + 1),
      requestFit: () => setFitRequest((value) => value + 1),
    };
    (window as typeof window & {
      __BIG_TREE_VIEWER_APP_TEST_INTERNAL__?: {
        leafNodes: number[];
        names?: string[];
        parent?: number[];
        firstChild?: number[];
        nextSibling?: number[];
      };
    }).__BIG_TREE_VIEWER_APP_TEST_INTERNAL__ = {
      leafNodes: viewTree ? Array.from(viewTree.leafNodes) : [],
      names: viewTree ? Array.from(viewTree.names) : [],
      parent: viewTree ? Array.from(viewTree.buffers.parent) : [],
      firstChild: viewTree ? Array.from(viewTree.buffers.firstChild) : [],
      nextSibling: viewTree ? Array.from(viewTree.buffers.nextSibling) : [],
    };
    return () => {
      delete window.__BIG_TREE_VIEWER_APP_TEST__;
      delete (window as typeof window & {
        __BIG_TREE_VIEWER_APP_TEST_INTERNAL__?: {
          leafNodes: number[];
          names?: string[];
          parent?: number[];
          firstChild?: number[];
          nextSibling?: number[];
        };
      }).__BIG_TREE_VIEWER_APP_TEST_INTERNAL__;
    };
  }, [
    activeSearchIndex,
    customCladeRibbons,
    activeSearchResult,
    clearMetadata,
    downloadTaxonomy,
    importMetadataText,
    loadState.error,
    loadState.loading,
    metadataApplyScope,
    metadataColorMode,
    metadataContinuousMax,
    metadataContinuousMin,
    metadataContinuousPalette,
    metadataContinuousTransform,
    metadataEnabled,
    metadataLegendEnabled,
    metadataLegendPosition,
    metadataLegendPlacement,
    metadataLegendComponents,
    metadataFileName,
    metadataKeyColumn,
    tipLabelMetadataColumn,
    metadataCollapseColumn,
    metadataDerivedView,
    metadataTaxIdColumn,
    metadataRankColumns,
    metadataLabelColumn,
    metadataLabelOverlay.labeledNodeCount,
    metadataLabelMaxCount,
    metadataLabelMinSpacingPx,
    metadataLabelOffsetXPx,
    metadataLabelOffsetYPx,
    metadataLabelsEnabled,
    metadataMarkerColumn,
    metadataMarkerOverlay.markedNodeCount,
    metadataMarkerSizePx,
    metadataMarkersEnabled,
    metadataOverlay.coloredNodeCount,
    metadataOverlay.continuousLegend,
    metadataOverlay.matchedNodeCount,
    metadataOverlay.matchedRowCount,
    metadataPieEndColumn,
    metadataPiePalette,
    metadataPieSizePx,
    metadataPieStartColumn,
    metadataPiesEnabled,
    metadataTipTableBarWidthPx,
    metadataTipTableCellStyle,
    metadataTipTableBinaryStyle,
    metadataTipTableTextStyle,
    metadataTipTableCellWidthPx,
    metadataTipTableHeaderFontSizePx,
    metadataTipTableColumns,
    metadataTipTablePlacement,
    metadataTipTableData,
    metadataTipTableEnabled,
    metadataTipTableMode,
    metadataTipTablePalette,
    extendRectScaleToTick,
    errorBarColor,
    errorBarCapSizePx,
    errorBarOpacity,
    errorBarShowNodeDot,
    errorBarStyle,
    errorBarThicknessPx,
    effectiveCircularCenterScaleAngleDegrees,
    scaleTickInterval,
    showScaleZeroTick,
    showIntermediateScaleTicks,
    showCircularCenterRadialScaleBar,
    useAutoCircularCenterScaleAngle,
    useAutomaticTaxonomyRankVisibility,
    showNodeErrorBars,
    metadataTable,
    showCladogram,
    ultrametricCladogram,
    ultrametricCladogramMethod,
    cladogramLogStrength,
    metadataValueColumn,
    order,
    radialAngularSpanDegrees,
    radialCenterOpeningRatio,
    alignTipLabels,
    branchThicknessScale,
    downloadTaxonomy,
    figureStyles,
    rerootCurrentTree,
    runTaxonomyMapping,
    searchQuery,
    searchResults,
    sessionLoading,
    selectViewMode,
    setShowGenusLabels,
    showTipLabels,
    showBootstrapLabels,
    showGenusLabels,
    showInternalNodeLabels,
    showNodeHeightLabels,
    spiralTurns,
    timeStripeLineWeight,
    timeAxisScale,
    timeAxisLogBase,
    timeStripeStyle,
    taxonomyBranchColoringEnabled,
    taxonomyCached,
    canLoadSelectedCachedTaxonomyMapping,
    selectedSourceTaxonomyLoaded,
    collapsibleTaxonomyRanks,
    taxonomyCollapseRank,
    taxonomyColorJitter,
    taxonomyColorPalette,
    customTaxonomyPaletteColors.length,
    taxonomyColorRootRank,
    taxonomyColorJitterRank,
    taxonomyCollapseHasLowerRankFallbackLabels,
    taxonomyEnabled,
    taxonomyError,
    taxonomyLoading,
    taxonomyOverlayStyle,
    useLowMemoryTaxonomyMapping,
    taxonomyRankVisibility,
    taxonomyStatus,
    taxonomySource,
    taxonomyMap,
    selectedSourceMappingCacheChecked,
    tree,
    viewTree,
    viewTaxonomyMap,
    treeSignature,
    updateFigureStyle,
    viewMode,
    viewerLeftOcclusionPx,
  ]);

  useEffect(() => {
    const handleFullscreenChange = (): void => {
      const nativeFullscreen = document.fullscreenElement === appShellRef.current;
      if (nativeFullscreen) {
        setViewerFullscreenFallback(false);
        setViewerFullscreen(true);
      } else if (!viewerFullscreenFallback) {
        setViewerFullscreen(false);
      }
    };
    const handleFullscreenKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && viewerFullscreenFallback) {
        setViewerFullscreenFallback(false);
        setViewerFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("keydown", handleFullscreenKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("keydown", handleFullscreenKeyDown);
    };
  }, [viewerFullscreenFallback]);

  const toggleViewerFullscreen = useCallback(async (): Promise<void> => {
    const appShell = appShellRef.current;
    if (!appShell) {
      return;
    }
    if (document.fullscreenElement === appShell) {
      await document.exitFullscreen();
      return;
    }
    if (viewerFullscreenFallback) {
      setViewerFullscreenFallback(false);
      setViewerFullscreen(false);
      return;
    }
    if (appShell.requestFullscreen) {
      try {
        await appShell.requestFullscreen();
        setViewerFullscreen(true);
        return;
      } catch {
        // Fall through to the in-page mode when the browser blocks element fullscreen.
      }
    }
    setViewerFullscreenFallback(true);
    setViewerFullscreen(true);
  }, [viewerFullscreenFallback]);

  const fitCurrentView = useCallback((): void => {
    if (comparisonEnabled && comparisonTree) {
      setComparisonFitRequest((value) => value + 1);
    } else {
      setFitRequest((value) => value + 1);
    }
  }, [comparisonEnabled, comparisonTree]);

  useEffect(() => {
    const desktop = window.bigTreeViewerDesktop;
    if (!desktop) {
      return;
    }
    return desktop.onMenuCommand((command) => {
      switch (command) {
        case "save-session":
          void saveSession();
          break;
        case "save-newick":
          void downloadCurrentTreeNewick();
          break;
        case "load-settings":
          void loadSession("settings");
          break;
        case "export-view":
          setDataOpen(true);
          if (!exportOptionsInitializedRef.current) {
            resetExportOptions();
          }
          setShowExportOptions(true);
          showSidebar();
          break;
        case "fit-view":
          fitCurrentView();
          break;
        case "toggle-side-panel":
          if (sidebarVisible) {
            hideSidebar();
          } else {
            showSidebar();
          }
          break;
        case "toggle-full-screen":
          void toggleViewerFullscreen();
          break;
      }
    });
  }, [downloadCurrentTreeNewick, fitCurrentView, hideSidebar, loadSession, resetExportOptions, saveSession, setDataOpen, showSidebar, sidebarVisible, toggleViewerFullscreen]);

  const hasTaxonomyMappingAction = !customTaxonomySelected && Boolean(
    taxonomyMappingActionPending || selectedSourceTaxonomyLoaded || canLoadSelectedCachedTaxonomyMapping || taxonomyCached,
  );
  const hasSavedTaxonomyFileToLoad = taxonomyCached === false && Boolean(taxonomyArchiveFileName)
    && taxonomyLinkedFilePermission !== "granted";
  const taxonomyFeedback = (
    <>
      {taxonomyLoading && taxonomyProgress === "resolving" ? (
        <div className="loading-progress" aria-hidden="true"><span /></div>
      ) : null}
      {taxonomyStatus ? <p className="status-line" role="status">{taxonomyStatus}</p> : null}
      {taxonomyLoading && taxonomyProgress && taxonomyProgress !== "resolving" ? (
        <div className="taxonomy-progress">
          <progress aria-label={taxonomyStatus} value={taxonomyProgress.completed} max={taxonomyProgress.total} />
          <span aria-hidden="true">{Math.floor(100 * taxonomyProgress.completed / taxonomyProgress.total)}%</span>
        </div>
      ) : null}
    </>
  );

  return (
    <div
      ref={appShellRef}
      className={`app-shell${sidebarVisible ? "" : " sidebar-hidden"}${sidebarOverlayMode ? " sidebar-overlay-mode" : ""}${viewerFullscreen ? " app-shell-fullscreen" : ""}${viewerFullscreenFallback ? " app-shell-fullscreen-fallback" : ""}${dragActive ? " drag-active" : ""}`}
      onDragEnter={(event) => {
        event.preventDefault();
        dragCounterRef.current += 1;
        setDragActive(true);
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        event.preventDefault();
        dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
        if (dragCounterRef.current === 0) {
          setDragActive(false);
        }
      }}
      onDrop={(event) => void handleDrop(event)}
    >
      <input ref={metadataFileInputRef} type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values" hidden onChange={event => void onMetadataFileChange(event)} />
      {dragActive ? <div className="drag-overlay">Drop a tree file, CSV/TSV metadata file, or Newick / NEXUS text to load it</div> : null}
      {tutorialActive && !tutorialSuppressedForMobile ? (
        <div
          className={`tutorial-card${tutorialCardReady ? " ready" : ""}`}
          role="dialog"
          aria-live="polite"
          aria-label="Big Tree Viewer tutorial step"
          style={tutorialCardPosition}
        >
          <div className="tutorial-step-counter">
            Step {tutorialStepIndex + 1} of {TUTORIAL_STEPS.length}
          </div>
          <h2>{TUTORIAL_STEPS[tutorialStepIndex].title}</h2>
          <p>{TUTORIAL_STEPS[tutorialStepIndex].body}</p>
          <div className="tutorial-actions">
            <button
              type="button"
              onClick={() => {
                if (tutorialStepIndex >= TUTORIAL_STEPS.length - 1) {
                  completeTutorial(true);
                } else {
                  showTutorialStep(tutorialStepIndex + 1);
                }
              }}
            >
              {tutorialStepIndex >= TUTORIAL_STEPS.length - 1 ? "Finish" : "Next"}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={tutorialStepIndex === 0}
              onClick={() => showTutorialStep(tutorialStepIndex - 1)}
            >
              Back
            </button>
            <button type="button" className="secondary" onClick={() => dismissTutorial(true)}>
              Stop
            </button>
          </div>
        </div>
      ) : null}
      {!sidebarVisible ? (
        <button
          type="button"
          className="mobile-sidebar-toggle mobile-sidebar-toggle-floating"
          onClick={showSidebar}
        >
          Show Panel
        </button>
      ) : null}
      <div ref={controlPanelShellRef} className="control-panel-shell">
        <aside className="control-panel">
        <button
          type="button"
          className="mobile-sidebar-toggle mobile-sidebar-toggle-inline"
          onClick={hideSidebar}
        >
          Hide Panel
        </button>
        <div className="panel-title-row">
          <div className="panel-title-block">
            <div className="panel-title-heading">
              <img
                className="panel-app-icon"
                src={`${import.meta.env.BASE_URL}icon-192.png`}
                alt=""
                aria-hidden="true"
              />
              <h1>Big Tree Viewer</h1>
            </div>
            {!window.bigTreeViewerDesktop ? (
              <>
                <p>by <a className="panel-author-link" href="http://allardjb.com/" target="_blank" rel="noopener noreferrer">John B. Allard</a></p>
                <p className="panel-title-description">
                  {HOME_DESCRIPTION}{" "}
                  <span className="panel-title-links">
                    <a className="panel-title-link" href={`${import.meta.env.BASE_URL}#about`}>Learn More</a>
                    <span className="panel-title-link-separator" aria-hidden="true">|</span>
                    <a className="panel-title-link" href="https://arxiv.org/abs/2611.30920" target="_blank" rel="noopener noreferrer">
                      Preprint <ExternalLink aria-hidden="true" />
                    </a>
                  </span>
                </p>
              </>
            ) : null}
          </div>
        </div>

        <PanelSection title="Data" isOpen={dataOpen} onToggle={() => setDataOpen(!dataOpen)} tourId="data">
          <div className="button-row">
            <button
              type="button"
              className="secondary"
              onClick={() => {
                if (window.bigTreeViewerDesktop) {
                  void window.bigTreeViewerDesktop.openFiles();
                } else {
                  fileInputRef.current?.click();
                }
              }}
              disabled={loadState.loading || sessionLoading}
              title="Open a Newick, NEXUS, or Big Tree Viewer session file from your computer."
            >
              Open File
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setShowPasteInput((value) => !value)}
              disabled={loadState.loading || sessionLoading}
              title="Paste a Newick or NEXUS tree directly instead of opening a file."
            >
              Paste Newick
            </button>
            {!window.bigTreeViewerDesktop ? (
              <button type="button" className="secondary" onClick={() => void loadExample()} disabled={loadState.loading || sessionLoading} title="Load the bundled example tree and reset the current tree view.">
                Load Example
              </button>
            ) : null}
            <input
              ref={fileInputRef}
              type="file"
              accept={PRIMARY_TREE_FILE_ACCEPT}
              disabled={loadState.loading || sessionLoading}
              hidden
              onChange={(event) => void onFileChange(event)}
            />
          </div>
          {showPasteInput ? (
            <div className="paste-tree">
              <textarea
                value={pastedTreeText}
                onChange={(event) => setPastedTreeText(event.target.value)}
                placeholder="Paste a Newick or NEXUS tree string here"
                spellCheck={false}
              />
              <div className="button-row">
                <button type="button" className="secondary" onClick={() => void loadPastedTree()}>
                  Load Pasted Tree
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setPastedTreeText("");
                    setShowPasteInput(false);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : null}
          <div className="button-row">
            <button
              type="button"
              className="secondary"
              disabled={!tree || (comparisonEnabled && Boolean(comparisonTree))}
              onClick={openExportOptions}
              title={comparisonEnabled && comparisonTree
                ? "Comparison-view image export is not yet available. Save a session to share this comparison."
                : "Save the complete tree and displayed metadata legend as a tightly cropped PNG or SVG figure."}
            >
              Export View
            </button>
            {!hideDownloadNewick ? (
              <button
                type="button"
                className="secondary"
                disabled={!tree}
                onClick={() => void downloadCurrentTreeNewick()}
                title="Save the currently loaded tree topology as a Newick file."
              >
                Save Newick
              </button>
            ) : null}
          </div>
          {showExportOptions ? (
            <div className="export-options" role="dialog" aria-label="Export view settings">
              <label>
                Format
                <select
                  value={exportViewFormat}
                  onChange={(event) => {
                    const nextFormat = event.target.value === "svg" ? "svg" : "png";
                    setExportViewFormat(nextFormat);
                    setExportViewFilenameInput((value) => {
                      const base = value.trim().replace(/\.(svg|png)$/i, "") || `${sanitizeExportBaseLabel(loadedTreeLabel)}-${viewMode}-view`;
                      return `${base}.${nextFormat}`;
                    });
                  }}
                >
                  <option value="png">PNG raster image</option>
                  <option value="svg">SVG vector file</option>
                </select>
              </label>
              <label>
                File name
                <input
                  type="text"
                  value={exportViewFilenameInput}
                  onChange={(event) => setExportViewFilenameInput(event.target.value)}
                />
              </label>
              <div className="export-options-grid">
                <label title="Printed width of the complete tree and legend. Height follows their combined bounds without stretching.">
                  Width (inches)
                  <input type="number" min={0.01} step={0.1} value={exportViewPrintWidthInput}
                    onChange={event => updateExportWidthInches(event.target.value)}
                    onBlur={event => updateExportWidthInches(event.target.value, true)}
                    onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
                </label>
                <label title="Pixels per printed inch for PNG. SVG is vector; this value converts its pixel width to physical inches.">
                  DPI
                  <input type="number" min={1} max={2400} step={1} value={exportViewDpiInput}
                    onChange={event => updateExportDpi(event.target.value)}
                    onBlur={event => updateExportDpi(event.target.value, true)}
                    onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
                </label>
              </div>
              <label title="Linked to width in inches × DPI. Export the complete tree and enabled legend, tightly cropped; panning does not affect the exported frame.">
                Width px
                <input type="number" min={1} max={10000} step={100} value={exportViewWidthInput}
                  onChange={event => updateExportWidthPixels(event.target.value)}
                  onBlur={event => updateExportWidthPixels(event.target.value, true)}
                  onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
              </label>
              {exportViewFormat === "png" ? (
                <>
                  {canExportAdditionalLabels ? (
                    <label className="label-style-inline-toggle" title="Include more readable ribbon, geologic period, and time-scale labels when they fit at the PNG resolution. Leaves existing labels in place and does not turn on disabled labels.">
                      <input type="checkbox" checked={exportAdditionalTaxonomyLabels} onChange={event => setExportAdditionalTaxonomyLabels(event.target.checked)} />
                      Show additional labels at export resolution
                    </label>
                  ) : null}
                </>
              ) : (
                <>
                  {tree && tree.leafCount >= SVG_LARGE_TREE_TIP_WARNING_THRESHOLD ? (
                    <p className="export-options-help export-options-warning">
                      This tree has {tree.leafCount.toLocaleString()} tips. SVG can be extremely slow or unusable for huge trees because every visible branch becomes vector geometry. PNG is usually the safer format.
                    </p>
                  ) : null}
                  <p className="export-options-help">
                    SVG is best for smaller or moderately detailed views. For hundreds of thousands of visible branches, PNG is usually the safer print format.
                  </p>
                </>
              )}
              <div className="button-row">
                <button type="button" onClick={exportCurrentView}>
                  Export
                </button>
                <button type="button" className="secondary" onClick={() => setShowExportOptions(false)}>
                  Cancel
                </button>
              </div>
              <button type="button" className="secondary export-helper-button" onClick={resetExportOptions}>
                Restore Defaults
              </button>
            </div>
          ) : null}
          <div className="button-row" data-tour="sessions">
            <button type="button" className="secondary" onClick={() => void saveSession()} title="Save the current tree, comparison tree, view, taxonomy, silhouettes, and display settings to a .btvsession file.">
              Save Session
            </button>
            <button type="button" className="secondary" onClick={() => void loadSession("full")} title="Load a .btvsession file, including its tree when the session contains one.">
              Load Session
            </button>
            <button type="button" className="secondary" disabled={sessionLoading || loadState.loading || taxonomyLoading} onClick={() => void loadSession("settings")} title="Keep the current tree, reuse saved taxonomy for matching tips, map the remaining tips, and retain colors for shared groups.">
              Load Settings
            </button>
          </div>
          {(loadState.loading || sessionLoading) ? <div className="loading-progress" aria-hidden="true"><span /></div> : null}
          {loadState.loading && loadState.message ? <p className="status-line">{loadState.message}</p> : null}
          {loadState.error ? <p className="status-error">{loadState.error}</p> : null}
          {sessionStatus ? <p className="status-line">{sessionStatus}</p> : null}
          {sessionError ? <p className="status-error">{sessionError}</p> : null}
        </PanelSection>

        <PanelSection title="View" isOpen={viewOpen} onToggle={() => setViewOpen(!viewOpen)} tourId="view">
          <div className="segmented view-mode-segmented">
            <button
              type="button"
              className={viewMode === "rectangular" ? "active" : ""}
              onClick={() => selectViewMode("rectangular")}
              title="Draw the tree in a linear rectangular layout."
            >
              Rectangular
            </button>
            <button
              type="button"
              className={viewMode === "circular" || viewMode === "fan" ? "active" : ""}
              onClick={() => selectViewMode("circular")}
              disabled={comparisonEnabled && Boolean(comparisonTree)}
              title={comparisonEnabled && comparisonTree ? "Tree comparison is available only in rectangular mode." : "Draw the tree radially with an adjustable angular span and inner radius."}
            >
              Radial
            </button>
            <button
              type="button"
              className={viewMode === "spiral" ? "active" : ""}
              onClick={() => selectViewMode("spiral")}
              disabled={comparisonEnabled && Boolean(comparisonTree) || !tree || tree.leafCount < MIN_SPIRAL_TIP_COUNT}
              title={
                comparisonEnabled && comparisonTree
                  ? "Tree comparison is available only in rectangular mode."
                  : tree && tree.leafCount < MIN_SPIRAL_TIP_COUNT
                  ? `Spiral mode requires at least ${MIN_SPIRAL_TIP_COUNT.toLocaleString()} tips.`
                  : "Show the tree as a spiral."
              }
            >
              Spiral
            </button>
          </div>
          <div className="view-group-divider" aria-hidden="true" />
          <div className="segmented">
            <button type="button" className={order === "asc" ? "active" : ""} onClick={() => setOrder("asc")} title="Sort sibling clades with smaller clades first.">
              Smallest First
            </button>
            <button type="button" className={order === "desc" ? "active" : ""} onClick={() => setOrder("desc")} title="Sort sibling clades with larger clades first.">
              Largest First
            </button>
            <button type="button" className={order === "input" ? "active" : ""} onClick={() => setOrder("input")} title="Keep the child order from the loaded tree file.">
              Input Order
            </button>
          </div>
          <div className="view-group-divider" aria-hidden="true" />
          <div className="segmented">
            <button
              type="button"
              className={zoomAxisMode === "both" ? "active" : ""}
              onClick={() => setZoomAxisMode("both")}
              disabled={viewMode !== "rectangular"}
              title={disabledControlTitle(viewMode !== "rectangular" ? "Polar modes always zoom both axes together." : undefined) ?? "Zoom both time/depth and vertical spread together. In comparison mode, both trees remain linked."}
            >
              Zoom Both
            </button>
            <button
              type="button"
              className={zoomAxisMode === "x" ? "active" : ""}
              onClick={() => setZoomAxisMode("x")}
              disabled={viewMode !== "rectangular"}
              title={disabledControlTitle(viewMode !== "rectangular" ? "Polar modes always zoom both axes together." : undefined) ?? "Zoom only the horizontal time/depth axis. In comparison mode, both trees remain linked."}
            >
              Zoom X
            </button>
            <button
              type="button"
              className={zoomAxisMode === "y" ? "active" : ""}
              onClick={() => setZoomAxisMode("y")}
              disabled={viewMode !== "rectangular"}
              title={disabledControlTitle(viewMode !== "rectangular" ? "Polar modes always zoom both axes together." : undefined) ?? "Zoom only the vertical tip-spacing axis. In comparison mode, both trees remain linked."}
            >
              Zoom Y
            </button>
          </div>
          <div className="button-row view-primary-actions">
            <button
              type="button"
              className="secondary view-fit-button"
              onClick={fitCurrentView}
              title="Reset pan and zoom so the full tree fits in the canvas."
            >
              Fit View
            </button>
          </div>
          <p className="view-zoom-hint">
            <span className="view-zoom-hint-desktop">Push + to zoom in and - to zoom out.</span>
            <span className="view-zoom-hint-mobile">Pinch to zoom.</span>
          </p>
          {viewMode === "circular" || viewMode === "fan" || viewMode === "spiral" ? (
            <div className="rotation-controls">
              <div className="view-parameter-group">
                <label htmlFor="circular-rotation" title="Rotate the radial or spiral tree around its center.">Rotation</label>
                <input
                  id="circular-rotation"
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={circularRotationDegrees}
                  onChange={(event) => setCircularRotationDegrees(Number(event.target.value))}
                />
                <div className="rotation-value-input">
                  <input
                    type="number"
                    aria-label="Rotation degrees"
                    step={0.01}
                    value={circularRotationDegrees}
                    onChange={(event) => {
                      const nextValue = event.target.valueAsNumber;
                      if (Number.isFinite(nextValue)) {
                        setCircularRotationDegrees(nextValue);
                      }
                    }}
                  />
                  <span>deg</span>
                  <button
                    type="button"
                    className="secondary rotation-reset-button"
                    onClick={() => setCircularRotationDegrees(0)}
                    disabled={circularRotationDegrees === 0}
                    title="Reset rotation to zero degrees."
                  >
                    Reset
                  </button>
                </div>
              </div>
              {viewMode === "spiral" ? (
                <div className="view-parameter-group">
                  <label htmlFor="spiral-turns" title="Change how many rotations the spiral uses from root to tips.">Spiral turns</label>
                  <input
                    id="spiral-turns"
                    type="range"
                    min={1}
                    max={8}
                    step={0.1}
                    value={spiralTurns}
                    onChange={(event) => setSpiralTurns(Number(event.target.value))}
                  />
                  <div className="figure-style-value">{spiralTurns.toFixed(1)}</div>
                </div>
              ) : (
                <>
                  <div className="view-parameter-group">
                    <label htmlFor="radial-angular-span" title="Set how much of the circle the radial tree occupies. Use 180 degrees for a fan and 360 degrees for a full circle.">Angular span</label>
                    <input
                      id="radial-angular-span"
                      type="range"
                      min={MIN_RADIAL_ANGULAR_SPAN_DEGREES}
                      max={MAX_RADIAL_ANGULAR_SPAN_DEGREES}
                      step={1}
                      value={radialAngularSpanDegrees}
                      onChange={(event) => {
                        setViewMode("circular");
                        setRadialAngularSpanDegrees(Number(event.target.value));
                      }}
                    />
                    <div className="rotation-value-input">
                      <input
                        type="number"
                        aria-label="Radial angular span degrees"
                        min={MIN_RADIAL_ANGULAR_SPAN_DEGREES}
                        max={MAX_RADIAL_ANGULAR_SPAN_DEGREES}
                        step={1}
                        value={radialAngularSpanInput}
                        onChange={(event) => {
                          const input = event.target.value;
                          setRadialAngularSpanInput(input);
                          const value = Number(input);
                          if (input.trim() && Number.isFinite(value) && value >= MIN_RADIAL_ANGULAR_SPAN_DEGREES && value <= MAX_RADIAL_ANGULAR_SPAN_DEGREES) {
                            setViewMode("circular");
                            setRadialAngularSpanDegrees(value);
                          }
                        }}
                        onBlur={() => {
                          const value = Number(radialAngularSpanInput);
                          if (radialAngularSpanInput.trim() && Number.isFinite(value)) {
                            const clamped = Math.max(MIN_RADIAL_ANGULAR_SPAN_DEGREES, Math.min(MAX_RADIAL_ANGULAR_SPAN_DEGREES, value));
                            setViewMode("circular");
                            setRadialAngularSpanDegrees(clamped);
                            setRadialAngularSpanInput(String(clamped));
                          } else {
                            setRadialAngularSpanInput(String(radialAngularSpanDegrees));
                          }
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.currentTarget.blur();
                          } else if (event.key === "Escape") {
                            setRadialAngularSpanInput(String(radialAngularSpanDegrees));
                            event.currentTarget.blur();
                          }
                        }}
                      />
                      <span>deg</span>
                      <div className="radial-span-presets">
                        <button
                          type="button"
                          className={radialAngularSpanDegrees === 180 ? "secondary active" : "secondary"}
                          aria-pressed={radialAngularSpanDegrees === 180}
                          onClick={() => {
                            setViewMode("circular");
                            setRadialAngularSpanDegrees(180);
                          }}
                          title="Set the radial tree to a 180 degree fan."
                        >
                          Fan
                        </button>
                        <button
                          type="button"
                          className={radialAngularSpanDegrees === 360 ? "secondary active" : "secondary"}
                          aria-pressed={radialAngularSpanDegrees === 360}
                          onClick={() => {
                            setViewMode("circular");
                            setRadialAngularSpanDegrees(360);
                          }}
                          title="Set the radial tree to a full circle."
                        >
                          Circle
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="view-parameter-group">
                    <label htmlFor="radial-center-opening" title="Set the empty inner radius as a percentage of the full radial tree radius.">Inner radius</label>
                    <input
                      id="radial-center-opening"
                      type="range"
                      min={0}
                      max={MAX_RADIAL_CENTER_OPENING_RATIO}
                      step={0.01}
                      value={radialCenterOpeningRatio}
                      onChange={(event) => {
                        setViewMode("circular");
                        setRadialCenterOpeningRatio(Number(event.target.value));
                      }}
                    />
                    <div className="radial-inner-radius-value">
                      <div className="figure-style-value">{Math.round(radialCenterOpeningRatio * 100)}%</div>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => {
                          setViewMode("circular");
                          setRadialCenterOpeningRatio(0);
                        }}
                        disabled={radialCenterOpeningRatio === 0}
                        title="Remove the inner opening and restore a full circular tree."
                      >
                        Full circle
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : null}
        </PanelSection>

        <PanelSection title="Visual Options" isOpen={visualOpen} onToggle={() => setVisualOpen(!visualOpen)} tourId="visual">
          <div className="option-list">
            <div className="visual-option-row">
              <div className="visual-option-label-group">
                <label className="visual-option-checkbox" title="Show labels for terminal tips when there is enough screen space.">
                  <input
                    type="checkbox"
                    checked={showTipLabels}
                    aria-describedby={showTipLabelsZoomHint ? "tip-labels-zoom-help" : undefined}
                    onChange={(event) => setShowTipLabels(event.target.checked)}
                  />
                  Show tip labels
                </label>
                {showTipLabelsZoomHint ? (
                  <>
                    <span className="tip-label-zoom-hint" title={tipLabelsZoomHelp}>(Zoom in to see labels)</span>
                    <span id="tip-labels-zoom-help" hidden>{tipLabelsZoomHelp}</span>
                  </>
                ) : null}
              </div>
              <div className="visual-option-actions">
                <LabelStyleSection
                  labelClass="tip"
                  settings={figureStyles.tip}
                  viewMode={viewMode}
                  isOpen={activeLabelStylePopover === "tip"}
                  disabled={!showTipLabels}
                  disabledReason="Enable tip labels first."
                  tipWidthControlsDisabledReason={comparisonEnabled && comparisonTree
                    ? "Comparison mode uses fixed opposing label columns."
                    : undefined}
                  onToggle={() => setActiveLabelStylePopover((current) => current === "tip" ? null : "tip")}
                  onUpdate={updateFigureStyle}
                  extraControls={(
                    <>
                    <button type="button" className="secondary" onClick={() => metadataFileInputRef.current?.click()}
                      title="Load a shared CSV or TSV metadata table containing original tip IDs and alternative display names. This replaces the currently loaded metadata table.">
                      Open label mapping file
                    </button>
                    {metadataTable ? (
                      <>
                      <label title="Choose the column containing the original tree tip IDs. This key is shared with the Metadata and Taxonomy panels.">
                        Label mapping key column
                        <select value={metadataKeyColumn} onChange={event => setMetadataKeyColumn(event.target.value)}>
                          {metadataColumns.map(column => <option key={column} value={column}>{column}</option>)}
                        </select>
                      </label>
                      <label title="Replace displayed tip names only. Original tree IDs remain unchanged for matching and saving Newick. Missing names use the original label.">
                        Tip label source
                        <select value={tipLabelMetadataColumn} onChange={event => setTipLabelMetadataColumn(event.target.value)} disabled={taxonomyCollapseIsSynthetic || comparisonEnabled && Boolean(comparisonTree)}>
                          <option value="">Original tree labels</option>
                          {metadataColumns.filter(column => column !== metadataKeyColumn).map(column => <option key={column} value={column}>{column}</option>)}
                        </select>
                      </label>
                      </>
                    ) : null}
                    <label
                      className={`label-style-inline-toggle${
                        comparisonEnabled && comparisonTree || viewMode === "spiral" || viewTree?.isUltrametric
                          ? " label-style-disabled-control"
                          : ""
                      }`}
                      title={
                        comparisonEnabled && comparisonTree
                          ? "Comparison mode uses fixed opposing label columns."
                          : viewMode === "spiral"
                          ? "This option applies to rectangular and circular trees."
                          : viewTree?.isUltrametric
                            ? "Tip labels are already aligned because this tree is ultrametric."
                            : undefined
                      }
                    >
                      <input
                        type="checkbox"
                        checked={alignTipLabels}
                        disabled={comparisonEnabled && Boolean(comparisonTree) || viewMode === "spiral" || Boolean(viewTree?.isUltrametric)}
                        onChange={(event) => setAlignTipLabels(event.target.checked)}
                      />
                      Align labels at tree edge
                    </label>
                    </>
                  )}
                />
              </div>
            </div>
            <div className="visual-option-row">
              <label className="visual-option-checkbox" title={disabledControlTitle(tipGroupLabelsDisabledReason) ?? "Show a label for each group of tips that share the first part of their name before a space or underscore, such as a genus or another kind of identifier."}>
                <input
                  type="checkbox"
                  checked={showGenusLabels}
                  onChange={(event) => setShowGenusLabels(event.target.checked)}
                  disabled={comparisonEnabled && Boolean(comparisonTree) || taxonomyEnabled}
                  title={disabledControlTitle(tipGroupLabelsDisabledReason)}
                />
                Show genus/group labels
              </label>
              <div className="visual-option-actions">
                <LabelStyleSection
                  labelClass="genus"
                  settings={figureStyles.genus}
                  viewMode={viewMode}
                  isOpen={activeLabelStylePopover === "genus"}
                  disabled={comparisonEnabled && Boolean(comparisonTree) || taxonomyEnabled || !showGenusLabels}
                  disabledReason={tipGroupLabelsDisabledReason ?? "Enable genus/group labels first."}
                  onToggle={() => setActiveLabelStylePopover((current) => current === "genus" ? null : "genus")}
                  onUpdate={updateFigureStyle}
                />
              </div>
            </div>
            <div className="visual-option-row">
              <label className="visual-option-checkbox" title={disabledControlTitle(!taxonomyMap ? "Run taxonomy mapping first." : undefined)}>
                <input
                  type="checkbox"
                  checked={taxonomyEnabled}
                  onChange={(event) => setTaxonomyEnabled(event.target.checked)}
                  disabled={!taxonomyMap}
                  title={disabledControlTitle(!taxonomyMap ? "Run taxonomy mapping first." : undefined)}
                />
                Show taxonomy overlays
              </label>
              <div className="visual-option-actions">
                <LabelStyleSection
                  labelClass="taxonomy"
                  settings={figureStyles.taxonomy}
                  bandThicknessField={taxonomyBandThicknessField(viewMode, Boolean(comparisonEnabled && comparisonTree))}
                  viewMode={viewMode}
                  isOpen={activeLabelStylePopover === "taxonomy"}
                  disabled={!taxonomyEnabled}
                  disabledReason="Turn on taxonomy overlays first."
                  extraControls={(
                    <>
                          <label title={comparisonEnabled && comparisonTree ? "Comparison mode draws taxonomy as ribbons." : "Choose whether taxonomy groups are drawn as filled bands around clades or thin center lines."}>
                            Overlay style
                            <select
                          value={taxonomyOverlayStyle}
                          disabled={comparisonEnabled && Boolean(comparisonTree)}
                          onChange={(event) => setTaxonomyOverlayStyle(event.target.value === "strands" ? "strands" : "ribbons")}
                        >
                          <option value="ribbons">Filled ribbons</option>
                          <option value="strands">Center strands</option>
                        </select>
                      </label>
                          <label title="Adds deterministic color variation within taxonomy groups so adjacent branches are easier to distinguish without changing group identity.">
                            Color jitter
                        <input
                          type="range"
                          min={0}
                          max={4}
                          step={0.05}
                          value={taxonomyColorJitter}
                          onChange={(event) => setTaxonomyColorJitter(Number(event.target.value))}
                        />
                      </label>
                      <div className="figure-style-value">x{taxonomyColorJitter.toFixed(2)}</div>
                          <label title="Choose the color set used for taxonomy ribbons and taxonomy branch coloring.">
                            Color palette
                        <select
                          value={taxonomyColorPalette}
                          onChange={(event) => setTaxonomyColorPalette(event.target.value as TaxonomyColorPaletteKey)}
                        >
                          {taxonomyColorPaletteOptions.map((paletteKey) => (
                            <option key={paletteKey} value={paletteKey}>
                              {TAXONOMY_COLOR_PALETTES[paletteKey].label}
                            </option>
                          ))}
                        </select>
                      </label>
                      {taxonomyColorPalette === "custom" ? (
                        <>
                          <label title="Paste custom colors as hex codes or CSS color names, separated by commas, spaces, or lines.">
                            Custom palette colors
                            <textarea
                              rows={3}
                              value={taxonomyCustomPaletteInput}
                              placeholder="#4e79a7, #f28e2b, #59a14f"
                              onChange={(event) => setTaxonomyCustomPaletteInput(event.target.value)}
                            />
                          </label>
                          <label title="Load a text file containing custom palette colors.">
                            Upload palette text
                            <input
                              type="file"
                              accept=".txt,.csv,.tsv,text/plain,text/csv"
                              onChange={(event) => {
                                const file = event.target.files?.[0] ?? null;
                                if (!file) {
                                  return;
                                }
                                void file.text().then((text) => {
                                  setTaxonomyCustomPaletteInput(text);
                                });
                              }}
                            />
                          </label>
                          <div className="figure-style-value">{customTaxonomyPaletteColors.length} colors</div>
                        </>
                      ) : null}
                      {taxonomyMap && availableTaxonomyRanks.length > 0 ? (
                        <>
                          <label title="Choose the taxonomy rank that receives the base palette colors. Auto selects a balanced visible rank for the current tree.">
                            Palette anchor rank
                            <select
                              value={taxonomyColorRootRank}
                              onChange={(event) => setTaxonomyColorRootRank(event.target.value as TaxonomyRank | "auto")}
                            >
                              <option value="auto">Auto balanced rank</option>
                              {availableTaxonomyRanks.map((rank) => (
                                <option key={rank} value={rank}>{taxonomyRankLabel(rank)}</option>
                              ))}
                            </select>
                          </label>
                          <label title="Lowest taxonomy rank allowed to receive branch color variation. Higher settings keep related branches more similar.">
                            Branch jitter floor
                            <select
                              value={taxonomyColorJitterRank}
                              onChange={(event) => setTaxonomyColorJitterRank(event.target.value as TaxonomyRank)}
                            >
                              {availableTaxonomyRanks.map((rank) => (
                                <option key={rank} value={rank}>{taxonomyRankLabel(rank)}</option>
                              ))}
                            </select>
                          </label>
                        </>
                      ) : null}
                      <label className="label-style-inline-toggle" title="Color branches by their mapped taxonomy group instead of only drawing taxonomy ribbons.">
                        <input
                          type="checkbox"
                          checked={taxonomyBranchColoringEnabled}
                          onChange={(event) => setTaxonomyBranchColoringEnabled(event.target.checked)}
                        />
                        Taxonomy branch coloring
                      </label>
                      {taxonomyMap && availableTaxonomyRanks.length > 0 ? (
                        <>
                          {optionalMappedTaxonomyRanks.length > 0 ? (
                            <div className="taxonomy-additional-ranks">
                              <div className="taxonomy-rank-controls-title" title="Add an intermediate rank. Big Tree Viewer retrieves that rank from the loaded taxonomy archive when needed, then keeps it hidden until you choose Label only or Ribbon.">
                                Additional ranks
                              </div>
                              <div className="taxonomy-additional-rank-picker">
                                <select
                                  aria-label="Additional taxonomy rank"
                                  value={additionalTaxonomyRankDraft}
                                  onChange={(event) => setAdditionalTaxonomyRankDraft(event.target.value as TaxonomyRank | "")}
                                >
                                  <option value="">Choose a rank</option>
                                  {optionalMappedTaxonomyRanks.map((rank) => (
                                    <option
                                      key={rank}
                                      value={rank}
                                      disabled={selectedAdditionalTaxonomyRanks.includes(rank)}
                                    >
                                      {taxonomyRankLabel(rank)}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  className="secondary"
                                  disabled={taxonomyLoading || !additionalTaxonomyRankDraft || selectedAdditionalTaxonomyRanks.includes(additionalTaxonomyRankDraft as TaxonomyRank)}
                                  onClick={addAdditionalTaxonomyRank}
                                >
                                  Add
                                </button>
                              </div>
                              {selectedAdditionalTaxonomyRanks.length > 0 ? (
                                <div className="taxonomy-additional-rank-list" aria-label="Added taxonomy ranks">
                                  {selectedAdditionalTaxonomyRanks.map((rank) => (
                                    <div key={rank} className="taxonomy-additional-rank-item">
                                      <span>{taxonomyRankLabel(rank)}</span>
                                      <button
                                        type="button"
                                        className="taxonomy-additional-rank-remove"
                                        aria-label={`Remove ${taxonomyRankLabel(rank)}`}
                                        title={`Remove ${taxonomyRankLabel(rank)} from the display controls.`}
                                        onClick={() => removeAdditionalTaxonomyRank(rank)}
                                      >
                                        ×
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          ) : null}
                          <label className="label-style-inline-toggle" title="Let Big Tree Viewer choose which taxonomy ranks are visible based on zoom and layout. Kingdom remains an optional manual rank; turn this off to choose all ranks manually.">
                            <input
                              type="checkbox"
                              checked={useAutomaticTaxonomyRankVisibility}
                              onChange={(event) => handleAutomaticTaxonomyRankVisibilityChange(event.target.checked)}
                            />
                            Automatic visible ranks
                          </label>
                          <div className="taxonomy-rank-controls">
                            <div className="taxonomy-rank-controls-title" title="Rank display controls which mapped taxonomy levels are drawn. Kingdom and added ranks can be enabled independently; turn off automatic visible ranks to choose the default ranks manually. Label only draws black labels and a thin center strand without affecting branch colors.">Visible taxonomy ranks</div>
                            <div className="taxonomy-rank-mode-grid">
                              <div className="taxonomy-rank-mode-heading">Rank</div>
                              <div className="taxonomy-rank-mode-heading">Hidden</div>
                              <div className="taxonomy-rank-mode-heading">Label only</div>
                              <div className="taxonomy-rank-mode-heading">Ribbon</div>
                              {availableTaxonomyRanks.map((rank) => (
                                <Fragment key={rank}>
                                  <div className="taxonomy-rank-mode-rank">{taxonomyRankLabel(rank)}</div>
                                  {(["hidden", "label-only", "ribbon"] as const).map((mode) => {
                                    const selectedMode = taxonomyRankDisplayModes[rank]
                                      ?? (rank === "kingdom" ? "hidden" : taxonomyRankVisibility[rank] === false ? "hidden" : "ribbon");
                                    const radioLabel = `${taxonomyRankLabel(rank)} ${mode === "label-only" ? "label only" : mode}`;
                                    const automaticControlDisabled = useAutomaticTaxonomyRankVisibility && isAutomaticTaxonomyRank(rank);
                                    return (
                                      <label
                                        key={mode}
                                        className="taxonomy-rank-mode-option"
                                        title={disabledControlTitle(
                                          automaticControlDisabled
                                            ? "Turn off automatic visible ranks to choose ranks manually."
                                            : undefined,
                                        )}
                                      >
                                        <input
                                          type="radio"
                                          name={`taxonomy-rank-mode-${rank}`}
                                          aria-label={radioLabel}
                                          checked={selectedMode === mode}
                                          disabled={automaticControlDisabled}
                                          onChange={() => {
                                            setTaxonomyRankDisplayModes((current) => ({
                                              ...current,
                                              [rank]: mode,
                                            }));
                                            setTaxonomyRankVisibility((current) => ({
                                              ...current,
                                              [rank]: mode !== "hidden",
                                            }));
                                          }}
                                        />
                                      </label>
                                    );
                                  })}
                                </Fragment>
                              ))}
                            </div>
                          </div>
                        </>
                      ) : null}
                    </>
                  )}
                  onToggle={() => setActiveLabelStylePopover((current) => current === "taxonomy" ? null : "taxonomy")}
                  onUpdate={updateFigureStyle}
                />
              </div>
            </div>
            <div className="visual-option-row">
              <label className="visual-option-checkbox" title={disabledControlTitle(comparisonEnabled && comparisonTree ? "Internal node labels are not shown in comparison mode." : undefined) ?? "Show labels attached to internal nodes, such as named clades or node IDs."}>
                <input
                  type="checkbox"
                  checked={showInternalNodeLabels}
                  disabled={comparisonEnabled && Boolean(comparisonTree)}
                  onChange={(event) => setShowInternalNodeLabels(event.target.checked)}
                />
                Show internal node labels
              </label>
              <div className="visual-option-actions">
                <LabelStyleSection
                  labelClass="internalNode"
                  settings={figureStyles.internalNode}
                  viewMode={viewMode}
                  isOpen={activeLabelStylePopover === "internalNode"}
                  disabled={comparisonEnabled && Boolean(comparisonTree) || !showInternalNodeLabels}
                  disabledReason={comparisonEnabled && comparisonTree ? "Internal node labels are not shown in comparison mode." : "Enable internal node labels first."}
                  onToggle={() => setActiveLabelStylePopover((current) => current === "internalNode" ? null : "internalNode")}
                  onUpdate={updateFigureStyle}
                />
              </div>
            </div>
            <div className="visual-option-row">
              <label className="visual-option-checkbox" title={comparisonEnabled && comparisonTree ? "Bootstrap labels are not shown in comparison mode." : "Show numeric bootstrap or support values from internal node labels when available."}>
                <input
                  type="checkbox"
                  checked={showBootstrapLabels}
                  disabled={comparisonEnabled && Boolean(comparisonTree)}
                  onChange={(event) => setShowBootstrapLabels(event.target.checked)}
                />
                Show bootstrap labels
              </label>
              <div className="visual-option-actions">
                <LabelStyleSection
                  labelClass="bootstrap"
                  settings={figureStyles.bootstrap}
                  viewMode={viewMode}
                  isOpen={activeLabelStylePopover === "bootstrap"}
                  disabled={comparisonEnabled && Boolean(comparisonTree) || !showBootstrapLabels}
                  disabledReason={comparisonEnabled && comparisonTree ? "Bootstrap labels are not shown in comparison mode." : "Enable bootstrap labels first."}
                  onToggle={() => setActiveLabelStylePopover((current) => current === "bootstrap" ? null : "bootstrap")}
                  onUpdate={updateFigureStyle}
                />
              </div>
            </div>
            <div className="visual-option-row">
              <label className="visual-option-checkbox" title={comparisonEnabled && comparisonTree ? "Node height labels are not shown in comparison mode." : "Show node ages or heights when the tree contains branch length information."}>
                <input
                  type="checkbox"
                  checked={showNodeHeightLabels}
                  disabled={comparisonEnabled && Boolean(comparisonTree)}
                  onChange={(event) => setShowNodeHeightLabels(event.target.checked)}
                />
                Show node height labels
              </label>
              <div className="visual-option-actions">
                <LabelStyleSection
                  labelClass="nodeHeight"
                  settings={figureStyles.nodeHeight}
                  viewMode={viewMode}
                  isOpen={activeLabelStylePopover === "nodeHeight"}
                  disabled={comparisonEnabled && Boolean(comparisonTree) || !showNodeHeightLabels}
                  disabledReason={comparisonEnabled && comparisonTree ? "Node height labels are not shown in comparison mode." : "Enable node height labels first."}
                  onToggle={() => setActiveLabelStylePopover((current) => current === "nodeHeight" ? null : "nodeHeight")}
                  onUpdate={updateFigureStyle}
                />
              </div>
            </div>
            <div className="visual-option-row">
              <label className="visual-option-checkbox" title={disabledControlTitle(
                cladogramActive ? "Node height intervals cannot be displayed on a cladogram." : viewMode === "spiral"
                  ? "Node error bars are not available in spiral mode."
                  : (tree?.nodeIntervalCount ?? 0) === 0
                    ? "This tree does not contain node interval annotations."
                    : undefined,
              ) ?? "Show confidence or credibility intervals around node heights when interval annotations are present."}>
                <input
                  type="checkbox"
                  checked={showNodeErrorBars && !cladogramActive}
                  disabled={cladogramActive || comparisonEnabled && Boolean(comparisonTree) || viewMode === "spiral" || (tree?.nodeIntervalCount ?? 0) === 0}
                  onChange={(event) => setShowNodeErrorBars(event.target.checked)}
                  title={disabledControlTitle(
                    viewMode === "spiral"
                      ? "Node error bars are not available in spiral mode."
                      : (tree?.nodeIntervalCount ?? 0) === 0
                        ? "This tree does not contain node interval annotations."
                        : undefined,
                  )}
                />
                Show node error bars
              </label>
              <div className="visual-option-actions">
                <SettingsPopoverButton
                  title="Node error bars"
                  isOpen={activeLabelStylePopover === "nodeErrorBars"}
                  disabled={cladogramActive || comparisonEnabled && Boolean(comparisonTree) || viewMode === "spiral" || !showNodeErrorBars || (tree?.nodeIntervalCount ?? 0) === 0}
                  disabledReason={cladogramActive ? "Node height intervals cannot be displayed on a cladogram." : comparisonEnabled && comparisonTree
                    ? "Node error bars are not shown in comparison mode."
                    : viewMode === "spiral"
                      ? "Node error bars are not available in spiral mode."
                    : !showNodeErrorBars
                      ? "Enable node error bars first."
                      : "This tree does not contain node interval annotations."}
                  onToggle={() => setActiveLabelStylePopover((current) => current === "nodeErrorBars" ? null : "nodeErrorBars")}
                >
                  <label title="Draw intervals as translucent filled bars or as the original line with end caps.">
                    Style
                    <select
                      value={errorBarStyle}
                      onChange={(event) => setErrorBarStyle(event.target.value as NodeErrorBarStyle)}
                    >
                      <option value="rectangle">Transparent rectangle</option>
                      <option value="capped-line">Capped line</option>
                    </select>
                  </label>
                  <label title="Set the interval bar color.">
                    Color
                    <input
                      className="metadata-legend-swatch-input"
                      type="color"
                      aria-label="Node error bar color"
                      value={errorBarColor}
                      onChange={(event) => setErrorBarColor(event.target.value)}
                    />
                  </label>
                  <label title="Adjust the height of rectangular bars or the stroke width of capped lines.">
                    Thickness
                    <input
                      type="range"
                      min={0.5}
                      max={16}
                      step={0.5}
                      value={errorBarThicknessPx}
                      onChange={(event) => setErrorBarThicknessPx(Number(event.target.value))}
                    />
                  </label>
                  <div className="figure-style-value">{errorBarThicknessPx.toFixed(1)}px</div>
                  <label title="Adjust the opacity of interval bars and node dots.">
                    Opacity
                    <input
                      type="range"
                      min={0.05}
                      max={1}
                      step={0.05}
                      value={errorBarOpacity}
                      onChange={(event) => setErrorBarOpacity(Number(event.target.value))}
                    />
                  </label>
                  <div className="figure-style-value">{Math.round(errorBarOpacity * 100)}%</div>
                  {errorBarStyle === "capped-line" ? (
                    <>
                      <label title="Adjust the width of the caps at the ends of node interval bars.">
                        Cap size
                        <input
                          type="range"
                          min={0}
                          max={16}
                          step={1}
                          value={errorBarCapSizePx}
                          onChange={(event) => setErrorBarCapSizePx(Number(event.target.value))}
                        />
                      </label>
                      <div className="figure-style-value">{errorBarCapSizePx.toFixed(0)}px</div>
                    </>
                  ) : null}
                  <label className="label-style-inline-toggle" title="Mark the node associated with each interval.">
                    <input
                      type="checkbox"
                      checked={errorBarShowNodeDot}
                      onChange={(event) => setErrorBarShowNodeDot(event.target.checked)}
                    />
                    Show node dot
                  </label>
                </SettingsPopoverButton>
              </div>
            </div>
            <div className="visual-option-row">
              <label className="visual-option-checkbox" title={cladogramActive ? "Time and branch-length scales are not meaningful on a cladogram." : comparisonEnabled && comparisonTree ? "Scale bars are not shown in comparison mode." : "Show scale bars, tick marks, labels, and optional time stripes."}>
                <input
                  type="checkbox"
                  checked={showScaleBars && !cladogramActive}
                  disabled={cladogramActive || comparisonEnabled && Boolean(comparisonTree)}
                  onChange={(event) => setShowScaleBars(event.target.checked)}
                />
                Show scale bars
              </label>
              <div className="visual-option-actions">
                <LabelStyleSection
                  labelClass="scale"
                  settings={figureStyles.scale}
                  viewMode={viewMode}
                  isOpen={activeLabelStylePopover === "scale"}
                  disabled={cladogramActive || comparisonEnabled && Boolean(comparisonTree) || !showScaleBars}
                  disabledReason={cladogramActive ? "Scale bars are not available for cladograms." : comparisonEnabled && comparisonTree ? "Scale bars are not shown in comparison mode." : "Enable scale bars first."}
                  extraControls={(
                    <>
                      <label className="label-style-inline-toggle" title="Draw the scale axis and its tick marks independently of its labels and the time guides.">
                        <input type="checkbox" checked={figureStyles.scale.showScaleBar !== false} onChange={(event) => updateFigureStyle("scale", "showScaleBar", event.target.checked)} />
                        Show scale bar and ticks
                      </label>
                      <label className="label-style-inline-toggle" title="Show numeric labels for the scale bar, independently of the axis line and ticks.">
                        <input type="checkbox" checked={figureStyles.scale.showScaleBarLabels !== false} onChange={(event) => updateFigureStyle("scale", "showScaleBarLabels", event.target.checked)} />
                        Show scale bar labels
                      </label>
                      <label title="Set a fixed scale-bar tick interval. Leave blank to choose ticks automatically from the visible range.">
                        Tick interval
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={scaleTickIntervalInput}
                          placeholder="auto"
                          onChange={(event) => setScaleTickIntervalInput(event.target.value)}
                        />
                      </label>
                      <p className="figure-style-help">Leave blank for automatic tick spacing.</p>
                      <label className="label-style-inline-toggle" title="Calendar years require a linear rectangular display and an already dated tree with branch lengths in years.">
                        <input type="checkbox" checked={figureStyles.scale.calendarAxis === true}
                          disabled={viewMode !== "rectangular" || timeAxisScale !== "linear"}
                          onChange={event => updateFigureStyle("scale", "calendarAxis", event.target.checked)} />
                        Use Calendar Year Axis
                      </label>
                      {figureStyles.scale.calendarAxis === true ? <>
                      <label title="For a dated tree with branch lengths measured in years. This changes axis labels, not branch lengths or inferred dates.">
                        Root calendar year
                        <input
                          type="number" min={0} max={9999} step="any"
                          placeholder="e.g. 1967.91"
                          value={figureStyles.scale.calendarRootYear ?? ""}
                          onChange={(event) => {
                            const raw = event.target.value;
                            const year = raw.trim() ? Number(raw) : undefined;
                            setFigureStyles(current => ({ ...current, scale: { ...current.scale,
                              calendarRootYear: typeof year === "number" && Number.isFinite(year) && year >= 0 && year < 10000 ? year : undefined,
                            } }));
                          }}
                        />
                      </label>
                      {metadataColorMode === "date" ? <>
                        <button type="button" className="secondary"
                          disabled={metadataOverlayProcessing || calendarDateFit.rootYear === null || viewMode !== "rectangular" || timeAxisScale !== "linear"}
                          onClick={() => {
                            if (calendarDateFit.rootYear === null) return;
                            setFigureStyles(current => ({ ...current, scale: { ...current.scale,
                              calendarRootYear: calendarDateFit.rootYear!, calendarAxis: true,
                            } }));
                          }}>Anchor calendar axis from CSV dates</button>
                        <p className="figure-style-help">{calendarDateFit.message}</p>
                      </> : null}
                      <p className="figure-style-help">Sampling-date colors work on any tree. A calendar axis requires branch lengths in years; CSV dates do not convert genetic distances into time.</p>
                      </> : null}
                      <label
                        className="label-style-inline-toggle"
                        title={viewMode === "spiral" ? "Spiral mode always uses a log time axis." : undefined}
                      >
                        <input
                          type="checkbox"
                          checked={viewMode === "spiral" || timeAxisScale === "log"}
                          disabled={viewMode === "spiral"}
                          onChange={(event) => setTimeAxisScale(event.target.checked ? "log" : "linear")}
                        />
                        Use log time axis
                      </label>
                      {viewMode === "spiral" || timeAxisScale === "log" ? <>
                      <label htmlFor="time-axis-log-base">
                        Log time scale base
                        <input
                          id="time-axis-log-base"
                          type="range"
                          min={MIN_TIME_AXIS_LOG_BASE}
                          max={MAX_TIME_AXIS_LOG_BASE}
                          step={0.1}
                          value={timeAxisLogBaseDraft}
                          onChange={(event) => setTimeAxisLogBaseDraft(Number(event.target.value))}
                          onPointerUp={commitTimeAxisLogBaseDraft}
                          onMouseUp={commitTimeAxisLogBaseDraft}
                          onTouchEnd={commitTimeAxisLogBaseDraft}
                          onBlur={commitTimeAxisLogBaseDraft}
                          onKeyUp={(event) => {
                            if (event.key === "Enter" || event.key === " " || event.key.startsWith("Arrow")) {
                              commitTimeAxisLogBaseDraft();
                            }
                          }}
                        />
                      </label>
                      <div className="figure-style-value">{timeAxisLogBaseDraft.toFixed(1)}</div>
                      </> : null}
                      <label className="label-style-inline-toggle" title="Draw lighter intermediate tick marks between major scale-bar ticks.">
                        <input
                          type="checkbox"
                          checked={showIntermediateScaleTicks}
                          onChange={(event) => setShowIntermediateScaleTicks(event.target.checked)}
                        />
                        Show fading subdivision ticks
                      </label>
                      {viewMode === "rectangular" ? <label className="label-style-inline-toggle" title="Extend the rectangular scale axis to the next clean tick beyond the tree extent.">
                        <input
                          type="checkbox"
                          checked={extendRectScaleToTick}
                          onChange={(event) => setExtendRectScaleToTick(event.target.checked)}
                        />
                        Extend rectangular scale to next tick
                      </label> : null}
                      <label className="label-style-inline-toggle" title="Include the present-day or zero-distance tick on scale bars.">
                        <input
                          type="checkbox"
                          checked={showScaleZeroTick}
                          onChange={(event) => setShowScaleZeroTick(event.target.checked)}
                        />
                        Show zero tick
                      </label>
                      <label className="label-style-inline-toggle" title="Append MYA to time labels on ultrametric trees.">
                        <input
                          type="checkbox"
                          checked={showMyaTimeUnit}
                          onChange={(event) => setShowMyaTimeUnit(event.target.checked)}
                        />
                        Show MYA
                      </label>
                      {!showMyaTimeUnit ? (
                        <label title="Enter a time unit to append to scale labels, or leave blank to show numbers only.">
                          Time unit
                          <input
                            type="text"
                            value={customTimeUnit}
                            placeholder="e.g. MA, MYR, years"
                            onChange={(event) => setCustomTimeUnit(event.target.value)}
                          />
                        </label>
                      ) : null}
                      {(viewMode === "circular" || viewMode === "fan") && radialAngularSpanDegrees >= 360 ? <>
                      <label className="label-style-inline-toggle" title="Choose the circular center scale angle from the tree orientation automatically.">
                        <input
                          type="checkbox"
                          checked={useAutoCircularCenterScaleAngle}
                          onChange={(event) => handleCircularCenterScaleAngleAutoChange(event.target.checked)}
                        />
                        Auto angle from tip ordering
                      </label>
                      {!useAutoCircularCenterScaleAngle ? <>
                      <label title="Manually rotate the circular center scale when automatic angle selection is off.">
                        Circular center scale angle
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          step={1}
                          value={effectiveCircularCenterScaleAngleDegrees}
                          onChange={(event) => {
                            setUseAutoCircularCenterScaleAngle(false);
                            setCircularCenterScaleAngleDegrees(Number(event.target.value));
                          }}
                        />
                      </label>
                      <div className="figure-style-value">{effectiveCircularCenterScaleAngleDegrees.toFixed(0)} deg</div>
                      </> : null}
                      </> : null}
                      {viewMode === "circular" || viewMode === "fan" ? <label className="label-style-inline-toggle internal-radial-scale-toggle" title={fanEdgeScaleOnly
                        ? "At 270 degrees or less, the scale uses the fan edge or viewport."
                        : "Prefer an internal radial scale while its center is visible. Otherwise use the automatic scale placement."}>
                        <input
                          type="checkbox"
                          checked={showCircularCenterRadialScaleBar}
                          disabled={fanEdgeScaleOnly}
                          onChange={(event) => setShowCircularCenterRadialScaleBar(event.target.checked)}
                        />
                        Show internal circular radial scale bar
                      </label> : null}
                      <label className="label-style-inline-toggle" title="Draw temporal guide bands or lines behind the tree.">
                        <input type="checkbox" checked={showTimeStripes} onChange={(event) => setShowTimeStripes(event.target.checked)} />
                        Show time stripes
                      </label>
                      {viewMode === "rectangular" || figureStyles.scale.showScaleBarLabels === false ? <label className="label-style-inline-toggle" title={viewMode === "rectangular" ? "Show numeric time labels along the top of the time stripes, independently of the bottom scale bar." : "Keep numeric time labels on the radial or spiral time guides when scale-bar labels are turned off."}>
                        <input type="checkbox" checked={figureStyles.scale.showTimeGuideLabels === true} disabled={!showTimeStripes} onChange={(event) => updateFigureStyle("scale", "showTimeGuideLabels", event.target.checked)} />
                        Show Time Stripe Labels
                      </label> : null}
                      {showTimeStripes ? (
                        <>
                          <label>
                            Stripe style
                            <select value={timeStripeStyle} onChange={(event) => setTimeStripeStyle(event.target.value as TimeStripeStyle)}>
                              <option value="bands">Shaded bands</option>
                              <option value="age-gradient">Old-to-young gradient</option>
                              <option value="dashed">Dashed guides</option>
                              <option value="geologic-periods" title="For ultrametric trees with branch lengths in millions of years before present." disabled={!geologicPeriodsAvailable}>Geologic periods (Ma)</option>
                            </select>
                          </label>
                          {timeStripeStyle === "geologic-periods" ? (
                            <>
                              <label className="label-style-inline-toggle" title="Show names on geologic bands without changing their colors or the numeric scale.">
                                <input type="checkbox" checked={figureStyles.scale.showGeologicPeriodLabels !== false}
                                  onChange={event => updateFigureStyle("scale", "showGeologicPeriodLabels", event.target.checked)} />
                                Show geologic period labels
                              </label>
                              <label title="Adjust the colored bands without changing their labels or the numeric scale.">
                                Band opacity
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  value={Math.round(geologicBandOpacity * 100)}
                                  aria-valuetext={`${Math.round(geologicBandOpacity * 100)}%`}
                                  disabled={!geologicPeriodsAvailable}
                                  onChange={event => updateFigureStyle("scale", "geologicBandOpacity", event.target.valueAsNumber / 100)}
                                />
                              </label>
                              <div className="figure-style-value">{Math.round(geologicBandOpacity * 100)}%</div>
                              <details className="geologic-period-key">
                                <summary>Geologic period key</summary>
                                <ul>
                                  {geologicPeriodBands(viewTree?.rootAge ?? 0, geologicBandOpacity).map(band => (
                                    <li key={band.name}>
                                      <span className="geologic-period-swatch" style={{ backgroundColor: band.fill }} aria-hidden="true" />
                                      <span>{band.name}</span>
                                    </li>
                                  ))}
                                </ul>
                              </details>
                              <div className="figure-style-value">
                                <a href="https://stratigraphy.org/chart/" target="_blank" rel="noreferrer">ICS chart 2026/06</a>
                                {" · "}<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
                              </div>
                              {geologicReminderDismissed && geologicPeriodsAvailable ? (
                                <button type="button" className="text-link-button" onClick={() => {
                                  setGeologicReminderDismissed(false);
                                  setGeologicCaptionVisible(true);
                                }}>Show attribution reminder</button>
                              ) : null}
                            </>
                          ) : null}
                          {timeStripeStyle === "dashed" ? (
                            <>
                              <label>
                                Stripe line weight
                                <input type="range" min={0.5} max={4} step={0.1} value={timeStripeLineWeight} onChange={(event) => setTimeStripeLineWeight(Number(event.target.value))} />
                              </label>
                              <div className="figure-style-value">{timeStripeLineWeight.toFixed(1)}px</div>
                            </>
                          ) : null}
                        </>
                      ) : null}
                    </>
                  )}
                  onToggle={() => setActiveLabelStylePopover((current) => current === "scale" ? null : "scale")}
                  onUpdate={updateFigureStyle}
                />
              </div>
            </div>
            <div className="visual-option-row">
              <label className="visual-option-checkbox" title={viewMode === "spiral" ? "Spiral mode always uses the input branch lengths." : comparisonEnabled && comparisonTree ? "Cladogram display is not available in comparison mode." : "Display topology with equal internal branch lengths instead of the input lengths."}>
                <input
                  type="checkbox"
                  checked={Boolean(cladogramActive)}
                  disabled={viewMode === "spiral" || comparisonEnabled && Boolean(comparisonTree)}
                  onChange={(event) => setShowCladogram(event.target.checked)}
                />
                Show cladogram
              </label>
              <div className="visual-option-actions">
                <SettingsPopoverButton
                  title="Cladogram"
                  isOpen={activeLabelStylePopover === "cladogram"}
                  disabled={!cladogramActive}
                  disabledReason={viewMode === "spiral" ? "Spiral mode uses input branch lengths." : "Enable cladogram display first."}
                  onToggle={() => setActiveLabelStylePopover((current) => current === "cladogram" ? null : "cladogram")}
                >
                  <div role="radiogroup" aria-label="Cladogram layout" className="cladogram-layout-options">
                    {([
                      ["standard", "Standard Cladogram", "Give every branch equal display length; tips need not align."],
                      ["levels", "Branching Levels", "Align tips and place each parent one branching level above its highest child, working backward from the tips."],
                      ["logarithmic", "Logarithmic Descendant Counts", "Align tips using logarithmic descendant-tip counts. Heights are for display only, not divergence times."],
                      ["grafen", "Grafen Descendant Counts", "Align tips using Grafen's descendant-tip-count heights with power 1."],
                    ] as const).map(([method, label, tooltip]) => (
                      <label key={method} className="label-style-inline-toggle" title={tooltip}>
                        <input
                          type="radio"
                          name="cladogram-layout"
                          checked={method === "standard" ? !ultrametricCladogram : ultrametricCladogram && ultrametricCladogramMethod === method}
                          onChange={() => {
                            setUltrametricCladogram(method !== "standard");
                            if (method !== "standard") setUltrametricCladogramMethod(method);
                          }}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  {ultrametricCladogram && ultrametricCladogramMethod === "logarithmic" && (
                    <div title="Adjust the logarithmic height curve from its standard strength of 1. Higher values move internal nodes toward the tips. Tips remain aligned.">
                      <label>
                        Logarithmic strength
                        <input type="range" min={MIN_CLADOGRAM_LOG_STRENGTH} max={MAX_CLADOGRAM_LOG_STRENGTH} step={0.05} value={cladogramLogStrength} onChange={(event) => setCladogramLogStrength(Number(event.target.value))} />
                      </label>
                      <div className="figure-style-value">{cladogramLogStrength.toFixed(2)}</div>
                    </div>
                  )}
                </SettingsPopoverButton>
              </div>
            </div>
          </div>
          <div className="visual-options-controls">
            <label title="Scale all tree branch strokes thicker or thinner.">
              Branch thickness
              <input
                type="range"
                min={0.5}
                max={4}
                step={0.05}
                value={branchThicknessScale}
                onChange={(event) => setBranchThicknessScale(Number(event.target.value))}
              />
            </label>
            <div className="figure-style-value">x{branchThicknessScale.toFixed(2)}</div>
          </div>
          <div className="visual-options-actions">
            <button type="button" className="secondary visual-options-reset" onClick={resetFigureStyles}>
              Reset Defaults
            </button>
          </div>
        </PanelSection>

        <PanelSection title="Taxonomy" isOpen={taxonomyOpen} onToggle={() => setTaxonomyOpen(!taxonomyOpen)} tourId="taxonomy">
          <div className="search-controls">
            {!hasTaxonomyMappingAction ? taxonomyFeedback : null}
            <label title="Choose a taxonomy database or import custom taxonomy from metadata rank columns.">
              Taxonomy source
              <select
                value={customTaxonomySelected ? "custom" : taxonomySource}
                disabled={taxonomyLoading}
                onChange={(event) => {
                  const custom = event.target.value === "custom";
                  setCustomTaxonomySelected(custom);
                  if (!custom) selectTaxonomySource(event.target.value as TaxonomySource);
                }}
              >
                <option value="ncbi">NCBI Taxonomy</option>
                <option value="catalogue-of-life">Catalogue of Life</option>
                <option value="custom">Custom Taxonomy</option>
              </select>
            </label>
            {customTaxonomySelected ? <div className="custom-taxonomy-settings" role="group" aria-label="Custom taxonomy settings">
            <button type="button" className="secondary" onClick={() => metadataFileInputRef.current?.click()}
              title="Load a shared CSV or TSV table. Custom rank columns are detected from headers such as genus, family, order, or subgenus. This replaces the currently loaded metadata table.">
              Open taxonomy mapping file
            </button>
            {metadataTable ? (
              <>
                <label title="Select the column containing original tree tip IDs. This matching column is shared with Metadata and alternative tip labels.">
                  Mapping key column
                  <select value={metadataKeyColumn} onChange={event => setMetadataKeyColumn(event.target.value)}>
                    {metadataColumns.map(column => <option key={column} value={column}>{column}</option>)}
                  </select>
                </label>
                {customTaxonomySelected ? <>
                  <table className="custom-taxonomy-rank-preview" aria-label="Detected taxonomy rank columns">
                    <thead><tr><th>Rank</th><th>Column</th></tr></thead>
                    <tbody>{TAXONOMY_RANKS.filter(rank => customTaxonomyRankColumns[rank] && metadataColumns.includes(customTaxonomyRankColumns[rank]!)).map(rank => (
                      <tr key={rank}><th scope="row">{taxonomyRankLabel(rank)}</th><td>{customTaxonomyRankColumns[rank]}</td></tr>
                    ))}</tbody>
                  </table>
                  {!Object.values(customTaxonomyRankColumns).some(Boolean) ? <p className="status-line">No taxonomic rank columns detected.</p> : null}
                  <details className="custom-taxonomy-overrides">
                  <summary>Edit column assignments</summary>
                  {TAXONOMY_RANKS.filter(rank => isDefaultTaxonomyRank(rank) || customTaxonomyRankColumns[rank] !== undefined).map(rank => (
                    <label key={rank} title={`Use a metadata column for the ${rank} ribbon.`}>
                      {taxonomyRankLabel(rank)} column
                      <select value={customTaxonomyRankColumns[rank] ?? ""} onChange={event => setMetadataRankColumns(current => ({ ...current, [rank]: event.target.value }))}>
                        <option value="">Not assigned</option>
                        {metadataColumns.filter(column => column !== metadataKeyColumn).map(column => <option key={column} value={column}>{column}</option>)}
                      </select>
                    </label>
                  ))}
                  <label title="Add an optional taxonomic rank to the custom metadata column assignments.">
                    Additional custom rank
                    <select value="" onChange={event => { if (event.target.value) setMetadataRankColumns(current => ({ ...current, [event.target.value]: "" })); }}>
                      <option value="">Choose a rank</option>
                      {OPTIONAL_TAXONOMY_RANKS.filter(rank => customTaxonomyRankColumns[rank] === undefined).map(rank => <option key={rank} value={rank}>{taxonomyRankLabel(rank)}</option>)}
                    </select>
                  </label>
                  </details>
                  <button type="button" className="secondary" disabled={!tree || taxonomyLoading || !Object.values(customTaxonomyRankColumns).some(Boolean)} onClick={applyCustomMetadataTaxonomy}>
                    Apply custom taxonomy ribbons
                  </button>
                  <details className="custom-taxonomy-overrides">
                    <summary>Metadata TaxID mapping</summary>
                    <label title="Use NCBI TaxIDs from this metadata column instead of tree labels.">NCBI TaxID column
                      <select value={metadataTaxIdColumn} onChange={event => setMetadataTaxIdColumn(event.target.value)} disabled={taxonomyLoading}>
                        <option value="">Choose a column</option>
                        {metadataColumns.filter(column => column !== metadataKeyColumn).map(column => <option key={column} value={column}>{column}</option>)}
                      </select>
                    </label>
                    <button type="button" className="secondary" disabled={!tree || taxonomyLoading || !metadataTaxIdColumn}
                      onClick={() => void runTaxonomyMapping("ncbi")}>Map NCBI TaxIDs</button>
                  </details>
                </> : null}
              </>
            ) : null}
            </div> : null}
            {!customTaxonomySelected ? <>
            {taxonomySource === "ncbi" && hasDetectedNcbiTaxIds && !metadataTaxIdColumn ? (
              <label className="label-style-inline-toggle" title="Use the NCBI Taxonomy IDs detected in the loaded tree's tip labels instead of interpreting the labels as scientific names.">
                <input
                  type="checkbox"
                  checked={taxonomyIdentifierMode === "ncbi-taxid"}
                  disabled={taxonomyLoading}
                  onChange={(event) => selectTaxonomyIdentifierMode(event.target.checked ? "ncbi-taxid" : "scientific-name")}
                />
                Use Taxonomy IDs to map taxonomy
              </label>
            ) : null}
            {taxonomySource === "ncbi" && hasDetectedNcbiTaxIds && !metadataTaxIdColumn && taxonomyIdentifierMode === "ncbi-taxid" ? (
              <p className="status-line">
                Detected explicit NCBI Taxonomy IDs. Supported forms include <code>taxid=9606</code>, <code>_taxid_9606</code>, <code>_tx9606</code>, <code>|taxid=9606</code>, and a bare numeric ID such as <code>9606</code>.
              </p>
            ) : null}
            {!selectedSourceMappingCacheChecked && tree && !canRemapTaxonomy ? (
              <p className="status-line">Checking for a saved mapping for this tree...</p>
            ) : canLoadSelectedCachedTaxonomyMapping ? (
              <p className="status-line">A saved {TAXONOMY_SOURCE_CONFIG[taxonomySource].label} mapping is available for this tree.</p>
            ) : taxonomyCached === null ? (
              <p className="status-line">Checking {TAXONOMY_SOURCE_CONFIG[taxonomySource].label} data...</p>
            ) : taxonomyCached ? (
              <p className="status-line">
                {taxonomySource === "ncbi" ? "Taxonomy data is ready." : "Catalogue of Life data is ready."}
              </p>
            ) : hasSavedTaxonomyFileToLoad ? null : (
              <>
                <div className="button-row">
                  <button
                    type="button"
                    className="secondary"
                    disabled={taxonomyLoading}
                    title={`Download the ${TAXONOMY_SOURCE_CONFIG[taxonomySource].label} archive from its official source and choose where to save it.`}
                    onClick={() => void downloadTaxonomy()}
                  >
                    Download Taxonomy
                  </button>
                </div>
                <button
                  type="button"
                  className="text-link-button"
                  disabled={taxonomyLoading}
                  onClick={() => void chooseTaxonomyArchiveFile()}
                >
                  {taxonomySource === "ncbi"
                    ? "Already have taxdmp.zip? Choose it"
                    : "Already have a TextTree ZIP? Choose it"}
                </button>
              </>
            )}
            {hasSavedTaxonomyFileToLoad ? (
              <>
                <p className="status-line">Saved file: {taxonomyArchiveFileName}</p>
                <div className="button-row">
                  <button type="button" className="secondary" disabled={taxonomyLoading}
                    title="Allow Big Tree Viewer to read the taxonomy file you selected earlier."
                    onClick={() => void loadSavedTaxonomyArchiveFile()}>
                    Load Saved Taxonomy File
                  </button>
                </div>
              </>
            ) : null}
            {hasTaxonomyMappingAction ? (
              <div className="taxonomy-mapping-action">
                {taxonomyMappingActionPending ? (
                  <div className="taxonomy-mapping-feedback">{taxonomyFeedback}</div>
                ) : (
                  <button
                    type="button"
                    className="secondary"
                    disabled={taxonomyLoading || !tree || (selectedSourceTaxonomyLoaded && !canRemapTaxonomy)}
                    title={disabledControlTitle(
                      taxonomyLoading
                        ? "Taxonomy mapping is already running."
                        : !tree
                          ? "Load a tree first."
                          : selectedSourceTaxonomyLoaded && !canRemapTaxonomy
                            ? `The ${TAXONOMY_SOURCE_CONFIG[taxonomySource].label} mapping is already loaded for this tree.`
                            : undefined,
                    ) ?? (canRemapTaxonomy
                      ? "Run a fresh mapping with the active taxonomy archive and current tip label or TaxID settings."
                      : canLoadSelectedCachedTaxonomyMapping
                      ? `Restore the saved ${TAXONOMY_SOURCE_CONFIG[taxonomySource].label} mapping for this exact tree.`
                      : taxonomyIdentifierMode === "ncbi-taxid"
                        ? "Map explicit NCBI TaxID suffixes at the ends of tip labels."
                        : `Match complete species names or leading Genus_species labels to ${TAXONOMY_SOURCE_CONFIG[taxonomySource].label} so taxonomy labels, coloring, and silhouettes can be used.`)}
                    onClick={() => void loadOrRunTaxonomyMapping()}
                  >
                    {canRemapTaxonomy
                      ? "Remap Taxonomy"
                      : selectedSourceTaxonomyLoaded
                      ? `${TAXONOMY_SOURCE_CONFIG[taxonomySource].label} Loaded`
                      : canLoadSelectedCachedTaxonomyMapping
                        ? "Load Taxonomy Mapping"
                        : "Run Taxonomy Mapping"}
                  </button>
                )}
              </div>
            ) : null}
            {hasTaxonomyMappingAction && !taxonomyMappingActionPending ? taxonomyFeedback : null}
            {taxonomyCached || hasSavedTaxonomyFileToLoad ? (
              <div className="taxonomy-archive-actions">
                <button type="button" className="text-link-button" disabled={taxonomyLoading}
                  onClick={() => void chooseTaxonomyArchiveFile()}>
                  Choose a different taxonomy file
                </button>
                {!taxonomyArchiveIsStale ? (
                  <button type="button" className="text-link-button" disabled={taxonomyLoading}
                    onClick={() => void downloadTaxonomy()}>
                    Download latest taxonomy
                  </button>
                ) : null}
              </div>
            ) : null}
            {taxonomyArchiveIsStale && taxonomyArchiveMetadata ? (
              <div className="taxonomy-update-callout">
                <p>
                  Your {TAXONOMY_SOURCE_CONFIG[taxonomySource].label} archive was downloaded on{
                    " "
                  }{new Date(taxonomyArchiveMetadata.acquiredAt).toLocaleDateString()}.
                </p>
                <button
                  type="button"
                  className="secondary"
                  disabled={taxonomyLoading}
                  onClick={() => void downloadTaxonomy()}
                >
                  Download Latest Version
                </button>
              </div>
            ) : null}
            </> : null}
            {taxonomyMappingWarning ? (
              taxonomyMappingWarningCollapsed ? (
                <button
                  type="button"
                  className="taxonomy-warning-summary"
                  onClick={() => setTaxonomyMappingWarningCollapsed(false)}
                  title="Show the complete unmapped-tip warning."
                >
                  {taxonomyMappingWarningSummary}
                </button>
              ) : (
                <div className="status-warning taxonomy-warning-expanded">
                  <button
                    type="button"
                    className="taxonomy-warning-dismiss"
                    onClick={() => setTaxonomyMappingWarningCollapsed(true)}
                    title="Collapse this warning."
                    aria-label="Collapse unmapped tips warning"
                  >
                    ×
                  </button>
                  <p>{taxonomyMappingWarning}</p>
                </div>
              )
            ) : null}
            {taxonomyError ? <p className="status-error">{taxonomyError}</p> : null}
            {taxonomyMap ? (
              <>
                <label title="Optionally replace mapped species tips with one representative tip per selected higher taxonomic group.">
                  Collapse mapped tips to
                  <select
                    value={taxonomyCollapseRank}
                    disabled={comparisonEnabled && Boolean(comparisonTree)}
                    title={comparisonEnabled && comparisonTree ? "Taxonomy tip collapsing is unavailable while comparing trees." : undefined}
                    onChange={(event) => setTaxonomyCollapseRank(event.target.value as TaxonomyCollapseRank)}
                  >
                    <option value="species">Choose a taxonomic rank</option>
                    {collapsibleTaxonomyRanks.map((rank) => (
                      <option key={rank} value={rank}>{taxonomyRankLabel(rank)}</option>
                    ))}
                  </select>
                </label>
                {taxonomyCollapseActiveRank && taxonomyCollapseHasLowerRankFallbackLabels ? (
                  <p className="status-line">
                    * This taxon is a lower rank than {taxonomyRankLabel(taxonomyCollapseActiveRank)} because this lineage lacked a {taxonomyRankLabel(taxonomyCollapseActiveRank)} in the selected taxonomy.
                  </p>
                ) : null}
                <div className="taxonomy-silhouette-controls">
                  <button
                    type="button"
                    className="section-toggle taxonomy-subsection-toggle"
                    aria-expanded={phylopicOpen}
                    disabled={comparisonEnabled && Boolean(comparisonTree)}
                    onClick={() => setPhyloPicOpen(!phylopicOpen)}
                    title={comparisonEnabled && comparisonTree ? "Silhouettes are not shown in comparison mode." : "Show or hide controls for retrieving and placing PhyloPic silhouettes."}
                  >
                    <span className={`section-toggle-mark${phylopicOpen ? " open" : ""}`}>▸</span>
                    <span>Silhouettes</span>
                  </button>
                  {phylopicOpen ? (
                    <div className="taxonomy-silhouette-body">
                      <p className="taxonomy-silhouette-source">
                        Silhouettes are retrieved from{" "}
                        <a href="https://www.phylopic.org/" target="_blank" rel="noreferrer">PhyloPic.org</a>
                        {" "}using publication-compatible licenses and cached in this browser.
                      </p>
                      <div className="taxonomy-silhouette-ranks" aria-label="Taxonomy ranks for silhouette retrieval">
                        {phylopicSelectableRanks.map((rank) => {
                          const rankVisible = !phylopicHasViewportRankInfo || phylopicViewportRankSet.has(rank);
                          return (
                            <label key={rank} className={`taxonomy-rank-checkbox${rankVisible ? "" : " taxonomy-rank-checkbox-disabled"}`} title={rankVisible ? "Retrieve silhouettes for visible taxonomy labels at this rank." : "This rank is not visible in the current viewport."}>
                              <input
                                type="checkbox"
                                disabled={!rankVisible}
                                checked={phylopicRankSelection[rank] ?? false}
                                onChange={(event) => {
                                  setPhyloPicRankSelection((current) => ({
                                    ...current,
                                    [rank]: event.target.checked,
                                  }));
                                }}
                              />
                              <span>{taxonomyRankLabel(rank)}</span>
                            </label>
                          );
                        })}
                      </div>
                      <div className="button-row">
                        <button
                          type="button"
                          className="secondary"
                          disabled={phylopicRetrieving || !taxonomyEnabled || !phylopicHasSelectedVisibleRank}
                          title={disabledControlTitle(!taxonomyEnabled ? "Show taxonomy overlays first." : phylopicRetrieving ? "PhyloPic retrieval is already running." : !phylopicHasSelectedVisibleRank ? "Select at least one visible rank." : undefined) ?? "Retrieve publication-compatible PhyloPic silhouettes for the selected visible taxonomy ranks, cache them locally, and generate an attribution caption."}
                          onClick={() => void retrievePhyloPicForVisibleTaxa()}
                        >
                          Retrieve Silhouettes
                        </button>
                        {phylopicRetrieving ? (
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => {
                              phylopicCancelRequestedRef.current = true;
                              setPhyloPicStatus("Cancelling PhyloPic retrieval after the current request finishes...");
                            }}
                            title="Stop the current silhouette retrieval after the request already in flight finishes."
                          >
                            Cancel Retrieval
                          </button>
                        ) : null}
                        {phylopicSilhouettes.length > 0 ? (
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => {
                              setPhyloPicSilhouettes([]);
                              phylopicTriedImageUuidsByKeyRef.current.clear();
                              setPhyloPicEnabled(false);
                            }}
                            title="Remove all currently displayed silhouettes from the view."
                          >
                            Clear Silhouettes
                          </button>
                        ) : null}
                      </div>
                      {phylopicSilhouettes.length > 0 ? (
                        <div className="taxonomy-silhouette-settings">
                          <label>
                            <span title="Choose where silhouettes are positioned relative to taxonomy labels and ribbons.">Placement</span>
                            <select value={phylopicPlacement} onChange={(event) => setPhyloPicPlacement(event.target.value as "after-label" | "outside-ribbon")}>
                              <option value="after-label">After label along ribbon</option>
                              <option value="outside-ribbon">Outside rectangular ribbon</option>
                            </select>
                          </label>
                          <label>
                            <span title="Scale retrieved silhouettes relative to the taxonomy ribbon or label size.">Silhouette size</span>
                            <input
                              type="range"
                              min={0.35}
                              max={4}
                              step={0.05}
                              value={phylopicSizeScale}
                              onChange={(event) => setPhyloPicSizeScale(Number(event.target.value))}
                            />
                          </label>
                          <div className="figure-style-value">x{phylopicSizeScale.toFixed(2)} ribbon width</div>
                          <label>
                            <span title="Move silhouettes along the label direction.">{viewMode === "rectangular" ? "Along-label offset" : "Angular offset"}</span>
                            <input
                              type="range"
                              min={-160}
                              max={160}
                              step={1}
                              value={phylopicOffsetXPx}
                              onChange={(event) => setPhyloPicOffsetXPx(Number(event.target.value))}
                            />
                          </label>
                          <div className="figure-style-value">{phylopicOffsetXPx.toFixed(0)}px</div>
                          <label>
                            <span title="Move silhouettes away from or toward the ribbon.">{viewMode === "rectangular" ? "Across-ribbon offset" : "Radial offset"}</span>
                            <input
                              type="range"
                              min={-160}
                              max={160}
                              step={1}
                              value={phylopicOffsetYPx}
                              onChange={(event) => setPhyloPicOffsetYPx(Number(event.target.value))}
                            />
                          </label>
                          <div className="figure-style-value">{phylopicOffsetYPx.toFixed(0)}px</div>
                          <p className="status-line">
                            Retrieves at most {PHYLOPIC_MAX_RETRIEVE_PER_CLICK} selected visible labels per click with light throttling for large batches, excludes NonCommercial licenses, and caches successful PNG silhouettes in this browser for display and export.
                          </p>
                        </div>
                      ) : null}
                      {phylopicStatus ? <p className="status-line">{phylopicStatus}</p> : null}
                      {phylopicError ? <p className="status-error">{phylopicError}</p> : null}
                      {phylopicCaption || phylopicLicenseDetails ? (
                        <details className="taxonomy-silhouette-attribution-box">
                          <summary className="taxonomy-silhouette-attribution-header" title="Expand to copy compact attribution text for the current silhouettes.">
                            <span className="taxonomy-silhouette-attribution-title">
                              <span className="taxonomy-silhouette-attribution-chevron" aria-hidden="true">▸</span>
                              <strong>PhyloPic attribution</strong>
                              <span className="taxonomy-silhouette-attribution-cue" aria-hidden="true" />
                            </span>
                            {phylopicReminderDismissed ? (
                              <button
                                type="button"
                                className="text-link-button"
                                onClick={(event) => {
                                  event.preventDefault();
                                  event.stopPropagation();
                                  setPhyloPicReminderDismissed(false);
                                }}
                              >
                                Show floating reminder
                              </button>
                            ) : null}
                          </summary>
                          {phylopicCaption ? (
                            <div className="taxonomy-silhouette-attribution-section">
                              <strong>Required attribution</strong>
                              <textarea className="taxonomy-caption-textarea" readOnly value={phylopicCaption} />
                            </div>
                          ) : (
                            <p className="status-line">No attribution is required for the current silhouettes.</p>
                          )}
                          {phylopicLicenseDetails ? (
                            <details className="taxonomy-silhouette-attribution-section">
                              <summary>Additional non-required attributions</summary>
                              <textarea className="taxonomy-caption-textarea" readOnly value={phylopicLicenseDetails} />
                            </details>
                          ) : null}
                        </details>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}
          </div>
        </PanelSection>

        <PanelSection title="Metadata" isOpen={metadataOpen} onToggle={() => setMetadataOpen(!metadataOpen)} tourId="metadata">
          <div className="search-controls">
            <div className="button-row">
              <button type="button" className="secondary" onClick={() => metadataFileInputRef.current?.click()} title="Open a CSV or TSV table with one row per tip or node. Include a column containing the exact labels used in the tree; after loading, choose that column under Match tree labels by column.">
                Open CSV / TSV
              </button>
              <button type="button" className="secondary" disabled={!metadataTable} onClick={clearMetadata} title={disabledControlTitle(!metadataTable ? "No metadata table is loaded." : undefined) ?? "Remove the loaded table and its metadata displays. Applied taxonomy mappings and independent clade ribbons are kept."}>
                Clear Metadata
              </button>
            </div>
            <a className="metadata-guide-link" href={`${import.meta.env.BASE_URL}#metadata`} target="_blank" rel="noreferrer">
              Metadata guide
            </a>
            {metadataTable ? (
              <>
                <p className="status-line">
                  {metadataFileName || "metadata"}: {metadataTable.rows.length.toLocaleString()} rows, {metadataTable.columns.length.toLocaleString()} columns
                </p>
                <label className="metadata-inline-toggle" title="Use the first row of the table as column names instead of data.">
                  <input
                    type="checkbox"
                    checked={metadataFirstRowIsHeader}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      setMetadataFirstRowIsHeader(checked);
                      if (metadataRawText && metadataFileName) {
                        applyMetadataText(metadataRawText, metadataFileName, checked);
                      }
                    }}
                  />
                  Treat first line as a header
                </label>
                <label title="Choose the metadata column whose values should match tree tip or node labels.">
                  Match tree labels by column
                  <select value={metadataKeyColumn} onChange={(event) => setMetadataKeyColumn(event.target.value)}>
                    {metadataColumns.map((column) => (
                      <option key={column} value={column}>{column}</option>
                    ))}
                  </select>
                </label>
                <p className="metadata-match-status" role="status" aria-label="Metadata row matching">
                  Matched rows: <strong>{metadataOverlayProcessing ? "..." : (tree ? metadataTable.rows.length - metadataUnmappedRows.total : 0).toLocaleString()}</strong>
                </p>
                {comparisonEnabled && comparisonTree ? <p className="status-line">Metadata displays are unavailable during tree comparison. Your settings are retained.</p> : null}
                <fieldset className="metadata-display-controls" disabled={Boolean(comparisonEnabled && comparisonTree)} aria-label="Metadata displays">
                <div ref={metadataLegendSettingsRef} className="metadata-toggle-row">
                  <label className="metadata-inline-toggle metadata-toggle-main" title="Show a movable metadata key on the tree and in exported figures.">
                    <input type="checkbox" checked={metadataLegendEnabled} onChange={event => setMetadataLegendEnabled(event.target.checked)} />
                    Show metadata legend
                  </label>
                  <SettingsPopoverButton title="Metadata legend" isOpen={activeLabelStylePopover === "metadataLegend"}
                    disabled={!metadataLegendEnabled} disabledReason="Turn on the metadata legend first."
                    onToggle={() => setActiveLabelStylePopover(current => current === "metadataLegend" ? null : "metadataLegend")}>
                    {metadataLegendSections.length === 0 ? <p className="status-line">No active legend entries.</p> : null}
                    <label title="Choose a corner, or drag the legend to a custom position.">
                      Legend position
                      <select value={metadataLegendPlacement ? "custom" : metadataLegendPosition} onChange={event => {
                        setMetadataLegendPosition(normalizeMetadataLegendPosition(event.target.value));
                        setMetadataLegendPlacement(null);
                      }}>
                        {metadataLegendPlacement ? <option value="custom" disabled>Custom (dragged)</option> : null}
                        <option value="top-right">Top right</option>
                        <option value="bottom-right">Bottom right</option>
                        <option value="bottom-left">Bottom left</option>
                        <option value="top-left">Top left</option>
                      </select>
                    </label>
                    {([
                      ["branchColors", "Branch colors"], ["markers", "Markers"], ["pies", "Pie charts"], ["tipTables", "Tip tables"],
                    ] as const).map(([key, label]) => (
                      <label key={key} className="metadata-inline-toggle" title={`Include the ${label.toLowerCase()} key when that metadata display is active.`}>
                        <input type="checkbox" checked={metadataLegendComponents[key] !== false} onChange={event => setMetadataLegendComponents(current => ({ ...current, [key]: event.target.checked }))} />
                        {label}
                      </label>
                    ))}
                  </SettingsPopoverButton>
                </div>
                <div className="metadata-toggle-row">
                  <label className="metadata-inline-toggle metadata-toggle-main" title="Color branches using values from the loaded metadata table.">
                    <input
                      type="checkbox"
                      checked={metadataEnabled}
                      onChange={(event) => setMetadataEnabled(event.target.checked)}
                    />
                    Enable metadata branch colors
                  </label>
                  <SettingsPopoverButton
                    title="Metadata branch colors"
                    isOpen={activeLabelStylePopover === "metadataBranchColors"}
                    disabled={!metadataEnabled}
                    disabledReason="Enable metadata branch colors first."
                    onToggle={() => setActiveLabelStylePopover((current) => current === "metadataBranchColors" ? null : "metadataBranchColors")}
                  >
                    <label title="Choose the metadata column that determines branch colors.">
                      Color by column
                      <select value={metadataValueColumn} onChange={(event) => {
                        const nextColumn = event.target.value;
                        setMetadataValueColumn(nextColumn);
                        setMetadataColorMode(inferMetadataColorMode(metadataTable, nextColumn));
                        setMetadataContinuousMinInput("");
                        setMetadataContinuousMaxInput("");
                      }}
                      >
                        {metadataColumns.map((column) => (
                          <option key={column} value={column}>{column}</option>
                        ))}
                      </select>
                    </label>
                    <label title="Matched branches colors only the matching node or tip; matched subtrees colors descendants too.">
                      Apply colors to
                      <select value={metadataApplyScope} onChange={(event) => setMetadataApplyScope(event.target.value as MetadataApplyScope)}>
                        <option value="branch">Matched branches</option>
                        <option value="subtree">Matched subtrees</option>
                      </select>
                    </label>
                    <label title="Categorical assigns a color per value; continuous maps numbers; chronological dates maps ISO years, months, or days through a time-ordered gradient. Partial dates use January 1 or the first day of the month.">
                      Color mode
                      <select
                        value={metadataColorMode}
                        onChange={(event) => { setMetadataColorMode(event.target.value as MetadataColorMode); setMetadataContinuousMinInput(""); setMetadataContinuousMaxInput(""); }}
                      >
                        <option value="categorical">Categorical</option>
                        <option value="continuous" disabled={!metadataValueColumnSupportsContinuous}>Continuous</option>
                        <option value="date">Chronological dates</option>
                      </select>
                    </label>
                    {metadataColorMode !== "categorical" ? (
                      <>
                        <label title="Choose the gradient used for numeric or chronological metadata values.">
                          Palette
                          <select
                            value={metadataContinuousPalette}
                            onChange={(event) => setMetadataContinuousPalette(event.target.value as MetadataContinuousPalette)}
                          >
                            {Object.entries(METADATA_CONTINUOUS_PALETTES).map(([key, palette]) => (
                              <option key={key} value={key}>{palette.label}</option>
                            ))}
                          </select>
                        </label>
                        {metadataColorMode !== "date" ? <label title="Transform numeric values before mapping them to the continuous color scale.">
                          Transform
                          <select
                            value={metadataContinuousTransform}
                            onChange={(event) => setMetadataContinuousTransform(event.target.value as MetadataContinuousTransform)}
                          >
                            <option value="linear">Linear</option>
                            <option value="sqrt">Signed square root</option>
                            <option value="log">Signed log1p</option>
                          </select>
                        </label> : null}
                        <label title={metadataColorMode === "date" ? "Earliest date on the color scale. Use YYYY, YYYY-MM, or YYYY-MM-DD; leave blank for the earliest date in the data." : "Optionally set the lower bound of the continuous color scale. Leave blank for the data minimum."}>
                          Clamp minimum
                          <input
                            type={metadataColorMode === "date" ? "text" : "number"}
                            value={metadataContinuousMinInput}
                            placeholder={metadataColorMode === "date" ? "YYYY-MM-DD (auto)" : "auto"}
                            onChange={(event) => setMetadataContinuousMinInput(event.target.value)}
                          />
                        </label>
                        <label title={metadataColorMode === "date" ? "Latest date on the color scale. Use YYYY, YYYY-MM, or YYYY-MM-DD; leave blank for the latest date in the data." : "Optionally set the upper bound of the continuous color scale. Leave blank for the data maximum."}>
                          Clamp maximum
                          <input
                            type={metadataColorMode === "date" ? "text" : "number"}
                            value={metadataContinuousMaxInput}
                            placeholder={metadataColorMode === "date" ? "YYYY-MM-DD (auto)" : "auto"}
                            onChange={(event) => setMetadataContinuousMaxInput(event.target.value)}
                          />
                        </label>
                        <label className="metadata-inline-toggle" title="Reverse the direction of the continuous color gradient.">
                          <input
                            type="checkbox"
                            checked={metadataReverseScale}
                            onChange={(event) => setMetadataReverseScale(event.target.checked)}
                          />
                          Reverse continuous scale
                        </label>
                      </>
                    ) : null}
                    {metadataColorMode === "categorical" && metadataOverlay.categoryLegend.length > 0 ? (
                      <div className="metadata-legend" data-testid="metadata-legend">
                        {metadataOverlay.categoryLegend.map((item) => (
                          <div key={item.label} className="metadata-legend-item">
                            <div className="metadata-legend-item-controls">
                              <input
                                className="metadata-legend-swatch-input"
                                type="color"
                                aria-label={`Set metadata branch color for ${item.label}`}
                                value={item.color}
                                onChange={(event) => {
                                  setMetadataCategoryColorOverrides((current) => ({
                                    ...current,
                                    [item.label]: event.target.value,
                                  }));
                                }}
                              />
                            </div>
                            <span className="metadata-legend-label">{item.label}</span>
                            <span className="metadata-legend-count">{item.count.toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {metadataColorMode !== "categorical" && metadataOverlay.continuousLegend ? (
                      <div className="metadata-gradient-legend" data-testid="metadata-gradient-legend">
                        <div
                          className="metadata-gradient-bar"
                          style={{
                            background: metadataOverlay.continuousLegend.gradientCss,
                          }}
                        />
                        <div className="metadata-gradient-labels">
                          <span>{metadataOverlay.continuousLegend.minLabel}</span>
                          <span>{metadataOverlay.continuousLegend.maxLabel}</span>
                        </div>
                        <div className="metadata-gradient-labels">
                          <span>data {metadataOverlay.continuousLegend.actualMinLabel}</span>
                          <span>{METADATA_CONTINUOUS_PALETTES[metadataOverlay.continuousLegend.palette].label} · {metadataOverlay.continuousLegend.transform}</span>
                          <span>data {metadataOverlay.continuousLegend.actualMaxLabel}</span>
                        </div>
                      </div>
                    ) : null}
                  </SettingsPopoverButton>
                </div>
                <div className="metadata-toggle-row">
                  <label className="metadata-inline-toggle metadata-toggle-main" title="Draw text labels from a metadata column on matched nodes.">
                    <input
                      type="checkbox"
                      checked={metadataLabelsEnabled}
                      onChange={(event) => setMetadataLabelsEnabled(event.target.checked)}
                    />
                    Show metadata text labels
                  </label>
                  <SettingsPopoverButton
                    title="Metadata text labels"
                    isOpen={activeLabelStylePopover === "metadataLabels"}
                    disabled={!metadataLabelsEnabled}
                    disabledReason="Enable metadata text labels first."
                    onToggle={() => setActiveLabelStylePopover((current) => current === "metadataLabels" ? null : "metadataLabels")}
                  >
                    <label title="Choose the metadata column whose values will be drawn as text labels.">
                      Text label column
                      <select value={metadataLabelColumn} onChange={(event) => setMetadataLabelColumn(event.target.value)}>
                        {metadataColumns.map((column) => (
                          <option key={column} value={column}>{column}</option>
                        ))}
                      </select>
                    </label>
                    <label title="Automatic placement uses the incoming branch when the text fits; otherwise it places the label above the crossbar, clear of its parent stem. Recalculated as you zoom.">
                      Label placement
                      <select value={figureStyles.internalNode.metadataPlacement ?? "node"}
                        onChange={(event) => setFigureStyles((current) => ({ ...current, internalNode: { ...current.internalNode, metadataPlacement: event.target.value as "node" | "stem" | "auto" } }))}>
                        <option value="node">Beside node</option>
                        <option value="stem">Beside incoming branch</option>
                        <option value="auto">Automatic: along branch or above crossbar</option>
                      </select>
                    </label>
                    <label>
                      Label color
                      <select value={figureStyles.internalNode.metadataColorMode ?? "branch"}
                        onChange={(event) => setFigureStyles((current) => ({ ...current, internalNode: { ...current.internalNode, metadataColorMode: event.target.value as "branch" | "fixed" } }))}>
                        <option value="branch">Match branch color</option>
                        <option value="fixed">Fixed color</option>
                      </select>
                    </label>
                    {figureStyles.internalNode.metadataColorMode === "fixed" ? (
                      <label>Fixed label color
                        <input type="color" value={figureStyles.internalNode.metadataColor ?? "#1f2937"}
                          onChange={(event) => setFigureStyles((current) => ({ ...current, internalNode: { ...current.internalNode, metadataColor: event.target.value } }))} />
                      </label>
                    ) : null}
                    {(viewMode === "circular" || viewMode === "fan") && figureStyles.internalNode.metadataPlacement !== "auto" ? (
                      <label>Orientation
                        <select value={figureStyles.internalNode.polarOrientation ?? (figureStyles.internalNode.metadataPlacement === "stem" ? "radial" : "tangential")}
                          onChange={(event) => updateFigureStyle("internalNode", "polarOrientation", event.target.value as PolarLabelOrientation)}>
                          <option value="tangential">Tangential</option>
                          <option value="radial">Radial</option>
                        </select>
                      </label>
                    ) : null}
                    <p className="panel-note">Match CSV rows to internal-node names to label selected clades. Empty label cells are not drawn.</p>
                    {figureStyles.internalNode.metadataPlacement === "auto" && viewMode !== "rectangular" ? (
                      <p className="panel-note">Automatic placement checks both sides of the branch and crossbar. Labels without a clear position are hidden until there is room, for example after zooming in.</p>
                    ) : null}
                    <label title="Choose the font family for metadata text labels.">
                      Font family
                      <select
                        value={figureStyles.internalNode.fontFamily}
                        onChange={(event) => updateFigureStyle("internalNode", "fontFamily", event.target.value as FontFamilyKey)}
                      >
                        {FONT_FAMILY_OPTIONS.map((option) => (
                          <option key={option.key} value={option.key}>{option.label}</option>
                        ))}
                      </select>
                    </label>
                    <label title="Scale metadata text labels relative to the base internal-node label size.">
                      Size scale
                      <input
                        type="range"
                        min={0.6}
                        max={1.8}
                        step={0.05}
                        value={figureStyles.internalNode.sizeScale}
                        onChange={(event) => updateFigureStyle("internalNode", "sizeScale", Number(event.target.value))}
                      />
                    </label>
                    <div className="figure-style-value">x{figureStyles.internalNode.sizeScale.toFixed(2)}</div>
                    <label title="Maximum number of metadata text labels to draw in the current view.">
                      Metadata label max count
                      <input
                        type="range"
                        min={20}
                        max={600}
                        step={10}
                        value={metadataLabelMaxCount}
                        onChange={(event) => setMetadataLabelMaxCount(Number(event.target.value))}
                      />
                    </label>
                    <div className="figure-style-value">{metadataLabelMaxCount.toLocaleString()}</div>
                    <label title="Minimum screen-space gap between metadata text labels. Higher values reduce overlap.">
                      Metadata label spacing
                      <input
                        type="range"
                        min={0}
                        max={28}
                        step={1}
                        value={metadataLabelMinSpacingPx}
                        onChange={(event) => setMetadataLabelMinSpacingPx(Number(event.target.value))}
                      />
                    </label>
                    <div className="figure-style-value">{metadataLabelMinSpacingPx}px</div>
                    <label title={viewMode === "rectangular" ? "Move labels horizontally." : "Rotate labels around the tree center, in degrees."}>
                      {viewMode !== "rectangular" ? "Metadata label angular offset" : "Metadata label X offset"}
                      <input type="range"
                        min={viewMode !== "rectangular" ? -180 : Math.min(-240, metadataLabelOffsetXPx - 48)}
                        max={viewMode !== "rectangular" ? 180 : Math.max(240, metadataLabelOffsetXPx + 48)}
                        step={viewMode !== "rectangular" ? 0.5 : 1}
                        value={viewMode !== "rectangular" ? figureStyles.internalNode.metadataAngularOffsetDegrees ?? 0 : metadataLabelOffsetXPx}
                        onChange={(event) => viewMode === "rectangular" ? setMetadataLabelOffsetXPx(Number(event.target.value))
                          : setFigureStyles((current) => ({ ...current, internalNode: { ...current.internalNode, metadataAngularOffsetDegrees: Number(event.target.value) } }))}
                      />
                    </label>
                    <div className="figure-style-value">{viewMode !== "rectangular" ? `${figureStyles.internalNode.metadataAngularOffsetDegrees ?? 0}°` : `${metadataLabelOffsetXPx}px`}</div>
                    <label title={viewMode === "rectangular" ? "Move labels vertically." : "Move labels toward or away from the tree center."}>
                      {viewMode !== "rectangular" ? "Metadata label radial offset" : "Metadata label Y offset"}
                      <input
                        type="range"
                        min={Math.min(-240, metadataLabelOffsetYPx - 48)}
                        max={Math.max(240, metadataLabelOffsetYPx + 48)}
                        step={1}
                        value={metadataLabelOffsetYPx}
                        onChange={(event) => setMetadataLabelOffsetYPx(Number(event.target.value))}
                      />
                    </label>
                    <div className="figure-style-value">{metadataLabelOffsetYPx}px</div>
                  </SettingsPopoverButton>
                </div>
                <div className="metadata-toggle-row">
                  <label className="metadata-inline-toggle metadata-toggle-main" title="Draw categorical marker symbols from a metadata column on matched nodes.">
                    <input
                      type="checkbox"
                      checked={metadataMarkersEnabled}
                      onChange={(event) => setMetadataMarkersEnabled(event.target.checked)}
                    />
                    Show metadata markers
                  </label>
                  <SettingsPopoverButton
                    title="Metadata markers"
                    isOpen={activeLabelStylePopover === "metadataMarkers"}
                    disabled={!metadataMarkersEnabled}
                    disabledReason="Enable metadata markers first."
                    onToggle={() => setActiveLabelStylePopover((current) => current === "metadataMarkers" ? null : "metadataMarkers")}
                  >
                    <label title="Choose the metadata column that determines marker categories.">
                      Marker category column
                      <select value={metadataMarkerColumn} onChange={(event) => setMetadataMarkerColumn(event.target.value)}>
                        {metadataColumns.map((column) => (
                          <option key={column} value={column}>{column}</option>
                        ))}
                      </select>
                    </label>
                    <label title="Set adaptive marker diameter. Dense views use a visible dot size; zoomed-in views can scale markers up toward the adjacent tip spacing.">
                      Marker size
                      <input
                        type="range"
                        min={MIN_METADATA_GLYPH_SIZE_PERCENT}
                        max={MAX_METADATA_GLYPH_SIZE_PERCENT}
                        step={1}
                        value={metadataMarkerSizePx}
                        onChange={(event) => setMetadataMarkerSizePx(clampMetadataGlyphSizePercent(Number(event.target.value)))}
                      />
                    </label>
                    <div className="figure-style-value">{metadataMarkerSizePx}% adaptive size</div>
                    {metadataMarkerOverlay.legend.length > 0 ? (
                      <div className="metadata-legend" data-testid="metadata-marker-legend">
                        {metadataMarkerOverlay.legend.map((item) => (
                          <div key={item.label} className="metadata-legend-item">
                            <div className="metadata-legend-item-controls">
                              <input
                                className="metadata-legend-swatch-input"
                                type="color"
                                aria-label={`Set metadata marker color for ${item.label}`}
                                value={item.color}
                                onChange={(event) => {
                                  setMetadataMarkerStyleOverrides((current) => ({
                                    ...current,
                                    [item.label]: {
                                      ...current[item.label],
                                      color: event.target.value,
                                    },
                                  }));
                                }}
                              />
                              <select
                                className="metadata-shape-select"
                                aria-label={`Set metadata marker shape for ${item.label}`}
                                value={item.shape}
                                onChange={(event) => {
                                  setMetadataMarkerStyleOverrides((current) => ({
                                    ...current,
                                    [item.label]: {
                                      ...current[item.label],
                                      shape: event.target.value as MetadataMarkerShape,
                                    },
                                  }));
                                }}
                              >
                                <option value="circle">Circle</option>
                                <option value="square">Square</option>
                                <option value="diamond">Diamond</option>
                                <option value="triangle">Triangle</option>
                              </select>
                            </div>
                            <span className="metadata-legend-label">{item.label}</span>
                            <span className="metadata-legend-count">{item.count.toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </SettingsPopoverButton>
                </div>
                <div className="metadata-toggle-row">
                  <label className="metadata-inline-toggle metadata-toggle-main" title="Draw pie charts on matched tip or internal nodes using a contiguous range of numeric metadata columns.">
                    <input
                      type="checkbox"
                      checked={metadataPiesEnabled}
                      onChange={(event) => setMetadataPiesEnabled(event.target.checked)}
                    />
                    Show metadata pie charts
                  </label>
                  <SettingsPopoverButton
                    title="Metadata pie charts"
                    isOpen={activeLabelStylePopover === "metadataPies"}
                    disabled={!metadataPiesEnabled}
                    disabledReason="Enable metadata pie charts first."
                    onToggle={() => setActiveLabelStylePopover((current) => current === "metadataPies" ? null : "metadataPies")}
                  >
                    <label title="First metadata column included in each pie chart. The matching key column is skipped if it falls in the selected range.">
                      First pie column
                      <select value={metadataPieStartColumn} onChange={(event) => setMetadataPieStartColumn(event.target.value)}>
                        {metadataColumns.map((column) => (
                          <option key={column} value={column}>{column}</option>
                        ))}
                      </select>
                    </label>
                    <label title="Last metadata column included in each pie chart. The range is inclusive.">
                      Last pie column
                      <select value={metadataPieEndColumn} onChange={(event) => setMetadataPieEndColumn(event.target.value)}>
                        {metadataColumns.map((column) => (
                          <option key={column} value={column}>{column}</option>
                        ))}
                      </select>
                    </label>
                    <label title="Choose the default colors used for pie slices. Individual slice colors can be edited below.">
                      Pie palette
                      <select value={metadataPiePalette} onChange={(event) => setMetadataPiePalette(event.target.value as MetadataPiePalette)}>
                        <option value="categorical">Categorical</option>
                        <option value="viridis">Viridis</option>
                        <option value="warm">Warm</option>
                      </select>
                    </label>
                    <label title="Set pie diameter as a percentage of adjacent tip spacing. At 100%, pies on neighboring tips just touch; 50% leaves about one pie-width of space.">
                      Pie size
                      <input
                        type="range"
                        min={MIN_METADATA_GLYPH_SIZE_PERCENT}
                        max={MAX_METADATA_GLYPH_SIZE_PERCENT}
                        step={1}
                        value={metadataPieSizePx}
                        onChange={(event) => setMetadataPieSizePx(clampMetadataGlyphSizePercent(Number(event.target.value)))}
                      />
                    </label>
                    <div className="figure-style-value">{metadataPieSizePx}% tip spacing</div>
                    {metadataPieOverlay.legend.length > 0 ? (
                      <div className="metadata-legend" data-testid="metadata-pie-legend">
                        {metadataPieOverlay.legend.map((item) => (
                          <div key={item.label} className="metadata-legend-item">
                            <div className="metadata-legend-item-controls">
                              <input
                                className="metadata-legend-swatch-input"
                                type="color"
                                aria-label={`Set metadata pie color for ${item.label}`}
                                value={item.color}
                                onChange={(event) => {
                                  setMetadataPieColorOverrides((current) => ({
                                    ...current,
                                    [item.label]: event.target.value,
                                  }));
                                }}
                              />
                            </div>
                            <span className="metadata-legend-label">{item.label}</span>
                            <span className="metadata-legend-count">{formatNumber(item.total)}</span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </SettingsPopoverButton>
                </div>
                <div className="metadata-toggle-row" ref={metadataTipTableSettingsRef}>
                  <label
                    className="metadata-inline-toggle metadata-toggle-main"
                    title={viewMode !== "spiral"
                      ? "Draw selected metadata columns beside tip labels or as radial data rings."
                      : disabledControlTitle("Tip data tables are available in rectangular and radial modes.")}
                  >
                    <input
                      type="checkbox"
                      checked={metadataTipTableEnabled}
                      disabled={viewMode === "spiral"}
                      onChange={(event) => setMetadataTipTableEnabled(event.target.checked)}
                    />
                    Show tip data table
                  </label>
                  <SettingsPopoverButton
                    title="Tip data table"
                    isOpen={activeLabelStylePopover === "metadataTipTable"}
                    disabled={!metadataTipTableEnabled || viewMode === "spiral"}
                    disabledReason={viewMode === "spiral"
                      ? "Available in rectangular and radial modes."
                      : "Enable the tip data table first."}
                    onToggle={() => setActiveLabelStylePopover((current) => current === "metadataTipTable" ? null : "metadataTipTable")}
                  >
                    <label>
                      Numeric display
                      <select value={metadataTipTableMode === "categorical" ? "heatmap" : metadataTipTableMode} onChange={(event) => setMetadataTipTableMode(event.target.value as MetadataTipTableMode)}>
                        <option value="bars">Horizontal bars</option>
                        <option value="heatmap">Heat map</option>
                      </select>
                    </label>
                    <label title="Position the data table before or after the taxonomy ribbons, without overlapping tip labels.">
                      Table placement
                      <select value={metadataTipTablePlacement} onChange={event => setMetadataTipTablePlacement(event.target.value as MetadataTipTablePlacement)}>
                        <option value="inside">Inside taxonomy</option>
                        <option value="outside">Outside taxonomy</option>
                      </select>
                    </label>
                    {metadataTipTableMode !== "bars" ? (
                      <label>
                        Palette
                        <select value={metadataTipTablePalette} onChange={(event) => setMetadataTipTablePalette(event.target.value as MetadataContinuousPalette)}>
                          {Object.entries(METADATA_CONTINUOUS_PALETTES).map(([key, palette]) => (
                            <option key={key} value={key}>{palette.label}</option>
                          ))}
                        </select>
                      </label>
                    ) : null}
                    {([
                      ["Binary display", metadataTipTableBinaryStyle, setMetadataTipTableBinaryStyle, true],
                      ["Categorical display", metadataTipTableCellStyle, setMetadataTipTableCellStyle, false],
                      ["Short-text display", metadataTipTableTextStyle, setMetadataTipTableTextStyle, false],
                    ] as const).map(([label, value, setter, binary]) => <label key={label}>
                      {label}
                      <select value={value} onChange={event => setter(event.target.value as MetadataTipTableCellStyle)}>
                        <option value="filled">{binary ? "Filled / empty" : "Colored cells"}</option>
                        <option value="circle">Circles</option>
                        <option value="square">Squares</option>
                        {binary ? <><option value="check">Check / empty</option><option value="check-cross">Check / cross</option></> : null}
                        <option value="text">Value text</option>
                      </select>
                    </label>)}
                    <label title="Font size for the data table's column names.">
                      Column name size
                      <input type="range" min={8} max={32} step={1} value={metadataTipTableHeaderFontSizePx}
                        onChange={event => setMetadataTipTableHeaderFontSizePx(Number(event.target.value))} />
                      <span className="figure-style-value">{metadataTipTableHeaderFontSizePx} px</span>
                    </label>
                      <label title="Width allocated to each data column.">
                        Cell width
                        <input
                          type="range"
                          min={12}
                          max={240}
                          step={1}
                          value={metadataTipTableCellWidthPx}
                          onChange={(event) => setMetadataTipTableCellWidthPx(Number(event.target.value))}
                        />
                        <span className="figure-style-value">{metadataTipTableCellWidthPx} px</span>
                      </label>
                    <details data-testid="metadata-tip-table-columns">
                      <summary>Columns ({metadataTipTableColumns.length} selected)</summary>
                      <div className="button-row">
                        <button type="button" className="secondary" onClick={() => setMetadataTipTableColumns(metadataColumns.filter(column => column !== metadataKeyColumn).map(column => metadataTipTableColumns.find(item => item.column === column) ?? { column, label: metadataTipTableDisplayLabel(column) }))}>Select all</button>
                        <button type="button" className="secondary" onClick={() => setMetadataTipTableColumns([])}>Clear selection</button>
                      </div>
                      <input type="search" aria-label="Find table columns" placeholder="Find columns" value={metadataTipTableColumnSearch} onChange={event => setMetadataTipTableColumnSearch(event.target.value)} />
                      {metadataColumns.filter(column => column !== metadataKeyColumn && metadataTipTableDisplayLabel(column).toLowerCase().includes(metadataTipTableDisplayLabel(metadataTipTableColumnSearch).toLowerCase())).map(column => <label className="metadata-inline-toggle" key={column}>
                        <input type="checkbox" checked={metadataTipTableColumns.some(item => item.column === column)} onChange={event => setMetadataTipTableColumns(current => event.target.checked ? [...current, { column, label: metadataTipTableDisplayLabel(column) }] : current.filter(item => item.column !== column))} />
                        {metadataTipTableDisplayLabel(column)}
                      </label>)}
                    </details>
                    {metadataTipTableData ? (
                      <div className="figure-style-value">{metadataTipTableData.matchedTipCount.toLocaleString()} matched tips</div>
                    ) : null}
                  </SettingsPopoverButton>
                </div>
                <CladeRibbonControls ribbons={customCladeRibbons} onChange={setCustomCladeRibbons}
                  isOpen={activeLabelStylePopover === "subtreeRibbons"}
                  onToggle={() => setActiveLabelStylePopover(current => current === "subtreeRibbons" ? null : "subtreeRibbons")}
                  tree={tree} columns={metadataColumns} rows={metadataTable.rows} keyColumn={metadataKeyColumn}
                  comparisonActive={Boolean(comparisonEnabled && comparisonTree)} />
                </fieldset>
                <div className="metadata-summary">
                  {metadataEnabled && metadataOverlay.matchedNodeCount !== metadataOverlay.matchedRowCount ? (
                    <span>Matched nodes: {metadataOverlay.matchedNodeCount.toLocaleString()}</span>
                  ) : null}
                  {metadataEnabled && metadataOverlay.coloredNodeCount !== metadataOverlay.matchedNodeCount ? (
                    <span>Colored nodes: {metadataOverlay.coloredNodeCount.toLocaleString()}</span>
                  ) : null}
                  {metadataLabelsEnabled && metadataLabelOverlay.labeledNodeCount !== metadataOverlay.matchedNodeCount ? (
                    <span>Text labels: {metadataLabelOverlay.labeledNodeCount.toLocaleString()}</span>
                  ) : null}
                  {metadataMarkersEnabled && metadataMarkerOverlay.markedNodeCount !== metadataOverlay.matchedNodeCount ? (
                    <span>Markers: {metadataMarkerOverlay.markedNodeCount.toLocaleString()}</span>
                  ) : null}
                  {metadataPiesEnabled ? (
                    <span>Pie charts: {metadataPieOverlay.pieNodeCount.toLocaleString()}</span>
                  ) : null}
                </div>
                {metadataUnmappedRows.total > 0 ? (
                  <details className="metadata-unmapped-rows" data-testid="metadata-unmapped-rows">
                    <summary>
                      Unmapped rows: {metadataUnmappedRows.total.toLocaleString()}
                    </summary>
                    <div className="metadata-unmapped-body">
                      <div className="button-row">
                        <button
                          type="button"
                          className="secondary"
                          onClick={exportUnmappedMetadataRows}
                          title="Download a CSV containing every metadata row whose selected key column does not match a tree label."
                        >
                          Export Full List
                        </button>
                      </div>
                      {metadataUnmappedRows.total > metadataUnmappedRows.rows.length ? (
                        <p className="status-line">
                          Showing first {metadataUnmappedRows.rows.length.toLocaleString()} unmapped rows.
                        </p>
                      ) : null}
                      <div className="metadata-unmapped-list">
                        {metadataUnmappedRows.rows.map((row) => (
                          <div key={`${row.rowNumber}:${row.key}`} className="metadata-unmapped-row">
                            <div className="metadata-unmapped-row-heading">
                              <span>Row {row.rowNumber.toLocaleString()}</span>
                              <code>{row.key.trim() || "(blank key)"}</code>
                            </div>
                            <dl>
                              {row.values.map(({ column, value }) => (
                                <Fragment key={column}>
                                  <dt>{column}</dt>
                                  <dd>{value || "(blank)"}</dd>
                                </Fragment>
                              ))}
                            </dl>
                          </div>
                        ))}
                      </div>
                    </div>
                  </details>
                ) : null}
                {metadataOverlay.invalidValueRowCount > 0 ? (
                  <p className="status-line">
                    Invalid numeric rows: {metadataOverlay.invalidValueRowCount.toLocaleString()}
                  </p>
                ) : null}
                {metadataPiesEnabled && metadataPieOverlay.invalidValueRowCount > 0 ? (
                  <p className="status-line">
                    Invalid pie rows: {metadataPieOverlay.invalidValueRowCount.toLocaleString()}
                  </p>
                ) : null}
                <label title={taxonomyCollapseIsSynthetic ? "Metadata collapse is unavailable while the tree is collapsed to a taxonomy rank." : "Collapse maximal clades only when every descendant tip has the same nonempty metadata value. Missing or conflicting values prevent collapse; separate occurrences remain separate."}>
                  Collapse by metadata
                  <select value={metadataCollapseColumn} disabled={taxonomyCollapseIsSynthetic || comparisonEnabled && Boolean(comparisonTree)} onChange={event => setMetadataCollapseColumn(event.target.value)}>
                    <option value="">Do not collapse</option>
                    {metadataColumns.filter(column => column !== metadataKeyColumn).map(column => <option key={column} value={column}>{column}</option>)}
                  </select>
                </label>
                {metadataCollapseColumn ? <p className="status-line">{metadataDerivedView.groups.length.toLocaleString()} uniform clades</p> : null}
                {metadataDerivedView.error ? <p className="status-error">{metadataDerivedView.error}</p> : null}
              </>
            ) : null}
            {!metadataTable && customCladeRibbons.length > 0 ? (
              <CladeRibbonControls ribbons={customCladeRibbons} onChange={setCustomCladeRibbons}
                isOpen={activeLabelStylePopover === "subtreeRibbons"}
                onToggle={() => setActiveLabelStylePopover(current => current === "subtreeRibbons" ? null : "subtreeRibbons")}
                tree={tree} comparisonActive={Boolean(comparisonEnabled && comparisonTree)} />
            ) : null}
            {metadataOverlayProcessing ? (
              <>
                <div className="loading-progress" aria-hidden="true"><span /></div>
                {metadataReadProgress !== null ? (
                  <progress
                    className="metadata-load-progress"
                    value={metadataReadProgress}
                    max={1}
                    aria-label="Metadata file read progress"
                  />
                ) : null}
                <p className="status-line">{metadataStatus || "Loading metadata overlays..."}</p>
              </>
            ) : null}
            {metadataError ? <p className="status-error">{metadataError}</p> : null}
          </div>
        </PanelSection>

        <PanelSection title="Search" isOpen={searchOpen} onToggle={() => setSearchOpen(!searchOpen)}>
          <div className="search-controls">
            <div className="search-input-wrap">
              <input
                type="search"
                value={searchQuery}
                placeholder="Search tip, node, group, or taxonomy names"
                disabled={!tree}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setSearchZoomLocked(false);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && activeSearchResult !== null) {
                    event.preventDefault();
                    toggleSearchZoom();
                  }
                }}
              />
              <button
                type="button"
                className="search-clear"
                aria-label="Clear search"
                disabled={!searchQuery}
                onClick={() => {
                  setSearchQuery("");
                  setActiveSearchIndex(0);
                  setSearchZoomLocked(false);
                }}
              >
                ×
              </button>
            </div>
            {searchQuery.trim() ? (
              <>
                <p className="status-line">
                  {searchResults.length === 0
                  ? "No matches."
                  : `Showing ${activeSearchIndex + 1} of ${searchResults.length}`}
                </p>
                {activeSearchResult ? (
                  <p className="search-match-name">
                    {searchResultLabel(activeSearchResult)}
                  </p>
                ) : null}
              </>
            ) : null}
            <div className="button-row search-result-actions">
              <button
                type="button"
                className="secondary"
                disabled={searchResults.length === 0}
                onClick={() => stepSearch(-1)}
              >
                Previous
              </button>
              <button
                type="button"
                className="secondary"
                disabled={searchResults.length === 0}
                onClick={() => stepSearch(1)}
              >
                Next
              </button>
              <button
                type="button"
                className={searchZoomLocked ? "active" : "secondary"}
                aria-pressed={searchZoomLocked}
                disabled={activeSearchResult === null}
                onClick={toggleSearchZoom}
              >
                Zoom In
              </button>
            </div>
          </div>
        </PanelSection>

        <PanelSection title="Tree Comparison" isOpen={comparisonOpen} onToggle={() => setComparisonOpen(!comparisonOpen)} tourId="comparison">
          <div className="comparison-controls">
            <p className="status-line">
              Compare the loaded tree with a second tree. Shared tips are matched by label, and the right tree is reordered to reduce connector crossings.
            </p>
            <div className="button-row">
              <button
                type="button"
                className="secondary"
                disabled={!viewTree || comparisonLoading}
                onClick={() => comparisonFileInputRef.current?.click()}
              >
                Open Comparison Tree
              </button>
              <button
                type="button"
                className="secondary"
                disabled={!viewTree || comparisonLoading}
                onClick={() => setShowComparisonPasteInput((visible) => !visible)}
              >
                Paste Newick
              </button>
              <input
                ref={comparisonFileInputRef}
                type="file"
                accept={TREE_FILE_ACCEPT}
                hidden
                onChange={(event) => void onComparisonFileChange(event)}
              />
            </div>
            {viewTree ? (
              <div
                className={`comparison-drop-zone${comparisonDragActive ? " drag-active" : ""}`}
                aria-label="Drop comparison tree"
                aria-busy={comparisonLoading}
                onDragEnter={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  comparisonDragCounterRef.current += 1;
                  setComparisonDragActive(true);
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  event.dataTransfer.dropEffect = "copy";
                }}
                onDragLeave={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  comparisonDragCounterRef.current = Math.max(0, comparisonDragCounterRef.current - 1);
                  if (comparisonDragCounterRef.current === 0) {
                    setComparisonDragActive(false);
                  }
                }}
                onDrop={(event) => void handleComparisonDrop(event)}
              >
                {comparisonLoading
                  ? "Loading comparison tree..."
                  : "Drop a comparison tree file or Newick / NEXUS text here"}
              </div>
            ) : null}
            {showComparisonPasteInput ? (
              <div className="paste-tree">
                <textarea
                  value={pastedComparisonText}
                  onChange={(event) => setPastedComparisonText(event.target.value)}
                  placeholder="Paste the comparison tree in Newick or NEXUS format"
                  spellCheck={false}
                />
                <div className="button-row">
                  <button type="button" className="secondary" disabled={comparisonLoading} onClick={() => void loadPastedComparisonTree()}>
                    Load Comparison
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      setShowComparisonPasteInput(false);
                      setPastedComparisonText("");
                      setComparisonError(null);
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}
            {comparisonTree ? (
              <>
                <p className="status-line">
                  {comparisonTreeLabel}: {comparisonTree.leafCount.toLocaleString()} tips
                </p>
                <div className="button-row">
                  <button
                    type="button"
                    className={comparisonEnabled ? "active" : "secondary"}
                    disabled={!viewTree}
                    onClick={() => setComparisonEnabled((enabled) => !enabled)}
                  >
                    {comparisonEnabled ? "Turn Off Comparison" : "Show Comparison"}
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      setComparisonTree(null);
                      setComparisonEnabled(false);
                      setComparisonError(null);
                      setShowIncompatibleComparisonSplits(false);
                    }}
                  >
                    Remove
                  </button>
                </div>
                {treeComparisonTopology?.root.available && (
                  treeComparisonTopology.root.originalRootKind === "node"
                  || !treeComparisonTopology.root.rootsMatch
                ) ? (
                  <div className="comparison-root-warning" role="alert">
                    <strong>
                      {treeComparisonTopology.root.originalRootKind === "node"
                        ? "The reference tree appears to be unrooted or has a root-level polytomy."
                        : "The trees do not appear to have the same root."}
                    </strong>
                    {treeComparisonTopology.root.originalRootKind === "node" ? (
                      <p>
                        Its root contains {treeComparisonTopology.root.leftRootGroupSizes?.length ?? "multiple"} shared-tip groups rather than two daughter groups. Root-dependent ordering and comparison statistics may not be biologically meaningful. Root the reference tree using an appropriate outgroup before interpreting these results.
                      </p>
                    ) : null}
                    {!treeComparisonTopology.root.rootsMatch ? (
                      <p>
                        {treeComparisonTopology.root.exactMatchAvailable
                          ? treeComparisonTopology.root.originalRootKind === "node"
                            ? `The comparison tree contains a node that exactly matches those root groups across ${treeComparisonTopology.root.sharedTipCount.toLocaleString()} shared tips.`
                            : `The comparison tree contains an edge that exactly matches the original tree's two root partitions across ${treeComparisonTopology.root.sharedTipCount.toLocaleString()} shared tips.`
                          : treeComparisonTopology.root.originalRootKind === "node"
                            ? `No comparison-tree node exactly matches the original root groups. At the closest node, ${treeComparisonTopology.root.bestMismatchCount?.toLocaleString() ?? "an unknown number of"} of ${treeComparisonTopology.root.sharedTipCount.toLocaleString()} shared tips belong to a different root group.`
                            : `No comparison-tree edge exactly matches the original root partition. The closest edge places ${treeComparisonTopology.root.bestMismatchCount?.toLocaleString() ?? "an unknown number of"} of ${treeComparisonTopology.root.sharedTipCount.toLocaleString()} shared tips on a different root side.`}
                      </p>
                    ) : null}
                    {!treeComparisonTopology.root.rootsMatch && treeComparisonTopology.root.canImprove ? (
                      <button type="button" className="secondary" onClick={rerootComparisonToMatchPrimary}>
                        {treeComparisonTopology.root.exactMatchAvailable
                          ? "Re-root to Match Original"
                          : "Re-root to Closest Match"}
                      </button>
                    ) : null}
                  </div>
                ) : null}
                {treeComparisonTopology && !treeComparisonTopology.root.available ? (
                  <p className="status-line">
                    {treeComparisonTopology.root.unavailableReason === "too-few-shared-tips"
                      ? "Root comparison requires at least three uniquely shared tips."
                      : treeComparisonTopology.root.unavailableReason === "high-degree-root"
                        ? "Root comparison is unavailable because the original tree has too many shared-tip groups directly at its root."
                        : "Root comparison is unavailable because the shared tips do not resolve into distinct groups at the original tree's root."}
                  </p>
                ) : null}
                {treeComparisonTopology ? (
                  <label className="visual-option-checkbox comparison-split-toggle">
                    <input
                      type="checkbox"
                      checked={showIncompatibleComparisonSplits}
                      onChange={(event) => setShowIncompatibleComparisonSplits(event.target.checked)}
                    />
                    <span>
                      Show red X marks on incompatible left-tree splits
                      {treeComparisonTopology.incompatiblePrimarySplitCount > 0
                        ? ` (${treeComparisonTopology.incompatiblePrimarySplitCount.toLocaleString()})`
                        : ""}
                    </span>
                  </label>
                ) : null}
                <div className="comparison-display-controls">
                  <label>
                    Connector sensitivity
                    <input
                      type="range"
                      min={0.05}
                      max={10}
                      step={0.05}
                      value={comparisonConnectorSensitivity}
                      onChange={(event) => setComparisonConnectorSensitivity(Number(event.target.value))}
                    />
                    <span className="figure-style-value">x{comparisonConnectorSensitivity.toFixed(2)}</span>
                  </label>
                  <label>
                    Center zone width
                    <input
                      type="range"
                      min={0.25}
                      max={1}
                      step={0.05}
                      value={comparisonCenterWidthScale}
                      onChange={(event) => setComparisonCenterWidthScale(Number(event.target.value))}
                    />
                    <span className="figure-style-value">x{comparisonCenterWidthScale.toFixed(2)}</span>
                  </label>
                </div>
              </>
            ) : null}
            {comparisonEnabled && (metadataEnabled || metadataLabelsEnabled || metadataMarkersEnabled || metadataPiesEnabled) ? (
              <p className="status-line">Metadata overlays are hidden while comparing trees.</p>
            ) : null}
            {comparisonTree && treeComparisonStatistics ? (
              <section className="comparison-statistics-box" aria-label="Comparison statistics">
                <h3>Comparison Statistics</h3>
                <dl className="stats-list compact">
                  <div title="Unique tip labels present in both trees."><dt>Shared tips</dt><dd>{treeComparisonStatistics.sharedTipCount.toLocaleString()}</dd></div>
                  <div title="Unique tip labels found only in the loaded left tree."><dt>Left only</dt><dd>{treeComparisonStatistics.primaryOnlyTipCount.toLocaleString()}</dd></div>
                  <div title="Unique tip labels found only in the comparison tree."><dt>Right only</dt><dd>{treeComparisonStatistics.comparisonOnlyTipCount.toLocaleString()}</dd></div>
                  <div title="Nontrivial rooted clades shared after both trees are pruned logically to their shared tips."><dt>Shared groups</dt><dd>{treeComparisonStatistics.sharedGroupCount.toLocaleString()}</dd></div>
                  <div title="Rooted Robinson-Foulds distance after pruning both trees logically to unique shared tips. Lower values indicate more similar topology."><dt>RF distance</dt><dd>{treeComparisonStatistics.robinsonFouldsDistance.toLocaleString()}</dd></div>
                  <div title="Rooted Robinson-Foulds distance divided by the total number of nontrivial clades in both pruned trees. Range: 0 to 1."><dt>Normalized RF</dt><dd>{treeComparisonStatistics.normalizedRobinsonFouldsDistance.toFixed(4)}</dd></div>
                </dl>
              </section>
            ) : null}
            {comparisonLoading ? <p className="status-line">Parsing comparison tree...</p> : null}
            {comparisonError ? <p className="status-error">{comparisonError}</p> : null}
          </div>
        </PanelSection>

        {showDiagnosticsPanel ? (
          <PanelSection title="Diagnostics" isOpen={diagnosticsOpen} onToggle={() => setDiagnosticsOpen(!diagnosticsOpen)}>
            <div className="search-controls">
              {unexpectedDiagnosticsSessionId ? (
                <p className="status-error">
                  The previous session on this device appears to have ended unexpectedly. Copy the report below and send it over.
                </p>
              ) : (
                <p className="status-line">
                  Diagnostics stay on this device. The report includes recent app events and taxonomy progress, but not your tree text.
                </p>
              )}
              <div className="button-row">
                <button type="button" className="secondary" onClick={() => void copyDiagnosticsReport()}>
                  Copy Diagnostics
                </button>
                <button type="button" className="secondary" onClick={clearDiagnosticsReport}>
                  Clear Diagnostics
                </button>
              </div>
              {diagnosticsStatus ? <p className="status-line">{diagnosticsStatus}</p> : null}
              <textarea
                className="diagnostics-report"
                readOnly
                rows={12}
                value={diagnosticsReport}
              />
            </div>
          </PanelSection>
        ) : null}

        <PanelSection
          title="Stats"
          isOpen={statsOpen}
          onToggle={() => setStatsOpen(!statsOpen)}
          sectionRef={statsSectionRef}
          tourId="stats"
        >
          {comparisonEnabled && comparisonTree ? (
            <>
              <div className="segmented comparison-stats-switch" aria-label="Statistics tree">
                <button
                  type="button"
                  className={comparisonStatsTree === "primary" ? "active" : ""}
                  onClick={() => setComparisonStatsTree("primary")}
                >
                  Left Tree
                </button>
                <button
                  type="button"
                  className={comparisonStatsTree === "comparison" ? "active" : ""}
                  onClick={() => setComparisonStatsTree("comparison")}
                >
                  Right Tree
                </button>
              </div>
              <p className="comparison-stats-label">
                {comparisonStatsTree === "primary" ? loadedTreeLabel : comparisonTreeLabel}
              </p>
              <TreeStatisticsView
                statistics={comparisonStatsTree === "primary"
                  ? viewTreeStatistics!
                  : comparisonTreeStatistics!}
              />
            </>
          ) : subtreeStatisticsTarget && subtreeStatistics ? (
            <section className="subtree-statistics-panel" aria-labelledby="subtree-statistics-title">
              <header className="subtree-statistics-panel-header">
                <div>
                  <h3 id="subtree-statistics-title">Subtree Statistics</h3>
                  <p>{subtreeStatisticsTarget.name}</p>
                </div>
                <button
                  type="button"
                  className="subtree-statistics-panel-close"
                  aria-label="Close subtree statistics"
                  title="Show whole-tree statistics"
                  onClick={() => setSubtreeStatisticsTarget(null)}
                >
                  ×
                </button>
              </header>
              <TreeStatisticsView statistics={subtreeStatistics} />
            </section>
          ) : viewTreeStatistics ? (
            <TreeStatisticsView statistics={viewTreeStatistics} />
          ) : (
            <p className="empty-note">No tree loaded.</p>
          )}
        </PanelSection>
        </aside>
      </div>

      <main ref={viewerPanelRef} className="viewer-panel">
        {!viewTree && !loadState.loading && !sessionLoading ? (
          <div className="viewer-empty-state" aria-live="polite">
            <strong>Drag a tree file here to load</strong>
            <span>or choose Open File</span>
          </div>
        ) : null}
        {tutorialPromptVisible && !tutorialSuppressedForMobile ? (
          <div className="tutorial-prompt" role="dialog" aria-label="Big Tree Viewer tutorial">
            <button
              type="button"
              className="tutorial-close"
              aria-label="Close tutorial prompt"
              onClick={() => dismissTutorial(false)}
            >
              ×
            </button>
            <div>
              <strong>New to Big Tree Viewer?</strong>
              <p>Take a short guided tour of loading trees, navigation, taxonomy, metadata, and session files.</p>
            </div>
            <div className="tutorial-actions">
              <button type="button" onClick={startTutorial}>Start tutorial</button>
              <button type="button" className="secondary" onClick={() => dismissTutorial(true)}>Don&apos;t show again</button>
            </div>
          </div>
        ) : null}
        <div className="viewer-corner-controls" role="toolbar" aria-label="Viewer controls">
          <button
            type="button"
            className="viewer-corner-button secondary"
            onClick={sidebarVisible ? hideSidebar : showSidebar}
            aria-label={sidebarVisible ? "Hide side panel" : "Show side panel"}
            title={sidebarVisible ? "Hide the side panel." : "Show the side panel."}
          >
            {sidebarVisible ? <ChevronLeft aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="viewer-corner-button secondary"
            onClick={() => void toggleViewerFullscreen()}
            aria-label={viewerFullscreen ? "Exit full screen" : "Enter full screen"}
            title={viewerFullscreen ? "Exit full-screen mode." : "Expand Big Tree Viewer to fill the screen."}
          >
            {viewerFullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
          </button>
        </div>
        <div className={`normal-tree-layer${comparisonEnabled && comparisonTree && viewTree ? " comparison-hidden" : ""}`}>
          <TreeCanvas
          treeRef={treeCanvasTreeRef}
          visibleViewportLeftInsetPx={viewerLeftOcclusionPx}
          showCladogram={cladogramActive}
          ultrametricCladogram={ultrametricCladogram}
          ultrametricCladogramMethod={ultrametricCladogramMethod}
          cladogramLogStrength={cladogramLogStrength}
          order={order}
          viewMode={viewMode}
          zoomAxisMode={viewMode !== "rectangular" ? "both" : zoomAxisMode}
          circularRotationDegrees={circularRotationDegrees}
          radialAngularSpanDegrees={radialAngularSpanDegrees}
          radialCenterOpeningRatio={radialCenterOpeningRatio}
          spiralTurns={spiralTurns}
          showTimeStripes={showScaleBars && showTimeStripes && !cladogramActive}
          timeStripeStyle={timeStripeStyle}
          timeStripeLineWeight={timeStripeLineWeight}
          showScaleBars={showScaleBars && !cladogramActive}
          timeAxisScale={timeAxisScale}
          timeAxisLogBase={timeAxisLogBase}
          scaleTickInterval={scaleTickInterval}
          showIntermediateScaleTicks={showIntermediateScaleTicks}
          extendRectScaleToTick={extendRectScaleToTick}
          showScaleZeroTick={showScaleZeroTick}
          showMyaTimeUnit={showMyaTimeUnit}
          customTimeUnit={customTimeUnit}
          circularCenterScaleAngleDegrees={effectiveCircularCenterScaleAngleDegrees}
          useAutoCircularCenterScaleAngle={useAutoCircularCenterScaleAngle}
          showCircularCenterRadialScaleBar={showCircularCenterRadialScaleBar}
          showTipLabels={showTipLabels}
          onTipLabelsNeedZoomChange={setTipLabelsNeedZoom}
          tipDisplayLabels={!taxonomyCollapseIsSynthetic ? metadataDerivedView.labels ?? undefined : undefined}
          metadataCollapsedNodes={!taxonomyCollapseIsSynthetic && !(comparisonEnabled && comparisonTree) ? metadataDerivedView.groups : undefined}
          alignTipLabels={alignTipLabels && (!cladogramActive || ultrametricCladogram)}
          showGenusLabels={showGenusLabels && !taxonomyEnabled && !taxonomyCollapseIsSynthetic}
          taxonomyEnabled={taxonomyEnabled}
          customCladeRibbons={customCladeRibbons}
          onUpdateCladeRibbon={(id, patch) => setCustomCladeRibbons(current => current.map(ribbon => ribbon.id === id ? { ...ribbon, ...patch } : ribbon))}
          onRemoveCladeRibbon={id => setCustomCladeRibbons(current => current.filter(ribbon => ribbon.id !== id))}
          onAddCladeRibbon={addCladeRibbon}
          taxonomyOverlayStyle={taxonomyOverlayStyle}
          taxonomyBranchColoringEnabled={taxonomyBranchColoringEnabled}
          taxonomyColorJitter={taxonomyColorJitter}
          taxonomyColorPalette={taxonomyColorPalette}
          taxonomyCustomPaletteColors={customTaxonomyPaletteColors}
          taxonomyColorRootRank={taxonomyColorRootRank}
          taxonomyColorJitterRank={taxonomyColorJitterRank}
          taxonomyRankDisplayModes={taxonomyRankDisplayModes}
          useAutomaticTaxonomyRankVisibility={useAutomaticTaxonomyRankVisibility}
          taxonomyRankVisibility={taxonomyRankVisibility}
          taxonomyCollapseRank={taxonomyCollapseRank}
          taxonomyMapRef={treeCanvasTaxonomyMapRef}
          taxonomyColorSourceMapRef={treeCanvasSourceTaxonomyMapRef}
          phylopicEnabled={phylopicEnabled}
          phylopicSilhouettes={phylopicSilhouettes}
          phylopicPlacement={phylopicPlacement}
          phylopicSizeScale={phylopicSizeScale}
          phylopicOffsetXPx={phylopicOffsetXPx}
          phylopicOffsetYPx={phylopicOffsetYPx}
          sharedSubtreeSourceTreeRef={treeCanvasSourceTreeRef}
          sharedSubtreeSourceTaxonomyMapRef={treeCanvasSourceTaxonomyMapRef}
          sharedSubtreeSourceNodeByViewNode={collapsedTaxonomyView?.sourceNodeByNode ?? null}
          metadataBranchColors={metadataEnabled && !metadataOverlaysSuppressed && metadataOverlay.hasAny ? metadataOverlay.colors : null}
          metadataBranchValues={metadataEnabled && !metadataOverlaysSuppressed && metadataOverlay.hasAny ? metadataOverlay.values : null}
          metadataTooltipColumns={metadataTooltipColumns}
          metadataLegendSections={metadataLegendSections}
          metadataLegendPosition={metadataLegendPosition}
          metadataLegendPlacement={metadataLegendPlacement}
          onMetadataLegendPlacementChange={setMetadataLegendPlacement}
          onMetadataLegendSettingsRequest={openMetadataLegendSettings}
          onMetadataLegendHide={hideMetadataLegend}
          metadataBranchColorVersion={metadataEnabled ? metadataOverlay.version : ""}
          metadataLabels={metadataLabelsEnabled && !metadataOverlaysSuppressed && metadataLabelOverlay.hasAny ? metadataLabelOverlay.labels : null}
          metadataLabelVersion={metadataLabelsEnabled ? metadataLabelOverlay.version : ""}
          metadataMarkers={metadataMarkersEnabled && !metadataOverlaysSuppressed && metadataMarkerOverlay.hasAny ? metadataMarkerOverlay.markers : null}
          metadataMarkerVersion={metadataMarkersEnabled ? metadataMarkerOverlay.version : ""}
          metadataPies={metadataPiesEnabled && !metadataOverlaysSuppressed && metadataPieOverlay.hasAny ? metadataPieOverlay.pies : null}
          metadataPieVersion={metadataPiesEnabled ? metadataPieOverlay.version : ""}
          metadataTipTableData={metadataTipTableEnabled && viewMode !== "spiral" && !metadataOverlaysSuppressed ? metadataTipTableData : null}
          metadataTipTableMode={metadataTipTableMode}
          metadataTipTableCellStyle={metadataTipTableCellStyle}
          metadataTipTableBinaryStyle={metadataTipTableBinaryStyle}
          metadataTipTableTextStyle={metadataTipTableTextStyle}
          onTipTableColumnLabelChange={(column, label) => setMetadataTipTableColumns(current => current.map(item => item.column === column ? { ...item, label } : item))}
          metadataTipTablePalette={metadataTipTablePalette}
          metadataTipTableBarWidthPx={metadataTipTableBarWidthPx}
          metadataTipTableCellWidthPx={metadataTipTableCellWidthPx}
          metadataTipTableHeaderFontSizePx={metadataTipTableHeaderFontSizePx}
          onTipTableSettingsRequest={openMetadataTipTableSettings}
          metadataTipTablePlacement={metadataTipTablePlacement}
          metadataPieSizePx={metadataPieSizePx}
          metadataMarkerSizePx={metadataMarkerSizePx}
          metadataLabelMaxCount={metadataLabelMaxCount}
          metadataLabelMinSpacingPx={metadataLabelMinSpacingPx}
          metadataLabelOffsetXPx={metadataLabelOffsetXPx}
          metadataLabelOffsetYPx={metadataLabelOffsetYPx}
          showInternalNodeLabels={showInternalNodeLabels}
          showBootstrapLabels={showBootstrapLabels}
          figureStyles={figureStyles}
          branchThicknessScale={branchThicknessScale}
          showNodeHeightLabels={showNodeHeightLabels}
          showNodeErrorBars={showNodeErrorBars && viewMode !== "spiral" && !cladogramActive}
          errorBarStyle={errorBarStyle}
          errorBarColor={errorBarColor}
          errorBarOpacity={errorBarOpacity}
          errorBarShowNodeDot={errorBarShowNodeDot}
          errorBarThicknessPx={errorBarThicknessPx}
          errorBarCapSizePx={errorBarCapSizePx}
          searchQuery={visibleSearchQuery}
          searchMatches={visibleSearchMatches}
          activeSearchNode={activeSearchNode}
          activeSearchGenusCenterNode={activeSearchGenusCenterNode}
          activeSearchTaxonomyNode={activeSearchTaxonomyNode}
          activeSearchTaxonomyKey={activeSearchTaxonomyKey}
          focusNodeRequest={focusNodeRequest}
          fitRequest={fitRequest}
          exportSvgRequest={exportSvgRequest}
          exportSvgFilename={exportSvgFilename}
          exportPngRequest={exportPngRequest}
          exportPngFilename={exportPngFilename}
          exportPngWidth={exportPngWidth}
          exportFigureDpi={exportFigureDpi}
          exportPngHeight={exportPngHeight}
          exportPngAdditionalTaxonomyLabels={canExportAdditionalLabels && exportAdditionalTaxonomyLabels}
          automationExportRequest={automationExportRequest}
          sessionStateRequest={sessionStateRequest}
          sessionRestoreRequest={sessionRestoreRequest}
          sessionRestoreState={sessionRestoreState}
          visualResetRequest={visualResetRequest}
          tutorialBranchMenuDemoActive={tutorialActive && TUTORIAL_STEPS[tutorialStepIndex]?.id === "branchMenu"}
          onHoverChange={handleHoverChange}
          onTaxonomyColorsChange={setComparisonTaxonomyColors}
          onSubtreeStatisticsRequest={handleSubtreeStatisticsRequest}
          onRerootRequest={taxonomyCollapseIsSynthetic ? undefined : rerootCurrentTree}
          onViewModeChange={selectViewMode}
          onSessionStateSnapshot={handleSessionStateSnapshot}
          onSessionRestoreComplete={handleSessionRestoreComplete}
          onAutomationExportComplete={handleAutomationExportComplete}
          onPhyloPicRemoveSilhouette={removePhyloPicSilhouette}
          onPhyloPicTryAnotherSilhouette={tryAnotherPhyloPicSilhouette}
          hideDownloadNewick={hideDownloadNewick}
          />
        </div>
        {comparisonEnabled && comparisonTree && viewTree ? (
          <div className="comparison-tree-layer">
            <TreeComparisonCanvas
            primaryTree={viewTree}
            comparisonTree={comparisonTree}
            order={order}
            primaryLabel={loadedTreeLabel}
            comparisonLabel={comparisonTreeLabel}
            incompatiblePrimaryNodes={treeComparisonTopology?.incompatiblePrimaryNodes ?? new Set<number>()}
            showIncompatibleSplits={showIncompatibleComparisonSplits}
            connectorSensitivity={comparisonConnectorSensitivity}
            centerWidthScale={comparisonCenterWidthScale}
            zoomAxisMode={zoomAxisMode}
            showTipLabels={showTipLabels}
            onTipLabelsNeedZoomChange={setComparisonTipLabelsNeedZoom}
            branchThicknessScale={branchThicknessScale}
            figureStyles={figureStyles}
            taxonomyEnabled={taxonomyEnabled}
            taxonomyMap={viewTaxonomyMap}
            taxonomyBranchColoringEnabled={taxonomyBranchColoringEnabled}
            taxonomyColors={comparisonTaxonomyColors}
            taxonomyColorJitter={taxonomyColorJitter}
            taxonomyColorPalette={taxonomyColorPalette}
            taxonomyCustomPaletteColors={customTaxonomyPaletteColors}
            taxonomyColorRootRank={taxonomyColorRootRank}
            taxonomyColorJitterRank={taxonomyColorJitterRank}
            taxonomyRankDisplayModes={taxonomyRankDisplayModes}
            taxonomyRankVisibility={taxonomyRankVisibility}
            useAutomaticTaxonomyRankVisibility={useAutomaticTaxonomyRankVisibility}
            fitRequest={comparisonFitRequest}
            searchResults={visibleSearchResults}
            searchZoomLocked={searchZoomLocked}
            searchFocusRequest={focusNodeRequest}
            cameraRestoreRequest={comparisonCameraRestoreRequest}
            cameraRestoreState={comparisonCameraRestoreState}
            onCameraChange={setComparisonCamera}
            onManualCameraInteraction={releaseSearchZoom}
          />
          </div>
        ) : null}
        {metadataOverlayProcessing ? (
          <div className="viewer-loading-overlay" role="status" aria-live="polite">
            <div className="loading-progress" aria-hidden="true"><span /></div>
            {metadataReadProgress !== null ? (
              <progress
                className="metadata-load-progress"
                value={metadataReadProgress}
                max={1}
                aria-label="Metadata file read progress"
              />
            ) : null}
            <span>
              {metadataReadProgress !== null
                ? `Reading metadata ${Math.round(metadataReadProgress * 100)}%`
                : "Loading metadata overlays..."}
            </span>
          </div>
        ) : null}
        {showPhyloPicReminder || showGeologicReminder ? (
          <div className="figure-attribution-stack">
            {showGeologicReminder ? (
              <div className="phylopic-attribution-reminder" role="region" aria-label="Geologic periods attribution">
                <button
                  type="button"
                  className="phylopic-attribution-close"
                  aria-label="Dismiss geologic period attribution reminder"
                  onClick={() => {
                    setGeologicReminderDismissed(true);
                    setGeologicCaptionVisible(false);
                  }}
                >
                  ×
                </button>
                <strong>Geologic periods attribution</strong>
                <span>Credit the ICS chart in your figure caption.</span>
                <button
                  type="button"
                  className="text-link-button"
                  aria-expanded={geologicCaptionVisible}
                  onClick={() => setGeologicCaptionVisible(visible => !visible)}
                >
                  {geologicCaptionVisible ? "Hide caption" : "Open caption"}
                </button>
                {geologicCaptionVisible ? (
                  <textarea className="phylopic-attribution-caption" aria-label="Geologic periods attribution caption" readOnly value={GEOLOGIC_PERIOD_ATTRIBUTION} />
                ) : null}
              </div>
            ) : null}
            {showPhyloPicReminder ? (
              <div className="phylopic-attribution-reminder">
                <button
                  type="button"
                  className="phylopic-attribution-close"
                  aria-label="Dismiss PhyloPic attribution reminder"
                  onClick={() => setPhyloPicReminderDismissed(true)}
                >
                  ×
                </button>
                <strong>{phylopicCaption ? "PhyloPic attribution required" : "PhyloPic silhouettes in use"}</strong>
                <span>
                  {phylopicCaption
                    ? "Include the generated attribution caption if you use this figure."
                    : "No attribution caption is required for the current silhouettes because their stored licenses are CC0 or Public Domain Mark."}
                </span>
                <button
                  type="button"
                  className="text-link-button"
                  onClick={() => {
                    setTaxonomyOpen(true);
                    setPhyloPicOpen(true);
                    setPhyloPicCaptionVisible((visible) => !visible);
                  }}
                >
                  {phylopicCaptionVisible ? "Hide caption" : "Open caption"}
                </button>
                {phylopicCaptionVisible ? (
                  phylopicCaption ? (
                    <textarea className="phylopic-attribution-caption" readOnly value={phylopicCaption} />
                  ) : (
                    <>
                      <p className="phylopic-attribution-caption-note">
                        No attribution is required for the current silhouettes.
                      </p>
                    </>
                  )
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </main>
    </div>
  );
}

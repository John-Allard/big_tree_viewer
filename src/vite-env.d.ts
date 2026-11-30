/// <reference types="vite/client" />

import type { TaxonomyMapPayload } from "./types/taxonomy";
import type { TaxonomyColorPaletteKey } from "./lib/taxonomyPalettes";
import type { TimeAxisScale } from "./lib/timeAxis";

declare global {
  interface Window {
    __BIG_TREE_VIEWER_APP_TEST__?: {
      getState: () => Record<string, unknown>;
      setViewMode: (mode: "rectangular" | "circular" | "fan" | "spiral") => void;
      setRadialAngularSpanDegreesForTest: (value: number) => void;
      setRadialCenterOpeningRatioForTest: (value: number) => void;
      setOrder: (order: "input" | "desc" | "asc") => void;
      setShowTipLabels: (visible: boolean) => void;
      setAlignTipLabels: (aligned: boolean) => void;
      setShowGenusLabels: (visible: boolean) => void;
      setShowInternalNodeLabels: (visible: boolean) => void;
      setShowBootstrapLabels: (visible: boolean) => void;
      setShowNodeHeightLabels: (visible: boolean) => void;
      setTaxonomyEnabled: (visible: boolean) => void;
      setTaxonomyBranchColoringEnabled: (enabled: boolean) => void;
      setTaxonomyRankVisibilityForTest: (
        rank: "superkingdom" | "kingdom" | "phylum" | "class" | "order" | "family" | "genus",
        visible: boolean,
      ) => void;
      setTaxonomyRankVisibilityAutoForTest: (enabled: boolean) => void;
      setTaxonomyCollapseRankForTest: (rank: "species" | "superkingdom" | "kingdom" | "phylum" | "class" | "order" | "family" | "genus") => void;
      setTaxonomyColorJitterForTest: (value: number) => void;
      setTaxonomyColorPaletteForTest: (palette: TaxonomyColorPaletteKey) => void;
      setTaxonomyColorRootRankForTest: (rank: "auto" | "superkingdom" | "kingdom" | "phylum" | "class" | "order" | "family" | "genus") => void;
      setTaxonomyColorJitterRankForTest: (rank: "superkingdom" | "kingdom" | "phylum" | "class" | "order" | "family" | "genus") => void;
      setTaxonomyRankDisplayModeForTest: (
        rank: "superkingdom" | "kingdom" | "phylum" | "class" | "order" | "family" | "genus",
        mode: "hidden" | "label-only" | "ribbon",
      ) => void;
      setBranchThicknessScaleForTest: (value: number) => void;
      setShowIntermediateScaleTicks: (visible: boolean) => void;
      setShowTimeStripes: (visible: boolean) => void;
      setExtendRectScaleToTick: (visible: boolean) => void;
      setShowScaleZeroTick: (visible: boolean) => void;
      setShowMyaTimeUnit: (visible: boolean) => void;
      setCustomTimeUnit: (value: string) => void;
      setScaleTickIntervalInput: (value: string) => void;
      setCircularCenterScaleAngleDegrees: (value: number) => void;
      setUseAutoCircularCenterScaleAngle: (enabled: boolean) => void;
      setShowCircularCenterRadialScaleBar: (visible: boolean) => void;
      setSpiralTurnsForTest: (turns: number) => void;
      setTimeStripeStyle: (value: import("./components/treeCanvasTypes").TimeStripeStyle) => void;
      setTimeAxisScale: (value: TimeAxisScale) => void;
      setTimeAxisLogBase: (value: number) => void;
      setTimeStripeLineWeight: (value: number) => void;
      setShowNodeErrorBars: (visible: boolean) => void;
      setErrorBarStyle: (value: "rectangle" | "capped-line") => void;
      setErrorBarColor: (value: string) => void;
      setErrorBarOpacity: (value: number) => void;
      setErrorBarShowNodeDot: (value: boolean) => void;
      setErrorBarThicknessPx: (value: number) => void;
      setErrorBarCapSizePx: (value: number) => void;
      setMetadataEnabled: (visible: boolean) => void;
      setSearchQuery: (query: string) => void;
      setCircularRotationDegreesForTest: (degrees: number) => void;
      setTaxonomyMapForTest: (payload: TaxonomyMapPayload | null) => void;
      importMetadataTextForTest: (text: string, label?: string) => void;
      clearMetadataForTest: () => void;
      setMetadataKeyColumn: (column: string) => void;
      setMetadataValueColumn: (column: string) => void;
      setMetadataColorMode: (mode: "categorical" | "continuous" | "date") => void;
      setMetadataCategoryColorOverridesForTest: (overrides: Record<string, string>) => void;
      setMetadataApplyScope: (scope: "branch" | "subtree") => void;
      setMetadataReverseScale: (reverse: boolean) => void;
      setMetadataContinuousPalette: (palette: "blueOrange" | "viridis" | "redBlue" | "tealRose") => void;
      setMetadataContinuousTransform: (transform: "linear" | "sqrt" | "log") => void;
      setMetadataContinuousMinInput: (value: string) => void;
      setMetadataContinuousMaxInput: (value: string) => void;
      setMetadataLabelsEnabled: (visible: boolean) => void;
      setMetadataLabelColumn: (column: string) => void;
      setMetadataMarkersEnabled: (visible: boolean) => void;
      setMetadataMarkerColumn: (column: string) => void;
      setMetadataMarkerSizePx: (value: number) => void;
      setMetadataPiesEnabled: (visible: boolean) => void;
      setMetadataPieStartColumn: (column: string) => void;
      setMetadataPieEndColumn: (column: string) => void;
      setMetadataTipTableEnabled: (visible: boolean) => void;
      setMetadataTipTableMode: (mode: "bars" | "heatmap" | "categorical") => void;
      setMetadataTipTableCellStyle: (style: "filled" | "circle" | "square" | "check" | "check-cross" | "text") => void;
      setMetadataTipTableBinaryStyle: (style: "filled" | "circle" | "square" | "check" | "check-cross" | "text") => void;
      setMetadataTipTableTextStyle: (style: "filled" | "circle" | "square" | "text") => void;
      setMetadataTipTableColumns: (columns: Array<{ column: string; label: string }>) => void;
      setMetadataLabelMaxCount: (value: number) => void;
      setMetadataLabelMinSpacingPx: (value: number) => void;
      setMetadataLabelOffsetXPx: (value: number) => void;
      setMetadataLabelOffsetYPx: (value: number) => void;
      setFigureStyleForTest: (
        labelClass: "tip" | "genus" | "taxonomy" | "internalNode" | "bootstrap" | "nodeHeight" | "scale",
        field: "fontFamily" | "sizeScale" | "offsetPx" | "offsetXPx" | "offsetYPx" | "bandThicknessScale" | "spiralBandThicknessScale" | "comparisonBandThicknessScale" | "thickenOutermostRibbon" | "labelVisibilityThreshold" | "taxonomyGap" | "taxonomyGapPx" | "bold" | "italic" | "limitWidth" | "maxWidthPx" | "overflowMode" | "decimalPlaces" | "polarOrientation",
        value: string | number | boolean,
      ) => void;
      runRealTaxonomyMappingForTest: () => Promise<void>;
      downloadTaxonomyForTest: () => Promise<void>;
      runTaxonomyMappingForTest: () => Promise<void>;
      getTaxonomyMapForTest: () => TaxonomyMapPayload | null;
      setMockTaxonomy: () => void;
      cacheMockTaxonomy: () => Promise<void>;
      cacheCurrentTaxonomyForTest: (source: "ncbi" | "catalogue-of-life") => Promise<void>;
      clearTaxonomy: () => void;
      rerootOnNodeForTest: (node: number, mode: "branch" | "child" | "parent") => void;
      requestSearchFocus: () => void;
      requestFit: () => void;
    };
    __BIG_TREE_VIEWER_RENDER_DEBUG__?: Record<string, unknown> | null;
    __BIG_TREE_VIEWER_COLLAPSE_DRAW_CAPTURE__?: {
      node: number;
      neighborNode: number;
      samples: Array<{ centerY: number; height: number; neighborY: number | null }>;
    };
    __BIG_TREE_VIEWER_API_READY__?: boolean;
    __BIG_TREE_VIEWER_APP_TEST_INTERNAL__?: {
      leafNodes: number[];
      names?: string[];
      parent?: number[];
      firstChild?: number[];
      nextSibling?: number[];
    };
    __BIG_TREE_VIEWER_CANVAS_TEST__?: {
      getCamera: () => Record<string, unknown> | null;
      getRenderDebug: () => Record<string, unknown> | null;
      getOrderedLeavesForTest: () => number[];
      getCurrentBranchColors: () => string[] | null;
      startPanBenchmark: (label?: string) => { label: string; startedAtMs: number };
      stopPanBenchmark: () => Record<string, unknown> | null;
      fitView: () => void;
      setRectCamera: (partial: Record<string, unknown>) => void;
      setCircularCamera: (partial: Record<string, unknown>) => void;
      getLeafIndexMap: () => Record<number, number> | null;
      getLabelHitboxes: () => Array<Record<string, unknown>>;
      getSubtreeRibbonHitboxes: () => Array<{ id: string; node: number; label: string; x: number; y: number }>;
      getCollapsedTriangleHitboxes: () => Array<{
        node: number;
        points: Array<{ x: number; y: number }>;
      }>;
      startCollapsedTriangleDrawCapture: (node: number, neighborNode: number) => void;
      stopCollapsedTriangleDrawCapture: () => Array<{
        centerY: number;
        height: number;
        neighborY: number | null;
      }>;
      isTerminalRectConnectorForTest: (node: number) => boolean;
      getTaxonomyArcHitboxes: () => Array<Record<string, unknown>>;
      getPhyloPicHitboxes: () => Array<Record<string, unknown>>;
      probeHoverForTest: (localX: number, localY: number) => Record<string, unknown> | null;
      startDistanceMeasurementForTest: (node: number, screenX?: number, screenY?: number) => void;
      updateDistanceMeasurementForTest: (node: number, screenX?: number, screenY?: number) => void;
      getDistanceMeasurementForTest: () => Record<string, unknown> | null;
      clearDistanceMeasurementForTest: () => void;
      buildSharedSubtreePayloadForTest: (node: number) => Record<string, unknown> | null;
      zoomToSubtreeTarget: (node: number) => void;
      setManualBranchColor: (node: number, color: string) => void;
      clearManualBranchColor: (node: number) => void;
      setManualSubtreeColor: (node: number, color: string) => void;
      clearManualSubtreeColor: (node: number) => void;
      setTaxonomyRootColor: (label: string, color: string) => void;
      getTaxonomyRootColors: () => Array<[string, string]>;
      setCollapsedNodeMode: (node: number, mode: "preserve-width" | "minimize" | null) => void;
      getCollapsedNodeModes: () => Array<[number, "preserve-width" | "minimize"]>;
      getBranchScreenSegmentForTest: (node: number) => {
        x1: number;
        y1: number;
        x2: number;
        y2: number;
      } | null;
      buildCurrentSvgForTest: () => string | null;
    };
    __BIG_TREE_VIEWER_COMPARISON_TEST__?: {
      getState: () => Record<string, unknown>;
    };
  }
}

export {};

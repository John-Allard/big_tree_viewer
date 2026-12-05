/// <reference lib="webworker" />

import { DecodeUTF8, Unzip, UnzipInflate } from "fflate";
import { createCatalogueOfLifeTextTreeParser } from "../lib/catalogueOfLifeTextTree";
import {
  addTaxonomyIndexEntry,
  candidateExactTaxonName,
  candidateSpeciesNames,
  enrichTaxonomyMapRanks,
  extractGenus,
  mapTipsWithContext,
  normalizeTaxonomyName,
  taxonomyLookupNames,
  type TaxonomyMappingProgress,
  type TipTaxonomyRequest,
  TAXONOMY_NAMED_LINEAGE_RANKS,
  TAXONOMY_SPECIES_INDEX_NAME_CLASSES,
  TAXONOMY_SPECIES_INDEX_RANKS,
} from "../lib/taxonomyNameResolver";
import { DEFAULT_TAXONOMY_RANKS, type TaxonomyIdentifierMode, type TaxonomyMapPayload, type TaxonomyRank, type TaxonomySource, type TaxonomyWorkProgress } from "../types/taxonomy";

type TaxonomyWorkerRequest =
  | { type: "download-taxonomy"; source?: TaxonomySource }
  | { type: "map-taxonomy"; source?: TaxonomySource; identifierMode?: TaxonomyIdentifierMode; archive: Blob | ArrayBuffer; tips: TipTaxonomyRequest[]; lowMemoryMode?: boolean; ranks?: TaxonomyRank[] }
  | { type: "enrich-taxonomy"; source?: TaxonomySource; archive: Blob | ArrayBuffer; tips: TipTaxonomyRequest[]; existingMap: TaxonomyMapPayload; lowMemoryMode?: boolean; ranks: TaxonomyRank[] };

type TaxonomyWorkerResponse =
  | { type: "taxonomy-progress"; message: string; progress?: TaxonomyWorkProgress; activity?: "resolving" }
  | { type: "taxonomy-downloaded"; archive: ArrayBuffer }
  | { type: "taxonomy-mapped"; payload: TaxonomyMapPayload }
  | { type: "taxonomy-error"; message: string };

const TAXONOMY_URLS: Record<TaxonomySource, string> = {
  ncbi: "https://ftp.ncbi.nlm.nih.gov/pub/taxonomy/taxdmp.zip",
  "catalogue-of-life": "https://download.checklistbank.org/col/latest_txtree.zip",
};
const TAXONOMY_MAPPING_VERSION = 14;

type NodeInfo = { parentId: number; rank: string };
type ParsedTaxonomy = {
  nodes: Map<number, NodeInfo>;
  rankNames: Map<number, string>;
  speciesIndex: Map<string, number[]>;
  genusIndex: Map<string, number[]>;
  namedTaxonIndex: Map<string, number[]>;
};

type TaxonomyLookupFilters = {
  speciesNames: Set<string>;
  genera: Set<string>;
  namedTaxa: Set<string>;
};

let parsedCache: ParsedTaxonomy | null = null;

function post(message: TaxonomyWorkerResponse, transfer?: Transferable[]): void {
  if (transfer && transfer.length > 0) {
    self.postMessage(message, transfer);
    return;
  }
  self.postMessage(message);
}

function reportStage(message: string, total?: number): (completed: number) => void {
  if (total === undefined || !Number.isSafeInteger(total) || total <= 0) {
    post({ type: "taxonomy-progress", message });
    return () => {};
  }
  post({ type: "taxonomy-progress", message, progress: { completed: 0, total } });
  let lastCompleted = 0;
  let lastReport = performance.now();
  return completed => {
    if (completed <= lastCompleted || completed > total) return;
    const now = performance.now();
    if (lastCompleted !== 0 && completed !== total && now - lastReport < 100) return;
    lastCompleted = completed;
    lastReport = now;
    post({ type: "taxonomy-progress", message, progress: { completed, total } });
  };
}

function reportMappingStages(): TaxonomyMappingProgress {
  const messages = {
    match: "Matching tip names or IDs...",
    resolve: "Resolving ambiguities...",
    enrich: "Adding taxonomy ranks to mapped tips...",
  };
  let previous: keyof typeof messages | undefined;
  let report: ((completed: number) => void) | undefined;
  return (stage, completed, total) => {
    if (stage !== previous) {
      previous = stage;
      if (stage === "resolve") {
        report = undefined;
        post({ type: "taxonomy-progress", message: messages.resolve, activity: "resolving" });
      } else {
        report = reportStage(messages[stage], total);
      }
    }
    if (completed !== undefined) report?.(completed);
  };
}

function parseNodeLine(line: string, nodes: Map<number, NodeInfo>): void {
  const parts = line.split("|").map((part) => part.trim());
  if (parts.length < 3) {
    return;
  }
  const taxId = Number.parseInt(parts[0], 10);
  const parentId = Number.parseInt(parts[1], 10);
  if (!Number.isFinite(taxId) || !Number.isFinite(parentId)) {
    return;
  }
  nodes.set(taxId, { parentId, rank: parts[2] });
}

function parseTaxonomyNameLine(
  line: string,
  nodes: Map<number, NodeInfo>,
  rankNames: Map<number, string>,
  speciesIndex: Map<string, number[]>,
  genusIndex: Map<string, number[]>,
  namedTaxonIndex: Map<string, number[]>,
  lowMemoryMode: boolean,
  lookupFilters: TaxonomyLookupFilters,
  targetRanks: readonly TaxonomyRank[],
): void {
  const parts = line.split("|").map((part) => part.trim());
  if (parts.length < 4) {
    return;
  }
  const taxId = Number.parseInt(parts[0], 10);
  if (!Number.isFinite(taxId)) {
    return;
  }
  const scientificName = parts[1];
  const nameClass = parts[3];
  const rank = nodes.get(taxId)?.rank ?? "";
  if (TAXONOMY_SPECIES_INDEX_RANKS.has(rank) && TAXONOMY_SPECIES_INDEX_NAME_CLASSES.has(nameClass)) {
    const normalized = normalizeTaxonomyName(scientificName);
    if (lookupFilters.speciesNames.has(normalized)) {
      addTaxonomyIndexEntry(speciesIndex, normalized, taxId);
    }
  } else if (rank === "genus" && nameClass === "scientific name") {
    const normalized = normalizeTaxonomyName(scientificName);
    if (lookupFilters.genera.has(normalized)) {
      addTaxonomyIndexEntry(genusIndex, normalized, taxId);
    }
  }
  if (
    nameClass === "scientific name"
    && TAXONOMY_NAMED_LINEAGE_RANKS.has(rank)
  ) {
    const normalized = normalizeTaxonomyName(scientificName);
    if (lookupFilters.namedTaxa.has(normalized)) {
      addTaxonomyIndexEntry(namedTaxonIndex, normalized, taxId);
    }
  }
  const shouldCacheRankName = lowMemoryMode
    ? (targetRanks as readonly string[]).includes(rank)
    : TAXONOMY_NAMED_LINEAGE_RANKS.has(rank);
  if (nameClass === "scientific name" && shouldCacheRankName) {
    rankNames.set(taxId, scientificName);
  }
}

function buildLookupFilters(tips: TipTaxonomyRequest[]): TaxonomyLookupFilters {
  const speciesNames = new Set<string>();
  const genera = new Set<string>();
  const namedTaxa = new Set<string>();
  for (let index = 0; index < tips.length; index += 1) {
    for (const name of taxonomyLookupNames(tips[index])) {
      const candidates = candidateSpeciesNames(name);
      for (let candidateIndex = 0; candidateIndex < candidates.length; candidateIndex += 1) {
        speciesNames.add(candidates[candidateIndex]);
      }
      const genus = extractGenus(name);
      if (genus) {
        genera.add(genus);
      }
      const exactTaxonName = candidateExactTaxonName(name);
      if (exactTaxonName) {
        namedTaxa.add(exactTaxonName);
      }
    }
  }
  return { speciesNames, genera, namedTaxa };
}

function createLineStreamParser(onLine: (line: string) => void): (chunk: Uint8Array, final: boolean) => void {
  let remainder = "";
  const decoder = new DecodeUTF8((text, final) => {
    const merged = remainder + text;
    const lines = merged.split("\n");
    remainder = lines.pop() ?? "";
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      if (line) {
        onLine(line);
      }
    }
    if (final && remainder) {
      onLine(remainder);
      remainder = "";
    }
  });
  return (chunk: Uint8Array, final: boolean) => {
    decoder.push(chunk, final);
  };
}

async function streamBlobChunks(blob: Blob, onChunk: (chunk: Uint8Array, final: boolean) => void): Promise<void> {
  if (typeof blob.stream === "function") {
    const reader = blob.stream().getReader();
    while (true) {
      const { value, done } = await reader.read();
      const chunk = value instanceof Uint8Array ? value : new Uint8Array(value ?? 0);
      onChunk(chunk, done);
      if (done) {
        break;
      }
    }
    return;
  }
  const buffer = await blob.arrayBuffer();
  const chunkSize = 1024 * 1024;
  for (let offset = 0; offset < buffer.byteLength; offset += chunkSize) {
    const end = Math.min(buffer.byteLength, offset + chunkSize);
    onChunk(new Uint8Array(buffer.slice(offset, end)), end >= buffer.byteLength);
  }
}

async function parseZipFileLines(
  archiveBlob: Blob,
  targetFile: string | ((fileName: string) => boolean),
  progressMessage: string,
  onLine: (line: string) => void,
): Promise<void> {
  const matchesTarget = typeof targetFile === "string"
    ? (fileName: string): boolean => fileName === targetFile
    : targetFile;
  const targetDescription = typeof targetFile === "string" ? targetFile : "a .txtree file";
  let fileFound = false;
  let fileDone = false;
  post({ type: "taxonomy-progress", message: progressMessage });
  await new Promise<void>((resolve, reject) => {
    const maybeResolve = (): void => {
      if (fileFound && fileDone) {
        resolve();
      }
    };
    const unzipper = new Unzip((file) => {
      if (!matchesTarget(file.name)) {
        return;
      }
      fileFound = true;
      const report = reportStage(progressMessage, file.originalSize);
      let parsedBytes = 0;
      const parseChunk = createLineStreamParser(onLine);
      file.ondata = (error, data, final) => {
        if (error) {
          reject(error);
          return;
        }
        parseChunk(data, final);
        parsedBytes += data.byteLength;
        report(parsedBytes);
        if (final) {
          fileDone = true;
          maybeResolve();
        }
      };
      file.start();
    });
    unzipper.register(UnzipInflate);
    void streamBlobChunks(archiveBlob, (chunk, final) => {
      unzipper.push(chunk, final);
    }).then(() => {
      if (!fileFound) {
        reject(new Error(`Taxonomy archive did not contain ${targetDescription}.`));
        return;
      }
      maybeResolve();
    }).catch(reject);
  });
}

async function parseArchive(
  archive: Blob | ArrayBuffer,
  lowMemoryMode: boolean,
  lookupFilters: TaxonomyLookupFilters,
  targetRanks: readonly TaxonomyRank[],
): Promise<ParsedTaxonomy> {
  if (parsedCache && !lowMemoryMode) {
    return parsedCache;
  }
  post({ type: "taxonomy-progress", message: "Extracting taxonomy archive..." });
  const archiveBlob = archive instanceof Blob ? archive : new Blob([archive], { type: "application/zip" });
  const nodes = new Map<number, NodeInfo>();
  const rankNames = new Map<number, string>();
  const speciesIndex = new Map<string, number[]>();
  const genusIndex = new Map<string, number[]>();
  const namedTaxonIndex = new Map<string, number[]>();

  await parseZipFileLines(archiveBlob, "nodes.dmp", "Parsing taxonomy nodes...", (line) => {
    parseNodeLine(line, nodes);
  });
  await parseZipFileLines(archiveBlob, "names.dmp", "Parsing taxonomy names...", (line) => {
    parseTaxonomyNameLine(line, nodes, rankNames, speciesIndex, genusIndex, namedTaxonIndex, lowMemoryMode, lookupFilters, targetRanks);
  });

  const parsed = { nodes, rankNames, speciesIndex, genusIndex, namedTaxonIndex };
  if (!lowMemoryMode) {
    parsedCache = parsed;
  }
  return parsed;
}

function mapTips(
  tips: Array<{ node: number; name: string }>,
  taxonomy: ParsedTaxonomy,
  lowMemoryMode: boolean,
  identifierMode: TaxonomyIdentifierMode,
  targetRanks: TaxonomyRank[],
  report: TaxonomyMappingProgress,
): TaxonomyMapPayload {
  return {
    ...mapTipsWithContext(tips, taxonomy, targetRanks, TAXONOMY_MAPPING_VERSION, {
      enableCollapseFallbacks: !lowMemoryMode,
      identifierMode,
      onProgress: report,
    }),
    source: "ncbi",
  };
}

async function mapCatalogueOfLifeTextTree(
  archive: Blob | ArrayBuffer,
  tips: Array<{ node: number; name: string }>,
  lowMemoryMode: boolean,
  targetRanks: TaxonomyRank[],
  existingMap?: TaxonomyMapPayload,
): Promise<TaxonomyMapPayload> {
  const archiveBlob = archive instanceof Blob ? archive : new Blob([archive], { type: "application/zip" });
  const parser = createCatalogueOfLifeTextTreeParser(tips, lowMemoryMode);
  await parseZipFileLines(
    archiveBlob,
    (fileName) => fileName.toLowerCase().endsWith(".txtree"),
    "Reading Catalogue of Life TextTree...",
    parser.consumeLine,
  );
  return {
    ...parser.finish(targetRanks, existingMap, reportMappingStages()),
    source: "catalogue-of-life",
  };
}

self.addEventListener("message", async (event: MessageEvent<TaxonomyWorkerRequest>) => {
  try {
    const request = event.data;
    if (request.type === "download-taxonomy") {
      const source = request.source ?? "ncbi";
      post({ type: "taxonomy-progress", message: `Downloading ${source === "ncbi" ? "NCBI taxonomy" : "Catalogue of Life TextTree"}...` });
      const response = await fetch(TAXONOMY_URLS[source]);
      if (!response.ok) {
        throw new Error(`Taxonomy download failed with HTTP ${response.status}.`);
      }
      const archive = await response.arrayBuffer();
      post({ type: "taxonomy-downloaded", archive }, [archive]);
      return;
    }
    const source = request.source ?? "ncbi";
    const lowMemoryMode = request.type === "map-taxonomy" || request.type === "enrich-taxonomy"
      ? Boolean(request.lowMemoryMode)
      : false;
    const identifierMode = request.type === "map-taxonomy"
      ? request.identifierMode ?? "scientific-name"
      : request.type === "enrich-taxonomy"
        ? request.existingMap.identifierMode ?? "scientific-name"
        : "scientific-name";
    const targetRanks = request.type === "map-taxonomy" || request.type === "enrich-taxonomy"
      ? [...new Set(request.ranks?.length ? request.ranks : DEFAULT_TAXONOMY_RANKS)]
      : [...DEFAULT_TAXONOMY_RANKS];
    if (source === "catalogue-of-life") {
      if (identifierMode === "ncbi-taxid") {
        throw new Error("NCBI TaxID tip labels can only be mapped with NCBI Taxonomy.");
      }
      const payload = await mapCatalogueOfLifeTextTree(
        request.archive,
        request.tips,
        lowMemoryMode,
        targetRanks,
        request.type === "enrich-taxonomy" ? request.existingMap : undefined,
      );
      post({ type: "taxonomy-mapped", payload });
      return;
    }
    const canEnrich = request.type === "enrich-taxonomy"
      && request.existingMap.tipRanks.every((tip) => Boolean(tip.sourceTaxId));
    post({ type: "taxonomy-progress", message: "Preparing taxonomy lookup..." });
    const lookupFilters = canEnrich || identifierMode === "ncbi-taxid"
      ? { speciesNames: new Set<string>(), genera: new Set<string>(), namedTaxa: new Set<string>() }
      : buildLookupFilters(request.tips);
    const taxonomy = await parseArchive(request.archive, lowMemoryMode, lookupFilters, targetRanks);
    const report = reportMappingStages();
    const payload = canEnrich
      ? enrichTaxonomyMapRanks(
        request.existingMap,
        taxonomy,
        targetRanks,
        TAXONOMY_MAPPING_VERSION,
        !lowMemoryMode,
        report,
      )
      : mapTips(request.tips, taxonomy, lowMemoryMode, identifierMode, targetRanks, report);
    post({ type: "taxonomy-mapped", payload });
  } catch (error) {
    post({
      type: "taxonomy-error",
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

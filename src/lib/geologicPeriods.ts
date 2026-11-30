// Adapted from the International Chronostratigraphic Chart v2026/06 (ICS).
// https://stratigraphy.org/chart/ | https://creativecommons.org/licenses/by/4.0/
// Boundary ages in Ma and CGMW colors. Archean eras and the Hadean fill the
// part of the chart without named periods.
const UNITS: ReadonlyArray<readonly [name: string, olderMa: number, color: string]> = [
  ["Quaternary", 2.58, "#F9F97F"],
  ["Neogene", 23.04, "#FFE619"],
  ["Paleogene", 66, "#FD9A52"],
  ["Cretaceous", 143.1, "#7FC64E"],
  ["Jurassic", 201.4, "#34B2C9"],
  ["Triassic", 251.902, "#812B92"],
  ["Permian", 298.9, "#F04028"],
  ["Carboniferous", 358.86, "#67A599"],
  ["Devonian", 419.62, "#CB8C37"],
  ["Silurian", 443.1, "#B3E1B6"],
  ["Ordovician", 486.85, "#009270"],
  ["Cambrian", 538.8, "#7FA056"],
  ["Ediacaran", 635, "#FED96A"],
  ["Cryogenian", 720, "#FECC5C"],
  ["Tonian", 1000, "#FEBF4E"],
  ["Stenian", 1200, "#FED99A"],
  ["Ectasian", 1400, "#FDCC8A"],
  ["Calymmian", 1600, "#FDC07A"],
  ["Statherian", 1800, "#F875A7"],
  ["Orosirian", 2050, "#F76898"],
  ["Rhyacian", 2300, "#F75B89"],
  ["Siderian", 2500, "#F74F7C"],
  ["Neoarchean", 2800, "#F99BC1"],
  ["Mesoarchean", 3200, "#F768A9"],
  ["Paleoarchean", 3600, "#F4449F"],
  ["Eoarchean", 4031, "#DA037F"],
  ["Hadean", 4567, "#AE027E"],
];

export const GEOLOGIC_PERIOD_ATTRIBUTION =
  "Geologic period ages and colors adapted from the International Commission on Stratigraphy, International Chronostratigraphic Chart v2026/06 (https://stratigraphy.org/chart/), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Colors were lightened for display.";

export const DEFAULT_GEOLOGIC_BAND_OPACITY = 0.22;

export function normalizeGeologicBandOpacity(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(1, Math.max(0, value))
    : DEFAULT_GEOLOGIC_BAND_OPACITY;
}

const BANDS = UNITS.map(([name, olderMa, color], index) => ({
  name,
  olderMa,
  youngerMa: UNITS[index - 1]?.[1] ?? 0,
  rgb: [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16)).join(","),
}));

export function geologicPeriodBands(rootAgeMa: number, opacity?: number) {
  const alpha = normalizeGeologicBandOpacity(opacity);
  const bands: Array<{ name: string; youngerMa: number; olderMa: number; fill: string }> = [];
  for (const band of BANDS) {
    if (band.youngerMa >= rootAgeMa) break;
    bands.push({ name: band.name, youngerMa: band.youngerMa, olderMa: Math.min(rootAgeMa, band.olderMa), fill: `rgba(${band.rgb},${alpha})` });
  }
  return bands;
}

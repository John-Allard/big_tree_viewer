import type { TaxonomyMapPayload, TaxonomyTipRanks } from "../types/taxonomy";
import type { TreeModel } from "../types/tree";
import { ACTIVE_TAXONOMY_RANK_ORDER, deriveActiveTaxonomyRanks, derivePresentTaxonomyRanks } from "./taxonomyActiveRanks";

interface SessionTreeMatch {
  sameTips: boolean;
  sameTopology: boolean;
  node: (savedNode: number) => number;
}

export function matchSessionTree(saved: TreeModel, current: TreeModel): SessionTreeMatch {
  const sameNodeOrder = saved.nodeCount === current.nodeCount && saved.root === current.root
    && saved.buffers.firstChild.every((child, node) => child === current.buffers.firstChild[node]
      && saved.buffers.nextSibling[node] === current.buffers.nextSibling[node]
      && (child >= 0 || saved.names[node] === current.names[node]));
  if (sameNodeOrder) return { sameTips: true, sameTopology: true, node: node => node };

  const currentByName = new Map<string, number>();
  for (const node of current.leafNodes) {
    const name = current.names[node];
    // Do not guess which copy of a repeated name carries a saved assignment.
    currentByName.set(name, name && !currentByName.has(name) ? node : -1);
  }
  const currentNodes = new Int32Array(saved.nodeCount).fill(-1);
  const used = new Int32Array(current.nodeCount).fill(-1);
  let matchedCount = 0;
  for (const node of saved.leafNodes) {
    const match = currentByName.get(saved.names[node]);
    if (match === undefined || match < 0) continue;
    if (used[match] >= 0) {
      currentNodes[used[match]] = -1;
      matchedCount--;
    }
    if (used[match] !== -1) {
      used[match] = -2;
      continue;
    }
    used[match] = node;
    currentNodes[node] = match;
    matchedCount++;
  }

  const { firstChild, nextSibling } = saved.buffers;
  const target = current.buffers;
  const sameTips = matchedCount === saved.leafCount && matchedCount === current.leafCount;
  let sameTopology = sameTips && saved.nodeCount === current.nodeCount;
  // Tree models number parents before their children. Match each internal node
  // by verifying that its mapped children are exactly the children of one node.
  for (let node = saved.nodeCount - 1; sameTopology && node >= 0; node--) {
    if (firstChild[node] < 0) continue;
    const parent = target.parent[currentNodes[firstChild[node]]];
    if (parent < 0) {
      sameTopology = false;
      break;
    }
    let targetChild = target.firstChild[parent];
    for (let child = firstChild[node]; child >= 0; child = nextSibling[child]) {
      if (targetChild < 0 || target.parent[currentNodes[child]] !== parent) {
        sameTopology = false;
        break;
      }
      targetChild = target.nextSibling[targetChild];
    }
    if (targetChild >= 0 || saved.buffers.leafCount[node] !== target.leafCount[parent]) {
      sameTopology = false;
    }
    currentNodes[node] = parent;
  }
  return {
    sameTips,
    sameTopology: sameTopology && currentNodes[saved.root] === current.root,
    node: node => currentNodes[node] ?? -1,
  };
}

export function remapSessionTaxonomy(map: TaxonomyMapPayload, match: SessionTreeMatch, current: TreeModel): TaxonomyMapPayload | null {
  const tipRanks: TaxonomyTipRanks[] = [];
  const used = new Uint8Array(current.nodeCount);
  // Keep the saved row order: the palette uses it to break ties between taxa.
  for (const tip of map.tipRanks) {
    const node = match.node(tip.node);
    if (!Number.isInteger(node) || node < 0 || node >= current.nodeCount || current.buffers.firstChild[node] >= 0 || used[node]) continue;
    used[node] = 1;
    tipRanks.push(node === tip.node ? tip : { ...tip, node });
  }
  if (match.sameTips && map.totalTips === current.leafCount && tipRanks.length === map.tipRanks.length) return { ...map, tipRanks };
  return combineSessionTaxonomy(map, current, tipRanks, []);
}

export function combineSessionTaxonomy(
  saved: TaxonomyMapPayload, current: TreeModel, reused: TaxonomyTipRanks[], additional: TaxonomyTipRanks[],
): TaxonomyMapPayload | null {
  const tipRanks = [...reused, ...additional];
  if (!tipRanks.length) return null;
  const entries = tipRanks.map(tip => tip.ranks);
  const present = derivePresentTaxonomyRanks(entries);
  const active = saved.mappingOrigin === "metadata-ranks" ? present : deriveActiveTaxonomyRanks(entries);
  const activeRanks = ACTIVE_TAXONOMY_RANK_ORDER.filter(rank => active.includes(rank)
    || (saved.activeRanks.includes(rank) && present.includes(rank)));
  return { ...saved, totalTips: current.leafCount, mappedCount: tipRanks.length, tipRanks, activeRanks };
}

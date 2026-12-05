// Public API of the engine: URL in, JSON out. CLI and server both use this.
// analyzeUrl = captureUrl (browser → raw.json) + reportFromRaw (raw.json → report, offline).
export { analyzeUrl, captureUrl, AnalyzeError } from "./analyze.ts";
export type { AnalyzeResult, AnalyzeErrorCode, AnalyzeOptions } from "./analyze.ts";
export { reportFromRaw } from "./report.ts";
export { RAW_FORMAT_VERSION } from "./types/raw.ts";
export type { RawDocument, RawMeta, RawStylesheet, RawCustomProperty } from "./types/raw.ts";
export type { ColorReport, ColorToken, ColorRole, ColorFamily, Confidence } from "./palette.ts";
export type { ColorSource } from "./colorUses.ts";
export type { Breakpoint } from "./breakpoints.ts";
export { default as validateUrl } from "./utils/validateUrl.ts";
export {
  isPublicAddress,
  resolveAllowed,
  BlockedAddressError,
} from "./network/addresses.ts";
export type { AddressPolicy, AddressFamily, ResolvedAddress } from "./network/addresses.ts";

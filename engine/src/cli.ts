import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { captureUrl, AnalyzeError } from "./analyze.ts";
import { reportFromRaw } from "./report.ts";
import { RAW_FORMAT_VERSION, type RawDocument } from "./types/raw.ts";

const USAGE = `Usage:
  node src/cli.ts <url>                     analyze a page, print the report
  node src/cli.ts <url> --raw <file.json>   also save what was read (raw.json)
  node src/cli.ts --from <file.json>        report from a saved raw.json, without opening the site`;

export async function main() {
  let args;
  try {
    args = parseArgs({
      allowPositionals: true,
      options: { raw: { type: "string" }, from: { type: "string" } },
    });
  } catch (error) {
    process.exitCode = 1;
    return console.error(`${(error as Error).message}\n\n${USAGE}`);
  }
  const { positionals, values } = args;
  const inputUrl = positionals[0];

  if ((inputUrl === undefined) === (values.from === undefined)) {
    process.exitCode = 1;
    return console.error(USAGE);
  }

  try {
    let raw: RawDocument;
    if (values.from !== undefined) {
      raw = JSON.parse(await readFile(values.from, "utf8"));
      if (raw.meta?.formatVersion !== RAW_FORMAT_VERSION) {
        process.exitCode = 1;
        return console.error(
          `${values.from} has format ${raw.meta?.formatVersion}, this engine reads ${RAW_FORMAT_VERSION}: capture the page again`,
        );
      }
    } else {
      raw = await captureUrl(inputUrl);
      if (values.raw !== undefined) {
        await mkdir(path.dirname(values.raw), { recursive: true });
        await writeFile(values.raw, JSON.stringify(raw, null, 2) + "\n");
      }
    }
    console.log(JSON.stringify(reportFromRaw(raw), null, 2));
  } catch (error) {
    process.exitCode = 1;
    console.error(error instanceof AnalyzeError ? error.message : `Error: ${error}`);
  }
}

if (import.meta.main) await main();

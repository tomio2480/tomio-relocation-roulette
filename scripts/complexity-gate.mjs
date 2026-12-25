// cccc を CI から直接は呼ばない．構文解析の失敗や対象 0 件でも，終了コード 0 で通るためである．
import { spawnSync } from "node:child_process";

const CCCC_BIN = process.env.CCCC_BIN || "cccc";
const TARGET_DIRS = ["src", "scripts"];
const EXIT_USAGE_ERROR = 2;

function runCccc(extraArgs) {
  const result = spawnSync(CCCC_BIN, [...TARGET_DIRS, ...extraArgs], {
    encoding: "utf8",
  });
  if (result.error) {
    throw new Error(`cccc を起動できません（${CCCC_BIN}）: ${result.error.message}`);
  }
  if (result.status === EXIT_USAGE_ERROR) {
    throw new Error(`cccc が設定か引数の誤りで止まりました:\n${result.stderr}`);
  }
  return result;
}

function printTargets(report) {
  const { file_count, function_count } = report.summary;
  console.log(`targets (cccc): ${file_count} files, ${function_count} functions`);
  for (const file of report.files) {
    console.log(`  ${file.path}`);
  }
}

function main() {
  const inventory = runCccc(["--format", "json", "--no-cache"]);
  const report = JSON.parse(inventory.stdout);
  printTargets(report);

  const parseErrors = report.summary.parse_error_count;
  if (parseErrors > 0) {
    console.error(`構文解析に失敗したファイルが ${parseErrors} 件あります．`);
    return 1;
  }
  if (report.summary.function_count === 0) {
    console.error(
      "測る関数が 1 つもありません．TARGET_DIRS と cccc.toml の exclude を確かめてください．",
    );
    return 1;
  }

  const gate = runCccc(["--format", "simple", "--violations", "--no-cache"]);
  process.stdout.write(gate.stdout);
  process.stderr.write(gate.stderr);
  // null を成功とみなさない．シグナルで止まったときの値のためである．
  const status = gate.status ?? 1;
  console.log(status === 0 ? "complexity: 上限内" : "complexity: 上限超過");
  return status;
}

process.exitCode = main();

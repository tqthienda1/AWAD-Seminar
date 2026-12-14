/**
 * Seeded bug & control scenarios for KAN-17 (Seminar E5).
 *
 * Evaluates when Change-Based CI (`turbo run build lint test --affected` with local build cache)
 * lets real regressions slip through compared to Baseline CI (`turbo run build lint test --cache=local:`).
 */

export const SEEDED_BUG_SCENARIOS = [
  {
    bugId: "env-tax-rate-stale-cache",
    category: "slip-through",
    description: "APP_TAX_RATE changed without turbo.json globalEnv",
    expectedBaselineCaught: true,
    expectedChangeCaught: false,
    expectedSlippedThrough: true,
    async run(ctx) {
      await ctx.checkoutChangeBranch();
      ctx.replaceInFile(
        "apps/web/src/index.ts",
        "export function renderCheckoutPage(",
        "// Storefront checkout renderer (cached build revision)\nexport function renderCheckoutPage("
      );

      // Warm cache on the PR diff with default APP_TAX_RATE (0.1 -> $352.00) in loose env mode
      const warm = ctx.runPnpmScript("ci:change", {
        TURBO_ENV_MODE: "loose",
        APP_TAX_RATE: "0.1"
      });
      if (warm.exitCode !== 0) {
        throw new Error(
          `Expected warm-up run for env-tax-rate-stale-cache to succeed, got exit ${warm.exitCode}:\n${warm.stdout}\n${warm.stderr}`
        );
      }

      // Now CI runtime changes APP_TAX_RATE to 0.2 ($384.00 != expected $352.00 in web.test.ts)
      const changeRun = ctx.runPnpmScript("ci:change", {
        TURBO_ENV_MODE: "loose",
        APP_TAX_RATE: "0.2"
      });
      const baselineRun = ctx.runPnpmScript("ci:baseline", {
        TURBO_ENV_MODE: "loose",
        APP_TAX_RATE: "0.2"
      });

      return {
        baselineExitCode: baselineRun.exitCode,
        changeExitCode: changeRun.exitCode,
        slippedReason:
          "Cache hit reused stale test output because APP_TAX_RATE was not in globalEnv",
        caughtReason:
          "Both Baseline and Change-Based CI re-executed @monorepo/web#test with APP_TAX_RATE=0.2"
      };
    }
  },
  {
    bugId: "implicit-root-json-config",
    category: "slip-through",
    description:
      "shared/discount-rules.json mutated without turbo.json globalDependencies",
    expectedBaselineCaught: true,
    expectedChangeCaught: false,
    expectedSlippedThrough: true,
    async run(ctx) {
      const warm = ctx.runPnpmScript("ci:warm");
      if (warm.exitCode !== 0) {
        throw new Error(
          `Expected warm-up run for implicit-root-json-config to succeed, got exit ${warm.exitCode}`
        );
      }

      await ctx.checkoutChangeBranch();
      ctx.writeFile(
        "shared/discount-rules.json",
        JSON.stringify(
          {
            bulkThreshold: 99,
            bulkDiscountRate: 0.1,
            vipDiscountRate: 0.15,
            maxDiscountRate: 0.25
          },
          null,
          2
        ) + "\n"
      );

      const changeRun = ctx.runPnpmScript("ci:change");
      const baselineRun = ctx.runPnpmScript("ci:baseline");

      return {
        baselineExitCode: baselineRun.exitCode,
        changeExitCode: changeRun.exitCode,
        slippedReason:
          "turbo --affected executed 0 packages because shared/discount-rules.json lies outside workspace packages and globalDependencies",
        caughtReason:
          "Both pipelines executed @monorepo/api#test and caught the invalid bulkThreshold"
      };
    }
  },
  {
    bugId: "undeclared-cross-package-dep",
    category: "slip-through",
    description:
      "Implicit runtime contract from @monorepo/admin to @monorepo/api omitted from apps/admin/package.json",
    expectedBaselineCaught: true,
    expectedChangeCaught: false,
    expectedSlippedThrough: true,
    async run(ctx) {
      // Establish baseline coupling on main: apps/api exposes contract.json, apps/admin asserts CSV header parity without declaring @monorepo/api in package.json
      ctx.writeFile(
        "apps/api/contract.json",
        JSON.stringify(
          {
            orderCsvHeader: "orderId,itemCount,subtotal,discount,tax,total"
          },
          null,
          2
        ) + "\n"
      );

      const originalAdminTest = ctx.readFile("apps/admin/tests/admin.test.ts");
      const coupledAdminTest =
        `import fs from "node:fs";\nimport path from "node:path";\nimport { fileURLToPath } from "node:url";\n` +
        originalAdminTest.replace(
          '    expect(csv).toContain("orderId,itemCount,subtotal,discount,tax,total");',
          [
            '    const contractPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../api/contract.json");',
            '    const contract = JSON.parse(fs.readFileSync(contractPath, "utf8")) as { orderCsvHeader: string };',
            "    expect(csv.split(\"\\n\")[0]).toBe(contract.orderCsvHeader);"
          ].join("\n")
        );
      ctx.writeFile("apps/admin/tests/admin.test.ts", coupledAdminTest);
      ctx.commitOnMain("test(admin): couple CSV header check to apps/api/contract.json");

      const warm = ctx.runPnpmScript("ci:warm");
      if (warm.exitCode !== 0) {
        throw new Error(
          `Expected warm-up run for undeclared-cross-package-dep to succeed, got exit ${warm.exitCode}:\n${warm.stdout}\n${warm.stderr}`
        );
      }

      // Now a PR mutates only apps/api/contract.json (renaming 'total' column to 'grandTotal')
      await ctx.checkoutChangeBranch();
      ctx.writeFile(
        "apps/api/contract.json",
        JSON.stringify(
          {
            orderCsvHeader: "orderId,itemCount,subtotal,discount,tax,grandTotal"
          },
          null,
          2
        ) + "\n"
      );

      const changeRun = ctx.runPnpmScript("ci:change");
      const baselineRun = ctx.runPnpmScript("ci:baseline");

      return {
        baselineExitCode: baselineRun.exitCode,
        changeExitCode: changeRun.exitCode,
        slippedReason:
          "turbo --affected tested only @monorepo/api and skipped @monorepo/admin because @monorepo/api was missing from apps/admin/package.json dependencies",
        caughtReason:
          "Both pipelines ran @monorepo/admin#test and caught the broken cross-package CSV contract"
      };
    }
  },
  {
    bugId: "control-leaf-web-regression",
    category: "control",
    description:
      "Control (Leaf 1/7 packages): Checkout heading regression in apps/web/src/index.ts",
    expectedBaselineCaught: true,
    expectedChangeCaught: true,
    expectedSlippedThrough: false,
    async run(ctx) {
      ctx.runPnpmScript("ci:warm");
      await ctx.checkoutChangeBranch();
      ctx.replaceInFile(
        "apps/web/src/index.ts",
        "<h1>Checkout: ${escapeHtml(order.orderId)}</h1>",
        "<h1>Order Broken: ${escapeHtml(order.orderId)}</h1>"
      );

      const changeRun = ctx.runPnpmScript("ci:change");
      const baselineRun = ctx.runPnpmScript("ci:baseline");

      return {
        baselineExitCode: baselineRun.exitCode,
        changeExitCode: changeRun.exitCode,
        slippedReason:
          "Change-Based CI unexpectedly missed direct edit in apps/web/src/index.ts",
        caughtReason:
          "Declared leaf package diff in apps/web invalidated cache and failed @monorepo/web#test under --affected (1/7 packages)"
      };
    }
  },
  {
    bugId: "control-mid-ui-regression",
    category: "control",
    description:
      "Control (Mid-layer 3/7 packages): HTML escaping regression in packages/ui/src/index.ts",
    expectedBaselineCaught: true,
    expectedChangeCaught: true,
    expectedSlippedThrough: false,
    async run(ctx) {
      ctx.runPnpmScript("ci:warm");
      await ctx.checkoutChangeBranch();
      ctx.replaceInFile(
        "packages/ui/src/index.ts",
        '.replaceAll("<", "&lt;")',
        '.replaceAll("<", "<")'
      );

      const changeRun = ctx.runPnpmScript("ci:change");
      const baselineRun = ctx.runPnpmScript("ci:baseline");

      return {
        baselineExitCode: baselineRun.exitCode,
        changeExitCode: changeRun.exitCode,
        slippedReason:
          "Change-Based CI unexpectedly missed mid-layer regression in packages/ui",
        caughtReason:
          "Declared workspace DAG propagated packages/ui change across 3/7 affected packages (ui, web, admin) and failed tests"
      };
    }
  },
  {
    bugId: "control-root-types-regression",
    category: "control",
    description:
      "Control (Root 6/7 packages): VIP tier validation regression in packages/types/src/index.ts",
    expectedBaselineCaught: true,
    expectedChangeCaught: true,
    expectedSlippedThrough: false,
    async run(ctx) {
      ctx.runPnpmScript("ci:warm");
      await ctx.checkoutChangeBranch();
      ctx.replaceInFile(
        "packages/types/src/index.ts",
        '(record.customerTier === "standard" || record.customerTier === "vip")',
        'record.customerTier === "standard"'
      );

      const changeRun = ctx.runPnpmScript("ci:change");
      const baselineRun = ctx.runPnpmScript("ci:baseline");

      return {
        baselineExitCode: baselineRun.exitCode,
        changeExitCode: changeRun.exitCode,
        slippedReason:
          "Change-Based CI unexpectedly missed root-layer regression in packages/types",
        caughtReason:
          "Declared workspace DAG propagated packages/types change across 6/7 affected packages and failed @monorepo/types#test"
      };
    }
  }
];

import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { format } from "node:util";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "./logger") {
      return nextResolve(pathToFileURL(resolve("lib", "logger.ts")).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { Logger } = await import(pathToFileURL(resolve("lib", "logger.ts")).href);

const methods = ["error", "warn", "info", "debug", "trace"] as const;
const ansiColor = new RegExp(`${String.fromCharCode(27)}\\[[\\d;]+m`, "g");

test("each threshold includes only its level and more severe levels", (t) => {
  const output: string[] = [];
  for (const method of ["log", "warn", "error"] as const) {
    t.mock.method(console, method, (message: string) => output.push(message));
  }
  for (const [threshold, method] of methods.entries()) {
    output.length = 0;
    const logger = new Logger(method.toUpperCase());
    for (const level of methods) logger[level](level);
    assert.equal(output.length, threshold + 1);
    assert.deepEqual(
      output.map((line) => line.replace(ansiColor, "").split(" ")[1]),
      methods.slice(0, threshold + 1).map((level) => `[${level.toUpperCase()}]`),
    );
  }
});

test("uses INFO by default and reads LOG_LEVEL from the environment", (t) => {
  const log = t.mock.method(console, "log", () => undefined);
  t.mock.method(console, "warn", () => undefined);
  t.mock.method(console, "error", () => undefined);
  const previous = process.env.LOG_LEVEL;
  t.after(() => {
    if (previous === undefined) delete process.env.LOG_LEVEL;
    else process.env.LOG_LEVEL = previous;
  });
  delete process.env.LOG_LEVEL;
  const defaultLogger = new Logger();
  for (const method of methods) defaultLogger[method]("message");
  assert.equal(log.mock.callCount(), 1);

  process.env.LOG_LEVEL = " debug ";
  const configuredLogger = new Logger();
  configuredLogger.debug("enabled");
  configuredLogger.trace("suppressed");
  assert.equal(log.mock.callCount(), 2);
  process.env.LOG_LEVEL = "invalid";
  assert.throws(() => new Logger(), /Invalid LOG_LEVEL/);
});

test("formats timestamps, ANSI levels and console-style arguments on the correct stream", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-12T18:30:50.438Z") });
  const output: { stream: string; message: string }[] = [];
  for (const stream of ["log", "warn", "error"] as const) {
    t.mock.method(console, stream, (message: string) => output.push({ stream, message }));
  }
  const logger = new Logger("TRACE");
  const colors = ["31", "38;5;208", "36", "38;5;248", "38;5;235"];
  const error = new Error("failure");
  const cases: unknown[][] = [
    ["value=%s count=%d %%", "hello", 2, { nested: [1, 2] }],
    [{ key: "value" }, ["item"], null, undefined],
    [error],
    ["literal %s"],
    [],
  ];
  for (const [index, method] of methods.entries()) {
    for (const args of cases) {
      logger[method](...args);
      assert.deepEqual(output.pop(), {
        stream: method === "error" || method === "warn" ? method : "log",
        message: `[2026-12-12T18:30:50] \x1b[${colors[index]}m[${method.toUpperCase()}]\x1b[0m ${format(...args)}`,
      });
    }
  }
});

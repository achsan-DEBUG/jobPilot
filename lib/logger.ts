import { format } from "node:util";
import "server-only";

const levels = {
  ERROR: { priority: 0, color: "\x1b[31m" },
  WARN: { priority: 1, color: "\x1b[38;5;208m" },
  INFO: { priority: 2, color: "\x1b[36m" },
  DEBUG: { priority: 3, color: "\x1b[38;5;248m" },
  TRACE: { priority: 4, color: "\x1b[38;5;235m" },
} as const;

export type LogLevel = keyof typeof levels;

function isLogLevel(value: string): value is LogLevel {
  return Object.hasOwn(levels, value);
}

export class Logger {
  private readonly level: LogLevel;

  constructor(level: string = process.env.LOG_LEVEL ?? "INFO") {
    const normalized = level.trim().toUpperCase();
    if (!isLogLevel(normalized)) {
      throw new Error(`Invalid LOG_LEVEL "${level}". Expected ERROR, WARN, INFO, DEBUG or TRACE.`);
    }
    this.level = normalized;
  }

  error(...args: unknown[]): void {
    this.log("ERROR", args);
  }

  warn(...args: unknown[]): void {
    this.log("WARN", args);
  }

  info(...args: unknown[]): void {
    this.log("INFO", args);
  }

  debug(...args: unknown[]): void {
    this.log("DEBUG", args);
  }

  trace(...args: unknown[]): void {
    this.log("TRACE", args);
  }

  private log(level: LogLevel, args: unknown[]): void {
    if (levels[level].priority > levels[this.level].priority) return;

    const timestamp = new Date().toISOString().slice(0, 19);
    const prefix = `[${timestamp}] ${levels[level].color}[${level}]\x1b[0m`;
    const message = `${prefix} ${format(...args)}`;
    if (level === "ERROR") console.error(message);
    else if (level === "WARN") console.warn(message);
    else console.log(message);
  }
}

export const logger = new Logger();

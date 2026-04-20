/**
 * 轻量验证状态（对齐参考 `verify_state.py`）
 */

export type VerifySnapshot = {
  status: string;
  mode: string;
  url: string;
  domain: string;
  message: string;
  data: string;
  startedAtSec: number;
  timeoutSeconds: number;
  autoAttempts: number;
  tmpDumpEnabled: boolean;
  tmpRetentionDays: number;
};

const initial: VerifySnapshot = {
  status: "idle",
  mode: "",
  url: "",
  domain: "",
  message: "",
  data: "",
  startedAtSec: 0,
  timeoutSeconds: 120,
  autoAttempts: 0,
  tmpDumpEnabled: false,
  tmpRetentionDays: 14,
};

let state: VerifySnapshot = { ...initial };

export function startVerify(
  url: string,
  domain: string,
  message = "",
  mode = "simulate",
  tmpDumpEnabled = false,
  tmpRetentionDays = 14,
): void {
  state = {
    ...state,
    status: "verifying",
    mode,
    url,
    domain,
    message,
    startedAtSec: Date.now() / 1000,
    autoAttempts: 0,
    tmpDumpEnabled,
    tmpRetentionDays,
  };
}

export function setStatus(status: string, message = ""): void {
  state = {
    ...state,
    status,
    ...(message ? { message } : {}),
  };
}

export function incrementAutoAttempts(): number {
  state = { ...state, autoAttempts: state.autoAttempts + 1 };
  return state.autoAttempts;
}

export function markVerified(message = ""): void {
  state = {
    ...state,
    status: "verified",
    ...(message ? { message } : {}),
  };
}

export function setVerifyData(data: string): void {
  state = { ...state, data };
}

export function markTimeout(message = ""): void {
  state = {
    ...state,
    status: "timeout",
    ...(message ? { message } : {}),
  };
}

export function markError(message: string): void {
  state = { ...state, status: "error", message };
}

export function resetVerify(): void {
  state = { ...initial };
}

export function getVerifyState(): Record<string, unknown> {
  const elapsed = state.startedAtSec
    ? Math.max(0, Math.floor(Date.now() / 1000 - state.startedAtSec))
    : 0;
  return {
    status: state.status,
    mode: state.mode,
    url: state.url,
    domain: state.domain,
    message: state.message,
    data: state.data,
    started_at: state.startedAtSec,
    elapsed_seconds: elapsed,
    timeout_seconds: state.timeoutSeconds,
    auto_attempts: state.autoAttempts,
    tmpDumpEnabled: state.tmpDumpEnabled,
    tmpRetentionDays: state.tmpRetentionDays,
  };
}

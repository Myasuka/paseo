import { z } from "zod";
import type { WorkingDiffCheckoutIdentity } from "@/git/working-diff-comparison/state";

export interface WorkingDiffBaseState {
  overrides: Record<string, string>;
}

export const WorkingDiffBasePersistedStateSchema = z.strictObject({
  overrides: z.record(z.string(), z.string()),
});

function normalizeCwd(cwd: string): string {
  const trimmed = cwd.trim();
  return trimmed === "/" ? trimmed : trimmed.replace(/\/+$/, "");
}

/**
 * Builds the storage key scoping a local diff base-branch override to a checkout.
 */
export function workingDiffBaseKey(input: WorkingDiffCheckoutIdentity): string {
  const workspaceId = input.workspaceId?.trim();
  const checkout = workspaceId
    ? `workspace=${encodeURIComponent(workspaceId)}`
    : `cwd=${encodeURIComponent(normalizeCwd(input.cwd))}`;
  return `working-diff-base:server=${encodeURIComponent(input.serverId.trim())}:${checkout}`;
}

export function resolveWorkingDiffBaseFromState(
  state: WorkingDiffBaseState,
  input: WorkingDiffCheckoutIdentity,
): string | null {
  return state.overrides[workingDiffBaseKey(input)] ?? null;
}

export function selectWorkingDiffBaseInState(
  state: WorkingDiffBaseState,
  input: WorkingDiffCheckoutIdentity & {
    baseRef: string;
    defaultBaseRef?: string | null;
  },
): WorkingDiffBaseState {
  const key = workingDiffBaseKey(input);
  const trimmed = input.baseRef.trim();
  const defaultTrimmed = input.defaultBaseRef?.trim() ?? "";

  if (!trimmed || (defaultTrimmed && trimmed === defaultTrimmed)) {
    if (!(key in state.overrides)) {
      return state;
    }
    const nextOverrides = { ...state.overrides };
    delete nextOverrides[key];
    return { overrides: nextOverrides };
  }

  if (state.overrides[key] === trimmed) {
    return state;
  }

  return {
    overrides: {
      ...state.overrides,
      [key]: trimmed,
    },
  };
}

export function clearWorkingDiffBaseInState(
  state: WorkingDiffBaseState,
  input: WorkingDiffCheckoutIdentity,
): WorkingDiffBaseState {
  const key = workingDiffBaseKey(input);
  if (!(key in state.overrides)) {
    return state;
  }
  const nextOverrides = { ...state.overrides };
  delete nextOverrides[key];
  return { overrides: nextOverrides };
}

/**
 * Resolves the effective comparison base ref for Working Diff queries.
 * Managed Paseo worktrees always honor their server-persisted base ref.
 */
export function resolveEffectiveWorkingDiffBaseRef(input: {
  isManagedWorktree: boolean;
  defaultBaseRef?: string | null;
  localBaseOverride?: string | null;
}): string | undefined {
  if (input.isManagedWorktree) {
    return input.defaultBaseRef?.trim() || undefined;
  }
  return input.localBaseOverride?.trim() || input.defaultBaseRef?.trim() || undefined;
}

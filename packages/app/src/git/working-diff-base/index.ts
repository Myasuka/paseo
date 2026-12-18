import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createValidatedPersistStorage } from "@/storage/validated-persist-storage";
import type { WorkingDiffCheckoutIdentity } from "@/git/working-diff-comparison/state";
import {
  clearWorkingDiffBaseInState,
  resolveEffectiveWorkingDiffBaseRef,
  resolveWorkingDiffBaseFromState,
  selectWorkingDiffBaseInState,
  WorkingDiffBasePersistedStateSchema,
  type WorkingDiffBaseState,
} from "./state";

export { resolveEffectiveWorkingDiffBaseRef };

interface WorkingDiffBaseStore extends WorkingDiffBaseState {
  select: (
    input: WorkingDiffCheckoutIdentity & {
      baseRef: string;
      defaultBaseRef?: string | null;
    },
  ) => void;
  clear: (input: WorkingDiffCheckoutIdentity) => void;
}

const useWorkingDiffBaseStore = create<WorkingDiffBaseStore>()(
  persist(
    (set) => ({
      overrides: {},
      select: (input) => set((state) => selectWorkingDiffBaseInState(state, input)),
      clear: (input) => set((state) => clearWorkingDiffBaseInState(state, input)),
    }),
    {
      name: "working-diff-base-overrides",
      version: 1,
      storage: createValidatedPersistStorage(AsyncStorage, WorkingDiffBasePersistedStateSchema),
      partialize: (state) => ({
        overrides: state.overrides,
      }),
    },
  ),
);

export function useWorkingDiffBase(input: WorkingDiffCheckoutIdentity): {
  baseOverride: string | null;
  selectBaseRef: (baseRef: string, defaultBaseRef?: string | null) => void;
  clearBaseRef: () => void;
} {
  const { serverId, workspaceId, cwd } = input;
  const baseOverride = useWorkingDiffBaseStore((state) =>
    resolveWorkingDiffBaseFromState(state, { serverId, workspaceId, cwd }),
  );
  const select = useWorkingDiffBaseStore((state) => state.select);
  const clear = useWorkingDiffBaseStore((state) => state.clear);

  const selectBaseRef = useCallback(
    (baseRef: string, defaultBaseRef?: string | null) =>
      select({ serverId, workspaceId, cwd, baseRef, defaultBaseRef }),
    [cwd, select, serverId, workspaceId],
  );
  const clearBaseRef = useCallback(
    () => clear({ serverId, workspaceId, cwd }),
    [clear, cwd, serverId, workspaceId],
  );

  return { baseOverride, selectBaseRef, clearBaseRef };
}

export function selectWorkingDiffBase(
  input: WorkingDiffCheckoutIdentity & {
    baseRef: string;
    defaultBaseRef?: string | null;
  },
): void {
  useWorkingDiffBaseStore.getState().select(input);
}

export function clearWorkingDiffBase(input: WorkingDiffCheckoutIdentity): void {
  useWorkingDiffBaseStore.getState().clear(input);
}

export function resolveWorkingDiffBase(input: WorkingDiffCheckoutIdentity): string | null {
  return resolveWorkingDiffBaseFromState(useWorkingDiffBaseStore.getState(), input);
}

export function resetWorkingDiffBases(): void {
  useWorkingDiffBaseStore.setState({ overrides: {} });
}

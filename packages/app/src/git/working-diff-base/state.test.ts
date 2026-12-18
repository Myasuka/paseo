import { describe, expect, it } from "vitest";
import {
  clearWorkingDiffBaseInState,
  resolveEffectiveWorkingDiffBaseRef,
  resolveWorkingDiffBaseFromState,
  selectWorkingDiffBaseInState,
  WorkingDiffBasePersistedStateSchema,
  type WorkingDiffBaseState,
  workingDiffBaseKey,
} from "./state";

const checkout = { serverId: "server-1", workspaceId: "workspace-1", cwd: "/repo" };

function emptyState(): WorkingDiffBaseState {
  return { overrides: {} };
}

describe("working diff base override state", () => {
  it("scopes override keys by server, workspaceId, and normalized cwd fallback", () => {
    expect(workingDiffBaseKey(checkout)).toBe(
      "working-diff-base:server=server-1:workspace=workspace-1",
    );
    expect(workingDiffBaseKey({ ...checkout, workspaceId: "workspace-2" })).not.toBe(
      workingDiffBaseKey(checkout),
    );
    expect(workingDiffBaseKey({ ...checkout, serverId: "server-2" })).not.toBe(
      workingDiffBaseKey(checkout),
    );
    expect(workingDiffBaseKey({ ...checkout, workspaceId: null, cwd: "/repo///" })).toBe(
      "working-diff-base:server=server-1:cwd=%2Frepo",
    );
    expect(workingDiffBaseKey({ ...checkout, workspaceId: "   ", cwd: "/" })).toBe(
      "working-diff-base:server=server-1:cwd=%2F",
    );
  });

  it("stores exact local and remote refs and clears on default or whitespace", () => {
    const withLocal = selectWorkingDiffBaseInState(emptyState(), {
      ...checkout,
      baseRef: "refs/heads/release",
      defaultBaseRef: "refs/remotes/origin/main",
    });
    expect(resolveWorkingDiffBaseFromState(withLocal, checkout)).toBe("refs/heads/release");
    expect(
      resolveWorkingDiffBaseFromState(withLocal, { ...checkout, workspaceId: "other" }),
    ).toBeNull();

    // Preserves reference equality on no-op selection
    expect(
      selectWorkingDiffBaseInState(withLocal, {
        ...checkout,
        baseRef: "  refs/heads/release  ",
        defaultBaseRef: "refs/remotes/origin/main",
      }),
    ).toBe(withLocal);

    const withRemote = selectWorkingDiffBaseInState(withLocal, {
      ...checkout,
      baseRef: "refs/remotes/upstream/release",
      defaultBaseRef: "refs/remotes/origin/main",
    });
    expect(resolveWorkingDiffBaseFromState(withRemote, checkout)).toBe(
      "refs/remotes/upstream/release",
    );

    const clearedByDefault = selectWorkingDiffBaseInState(withRemote, {
      ...checkout,
      baseRef: "refs/remotes/origin/main",
      defaultBaseRef: "refs/remotes/origin/main",
    });
    expect(resolveWorkingDiffBaseFromState(clearedByDefault, checkout)).toBeNull();
    expect(
      selectWorkingDiffBaseInState(clearedByDefault, {
        ...checkout,
        baseRef: "refs/remotes/origin/main",
        defaultBaseRef: "refs/remotes/origin/main",
      }),
    ).toBe(clearedByDefault);

    const clearedByBlank = selectWorkingDiffBaseInState(withRemote, {
      ...checkout,
      baseRef: "   ",
      defaultBaseRef: "refs/remotes/origin/main",
    });
    expect(resolveWorkingDiffBaseFromState(clearedByBlank, checkout)).toBeNull();
  });

  it("clears only the targeted checkout override", () => {
    const otherCheckout = { ...checkout, workspaceId: "workspace-2" };
    let state = selectWorkingDiffBaseInState(emptyState(), {
      ...checkout,
      baseRef: "refs/heads/release",
    });
    state = selectWorkingDiffBaseInState(state, {
      ...otherCheckout,
      baseRef: "refs/remotes/upstream/dev",
    });

    const afterClear = clearWorkingDiffBaseInState(state, checkout);
    expect(resolveWorkingDiffBaseFromState(afterClear, checkout)).toBeNull();
    expect(resolveWorkingDiffBaseFromState(afterClear, otherCheckout)).toBe(
      "refs/remotes/upstream/dev",
    );
    expect(clearWorkingDiffBaseInState(afterClear, checkout)).toBe(afterClear);
  });

  it("resolves effective baseRef cleanly for managed worktrees vs local checkouts", () => {
    expect(
      resolveEffectiveWorkingDiffBaseRef({
        isManagedWorktree: true,
        defaultBaseRef: "refs/remotes/origin/main",
        localBaseOverride: "refs/heads/release",
      }),
    ).toBe("refs/remotes/origin/main");

    expect(
      resolveEffectiveWorkingDiffBaseRef({
        isManagedWorktree: false,
        defaultBaseRef: "refs/remotes/origin/main",
        localBaseOverride: "refs/heads/release",
      }),
    ).toBe("refs/heads/release");

    expect(
      resolveEffectiveWorkingDiffBaseRef({
        isManagedWorktree: false,
        defaultBaseRef: "refs/remotes/origin/main",
        localBaseOverride: null,
      }),
    ).toBe("refs/remotes/origin/main");

    expect(
      resolveEffectiveWorkingDiffBaseRef({
        isManagedWorktree: false,
        defaultBaseRef: null,
        localBaseOverride: "refs/heads/main",
      }),
    ).toBe("refs/heads/main");

    expect(
      resolveEffectiveWorkingDiffBaseRef({
        isManagedWorktree: false,
        defaultBaseRef: "  ",
        localBaseOverride: "  ",
      }),
    ).toBeUndefined();
  });

  it("validates persisted state envelopes strictly", () => {
    expect(
      WorkingDiffBasePersistedStateSchema.safeParse({
        overrides: { "working-diff-base:server=s:workspace=w": "refs/heads/main" },
      }).success,
    ).toBe(true);
    expect(
      WorkingDiffBasePersistedStateSchema.safeParse({
        overrides: {},
        extraField: true,
      }).success,
    ).toBe(false);
    expect(
      WorkingDiffBasePersistedStateSchema.safeParse({
        overrides: { k: 123 },
      }).success,
    ).toBe(false);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { App } from "../src/App";
import { cleanupRender, flushReact, getByAriaLabel, renderComponent } from "./render-helper";
import {
  createDashboardFixtures,
  installDashboardApi,
  installInspectableEventSource,
  installSilentEventSource
} from "./dashboard-test-support";

afterEach(async () => {
  await cleanupRender();
  vi.restoreAllMocks();
});

describe("dashboard failure states", () => {
  it("renders a connection error with endpoint context when an API request fails", async () => {
    installApiFailure("/api/runs", 503);

    const { document, window } = await renderComponent(<App />, { withStyles: true });
    await flushReact();

    const loadError = document.querySelector<HTMLElement>(".load-error");
    const loadErrorIcon = document.querySelector<HTMLElement>(".load-error__icon");
    const loadErrorMessage = document.querySelector<HTMLElement>(".load-error__message");
    const workbench = document.querySelector<HTMLElement>(".workbench");

    expect(loadError?.textContent).toBe(
      "Dashboard connection issue: /api/runs request failed: 503"
    );
    expect(workbench?.classList.contains("workbench--has-load-error")).toBe(true);
    expect(window.getComputedStyle(loadError!).alignItems).toBe("center");
    expect(window.getComputedStyle(loadError!).textAlign).toBe("center");
    expect(window.getComputedStyle(loadErrorIcon!).width).toBe("26px");
    expect(window.getComputedStyle(loadErrorIcon!).height).toBe("26px");
    expect(window.getComputedStyle(loadErrorMessage!).alignSelf).toBe("center");
    expect(getByAriaLabel(document, "Effective seatbelt config").textContent).toContain("F:/tmp/project");
    expect(getByAriaLabel(document, "Runs").textContent).toContain("No run selected");
    expect(getByAriaLabel(document, "MCP event timeline").textContent).toContain("No events match this filter.");
  });

  it("renders a stream failure state and closes the EventSource connection", async () => {
    const eventSources = installSuccessfulApiWithInspectableStream();

    const { document, window } = await renderComponent(<App />);
    await flushReact();

    expect(eventSources).toHaveLength(1);
    await act(async () => {
      eventSources[0]?.onerror?.();
      await Promise.resolve();
    });

    expect(eventSources[0]?.close).toHaveBeenCalledTimes(1);
    expect(document.querySelector(".load-error")?.textContent).toBe(
      "Dashboard connection issue: Live event stream disconnected for run-1. Reconnecting..."
    );
    expect(getByAriaLabel(document, "MCP event timeline").textContent).toContain("tools/list");
    expect(window.document.body.textContent).toContain("run-1");
  });
});

function installApiFailure(failingUrl: string, status: number): void {
  installDashboardApi(createDashboardFixtures(), { failures: { [failingUrl]: status } });
  installSilentEventSource();
}

function installSuccessfulApiWithInspectableStream() {
  installDashboardApi();
  return installInspectableEventSource();
}

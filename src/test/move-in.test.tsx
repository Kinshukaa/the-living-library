import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));

import { MoveIn, AUTHORS } from "@/components/library/MoveIn";

afterEach(cleanup);

function renderMoveIn(onDone = vi.fn()) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MoveIn userId="reader-1" genres={["Fiction", "Fantasy", "Romance"]} open onDone={onDone} />
    </QueryClientProvider>,
  );
  return onDone;
}

describe("moving-in author choices", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.from.mockImplementation((table: string) => table === "items"
      ? { insert: mocks.insert }
      : { update: mocks.update });
    mocks.insert.mockResolvedValue({ error: null });
    mocks.update.mockReturnValue({ eq: mocks.eq });
    mocks.eq.mockResolvedValue({ error: null });
  });

  it("shows the complete 34-author list as names only", () => {
    renderMoveIn();
    const names = AUTHORS.map((author) => author.name);

    expect(names).toHaveLength(34);
    expect(new Set(names).size).toBe(34);
    expect(names).toContain("Agatha Christie");
    expect(names).toContain("Ruskin Bond");
    expect(screen.getByRole("button", { name: "Agatha Christie" })).toBeInTheDocument();
    expect(screen.queryByText("Murder on the Orient Express")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start with empty shelves" })).toBeInTheDocument();
    expect(screen.getByText(/choosing authors adds one well-known book by each to your shelves/i)).toBeInTheDocument();
  });

  it("lets readers select more than three authors and shelves one classic per choice", async () => {
    renderMoveIn();
    const chosen = ["Agatha Christie", "Dan Brown", "John Grisham", "Stephen King"];
    for (const name of chosen) fireEvent.click(screen.getByRole("button", { name }));

    for (const name of chosen) {
      expect(screen.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
    }
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Finish moving in" }));

    await waitFor(() => expect(mocks.insert).toHaveBeenCalled());
    const payload = mocks.insert.mock.calls[0]?.[0] as { author: string; placement: string }[] | undefined;
    expect(payload).toHaveLength(4);
    expect(payload?.map((row) => row.author)).toEqual(chosen);
    expect(payload?.every((row) => row.placement === "shelf")).toBe(true);
  });

  it("finishes with no starter books when the reader chooses an empty library", async () => {
    const onDone = renderMoveIn();
    fireEvent.click(screen.getByRole("button", { name: "Start with empty shelves" }));

    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.update).toHaveBeenCalledWith({ onboarded: true });
  });
});
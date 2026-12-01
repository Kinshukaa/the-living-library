import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  update: vi.fn(),
  upsert: vi.fn(),
  eq: vi.fn(),
  select: vi.fn(),
  notesEq: vi.fn(),
  order: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));

import { ManageShelves } from "@/components/library/ManageShelves";
import { ReadingDesk } from "@/components/library/ReadingDesk";
import type { Item } from "@/lib/library";

afterEach(cleanup);

function provider(children: React.ReactNode, queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.from.mockImplementation((table: string) => {
    if (table === "notes") return { select: mocks.select };
    if (table === "items") return { update: mocks.update };
    return { update: mocks.update, upsert: mocks.upsert };
  });
  mocks.update.mockReturnValue({ eq: mocks.eq });
  mocks.eq.mockResolvedValue({ error: null });
  mocks.upsert.mockResolvedValue({ error: null });
  mocks.select.mockReturnValue({ eq: mocks.notesEq });
  mocks.notesEq.mockReturnValue({ order: mocks.order });
  mocks.order.mockResolvedValue({ data: [], error: null });
});

describe("shelf and dog-ear controls", () => {
  it("creates a personal shelf", async () => {
    render(provider(<ManageShelves userId="reader-1" genres={["Fiction", "Fantasy"]} items={[]} />));
    fireEvent.click(screen.getByRole("button", { name: "Add / remove shelves" }));
    fireEvent.change(screen.getByLabelText("New genre"), { target: { value: "Poetry" } });
    fireEvent.click(screen.getByRole("button", { name: "Add genre" }));

    await waitFor(() => expect(mocks.upsert).toHaveBeenCalledWith({ id: "reader-1", genres: ["Fiction", "Fantasy", "Poetry"] }));
  });

  it("removes a shelf when it has no books", async () => {
    render(provider(<ManageShelves userId="reader-1" genres={["Fiction", "Fantasy"]} items={[]} />));
    fireEvent.click(screen.getByRole("button", { name: "Add / remove shelves" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Fantasy" }));

    await waitFor(() => expect(mocks.upsert).toHaveBeenCalledWith({ id: "reader-1", genres: ["Fiction"] }));
  });

  it("saves both smoothing and restoring a book's dog-ear", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const item = {
      id: "book-1",
      title: "A Well-Loved Book",
      author: "Reader",
      description: "A saved book",
      genre: "Fiction",
      kind: "book",
      url: null,
      reading_minutes: 12,
      open_count: 4,
      last_opened_at: null,
      created_at: "2026-01-01T00:00:00Z",
      status: "reading",
      placement: "shelf",
      color: "rose",
      sort_order: 1,
      dog_ear_removed: false,
    } as unknown as Item;
    const desk = (nextItem: Item) => provider(
      <ReadingDesk item={nextItem} userId="reader-1" onClose={() => {}} genres={["Fiction"]} onComplete={() => {}} cat={null} />,
      queryClient,
    );
    const view = render(desk(item));

    fireEvent.click(screen.getByRole("button", { name: /Smooth out the dog-ear/ }));
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ dog_ear_removed: true }));

    const smoothed = { ...item, dog_ear_removed: true };
    view.rerender(desk(smoothed));
    fireEvent.click(screen.getByRole("button", { name: /Bring back the dog-ear/ }));
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ dog_ear_removed: false }));
  });
});
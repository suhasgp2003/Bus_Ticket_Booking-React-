import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import api from "../api";
import { addDaysISO, formatTravelDate, todayISO } from "../utils/dates";
import BusSeats from "./BusSeats";

vi.mock("../api", () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const TRAVEL_DATE = addDaysISO(1);

const seat = (id, number, column, isBooked = false) => ({
  id, seat_number: number, is_booked: isBooked, row: 1, column,
  seat_type: column === 1 || column === 4 ? "window" : "aisle",
});

const busResponse = (bookedIds = []) => ({
  data: {
    id: 1, bus_name: "City Express", bus_number: "CE-101",
    origin: "Bengaluru", destination: "Mysuru",
    start_time: "09:00:00", reach_time: "12:30:00", price: "250.00",
    seats: [
      seat(11, "S1", 1, bookedIds.includes(11)),
      seat(12, "S2", 2, bookedIds.includes(12)),
      seat(13, "S3", 3, true),
    ],
  },
});

const renderSeats = (path = `/bus/1?date=${TRAVEL_DATE}`) => {
  const notify = vi.fn();
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/bus/:busId" element={<BusSeats token="tok" notify={notify} />} />
      </Routes>
    </MemoryRouter>,
  );
  return { notify, user: userEvent.setup() };
};

const seatButton = (number) => screen.getByRole("button", { name: new RegExp(`^Seat ${number},`) });
const bookButton = () => screen.getByRole("button", { name: "Book selected seats" });

describe("BusSeats", () => {
  it("loads the seat map for the date in the URL and shows that date", async () => {
    api.get.mockResolvedValue(busResponse());
    renderSeats();

    expect(await screen.findByText("City Express")).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith("/buses/1/", { params: { date: TRAVEL_DATE } });
    expect(screen.getByText(formatTravelDate(TRAVEL_DATE))).toBeInTheDocument();
    expect(screen.getByText("09:00 – 12:30")).toBeInTheDocument();
    expect(seatButton("S3")).toBeDisabled(); // already booked on that date
  });

  it("uses today when the URL has no usable date", async () => {
    api.get.mockResolvedValue(busResponse());
    renderSeats("/bus/1?date=2001-01-01");

    await screen.findByText("City Express");
    expect(api.get).toHaveBeenCalledWith("/buses/1/", { params: { date: todayISO() } });
  });

  it("does not allow booking a bus that has already left today", async () => {
    // Fake only the clock: 15 Jan 2027, 10:00, an hour after the 09:00 departure.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 0, 15, 10, 0));
    try {
      api.get.mockResolvedValue(busResponse());
      renderSeats("/bus/1?date=2027-01-15");

      expect(await screen.findByText("This bus has already left today.")).toBeInTheDocument();
      expect(seatButton("S1")).toBeDisabled();
      expect(bookButton()).toBeDisabled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("books the selected seats and marks them as booked", async () => {
    api.get.mockResolvedValue(busResponse());
    api.post.mockResolvedValue({ data: [] });
    const { notify, user } = renderSeats();
    await screen.findByText("City Express");

    await user.click(seatButton("S1"));
    expect(seatButton("S1")).toHaveAttribute("aria-pressed", "true");
    const summary = screen.getByRole("complementary", { name: "Booking summary" });
    expect(within(summary).getAllByText("₹250.00").length).toBeGreaterThan(0);

    await user.click(bookButton());

    expect(api.post).toHaveBeenCalledWith("/booking/", { seats: [11], travel_date: TRAVEL_DATE });
    expect(notify).toHaveBeenCalledWith("Booking confirmed. A confirmation email has been sent.");
    expect(seatButton("S1")).toHaveAccessibleName(/booked$/);
    expect(seatButton("S1")).toBeDisabled();
  });

  it("refreshes the seat map when a seat was taken by someone else", async () => {
    api.get
      .mockResolvedValueOnce(busResponse())       // first load: S1 and S2 free
      .mockResolvedValueOnce(busResponse([11]));  // refresh: S1 now taken
    api.post.mockRejectedValue({
      response: { status: 400, data: { error: "Some seats are already booked.", seats: ["S1"] } },
    });
    const { notify, user } = renderSeats();
    await screen.findByText("City Express");

    await user.click(seatButton("S1"));
    await user.click(seatButton("S2"));
    await user.click(bookButton());

    expect(notify).toHaveBeenCalledWith("Some seats are already booked.", "error");
    expect(api.get).toHaveBeenCalledTimes(2);
    await vi.waitFor(() => expect(seatButton("S1")).toBeDisabled());
    // The seat that is still free stays selected.
    expect(seatButton("S2")).toHaveAttribute("aria-pressed", "true");
  });

  it("stays quiet on 401 because the app has already signed the user out", async () => {
    api.get.mockResolvedValue(busResponse());
    api.post.mockRejectedValue({ response: { status: 401 } });
    const { notify, user } = renderSeats();
    await screen.findByText("City Express");

    await user.click(seatButton("S1"));
    await user.click(bookButton());

    expect(notify).not.toHaveBeenCalled();
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it("shows an error and can retry loading", async () => {
    api.get
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockResolvedValueOnce(busResponse());
    const { user } = renderSeats();

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load seats");
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("City Express")).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(2);
  });
});

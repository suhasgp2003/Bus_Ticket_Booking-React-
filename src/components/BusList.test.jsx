import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import api from "../api";
import { addDaysISO, todayISO } from "../utils/dates";
import BusList from "./BusList";

vi.mock("../api", () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const bus = (overrides = {}) => ({
  id: 1, bus_name: "City Express", bus_number: "CE-101",
  origin: "Bengaluru", destination: "Mysuru",
  start_time: "23:59:00", reach_time: "23:59:00", price: "250.00",
  available_seats: 7,
  ...overrides,
});

// Shows where "View seats" navigated to, including the ?date= part.
const SeatPage = () => {
  const location = useLocation();
  return <p>Seat page {location.pathname}{location.search}</p>;
};

const renderBusList = (path = "/buses") => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/buses" element={<BusList />} />
        <Route path="/bus/:busId" element={<SeatPage />} />
      </Routes>
    </MemoryRouter>,
  );
  return userEvent.setup();
};

describe("BusList", () => {
  it("loads today's buses and shows the free-seat count from the server", async () => {
    api.get.mockResolvedValue({ data: [bus()] });
    renderBusList();

    expect(await screen.findByText("7 seats available")).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith("/buses/", { params: { date: todayISO() } });
  });

  it("uses the date from the URL and passes it on to the seat map", async () => {
    const date = addDaysISO(5);
    api.get.mockResolvedValue({ data: [bus()] });
    const user = renderBusList(`/buses?date=${date}`);

    await screen.findByText("City Express");
    expect(api.get).toHaveBeenCalledWith("/buses/", { params: { date } });
    expect(screen.getByLabelText("Travel date")).toHaveValue(date);

    await user.click(screen.getByRole("button", { name: /View seats for City Express/ }));
    expect(screen.getByText(`Seat page /bus/1?date=${date}`)).toBeInTheDocument();
  });

  it("reloads availability when a new date is searched", async () => {
    const newDate = addDaysISO(2);
    api.get
      .mockResolvedValueOnce({ data: [bus({ available_seats: 7 })] })
      .mockResolvedValueOnce({ data: [bus({ available_seats: 2 })] });
    const user = renderBusList();
    await screen.findByText("7 seats available");

    const dateInput = screen.getByLabelText("Travel date");
    await user.clear(dateInput);
    await user.type(dateInput, newDate);
    await user.click(screen.getByRole("button", { name: "Search buses" }));

    expect(await screen.findByText("2 seats available")).toBeInTheDocument();
    expect(api.get).toHaveBeenLastCalledWith("/buses/", { params: { date: newDate } });
  });

  it("marks a bus that has already left today as departed", async () => {
    api.get.mockResolvedValue({ data: [bus({ start_time: "00:00:00" })] });
    renderBusList();

    expect(await screen.findByText("Departed today")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /View seats for City Express/ })).toBeDisabled();
  });
});

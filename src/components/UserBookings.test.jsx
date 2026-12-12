import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import api from "../api";
import { addDaysISO, formatTravelDate } from "../utils/dates";
import UserBookings from "./UserBookings";

vi.mock("../api", () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const booking = {
  id: 5,
  bus: { bus_name: "City Express", bus_number: "CE-101", origin: "Bengaluru", destination: "Mysuru", start_time: "09:00:00" },
  seat: { id: 11, seat_number: "S1" },
  travel_date: addDaysISO(3),
  booking_time: "2026-11-01T10:00:00Z",
  price: "250.00",
};

const pastBooking = {
  ...booking,
  id: 4,
  seat: { id: 12, seat_number: "S2" },
  travel_date: addDaysISO(-7),
};

const renderBookings = () => {
  const notify = vi.fn();
  render(
    <MemoryRouter>
      <UserBookings token="tok" userId="3" notify={notify} />
    </MemoryRouter>,
  );
  return { notify, user: userEvent.setup() };
};

const cancelButton = () => screen.getByRole("button", { name: "Cancel seat S1 on City Express" });

describe("UserBookings", () => {
  it("loads the signed-in user's bookings", async () => {
    api.get.mockResolvedValue({ data: [booking] });
    renderBookings();

    expect(await screen.findByRole("article", { name: /City Express, seat S1/ })).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith("/user/3/bookings/");
    expect(screen.getByText(formatTravelDate(booking.travel_date))).toBeInTheDocument();
    expect(screen.getByText("Departs 09:00")).toBeInTheDocument();
  });

  it("separates past journeys, which cannot be cancelled", async () => {
    api.get.mockResolvedValue({ data: [booking, pastBooking] });
    renderBookings();

    const upcoming = await screen.findByRole("region", { name: "Upcoming journeys" });
    const past = screen.getByRole("region", { name: "Past journeys" });
    expect(within(upcoming).getByRole("article", { name: /seat S1/ })).toBeInTheDocument();
    expect(within(past).getByRole("article", { name: /seat S2/ })).toBeInTheDocument();
    expect(within(past).getByText("Journey completed")).toBeInTheDocument();
    expect(within(past).queryByRole("button", { name: /Cancel seat/ })).not.toBeInTheDocument();
  });

  it("closes the confirmation dialog with Escape without cancelling", async () => {
    api.get.mockResolvedValue({ data: [booking] });
    const { user } = renderBookings();
    await screen.findByRole("article");

    await user.click(cancelButton());
    expect(screen.getByRole("dialog", { name: "Cancel this seat?" })).toBeInTheDocument();
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.delete).not.toHaveBeenCalled();
  });

  it("cancels a booking after confirmation", async () => {
    api.get.mockResolvedValue({ data: [booking] });
    api.delete.mockResolvedValue({ data: {} });
    const { notify, user } = renderBookings();
    await screen.findByRole("article");

    await user.click(cancelButton());
    await user.click(screen.getByRole("button", { name: "Cancel booking" }));

    // By booking ID, not seat ID: the same seat can be booked on other dates.
    expect(api.delete).toHaveBeenCalledWith("/booking/cancel/", { data: { bookings: [5] } });
    expect(notify).toHaveBeenCalledWith("Booking cancelled. A cancellation email has been sent.");
    expect(await screen.findByText(/You have no bookings yet/)).toBeInTheDocument();
  });

  it("keeps the booking and explains when cancelling fails", async () => {
    api.get.mockResolvedValue({ data: [booking] });
    api.delete.mockRejectedValue({
      response: { status: 404, data: { error: "One or more bookings were not found." } },
    });
    const { notify, user } = renderBookings();
    await screen.findByRole("article");

    await user.click(cancelButton());
    await user.click(screen.getByRole("button", { name: "Cancel booking" }));

    expect(notify).toHaveBeenCalledWith("One or more bookings were not found.", "error");
    expect(screen.getByRole("article", { name: /City Express, seat S1/ })).toBeInTheDocument();
  });

  it("stays quiet on 401 because the app has already signed the user out", async () => {
    api.get.mockResolvedValue({ data: [booking] });
    api.delete.mockRejectedValue({ response: { status: 401 } });
    const { notify, user } = renderBookings();
    await screen.findByRole("article");

    await user.click(cancelButton());
    await user.click(screen.getByRole("button", { name: "Cancel booking" }));

    expect(notify).not.toHaveBeenCalled();
  });
});

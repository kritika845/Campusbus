#include "../include/BusModels.h"
#include <iostream>

Seat::Seat(const std::string& side, int rowNumber, int seatNumber)
    : side(side),
      rowNumber(rowNumber),
      seatNumber(seatNumber),
      status(SeatStatus::Available),
      assignedPassenger("") {}

std::string Seat::getLabel() const {
    return (side == "Left" ? "L-" : "R-") + std::to_string(rowNumber) + "-" + std::to_string(seatNumber);
}

bool Seat::reserve(const std::string& passengerName) {
    if (status != SeatStatus::Available) return false;
    status = SeatStatus::Occupied;
    assignedPassenger = passengerName;
    return true;
}

void Seat::release() {
    if (status == SeatStatus::Occupied) {
        status = SeatStatus::Available;
        assignedPassenger = "";
    }
}

void Seat::markDamaged() {
    status = SeatStatus::Damaged;
    assignedPassenger = "";
}

Stop::Stop(int id, const std::string& name, int seq, const std::string& time)
    : id(id), name(name), sequenceOrder(seq), arrivalTime(time) {}

Bus::Bus(const std::string& busNumber,
         const std::string& driverName,
         const std::string& driverPhone,
         int rowsCount,
         int leftPerRow,
         int rightPerRow)
    : busNumber(busNumber),
      driverName(driverName),
      driverPhone(driverPhone),
      rowsCount(rowsCount) {
    for (int r = 1; r <= rowsCount; ++r) {
        for (int s = 1; s <= leftPerRow; ++s) {
            seats.emplace_back("Left", r, s);
        }
        for (int s = 1; s <= rightPerRow; ++s) {
            seats.emplace_back("Right", r, s);
        }
    }
}

int Bus::getTotalSeats() const { return static_cast<int>(seats.size()); }

int Bus::getOccupiedSeats() const {
    int count = 0;
    for (const auto& s : seats) if (s.getStatus() == SeatStatus::Occupied) ++count;
    return count;
}

int Bus::getAvailableSeats() const {
    int count = 0;
    for (const auto& s : seats) if (s.getStatus() == SeatStatus::Available) ++count;
    return count;
}

int Bus::getDamagedSeats() const {
    int count = 0;
    for (const auto& s : seats) if (s.getStatus() == SeatStatus::Damaged) ++count;
    return count;
}

Seat* Bus::findSeat(const std::string& side, int row, int seatNum) {
    for (auto& s : seats) {
        if (s.getSide() == side && s.getRowNumber() == row && s.getSeatNumber() == seatNum) {
            return &s;
        }
    }
    return nullptr;
}

void Bus::printSeatMap() const {
    std::cout << "\nBus " << busNumber << " | Driver: " << driverName << " (" << driverPhone << ")\n";
    std::cout << "Capacity: " << getTotalSeats() << " | Occupied: " << getOccupiedSeats()
              << " | Available: " << getAvailableSeats() << " | Damaged: " << getDamagedSeats() << "\n";
    for (const auto& s : seats) {
        std::string st = (s.getStatus() == SeatStatus::Available) ? "Available"
                       : (s.getStatus() == SeatStatus::Occupied) ? ("Occupied: " + s.getPassenger())
                       : "Damaged";
        std::cout << "  " << s.getLabel() << " (" << s.getSide()
                  << " Row " << s.getRowNumber() << " Seat " << s.getSeatNumber()
                  << ") -> " << st << "\n";
    }
}

Route::Route(const std::string& code, const std::string& name, const Bus& bus)
    : routeCode(code), routeName(name), bus(bus), extraRegistrations(0) {}

void Route::addStop(const Stop& stop) {
    stops.push_back(stop);
}

bool Route::hasStop(const std::string& stopName, Stop& matchedStop) const {
    for (const auto& st : stops) {
        if (st.name == stopName) {
            matchedStop = st;
            return true;
        }
    }
    return false;
}

void Route::addExtraRegistration() {
    ++extraRegistrations;
}

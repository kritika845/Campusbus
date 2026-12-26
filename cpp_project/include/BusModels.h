#ifndef BUS_MODELS_H
#define BUS_MODELS_H

#include <string>
#include <vector>

enum class SeatStatus {
    Available,
    Occupied,
    Damaged
};

// Represents a physical seat: Side -> Row -> Seat
class Seat {
private:
    std::string side;       // "Left" or "Right"
    int rowNumber;
    int seatNumber;
    SeatStatus status;
    std::string assignedPassenger;

public:
    Seat(const std::string& side, int rowNumber, int seatNumber);

    std::string getSide() const { return side; }
    int getRowNumber() const { return rowNumber; }
    int getSeatNumber() const { return seatNumber; }
    std::string getLabel() const;
    SeatStatus getStatus() const { return status; }
    std::string getPassenger() const { return assignedPassenger; }

    bool reserve(const std::string& passengerName);
    void release();
    void markDamaged();
};

class Stop {
public:
    int id;
    std::string name;
    int sequenceOrder;
    std::string arrivalTime;

    Stop(int id, const std::string& name, int seq, const std::string& time);
};

class Bus {
private:
    std::string busNumber;
    std::string driverName;
    std::string driverPhone;
    int rowsCount;
    std::vector<Seat> seats;

public:
    Bus(const std::string& busNumber,
        const std::string& driverName,
        const std::string& driverPhone,
        int rowsCount,
        int leftPerRow,
        int rightPerRow);

    std::string getBusNumber() const { return busNumber; }
    std::string getDriverName() const { return driverName; }
    std::string getDriverPhone() const { return driverPhone; }

    int getTotalSeats() const;
    int getOccupiedSeats() const;
    int getAvailableSeats() const;
    int getDamagedSeats() const;

    Seat* findSeat(const std::string& side, int row, int seatNum);
    void printSeatMap() const;
};

class Route {
private:
    std::string routeCode;
    std::string routeName;
    std::vector<Stop> stops;
    Bus bus;
    int extraRegistrations;

public:
    Route(const std::string& code, const std::string& name, const Bus& bus);

    void addStop(const Stop& stop);
    bool hasStop(const std::string& stopName, Stop& matchedStop) const;

    std::string getRouteCode() const { return routeCode; }
    std::string getRouteName() const { return routeName; }
    Bus& getBus() { return bus; }

    void addExtraRegistration();
    int getExtraRegistrations() const { return extraRegistrations; }

    // Rule: extra registrations > 6 => "Additional Bus Required"
    bool needsAdditionalBus() const { return extraRegistrations > 6; }
};

#endif // BUS_MODELS_H

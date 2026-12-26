#include <iostream>
#include <memory>
#include <vector>
#include "../include/Person.h"
#include "../include/Student.h"
#include "../include/Faculty.h"
#include "../include/BusModels.h"

// Demonstrates OOPM concepts naturally:
// - Classes & Objects: Route, Bus, Seat, Stop, Student, Faculty
// - Encapsulation: Private attributes with public methods
// - Inheritance: Student and Faculty inherit from Person
// - Polymorphism: vector<unique_ptr<Person>> calling virtual isExpired() & displayDetails()

int main() {
    std::string today = "2026-12-25";

    Bus northBus("MP-09-CB-101", "Rajesh Sharma", "+91 98260 11204", 2, 2, 2);
    Route northRoute("R-01", "North Corridor Express", northBus);
    northRoute.addStop(Stop(1, "Vijay Nagar Square", 1, "07:45"));
    northRoute.addStop(Stop(2, "LIG Square", 2, "07:55"));
    northRoute.addStop(Stop(3, "Palasia Junction", 3, "08:08"));

    // Demonstrate polymorphism
    std::vector<std::unique_ptr<Person>> passengers;
    passengers.push_back(std::make_unique<Student>(
        "Aarav Mehta", "0827CS231001", "COL-2301", "+91 98261 10001",
        "aarav.mehta@college.edu", "2025-07-15", "2027-06-30"
    ));
    passengers.push_back(std::make_unique<Student>(
        "Vikram Rawat", "0827CS221099", "COL-2299", "+91 98265 50001",
        "vikram.rawat@college.edu", "2023-07-10", "2026-06-30" // Expired
    ));
    passengers.push_back(std::make_unique<Faculty>(
        "Dr. Anjali Kulkarni", "EMP-CSE-042", "Associate Professor", "+91 98261 10003",
        "anjali.k@college.edu", "2025-08-01", "2027-07-31"
    ));

    std::cout << "=== CampusBus C++ OOPM Demo ===\n\n";

    // Rule 3: Validate Faculty 2-year expiry limit
    std::cout << "Faculty 2-year rule check (2025-08-01 -> 2028-09-01): "
              << (Faculty::isValidExpiryLimit("2025-08-01", "2028-09-01") ? "ALLOWED" : "BLOCKED (> 2 years)")
              << "\n\n";

    // Stop -> Route -> Bus lookup
    Stop matched(0, "", 0, "");
    if (northRoute.hasStop("LIG Square", matched)) {
        std::cout << "Stop 'LIG Square' matched -> Route " << northRoute.getRouteCode()
                  << " (" << northRoute.getRouteName() << ") | Bus " << northRoute.getBus().getBusNumber()
                  << " | Timing: " << matched.arrivalTime << "\n\n";
    }

    // Reserve physical seats & run polymorphic expiry check
    Seat* s1 = northRoute.getBus().findSeat("Right", 1, 2);
    Seat* s2 = northRoute.getBus().findSeat("Left", 2, 1);
    if (s1) s1->reserve(passengers[0]->getName());
    if (s2) s2->reserve(passengers[1]->getName());

    std::cout << "Passenger Validity Sweep (today = " << today << "):\n";
    for (const auto& p : passengers) {
        p->displayDetails();
        if (p->isExpired(today)) {
            std::cout << "  -> EXPIRED! Releasing seat for " << p->getName() << " (re-registration required).\n";
            if (p->getName() == "Vikram Rawat" && s2) s2->release();
        } else {
            std::cout << "  -> Active until " << p->getExpiryDate() << "\n";
        }
    }

    // Mark a seat damaged & print layout
    Seat* damaged = northRoute.getBus().findSeat("Left", 1, 2);
    if (damaged) damaged->markDamaged();
    northRoute.getBus().printSeatMap();

    // Rule 5: Extra registrations > 6 => Additional Bus Required
    for (int i = 0; i < 7; ++i) northRoute.addExtraRegistration();
    std::cout << "\nExtra Waitlist Count: " << northRoute.getExtraRegistrations() << "\n";
    if (northRoute.needsAdditionalBus()) {
        std::cout << "ALERT: Additional Bus Required on Route " << northRoute.getRouteCode() << "!\n";
    }

    return 0;
}

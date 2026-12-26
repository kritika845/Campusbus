#ifndef FACULTY_H
#define FACULTY_H

#include "Person.h"

// Derived class: Faculty inherits from Person
class Faculty : public Person {
private:
    std::string employeeId;
    std::string designation;
    std::string expiryDate; // Must not exceed 2 years from registrationDate

public:
    Faculty(const std::string& name,
            const std::string& employeeId,
            const std::string& designation,
            const std::string& phone,
            const std::string& email,
            const std::string& regDate,
            const std::string& expDate);

    // Static helper enforcing the 2-year maximum validity rule
    static bool isValidExpiryLimit(const std::string& regDate, const std::string& expDate);

    std::string getEmployeeId() const { return employeeId; }
    std::string getDesignation() const { return designation; }

    std::string getType() const override { return "Faculty"; }
    std::string getExpiryDate() const override { return expiryDate; }
    bool isExpired(const std::string& today) const override;
    void displayDetails() const override;
};

#endif // FACULTY_H

#include "../include/Person.h"
#include "../include/Student.h"
#include "../include/Faculty.h"
#include <iostream>
#include <sstream>
#include <iomanip>

Person::Person(const std::string& name,
               const std::string& phone,
               const std::string& email,
               const std::string& regDate)
    : name(name), phone(phone), email(email), registrationDate(regDate) {}

// Student Implementation
Student::Student(const std::string& name,
                 const std::string& enrollmentId,
                 const std::string& collegeId,
                 const std::string& phone,
                 const std::string& email,
                 const std::string& regDate,
                 const std::string& gradDate)
    : Person(name, phone, email, regDate),
      enrollmentId(enrollmentId),
      collegeId(collegeId),
      graduationDate(gradDate) {}

bool Student::isExpired(const std::string& today) const {
    return graduationDate <= today;
}

void Student::displayDetails() const {
    std::cout << "[Student] " << name << " | Enrollment: " << enrollmentId
              << " | College ID: " << collegeId << " | Phone: " << phone
              << " | Graduation/Expiry: " << graduationDate << "\n";
}

// Faculty Implementation
Faculty::Faculty(const std::string& name,
                 const std::string& employeeId,
                 const std::string& designation,
                 const std::string& phone,
                 const std::string& email,
                 const std::string& regDate,
                 const std::string& expDate)
    : Person(name, phone, email, regDate),
      employeeId(employeeId),
      designation(designation),
      expiryDate(expDate) {}

bool Faculty::isValidExpiryLimit(const std::string& regDate, const std::string& expDate) {
    if (regDate.size() != 10 || expDate.size() != 10) return false;
    if (expDate <= regDate) return false;

    int ry = std::stoi(regDate.substr(0, 4));
    std::ostringstream maxDate;
    maxDate << (ry + 2) << regDate.substr(4); // regDate + 2 years
    return expDate <= maxDate.str();
}

bool Faculty::isExpired(const std::string& today) const {
    return expiryDate <= today;
}

void Faculty::displayDetails() const {
    std::cout << "[Faculty] " << name << " | Emp ID: " << employeeId
              << " | " << designation << " | Phone: " << phone
              << " | Expiry: " << expiryDate << "\n";
}

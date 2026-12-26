#ifndef STUDENT_H
#define STUDENT_H

#include "Person.h"

// Derived class: Student inherits from Person
class Student : public Person {
private:
    std::string enrollmentId;
    std::string collegeId;
    std::string graduationDate; // Linked directly to bus pass validity

public:
    Student(const std::string& name,
            const std::string& enrollmentId,
            const std::string& collegeId,
            const std::string& phone,
            const std::string& email,
            const std::string& regDate,
            const std::string& gradDate);

    std::string getEnrollmentId() const { return enrollmentId; }
    std::string getCollegeId() const { return collegeId; }
    std::string getGraduationDate() const { return graduationDate; }

    std::string getType() const override { return "Student"; }
    std::string getExpiryDate() const override { return graduationDate; }
    bool isExpired(const std::string& today) const override;
    void displayDetails() const override;
};

#endif // STUDENT_H

#ifndef PERSON_H
#define PERSON_H

#include <string>
#include <iostream>

// Base class demonstrating Abstraction, Encapsulation, Inheritance, and Polymorphism
class Person {
protected:
    std::string name;
    std::string phone;
    std::string email;
    std::string registrationDate; // YYYY-MM-DD

public:
    Person(const std::string& name,
           const std::string& phone,
           const std::string& email,
           const std::string& regDate);

    virtual ~Person() = default;

    // Encapsulated getters
    std::string getName() const { return name; }
    std::string getPhone() const { return phone; }
    std::string getEmail() const { return email; }
    std::string getRegistrationDate() const { return registrationDate; }

    // Pure virtual methods (Polymorphism — overridden by Student and Faculty)
    virtual std::string getType() const = 0;
    virtual std::string getExpiryDate() const = 0;
    virtual bool isExpired(const std::string& today) const = 0;
    virtual void displayDetails() const = 0;
};

#endif // PERSON_H

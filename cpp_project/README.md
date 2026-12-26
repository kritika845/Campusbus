# CampusBus — C++ OOPM Companion Project (MySQL Ready)

This folder contains the **beginner-friendly, separated C++ OOPM project structure** designed for B.Tech CSE viva explanation alongside the live web portal.

## Folder Structure
```text
cpp_project/
├── include/
│   ├── Person.h        # Abstract base class (Encapsulation + Polymorphism)
│   ├── Student.h       # Derived class linked to Graduation Date
│   ├── Faculty.h       # Derived class with 2-year maximum validity check
│   └── BusModels.h     # Seat (Side->Row->Seat), Stop, Bus, Route classes
├── src/
│   ├── Persons.cpp     # Student & Faculty implementations
│   ├── BusModels.cpp   # Seat reservation, release, damage & capacity rules
│   └── main.cpp        # Complete CLI demonstration of all rules
├── database/
│   └── schema.sql      # MySQL schema + foreign keys + sample data
└── README.md
```

## Compile & Run (C++17)
```bash
g++ -std=c++17 -Icpp_project/include cpp_project/src/Persons.cpp cpp_project/src/BusModels.cpp cpp_project/src/main.cpp -o campusbus_oopm
./campusbus_oopm
```

## MySQL Setup
```bash
mysql -u root -p < cpp_project/database/schema.sql
```

## OOP Concepts Demonstrated (For Viva)
| Concept | Where It Is Used |
| --- | --- |
| **Class & Object** | `Person`, `Student`, `Faculty`, `Bus`, `Route`, `Stop`, `Seat` |
| **Encapsulation** | Private/protected data members accessed through getters and validation methods |
| **Inheritance** | `Student` and `Faculty` inherit common fields from `Person` |
| **Polymorphism** | `virtual bool isExpired()`, `virtual void displayDetails()` called via `Person*` |
| **Business Rules** | 2-year Faculty limit, Graduation expiry seat release, `extra > 6` Additional Bus alert |

-- ============================================================
-- CampusBus College Bus Management & Reservation System
-- MySQL Database Schema & Sample Data (B.Tech CSE OOPM Project)
-- ============================================================

CREATE DATABASE IF NOT EXISTS campusbus_db;
USE campusbus_db;

CREATE TABLE drivers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employee_code VARCHAR(40) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(24) NOT NULL,
  email VARCHAR(120),
  license_number VARCHAR(50) NOT NULL,
  experience_years INT DEFAULT 1,
  status ENUM('active', 'inactive') DEFAULT 'active'
);

CREATE TABLE routes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  route_code VARCHAR(20) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  start_point VARCHAR(120) NOT NULL,
  end_point VARCHAR(120) NOT NULL,
  estimated_duration VARCHAR(40) DEFAULT '45 mins',
  status ENUM('active', 'inactive') DEFAULT 'active'
);

CREATE TABLE buses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  bus_number VARCHAR(40) UNIQUE NOT NULL,
  vehicle_id VARCHAR(40) UNIQUE NOT NULL,
  capacity INT NOT NULL DEFAULT 16,
  photo_url VARCHAR(255),
  route_id INT NULL,
  driver_id INT NULL,
  FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE SET NULL,
  FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE SET NULL
);

CREATE TABLE stops (
  id INT AUTO_INCREMENT PRIMARY KEY,
  route_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  landmark VARCHAR(160),
  sequence_order INT NOT NULL,
  arrival_time VARCHAR(20) NOT NULL,
  FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE
);

CREATE TABLE seats (
  id INT AUTO_INCREMENT PRIMARY KEY,
  bus_id INT NOT NULL,
  side ENUM('Left', 'Right') NOT NULL,
  row_number INT NOT NULL,
  seat_number INT NOT NULL,
  label VARCHAR(16) NOT NULL,
  status ENUM('available', 'occupied', 'damaged') DEFAULT 'available',
  UNIQUE KEY uniq_bus_seat (bus_id, side, row_number, seat_number),
  FOREIGN KEY (bus_id) REFERENCES buses(id) ON DELETE CASCADE
);

CREATE TABLE registrations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  passenger_type ENUM('student', 'faculty') NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  identifier VARCHAR(60) NOT NULL,
  college_id VARCHAR(60),
  phone VARCHAR(24) NOT NULL,
  email VARCHAR(120) NOT NULL,
  stop_id INT,
  route_id INT,
  bus_id INT,
  seat_id INT,
  registration_date DATE NOT NULL,
  graduation_date DATE NULL,
  expiry_date DATE NOT NULL,
  status ENUM('active', 'extra_waitlist', 'expired', 'cancelled') DEFAULT 'active',
  FOREIGN KEY (stop_id) REFERENCES stops(id) ON DELETE SET NULL,
  FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE SET NULL,
  FOREIGN KEY (bus_id) REFERENCES buses(id) ON DELETE SET NULL,
  FOREIGN KEY (seat_id) REFERENCES seats(id) ON DELETE SET NULL
);

CREATE TABLE group_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  route_id INT NOT NULL,
  sender_name VARCHAR(120) NOT NULL,
  sender_role ENUM('student', 'faculty', 'driver', 'admin') NOT NULL,
  category VARCHAR(40) NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE
);

CREATE TABLE notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  target_role ENUM('admin', 'driver', 'passenger') NOT NULL,
  driver_id INT NULL,
  route_id INT NULL,
  type VARCHAR(50) NOT NULL,
  title VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE support_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  registration_id INT NULL,
  passenger_name VARCHAR(120) NOT NULL,
  bus_id INT NULL,
  seat_id INT NULL,
  category VARCHAR(50) NOT NULL,
  subject VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  status ENUM('open', 'in_progress', 'resolved') DEFAULT 'open',
  admin_response TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Sample Seed Data
INSERT INTO drivers (employee_code, name, phone, license_number, experience_years) VALUES
('DRV-101', 'Rajesh Sharma', '+91 98260 11204', 'MP09-2018-44512', 11),
('DRV-102', 'Mahesh Verma', '+91 98260 33891', 'MP09-2020-78219', 8);

INSERT INTO routes (route_code, name, start_point, end_point) VALUES
('R-01', 'North Corridor Express', 'Vijay Nagar Square', 'College Main Gate'),
('R-02', 'South Campus Shuttle', 'Rajendra Nagar', 'Engineering Block');

INSERT INTO buses (bus_number, vehicle_id, capacity, route_id, driver_id) VALUES
('MP-09-CB-101', 'VEH-2024-01', 16, 1, 1),
('MP-09-CB-204', 'VEH-2024-02', 16, 2, 2);

INSERT INTO stops (route_id, name, landmark, sequence_order, arrival_time) VALUES
(1, 'Vijay Nagar Square', 'Metro Pillar 4', 1, '07:45'),
(1, 'LIG Square', 'City Hospital Gate', 2, '07:55'),
(2, 'Rajendra Nagar', 'Main Overbridge', 1, '07:50');

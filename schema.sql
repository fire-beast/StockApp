-- MySQL schema for StockX (Virtual Stock Market)
CREATE DATABASE IF NOT EXISTS stockx;
USE stockx;

CREATE TABLE IF NOT EXISTS users (
  id INT(11) NOT NULL AUTO_INCREMENT,
  username VARCHAR(45) NOT NULL,
  password VARCHAR(45) NOT NULL,
  email VARCHAR(100) NOT NULL,
  otp VARCHAR(45),
  otp_expiry VARCHAR(45),
  PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  company VARCHAR(255) NOT NULL,
  type ENUM('buy', 'sell') NOT NULL,
  quantity INT NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  fee DECIMAL(10, 2) DEFAULT 0,
  transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

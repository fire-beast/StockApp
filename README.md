# StockX: Virtual Stock Market

A stock market simulator where users trade shares of 10 companies with virtual money. Prices move every two seconds, react to every buy and sell order and to breaking news, and users can practise with an order book, limit orders, a portfolio with P&L, and a NIFTY 50 strategy backtester.

![Trading screen](docs/screenshots/trading.png)

## Features

**Trading**
- 10 companies (IronOre, Vedant Institute, AI Nexus Technologies, Falcon Biotech and more), each with its own price, share supply and volume
- **Live price engine**: prices change every 2 seconds, and every buy or sell order moves the price
- **News ticker**: positive or negative headlines move the company's price
- **Order book** that matches buy and sell orders
- **Automatic (limit) orders**: buy below a price or sell above a price, run by the server
- Portfolio with cash, total invested and live profit/loss, a transaction history and a brokerage fee structure
- Price history chart for each company

**Accounts**
- Sign-up with email OTP verification (Gmail via Nodemailer) and login, stored in MySQL

**Analysis and learning**
- **Algorithmic trading backtest** on real NIFTY 50 data (7 Feb 2024 to 7 Feb 2025): set an SMA crossover, RSI levels, an ATR period, a trailing stop-loss and leverage, then see the result of the strategy
- **NIFTY 50 price prediction**: linear regression (scikit-learn) on the last 20 closing prices
- Company introductions and a Learn section for beginners
- Built-in help chatbot and an anonymous chat room
- Light and dark mode

| Home | Strategy backtest |
|---|---|
| ![Home](docs/screenshots/home.png) | ![Backtest](docs/screenshots/backtest.png) |

## Tech stack

- **Backend:** Node.js, Express, MySQL, Nodemailer
- **Frontend:** HTML, CSS, JavaScript
- **Data and models:** Python (pandas, NumPy, scikit-learn), started from Node with `child_process`

## Run it locally

You need Node.js 20.12 or newer, Python 3 and MySQL.

```bash
git clone https://github.com/fire-beast/StockApp.git
cd StockApp
npm install
pip install -r requirements.txt

# Create the database and tables
mysql -u root -p < schema.sql

# Settings: copy the example file and fill in your own values
cp .env.example .env

npm start
```

Then open http://localhost:3000.

Without MySQL the simulator still runs, but sign-up and login won't work. Without Gmail settings, OTP emails are not sent.

## Project structure

```
server.js          Express server: price engine, orders, portfolio, news, chatbot, API
predict.py         NIFTY 50 next-price prediction (linear regression)
test.py            Strategy backtest (SMA, RSI, ATR trailing stop, leverage)
nifty50_10.csv     NIFTY 50 price history used for prediction
schema.sql         MySQL tables (users, transactions)
public/            Web pages, styles and browser scripts
docs/screenshots/  Images used in this README
```

## Author

**Jeet Shah**: developer and FIDE Master chess player. I also built [chesswithjeet.com](https://chesswithjeet.com), a free chess platform with online play, puzzles, game analysis and Rivalbook opponent preparation.

[LinkedIn](https://www.linkedin.com/in/jeet-shah-79565b454) · [GitHub](https://github.com/fire-beast)

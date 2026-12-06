const express = require('express');
const cors = require('cors');
const { exec } = require('child_process');
const { v4: uuidv4 } = require('uuid');
const app = express();
// Settings come from a .env file (see .env.example)
try { process.loadEnvFile(); } catch { /* no .env file: use defaults */ }
const PORT = process.env.PORT || 3000;
app.use(cors());
const notifier = require('node-notifier');
app.use(express.json());
app.use(express.static('public'));
const mysql = require('mysql');
const nodemailer = require('nodemailer');
const crypto = require('crypto');
const { spawn } = require('child_process');
const bodyParser = require('body-parser');
app.use(bodyParser.json());
// MySQL Database Connection
const db = mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'stockx'
});

// Connect to the database
db.connect((err) => {
  if (err) {
    console.log('Error connecting to database:', err);
    return;
  }
  console.log('Connected to the database');
});
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});
// Send OTP route
app.post('/send-otp', (req, res) => {
  const { username, password, email } = req.body;
  // Debug log
  console.log('Signup Request:', { username, password, email });
  const otp = crypto.randomInt(100000, 999999).toString();
  const expiry = new Date(Date.now() + 10 * 60 * 1000);

  // Save user and OTP to the database
  const sql = `INSERT INTO users (username, password, email, otp, otp_expiry) VALUES (?, ?, ?, ?, ?)`;
  db.query(sql, [username, password, email, otp, expiry], (err, result) => {
    if (err) {
      console.error('Database Error:', err);
      return res.status(500).json({ message: 'Database error' });
    }
    console.log('OTP Generated:', otp); // Log generated OTP
    // Send email
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Your OTP for Sign-Up',
      text: `Your OTP is ${otp}. It is valid for 10 minutes.`,
    };

    transporter.sendMail(mailOptions, (err) => {
      if (err) {
        console.error('Email Error:', err);
        return res.status(500).json({ message: 'Failed to send OTP' });
      }

      res.status(200).json({ message: 'OTP sent' });
    });
  });
});
// Verify OTP route
app.post('/verify-otp', (req, res) => {
  const { otp } = req.body;

  // Check OTP and expiry
  const sql = `SELECT * FROM users WHERE otp = ? AND otp_expiry > NOW()`;
  db.query(sql, [otp], (err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: 'Database error' });
    }

    if (results.length === 0) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    // Clear OTP and activate account
    const updateSql = `UPDATE users SET otp = NULL, otp_expiry = NULL WHERE otp = ?`;
    db.query(updateSql, [otp], (updateErr) => {
      if (updateErr) {
        console.error(updateErr);
        return res.status(500).json({ message: 'Database error' });
      }
      res.status(200).json({ message: 'OTP verified' });
    });
  });
});

// POST endpoint for login validation
app.post('/login', (req, res) => {
  const { username, password } = req.body;

  // Query to check if username and password match in the database
  const query = 'SELECT * FROM users WHERE username = ? AND password = ?';
  db.query(query, [username, password], (err, result) => {
    if (err) {
      return res.status(500).json({ error: 'Error checking credentials' });
    }

    if (result.length === 0) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    // Extract user details
    const user = result[0];

    // Successful login, return username and email
    res.status(200).json({ 
      message: 'Login successful', 
      user: { username: user.username, email: user.email } 
    });
  });
});

app.post('/signup', (req, res) => {
  const { username, password, email } = req.body;

  // Query to insert user data into the database
  const query = 'INSERT INTO users (username, password, email) VALUES (?, ?, ?)';
  db.query(query, [username, password, email], (err, result) => {
    if (err) {
      return res.status(500).json({ error: 'Error inserting user data' });
    }

    res.status(200).json({ message: 'Sign-up successful' });
  });
});
// In-memory data structures for 10 companies
let stockData = {
  "IronOre": { price: 100, quantity: 5000, totalSupply: 5000, volume: 0, history: [100] },
  "Vedant Institute": { price: 150, quantity: 7000, totalSupply: 7000, volume: 0, history: [150] },
  "Ramesh Retail": { price: 200, quantity: 6000, totalSupply: 6000, volume: 0, history: [200] },
  "Global Link ISP": { price: 120, quantity: 20000, totalSupply: 20000, volume: 0, history: [120] },
  "AI Nexus Technologies": { price: 250, quantity: 3000, totalSupply: 3000, volume: 0, history: [250] },
  "InfoTech Technologies": { price: 180, quantity: 7000, totalSupply: 7000, volume: 0, history: [180] },
  "Avro India Limited": { price: 130, quantity: 9000, totalSupply: 9000, volume: 0, history: [130] },
  "Falcon Biotech": { price: 220, quantity: 50000, totalSupply: 50000, volume: 0, history: [220] },
  "Tomato": { price: 90, quantity: 4000, totalSupply: 4000, volume: 0, history: [90] },
  "Transworld Energy": { price: 160, quantity: 3000, totalSupply: 3000, volume: 0, history: [160] }
};
let orderBook = {
  "IronOre": { buyOrders: [], sellOrders: [] },
  "Vedant Institute": { buyOrders: [], sellOrders: [] },
  "Ramesh Retail": { buyOrders: [], sellOrders: [] },
  "Global Link ISP": { buyOrders: [], sellOrders: [] },
  "AI Nexus Technologies": { buyOrders: [], sellOrders: [] },
  "InfoTech Technologies": { buyOrders: [], sellOrders: [] },
  "Avro India Limited": { buyOrders: [], sellOrders: [] },
  "Falcon Biotech": { buyOrders: [], sellOrders: [] },
  "Tomato": { buyOrders: [], sellOrders: [] },
  "Transworld Energy": { buyOrders: [], sellOrders: [] }
};
// Store portfolios for multiple users
const userPortfolios = {};

// Middleware to manage user sessions
app.use((req, res, next) => {
  const sessionId = req.headers['session-id'] || uuidv4();
  req.headers['session-id'] = sessionId;

  if (!userPortfolios[sessionId]) {
    userPortfolios[sessionId] = {
      cash: 5000,
      stocks: {},
      transactions: []
    };
  }
  next();
});
// Function to adjust stock prices dynamically
function adjustStockPrice(company, type, quantity, sentiment) {
  const stock = stockData[company];
  if (!stock) return;
  const maxChangePercent = 0.10;
  const changeAmount = (quantity / 100) * stock.price * maxChangePercent;
  // Adjust price based on buy/sell actions
  if (type === 'buy') stock.price += changeAmount;
  if (type === 'sell') stock.price -= changeAmount;
  // Apply sentiment-based adjustment
  if (sentiment === 1) {
    stock.price += stock.price * 0.10; // Increase by 2% for positive news
  } else if (sentiment === -1) {
    stock.price -= stock.price * 0.10; // Decrease by 2% for negative news
  }
  
  // Optionally log the updated price for debugging
  console.log(`${company} updated price: ${stock.price.toFixed(2)}`);
  if (!stock.history) {
    stock.history = [];
}
stock.history.push(stock.price);

// Limit history size to avoid excessive memory usage
if (stock.history.length > 10) {
    stock.history.shift(); // Remove oldest entry
}
}
// Endpoint to fetch stock data
app.get('/stock-data', (req, res) => {
  const data = {};
  Object.keys(stockData).forEach(company => {
    const stock = stockData[company];
    data[company] = {
      price: stock.price,
      volume: stock.volume || 0,
      remainingSupply: stock.quantity || 0,
      totalSupply: stock.totalSupply || 0,
      change: stock.history.length > 1 ? (stock.price - stock.history[stock.history.length - 2]).toFixed(2) : '0.00',
      history: stock.history || []
    };
  });
  res.json(data);
});
app.get('/stock-history', (req, res) => {
  const history = {};
  Object.keys(stockData).forEach(company => {
    history[company] = stockData[company].history || [];
  });
  res.json(history);
});
// Place an order (buy/sell)
app.post('/place-order', (req, res) => {
  const { company, type, price, quantity } = req.body;
  const sessionId = req.headers['session-id'];
  const userPortfolio = userPortfolios[sessionId];

  if (!orderBook[company]) {
    return res.status(404).json({ error: 'Company not found' });
  }

  const totalCost = parseFloat(price) * parseInt(quantity);

  if (type === 'buy') {
    // Check if user has enough cash to place the buy order
    if (userPortfolio.cash < totalCost) {
      return res.status(400).json({ error: 'Insufficient cash balance' });
    }
  } else if (type === 'sell') {
    // Check if user has enough shares to sell
    const userShares = userPortfolio.stocks[company]?.quantity || 0;
    if (userShares < quantity) {
      return res.status(400).json({ error: 'Not enough shares to sell' });
    }
  }

  const newOrder = {
    userId: sessionId,
    price: parseFloat(price),
    quantity: parseInt(quantity),
    timestamp: Date.now()
  };
  // Match orders automatically
  if (type === 'buy') {
    matchOrders(company, newOrder, 'buy');
  } else if (type === 'sell') {
    matchOrders(company, newOrder, 'sell');
  }
  res.json(orderBook[company]);
});
// Function to match orders automatically
function matchOrders(company, newOrder, type) {
  const buyOrders = orderBook[company].buyOrders;
  const sellOrders = orderBook[company].sellOrders;

  if (type === 'buy') {
    // Match with existing sell orders
    for (let i = 0; i < sellOrders.length; i++) {
      const sellOrder = sellOrders[i];
      if (sellOrder.price <= newOrder.price) {
        const tradeQuantity = Math.min(newOrder.quantity, sellOrder.quantity);
        executeTrade(company, newOrder, sellOrder, tradeQuantity);
        sellOrder.quantity -= tradeQuantity;
        if (sellOrder.quantity === 0) sellOrders.splice(i, 1);
        newOrder.quantity -= tradeQuantity;
        if (newOrder.quantity === 0) break;
      }
    }
    if (newOrder.quantity > 0) buyOrders.push(newOrder);
  } else if (type === 'sell') {
    for (let i = 0; i < buyOrders.length; i++) {
      const buyOrder = buyOrders[i];
      if (buyOrder.price >= newOrder.price) {
        const tradeQuantity = Math.min(newOrder.quantity, buyOrder.quantity);
        executeTrade(company, buyOrder, newOrder, tradeQuantity);

        buyOrder.quantity -= tradeQuantity;
        if (buyOrder.quantity === 0) buyOrders.splice(i, 1);
        newOrder.quantity -= tradeQuantity;
        if (newOrder.quantity === 0) break;
      }
    }
    if (newOrder.quantity > 0) sellOrders.push(newOrder);
  }
}
function calculateFee(amount) {
  if (amount < 1000) return amount * 0.002;  // 0.2%
  if (amount >= 1000 && amount <= 5000) return amount * 0.0015;  // 0.15%
  return amount * 0.001;  // 0.1%
}

// Function to execute a trade
function executeTrade(company, buyOrder, sellOrder, quantity) {
  const buyer = userPortfolios[buyOrder.userId];
  const seller = userPortfolios[sellOrder.userId];
  const tradePrice = sellOrder.price;
  const tradeAmount = tradePrice * quantity;
  const fee = calculateFee(tradeAmount);
  const totalCost = tradeAmount + fee;

  // Ensure buyer has enough cash to complete the trade
  if (buyer.cash < tradeAmount) {
    console.error(`Buyer does not have enough cash.`);
    return;
  }

  // Ensure seller has enough shares to sell
  if (!seller.stocks[company] || seller.stocks[company].quantity < quantity) {
    console.error(`Seller does not have enough shares.`);
    return;
  }

  // Update buyer's portfolio
  buyer.cash -= tradeAmount;
  if (!buyer.stocks[company]) {
    buyer.stocks[company] = { quantity: 0, totalInvested: 0 };
  }
  buyer.stocks[company].quantity += quantity;
  buyer.stocks[company].totalInvested += tradeAmount;

  // Record buyer transaction
  buyer.transactions.push({
    date: new Date().toLocaleString(),
    type: 'Buy',
    company,
    quantity,
    price: tradePrice
  });

  // Update seller's portfolio
  seller.cash += tradeAmount;
  seller.stocks[company].quantity -= quantity;
  if (seller.stocks[company].quantity === 0) {
    delete seller.stocks[company];
  }

  // Record seller transaction
  seller.transactions.push({
    date: new Date().toLocaleString(),
    type: 'Sell',
    company,
    quantity,
    price: tradePrice
  });

  // Update the stock data
  stockData[company].volume += quantity;
  stockData[company].price = tradePrice;
  stockData[company].history.push(tradePrice);

  notifier.notify({
    title: 'Trade Executed',
    message: `${quantity} shares of ${company} at ${tradePrice}`
  });
}
function broadcastMarketUpdate() {
  app.get('/stock-data', (req, res) => {
    res.json(stockData);
  });
}


// Endpoint to fetch the order book for a specific company
app.get('/order-book', (req, res) => {
  const company = req.query.company;

  // Check if the company exists in the order book
  if (!orderBook[company]) {
    console.error(`Order book not found for company: ${company}`);
    return res.status(404).json({ error: 'Company not found' });
  }

  // Return the buy and sell orders for the requested company
  res.json(orderBook[company]);
});

// Endpoint to fetch user's portfolio
app.get('/portfolio', (req, res) => {
  const userId = req.headers['session-id'];
  const portfolio = userPortfolios[userId];
  Object.keys(portfolio.stocks).forEach(company => {
    if (stockData[company]) {
      portfolio.stocks[company].price = stockData[company].price;
    }
  });
  res.json(portfolio);
});

// Endpoint to handle buying and selling stocks
app.post('/trade', (req, res) => {
  const { company, type, quantity } = req.body;
  const userId = req.headers['session-id'];
  const portfolio = userPortfolios[userId];
  const stock = stockData[company];

  if (!stock || quantity <= 0) return res.status(400).json({ error: 'Invalid request' });

  const tradeAmount = stock.price * quantity; // Define trade amount first
  const fee = type === 'buy' ? parseFloat(calculateFee(tradeAmount).toFixed(2)) : 0; // Fee only applies to buys
  const totalCost = tradeAmount + fee; // Total cost for buying (includes fee)

  if (type === 'buy') {
    if (portfolio.cash >= totalCost && stock.quantity >= quantity) {
      portfolio.cash -= totalCost; // Deduct total cost (trade amount + fee)
      stock.quantity -= quantity;
      stock.volume += quantity;

      if (!portfolio.stocks[company]) {
        portfolio.stocks[company] = { quantity: 0, totalInvested: 0 };
      }
      portfolio.stocks[company].quantity += quantity;
      portfolio.stocks[company].totalInvested += tradeAmount; // Store only trade amount

      portfolio.transactions.push({
        date: new Date().toLocaleString(),
        type: 'Buy',
        company,
        quantity,
        price: stock.price,
        fee, // Log the fee separately
      });
      notifier.notify({
        title: 'Trade Executed',
        message: `Bought ${quantity} shares of ${company} at ${stock.price} with fees of ${fee}`
      });
      adjustStockPrice(company, 'buy', quantity);
    }
  } else if (type === 'sell') {
    const userStock = portfolio.stocks[company];
    if (userStock && userStock.quantity >= quantity) {
      const saleRevenue = tradeAmount; // No fee for selling
      portfolio.cash += saleRevenue;
      stock.quantity += quantity;
      stock.volume += quantity;
      userStock.quantity -= quantity;
      if (userStock.quantity === 0) delete portfolio.stocks[company];
      portfolio.transactions.push({
        date: new Date().toLocaleString(),
        type: 'Sell',
        company,
        quantity,
        price: stock.price
      });
      notifier.notify({
        title: 'Trade Executed',
        message: `Sold ${quantity} shares of ${company} at ${stock.price}`
      });
      adjustStockPrice(company, 'sell', quantity);
    }
  }
    // Store trade in MySQL
    const sql = `INSERT INTO transactions (user_id, company, type, quantity, price, fee) VALUES (?, ?, ?, ?, ?, ?)`;
    const values = [userId, company, type, quantity, stock.price, fee];

    db.query(sql, values, (err, result) => {
        if (err) {
            console.error("Error inserting transaction:", err);
        } else {
            console.log("Trade stored in MySQL:", result.insertId);
        }
    });
  res.json(portfolio);
});

app.get('/transactions', (req, res) => {
  const userId = req.headers['session-id'];
  const portfolio = userPortfolios[userId];
  if (!portfolio) {
    return res.status(404).json({ error: 'Portfolio not found for user' });
  }
  // Returning transaction history from the user's portfolio
  return res.json(portfolio.transactions || []);
});

app.post('/adjust-stock-price', (req, res) => {
  const { company, type, quantity, sentiment } = req.body;

  // Calling the adjustStockPrice function
  adjustStockPrice(company, type, quantity, sentiment);

  // Sending response back
  res.json({ message: `Stock price for ${company} updated successfully` });
});
setInterval(() => {
  Object.keys(stockData).forEach(company => {
      const stock = stockData[company];
      if (!stock) return;
      if (!stock.history) stock.history = [];
      // Generating a small random noise factor between -1% to +1%
      let noiseFactor = (Math.random() * 0.02 - 0.01); 
      let newPrice = stock.price * (1 + noiseFactor);
      // Ensure price doesn't go below 1 and round to 3 decimals
      stock.price = Math.max(parseFloat(newPrice.toFixed(3)), 1);
      // Push new price to history
      stock.history.push(stock.price);

  });
}, 2000);
let automaticOrders = []; // Store automatic orders

// Endpoint for users to set automatic trades
app.post('/set-automatic-order', (req, res) => {
  const { company, type, price, quantity } = req.body;
  const sessionId = req.headers['session-id'];

  console.log(`Received session-id: ${sessionId}`);  // Log session ID for debugging

  if (!sessionId) {
    return res.status(400).json({ message: 'Session ID is required' });
  }

  // Add the automatic order to the list
  automaticOrders.push({
    userId: sessionId,
    company,
    type,
    price: parseFloat(price),
    quantity: parseInt(quantity),
    status: 'pending',
    timestamp: Date.now()
  });

  res.status(200).json({ message: 'Automatic order set successfully' });
});

// Function to check and execute automatic trades
function executeAutomaticTrades() {
  //console.log('Checking automatic orders...');
  
  automaticOrders = automaticOrders.filter((order, index) => {
    const stock = stockData[order.company];
    const userPortfolio = userPortfolios[order.userId];  // Get the user portfolio

    if (!userPortfolio) {
      console.log(`User portfolio not found for user ID: ${order.userId}`);
      return true;  // Keep the order in the list since we couldn't process it
    }

    console.log(`Checking order for ${order.company}...`);
    console.log(`Stock price: ${stock.price}, Order price: ${order.price}`);

    if (stock && order.status === 'pending') {
      if ((order.type === 'buy' && stock.price <= order.price) || (order.type === 'sell' && stock.price >= order.price)) {
        
        if (order.type === 'buy') {
          const totalCost = order.price * order.quantity;

          if (userPortfolio.cash >= totalCost) {
            userPortfolio.cash -= totalCost;
            stock.quantity -= order.quantity;
            stock.volume += order.quantity;

            if (!userPortfolio.stocks[order.company]) {
              userPortfolio.stocks[order.company] = { quantity: 0, totalInvested: 0 };
            }
            userPortfolio.stocks[order.company].quantity += order.quantity;
            userPortfolio.stocks[order.company].totalInvested += totalCost;

            userPortfolio.transactions.push({
              date: new Date().toLocaleString(),
              type: 'Buy',
              company: order.company,
              quantity: order.quantity,
              price: order.price
            });

            notifier.notify({
              title: 'Trade Executed',
              message: `Bought ${order.quantity} shares of ${order.company} at ${order.price}`
            });

            console.log(`Bought ${order.quantity} shares of ${order.company} at ${order.price}`);
          } else {
            console.log(`Not enough cash for automatic buy order for ${order.company}`);
            return true; // Keep order in list, it might execute later
          }
        } else if (order.type === 'sell') {
          const userStock = userPortfolio.stocks[order.company];

          if (userStock && userStock.quantity >= order.quantity) {
            const saleRevenue = order.price * order.quantity;
            userPortfolio.cash += saleRevenue;
            stock.quantity += order.quantity;
            stock.volume += order.quantity;

            userStock.quantity -= order.quantity;
            if (userStock.quantity === 0) delete userPortfolio.stocks[order.company];

            userPortfolio.transactions.push({
              date: new Date().toLocaleString(),
              type: 'Sell',
              company: order.company,
              quantity: order.quantity,
              price: order.price
            });

            console.log(`Sold ${order.quantity} shares of ${order.company} at ${order.price}`);
          } else {
            console.log(`Not enough shares for automatic sell order for ${order.company}`);
            return true; // Keep order in list, it might execute later
          }
        }

        // Mark the order as executed and remove from automaticOrders
        console.log(`Automatic order executed for ${order.company} - ${order.type} ${order.quantity} shares at ${order.price}`);
        return false;  // Remove order from automaticOrders
      }
    }
    return true;  // Keep order in the list if it wasn't executed
  });
}
setInterval(executeAutomaticTrades, 4000);
const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']);
app.post("/chatbot", async (req, res) => {
  const userMessage = req.body.message.toLowerCase().trim();
  // Keywords with flexible matching
  const keywords = [
    { triggers: ["hello", "hi", "hey"], response: "Hi there! How can I assist you with stock trading today?" },
    { triggers: ["fee", "charges", "commission"], response: "We charge no fees for selling stocks. Buying fees are slab-based, depending on the transaction amount." },
    { triggers: ["place order", "buy stock", "sell stock", "make trade"], response: "To place an order: Go to the 'Order' section, select your stock, enter the quantity, and click Buy/Sell." },
    { triggers: ["algorithmic trading", "auto trading", "trading bot"], response: "Algorithmic trading uses automated strategies to execute trades based on predefined conditions." },
    { triggers: ["create algorithm", "build strategy", "automate trades"], response: "Go to the algorithm section, input your trading strategy parameters, and save it to start auto-trading." },
    { triggers: ["market hours", "trading time", "when open"], response: "Our virtual market is open 24/7 for your trading convenience." },
    { triggers: ["portfolio", "my stocks", "holdings"], response: "Navigate to the 'Portfolio' tab to view your holdings, performance, and transaction history." },
    { triggers: ["edit order", "modify trade", "change order"], response: "Currently, orders can't be edited after placement. You can cancel and place a new one if needed." },
    { triggers: ["support", "help", "contact"], response: "For any questions, open an issue on the project's GitHub page: github.com/fire-beast/StockApp" },
    { triggers: ["market trend", "current trend", "stock trend"], response: "You can check the latest market trends in the analytics section or ask me about a specific stock." },
    { triggers: ["risk management", "manage risk", "trading risk"], response: "Diversify your portfolio and set stop-loss orders to manage risks effectively." },
    { triggers: ["investment tips", "trading advice", "how to invest"], response: "Consider long-term growth, diversify your portfolio, and stay updated on market news." }
  ];
  // Check for keyword-based matches
  for (const keyword of keywords) {
    if (keyword.triggers.some(trigger => userMessage.includes(trigger))) {
      return res.json({ reply: keyword.response });
    }
  }
  // Fetch stock data
  try {
    const stockResponse = await fetch(`http://localhost:${PORT}/stock-data`, { timeout: 10000 });
    if (!stockResponse.ok) throw new Error(`API responded with status ${stockResponse.status}`);
    const stockData = await stockResponse.json();
    // Find matching stock name (case-insensitive)
    const stockKey = Object.keys(stockData).find(key => userMessage.includes(key.toLowerCase()));

    if (stockKey) {
      const stock = stockData[stockKey];
      const priceHistory = stock.history || [];

      let signal = "Neutral ⚖";
      if (priceHistory.length >= 2) {
        const prevPrice = priceHistory[priceHistory.length - 2];
        const currentPrice = priceHistory[priceHistory.length - 1];
        signal = currentPrice > prevPrice ? "Bullish 🔼" : "Bearish 🔻";
      }

      if (userMessage.includes("signal") || userMessage.includes("trend")) {
        return res.json({ reply: `📊 **${stockKey} Signal:** ${signal}` });
      }
      const reply = `🔹 </b>${stockKey.toUpperCase()} Stock Details</b>\n` +
                    `📈 Price: $${stock.price}\n` +
                    `📊 Volume: ${stock.volume}\n` +
                    `📦 Available Qty: ${stock.remainingSupply}\n` +
                    `📉 Change: $${stock.change}`;

      return res.json({ reply });
    }
  } catch (error) {
    console.error("Error fetching stock data:", error);
    return res.json({ reply: "⚠️ Error retrieving stock data. Please check your connection or try again later." });
  }

  // Default fallback response
  res.json({ reply: "🤔 I'm not sure about that. You can ask me about stock prices, trading tips, or market trends!" });
});

// News data with sentiment values
const sentimentNews = {
  "IronOre": [
    { text: "IronOre discovers rich mineral deposits, boosting production outlook.", sentiment: 1 },
    { text: "IronOre to explore new global markets, expanding its reach.", sentiment: 1 },
    { text: "IronOre reports a steady 5% growth in production.", sentiment: 0 },
    { text: "IronOre faces labor strikes in mining regions.", sentiment: -1 },
    { text: "Environmental concerns halt IronOre’s mining operations.", sentiment: -1 },
    { text: "IronOre announces a new eco-friendly mining initiative.", sentiment: 1 },
    { text: "IronOre sees a temporary slowdown due to bad weather.", sentiment: 0 },
    { text: "IronOre is criticized for its safety violations at mines.", sentiment: -1 },
    { text: "IronOre partners with tech companies for automated mining solutions.", sentiment: 1 },
    { text: "IronOre announces a major workforce reduction due to financial restructuring.", sentiment: -1 }
  ],
  
  "Vedant Institute": [
    { text: "Vedant Institute secures government funding for expansion.", sentiment: 1 },
    { text: "Vedant Institute launches a new online learning platform.", sentiment: 1 },
    { text: "Admissions remain stable despite market fluctuations.", sentiment: 0 },
    { text: "Vedant Institute faces criticism over outdated curriculum.", sentiment: -1 },
    { text: "Legal dispute puts Vedant Institute’s credibility at risk.", sentiment: -1 },
    { text: "Vedant Institute partners with industry leaders for new research initiatives.", sentiment: 1 },
    { text: "Vedant Institute reports high student satisfaction rates.", sentiment: 1 },
    { text: "Vedant Institute faces allegations of mismanagement of funds.", sentiment: -1 },
    { text: "Vedant Institute launches scholarship program for underprivileged students.", sentiment: 1 },
    { text: "Vedant Institute's reputation suffers due to administrative conflicts.", sentiment: -1 }
  ],
  "Ramesh Retail": [
    { text: "Ramesh Retail reports record-breaking sales during the holiday season.", sentiment: 1 },
    { text: "Ramesh Retail opens 50 new stores across the country.", sentiment: 1 },
    { text: "Mixed customer reviews keep Ramesh Retail’s growth steady.", sentiment: 0 },
    { text: "Supply chain issues cause major delivery delays for Ramesh Retail.", sentiment: -1 },
    { text: "Ramesh Retail offers significant discounts on popular products.", sentiment: 1 },
    { text: "Ramesh Retail is facing a public relations crisis due to a product recall.", sentiment: -1 },
    { text: "Ramesh Retail sees a 20% increase in online sales.", sentiment: 1 },
    { text: "Ramesh Retail suffers a significant data breach affecting customers' personal information.", sentiment: -1 },
    { text: "Ramesh Retail launches a new mobile app for a better shopping experience.", sentiment: 1 },
    { text: "Ramesh Retail's management faces scrutiny over its expansion strategy.", sentiment: -1 }
  ],
  
  "Global Link ISP": [
    { text: "Global Link ISP launches ultra-fast broadband service.", sentiment: 1 },
    { text: "Global Link ISP expands its service area to rural regions.", sentiment: 1 },
    { text: "Customer satisfaction remains unchanged for Global Link ISP.", sentiment: 0 },
    { text: "Global Link ISP suffers a massive network outage in several regions.", sentiment: -1 },
    { text: "Global Link ISP partners with leading tech firms to improve internet infrastructure.", sentiment: 1 },
    { text: "Global Link ISP raises prices for broadband services amid growing demand.", sentiment: -1 },
    { text: "Global Link ISP introduces new data packages for users.", sentiment: 1 },
    { text: "Global Link ISP faces complaints over slow internet speeds in urban areas.", sentiment: -1 },
    { text: "Global Link ISP announces the rollout of 5G services.", sentiment: 1 },
    { text: "Global Link ISP's expansion plans are delayed due to regulatory hurdles.", sentiment: -1 }
  ],
  
  "AI Nexus Technologies": [
    { text: "AI Nexus develops breakthrough AI chip, attracting major investors.", sentiment: 1 },
    { text: "AI Nexus Technologies secures a partnership with a top university for research.", sentiment: 1 },
    { text: "AI Nexus faces tough competition in the AI industry.", sentiment: 0 },
    { text: "Security flaw in AI Nexus software raises privacy concerns.", sentiment: -1 },
    { text: "AI Nexus opens a new innovation hub for AI research.", sentiment: 1 },
    { text: "AI Nexus faces a lawsuit from a former employee over intellectual property theft.", sentiment: -1 },
    { text: "AI Nexus partners with automakers to develop autonomous driving solutions.", sentiment: 1 },
    { text: "AI Nexus struggles to gain market share in the crowded AI space.", sentiment: -1 },
    { text: "AI Nexus presents at a major technology conference to showcase new AI innovations.", sentiment: 1 },
    { text: "AI Nexus sees a decline in stock price due to regulatory concerns in major markets.", sentiment: -1 }
  ],
  
  "InfoTech Technologies": [
    { text: "InfoTech partners with top firms to expand digital services.", sentiment: 1 },
    { text: "InfoTech expands its reach by launching a mobile app for its services.", sentiment: 1 },
    { text: "Market fluctuations have little impact on InfoTech’s revenue.", sentiment: 0 },
    { text: "InfoTech suffers a cyberattack compromising sensitive data.", sentiment: -1 },
    { text: "InfoTech announces a new cloud computing solution for businesses.", sentiment: 1 },
    { text: "InfoTech faces backlash due to poor customer service reviews.", sentiment: -1 },
    { text: "InfoTech acquires a smaller tech startup to expand its service offerings.", sentiment: 1 },
    { text: "InfoTech’s stock drops after a security breach affecting millions of customers.", sentiment: -1 },
    { text: "InfoTech signs a major contract with a multinational corporation.", sentiment: 1 },
    { text: "InfoTech faces accusations of overpricing its products in comparison to competitors.", sentiment: -1 }
  ],
  
  "Avro India Limited": [
    { text: "Avro India Limited wins major government contract.", sentiment: 1 },
    { text: "Avro India Limited celebrates a successful launch of its new product line.", sentiment: 1 },
    { text: "Avro India Limited maintains steady growth in quarterly reports.", sentiment: 0 },
    { text: "Production delays impact Avro India Limited’s supply chain.", sentiment: -1 },
    { text: "Avro India Limited expands its market presence to new regions.", sentiment: 1 },
    { text: "Avro India Limited faces a decline in sales due to increased competition.", sentiment: -1 },
    { text: "Avro India Limited partners with international firms for expansion.", sentiment: 1 },
    { text: "Avro India Limited faces issues with labor unions, affecting production.", sentiment: -1 },
    { text: "Avro India Limited launches a new environmentally-friendly product range.", sentiment: 1 },
    { text: "Avro India Limited's profits decline due to rising raw material costs.", sentiment: -1 }
  ],
  
  "Falcon Biotech": [
    { text: "Falcon Biotech announces a breakthrough in cancer research.", sentiment: 1 },
    { text: "Falcon Biotech continues regular operations with moderate growth.", sentiment: 0 },
    { text: "FDA rejects Falcon Biotech’s new drug application.", sentiment: -1 },
    { text: "Falcon Biotech signs a partnership deal with a pharmaceutical giant.", sentiment: 1 },
    { text: "Falcon Biotech faces supply chain disruptions, delaying product launches.", sentiment: -1 },
    { text: "Falcon Biotech completes a successful clinical trial for a new treatment.", sentiment: 1 },
    { text: "Falcon Biotech is under investigation by regulatory authorities.", sentiment: -1 },
    { text: "Falcon Biotech expands its research team with new talent.", sentiment: 1 },
    { text: "Falcon Biotech faces growing competition in the biotech industry.", sentiment: -1 },
    { text: "Falcon Biotech receives a large grant for further research in genetic therapies.", sentiment: 1 }
  ],
  
  "Tomato": [
    { text: "Tomato achieves record crop yields, lowering prices for consumers.", sentiment: 1 },
    { text: "Tomato’s farm operations continue as usual.", sentiment: 0 },
    { text: "Severe drought affects Tomato’s agricultural output.", sentiment: -1 },
    { text: "Tomato launches a new organic product line.", sentiment: 1 },
    { text: "Tomato faces increasing competition from imported goods.", sentiment: -1 },
    { text: "Tomato partners with local farmers to boost sustainable agriculture.", sentiment: 1 },
    { text: "Tomato faces criticism over pesticide use in farming practices.", sentiment: -1 },
    { text: "Tomato invests in new irrigation technology to combat water shortages.", sentiment: 1 },
    { text: "Tomato suffers losses due to pest infestation damaging crops.", sentiment: -1 },
    { text: "Tomato receives government subsidies for expanding its farming operations.", sentiment: 1 }
  ],  
  "Transworld Energy": [
    { text: "Transworld Energy secures international deals for renewable projects.", sentiment: 1 },
    { text: "Transworld Energy sees stable energy demand amid global changes.", sentiment: 0 },
    { text: "Oil price crash negatively impacts Transworld Energy’s revenue.", sentiment: -1 },
    { text: "Transworld Energy launches a new green energy initiative.", sentiment: 1 },
    { text: "Transworld Energy faces criticism for its environmental impact.", sentiment: -1 },
    { text: "Transworld Energy successfully negotiates long-term contracts with major clients.", sentiment: 1 },
    { text: "Transworld Energy is affected by rising production costs.", sentiment: -1 },
    { text: "Transworld Energy announces expansion into renewable energy markets.", sentiment: 1 },
    { text: "Transworld Energy is under investigation for potential environmental violations.", sentiment: -1 },
    { text: "Transworld Energy partners with a leading solar energy firm.", sentiment: 1 }
  ]
};
let newsQueue = [];
let currentNewsIndex = 0;
const NEWS_INTERVAL = 20000; // 20 seconds per news item

function generateNewsQueue() {
  newsQueue = [];
  const companies = Object.keys(sentimentNews);

  for (let company of companies) {
    for (let news of sentimentNews[company]) {
      newsQueue.push({ company, news });
    }
  }
  // Shuffle the queue once (optional)
  newsQueue.sort(() => Math.random() - 0.5);
}

// Initialize queue when server starts
generateNewsQueue();

// Start the global timer to change news every NEWS_INTERVAL
setInterval(() => {
  if (newsQueue.length > 0) {
    currentNewsIndex = (currentNewsIndex + 1) % newsQueue.length;
  }
}, NEWS_INTERVAL);

// Endpoint to get the current news item
app.get('/current-news', (req, res) => {
  if (newsQueue.length === 0) { 
    generateNewsQueue(); //Reset if empty
  }
  res.json(newsQueue[currentNewsIndex]);
});
app.post('/run_algo', (req, res) => {
  const params = req.body;
  
  const pythonProcess = spawn('python', ['test.py', JSON.stringify(params)]);

  let output = '';
  let errorOutput = '';

  pythonProcess.stdout.on('data', (data) => {
      output += data.toString();
  });

  pythonProcess.stderr.on('data', (data) => {
      errorOutput += data.toString();  // Capture Python errors
      console.error(`Python Error: ${data}`);
  });

  pythonProcess.on('close', (code) => {
      if (code === 0) {
          try {
              res.json(JSON.parse(output));
          } catch (error) {
              console.error('JSON Parsing Error:', error);
              res.status(500).send("Error parsing Python output.");
          }
      } else {
          console.error(`Python exited with code ${code}`);
          console.error(`Python stderr: ${errorOutput}`);
          res.status(500).send(`Python script execution failed. Error: ${errorOutput}`);
      }
  });
});
app.get("/predict", (req, res) => {
  const python = spawn("python", ["predict.py"]);
  
  python.stdout.on("data", (data) => {
    const predictions = JSON.parse(data.toString());
    res.json(predictions);
  });

  python.stderr.on("data", (data) => {
    console.error(`stderr: ${data}`);
    res.status(500).send("Error executing Python script");
  });

  python.on("close", (code) => {
    console.log(`Child process exited with code ${code}`);
  });
});

app.get('/portfolio-summary', (req, res) => {
  const sessionId = req.headers['session-id'];
  const userPortfolio = userPortfolios[sessionId];

  if (!userPortfolio) {
      return res.status(404).json({ error: 'User portfolio not found' });
  }

  let totalInvested = 0;
  let currentPortfolioValue = 0;

  for (const company in userPortfolio.stocks) {
      const stock = userPortfolio.stocks[company];
      totalInvested += stock.totalInvested;
      currentPortfolioValue += (stockData[company]?.price || 0) * stock.quantity;
  }

  const pnl = currentPortfolioValue - totalInvested;

  res.json({
      totalInvested: totalInvested.toFixed(2),
      currentPortfolioValue: currentPortfolioValue.toFixed(2),
      pnl: pnl.toFixed(2),
      pnlPercentage: ((pnl / (totalInvested || 1)) * 100).toFixed(2) // Avoid division by zero
  });
});
let messages = []; // Store chat messages in memory


// API to get chat messages
app.get("/api/chat", (req, res) => {
    res.json(messages);
});

// API to send a message
app.post("/api/chat", (req, res) => {
  const { user, message } = req.body;
  if (!message) {
      return res.status(400).json({ error: "Message cannot be empty" });
  }

  const guestName = user || "Guest" + Math.floor(Math.random() * 10000); // Use existing ID or create a new one
  const newMessage = { user: guestName, text: message };

  messages.push(newMessage);

  //console.log("New message received:", newMessage);
  //console.log("All messages:", messages);

  // Keep only the last 50 messages
  if (messages.length > 50) {
      messages.shift();
  }

  res.json({ success: true, messages });
});

app.get("/css/chat.css", (req, res) => {
  res.type("text/css");
  res.sendFile(__dirname + "/css/chat.css");
});
app.get('/run-predict', (req, res) => {
  exec('python3 predict.py', (error, stdout, stderr) => {
      if (error) {
          return res.status(500).send(`Error: ${stderr}`);
      }
      res.send(`<pre>${stdout}</pre>`);
  });
});

// Start the server
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
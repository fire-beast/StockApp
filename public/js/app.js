let sessionId = localStorage.getItem('sessionId') || '';
// Generate a new session ID if not already set
if (!sessionId) {
  sessionId = Math.random().toString(36).substring(2);
  localStorage.setItem('sessionId', sessionId);
}

// Initialize the chart
let dps = [];
let chart;
let currentCompanyOnChart = null;

// Function to initialize the chart
function initializeChart() {
  chart = new CanvasJS.Chart("chartContainer", {
    title: { text: "Stock Price History" },
    axisY: {
      title: "Price",
      includeZero: false
    },
    data: [{ type: "line", dataPoints: dps }]
  });
  chart.render();
}
document.getElementById('testAlgoBtn').addEventListener('click', function() {
  window.location.href = 'testalgo.html';
});
// Function to update the chart for the selected company
function updateChartForSelectedCompany(company) {
  currentCompanyOnChart = company;
  dps.length = 0; // Clear existing data points

  fetch('/stock-history', { headers: { 'session-id': sessionId } })
    .then(response => response.json())
    .then(data => {
      const history = data[company];
      if (history && history.length > 0) {
        history.forEach((price, index) => {
          dps.push({ x: index, y: price });
        });
        chart.render();
      } else {
        console.error(`No historical data found for company: ${company}`);
      }
    })
    .catch(error => {
      console.error("Error fetching historical data:", error);
    });
}

// Event listener for "Show Graph" button
document.getElementById('showGraph').addEventListener('click', () => {
  const selectedCompany = document.getElementById('companySelect').value;
  if (selectedCompany) {
    updateChartForSelectedCompany(selectedCompany);
  } else {
    alert("Please select a company to view its graph.");
  }
});
// Fetch stock data from the server
function fetchStockData() {
  fetch('/stock-data', { headers: { 'session-id': sessionId } })
    .then(response => response.json())
    .then(data => {
      stockData = data;
      updateMarketTable();
      updateAvailableStocksTable();
      if (currentCompanyOnChart) updateChartForSelectedCompany(currentCompanyOnChart);
    })
    .catch(console.error);
}

// Fetch user portfolio
function fetchPortfolio() {
  fetch('/portfolio', { headers: { 'session-id': sessionId } })
    .then(response => response.json())
    .then(data => {
      portfolio = data;
      updateCashDisplay();
      updatePortfolioTable();
      updateTransactionHistory();
    })
    .catch(console.error);
}

// Update market table
function updateMarketTable() {
  const marketBody = document.getElementById('marketDataBody');
  if (!marketBody) {
    
    return; // Exit the function if the table is removed
  }

  marketBody.innerHTML = ''; // Clear the existing content

  Object.keys(stockData).forEach(company => {
    const stock = stockData[company];
    const changeClass = stock.change > 0 ? 'positive' : 'negative';
    const row = `<tr>
      <td>${company}</td>
      <td>$${stock.price.toFixed(2)}</td>
      <td>${stock.volume}</td>
      <td>${stock.remainingSupply}</td>
      <td>${stock.totalSupply}</td>
      <td class="${changeClass}">${stock.change}</td>
    </tr>`;
    marketBody.innerHTML += row;
  });
}


// Update "Available Stocks" table
function updateAvailableStocksTable() {
  const availableStocksBody = document.getElementById('availableStocksBody');
  
  // Ensure the element exists before trying to update it
  if (!availableStocksBody) {
    console.error("Element with ID 'availableStocksBody' not found.");
    return;
  }

  availableStocksBody.innerHTML = ''; // Clear the existing content

  Object.keys(stockData).forEach(company => {
    const stock = stockData[company];
    const row = `<tr>
      <td>${company}</td>
      <td>$${stock.price.toFixed(2)}</td>
      <td>
        <button class="buy-button" onclick="buyStock('${company}')">Buy</button>
        <button class="sell-button" onclick="sellStock('${company}')">Sell</button>
      </td>
    </tr>`;
    availableStocksBody.innerHTML += row;
  });
}


// Buy stocks
function buyStock(company) {
  const quantity = prompt(`Enter quantity to buy for ${company}:`);
  if (!quantity || isNaN(quantity) || quantity <= 0) return;

  fetch('/trade', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'session-id': sessionId },
    body: JSON.stringify({ company, type: 'buy', quantity: parseInt(quantity) })
  })
    .then(response => response.json())
    .then(data => {
      portfolio = data;
      fetchStockData();
      fetchPortfolio();
    })
    .catch(console.error);
}
// Function to show fee structure in an alert box
function showFeeStructure() {
  const feeStructure = `
    Fee Structure:
    1. For transactions below $1000, the fee is 0.2%.
    2. For transactions between $1000 and $5000, the fee is 0.15%.
    3. For transactions above $5000, the fee is 0.1%.
  `;
  alert(feeStructure);
}

// Event listener for the Fee Structure button
document.getElementById('feeStructbtn').addEventListener('click', showFeeStructure);
// Sell stocks
function sellStock(company) {
  const quantity = prompt(`Enter quantity to sell for ${company}:`);
  if (!quantity || isNaN(quantity) || quantity <= 0) return;

  fetch('/trade', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'session-id': sessionId },
    body: JSON.stringify({ company, type: 'sell', quantity: parseInt(quantity) })
  })
    .then(response => response.json())
    .then(data => {
      portfolio = data;
      fetchStockData();
      fetchPortfolio();
    })
    .catch(console.error);
}

// Update cash display
function updateCashDisplay() {
  const cashElement = document.getElementById('availableCash');
  cashElement.textContent = `Cash: $${portfolio.cash.toFixed(2)}`;
}

// Update portfolio table
function updatePortfolioTable() {
  const portfolioBody = document.getElementById('portfolioBody');
  portfolioBody.innerHTML = '';

  Object.keys(portfolio.stocks).forEach(company => {
    const stock = portfolio.stocks[company];
    const totalValue = stock.quantity * stock.price;
    const row = `<tr>
      <td>${company}</td>
      <td>${stock.quantity}</td>
      <td>$${totalValue.toFixed(2)}</td>
    </tr>`;
    portfolioBody.innerHTML += row;
  });
}

// Display transaction history
function updateTransactionHistory() {
  const table = document.getElementById('transactionsTable');
  const body = document.getElementById('transactionsBody');

  if (!table || !body) {
    console.error('Table or body element not found');
    return;
  }

  body.innerHTML = ''; // Clear existing rows

  if (portfolio.transactions && portfolio.transactions.length > 0) {
    portfolio.transactions
      .slice()
      .sort((a, b) => parseCustomDate(b.date) - parseCustomDate(a.date))
      .forEach(tran => {
        const row = document.createElement('tr');
        let colorClass = ''; // Default

        if (tran.type === "Sell") {
          const buyTransaction = portfolio.transactions.find(t => 
            t.company === tran.company && t.type === "Buy"
          );

          if (buyTransaction) {
            const profitOrLoss = tran.price - buyTransaction.price;
            if (profitOrLoss > 0) {
              colorClass = "profit"; // Green for profit
            } else if (profitOrLoss < 0) {
              colorClass = "loss"; // Red for loss
            }
          }
        }

        row.innerHTML = `
          <td>${tran.date}</td>
          <td>${tran.type}</td>
          <td>${tran.company}</td>
          <td>${tran.quantity}</td>
          <td class="${colorClass}">$${tran.price.toFixed(2)}</td>
          <td class="${colorClass}">$${(tran.quantity * tran.price).toFixed(2)}</td>
        `;

        body.appendChild(row);
      });
  } else {
    const row = document.createElement('tr');
    row.innerHTML = '<td colspan="6">No transactions available</td>';
    body.appendChild(row);
  }
}


// Function to correctly parse the date format
function parseCustomDate(dateStr) {
  const [datePart, timePart] = dateStr.split(', '); // Split date and time
  const [day, month, year] = datePart.split('/').map(Number); // Extract date parts
  return new Date(`${year}-${month}-${day} ${timePart}`); // Convert to a Date object
}

// Update chart for selected company
function updateChartForSelectedCompany(company) {
  currentCompanyOnChart = company;
  dps.length = 0; // Clear existing data points

  // Fetch historical data from the correct endpoint
  fetch('/stock-history', { headers: { 'session-id': sessionId } })
    .then(response => response.json())
    .then(data => {
      const history = data[company];
      if (history && history.length > 0) {
        history.forEach((price, index) => {
          dps.push({ x: index, y: price });
        });
        chart.render();
      } else {
        console.error(`No historical data found for company: ${company}`);
      }
    })
    .catch(console.error);
}

function fetchMarketData() {
  fetch('/stock-data')
    .then(response => response.json())
    .then(data => {
      const marketBody = document.getElementById('marketDataBody');
      marketBody.innerHTML = '';

      Object.keys(data).forEach(company => {
        const stock = data[company];
        const changeClass = stock.change > 0 ? 'positive' : 'negative';
        const priceChange = isNaN(stock.change) ? '0.00' : stock.change;
        const remainingSupply = stock.remainingSupply || 'N/A';
        const totalSupply = stock.totalSupply || 'N/A';
        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${company}</td>
          <td>$${stock.price.toFixed(2)}</td>
          <td>${stock.volume || 0}</td>
          <td>${remainingSupply}</td>
          <td>${totalSupply}</td>
          <td class="${changeClass}">${priceChange}</td>
        `;
        marketBody.appendChild(row);
      });
    })
    .catch(console.error);
}
function toggleTransactionsVisibility() {
  const transactionsTable = document.getElementById('transactionsTable');
  const button = document.getElementById('toggleTransactionsButton');

  // Toggle the visibility of the table
  if (transactionsTable.style.display === 'none') {
    transactionsTable.style.display = 'block';
    button.textContent = 'Hide Transactions';  // Change button text to "Hide"
  } else {
    transactionsTable.style.display = 'none';
    button.textContent = 'Show Transactions';  // Change button text to "Show"
  }
}

// Initialize everything on DOMContentLoaded
document.addEventListener('DOMContentLoaded', () => {
  initializeChart();
  fetchStockData();
  fetchPortfolio();
  setInterval(fetchStockData, 5000);
  setInterval(fetchPortfolio, 5000);
  //clearAllData();

  setInterval(() => {
    if (currentCompanyOnChart) {
      updateChartForSelectedCompany(currentCompanyOnChart);
    }
  }, 1000);

  document.getElementById('viewTransactions').addEventListener('click', updateTransactionHistory);
});
function clearAllData() {
  // Clear local storage
  localStorage.clear();
  
  // Clear session storage
  sessionStorage.clear();
  
  // Reset global variables
  portfolio = {
    cash: 5000,
    stocks: {},
    transactions: []
  };
  stockData = {};

  console.log("All storage and variables cleared!");
}

function placeOrder(company, type) {
  if (!company) {
    alert("Please select a company.");
    return;
  }

  const price = parseFloat(prompt("Enter price:"));
  const quantity = parseInt(prompt("Enter quantity:"));

  if (isNaN(price) || isNaN(quantity) || price <= 0 || quantity <= 0) {
    alert("Invalid input.");
    return;
  }

  console.log(`Placing ${type} order for ${company}: ${quantity} shares at $${price}`);

  fetch('/place-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'session-id': sessionId },
    body: JSON.stringify({ company, type, price, quantity })
  })
    .then(response => response.json())
    .then(data => {
      console.log(`Order placed successfully for ${company}:`, data);
      fetchOrderBook(company);
      fetchStockData();
      fetchPortfolio();
    })
    .catch(error => {
      console.error("Error placing order:", error);
    });
}

function fetchOrderBook(company) {
  if (!company) return;

  fetch(`/order-book?company=${company}`, { headers: { 'session-id': sessionId } })
    .then(response => response.json())
    .then(data => {
      displayOrderBook(data);
      fetchStockData(); // Update market data after fetching the order book
    })
    .catch(error => {
      console.error("Error fetching order book:", error);
    });
}


function displayOrderBook(orderBook) {
  const buyOrdersTable = document.getElementById('buyOrdersTable');
  const sellOrdersTable = document.getElementById('sellOrdersTable');

  buyOrdersTable.innerHTML = '';
  sellOrdersTable.innerHTML = '';

  // Display buy orders
  if (orderBook.buyOrders && orderBook.buyOrders.length > 0) {
    orderBook.buyOrders.forEach(order => {
      buyOrdersTable.innerHTML += `<tr><td>${order.price.toFixed(2)}</td><td>${order.quantity}</td></tr>`;
    });
  } else {
    buyOrdersTable.innerHTML = '<tr><td colspan="2">No buy orders</td></tr>';
  }

  // Display sell orders
  if (orderBook.sellOrders && orderBook.sellOrders.length > 0) {
    orderBook.sellOrders.forEach(order => {
      sellOrdersTable.innerHTML += `<tr><td>${order.price.toFixed(2)}</td><td>${order.quantity}</td></tr>`;
    });
  } else {
    sellOrdersTable.innerHTML = '<tr><td colspan="2">No sell orders</td></tr>';
  }
}


document.addEventListener("DOMContentLoaded", function () { 
  const userInput = document.getElementById("user-input");
  const sendBtn = document.getElementById("send-btn");
  const messages = document.getElementById("messages");
  const chatbotContainer = document.getElementById("chatbot-container");
  const botButton = document.getElementById("bot-button");

  sendBtn.addEventListener("click", sendMessage);
  userInput.addEventListener("keypress", function (e) {
      if (e.key === "Enter") sendMessage();
  });

  // Toggle chatbot visibility
  botButton.addEventListener("click", function () {
      chatbotContainer.style.display = chatbotContainer.style.display === "none" ? "block" : "none";
  });

  function sendMessage() {
      const message = userInput.value.trim();
      if (message === "") return;

      addMessage(message, "user");
      userInput.value = "";

      // Send message to backend
      fetch("/chatbot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message })
      })
      .then(response => response.json())
      .then(data => addMessage(data.reply, "bot"))
      .catch(error => addMessage("Error: Could not fetch response.", "bot"));
  }

  function addMessage(text, sender) {
      const msgDiv = document.createElement("div");
      msgDiv.classList.add("message", sender === "user" ? "user-message" : "bot-message");
      msgDiv.innerHTML = text.replace(/\n/g, "<br>"); // Preserve new lines
      messages.appendChild(msgDiv);
      messages.scrollTop = messages.scrollHeight;
  }
});



// Maintain a set of displayed news items
let displayedNews = new Set();

// Function to update ticker
function updateTicker() {
  fetch('/current-news')
    .then(response => response.json())
    .then(data => {
      if (data && data.news) {
        const tickerText = `${data.company}: ${data.news.text}`;
        document.getElementById('ticker-text').textContent = tickerText;

        // Send sentiment-based price adjustments
        setTimeout(() => {
          adjustPriceOnSentiment(data.company, data.news.sentiment);
        }, 8000);
      }
    })
    .catch(error => console.error("Error fetching news:", error));
}

// Adjust stock price based on sentiment
function adjustPriceOnSentiment(company, sentiment) {
  fetch('/adjust-stock-price', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ company, sentiment })
  }).then(response => response.json())
    .then(data => console.log(data.message))
    .catch(error => console.error('Error:', error));
}
updateTicker();

// Initial ticker update
setInterval(updateTicker, 20000);
function updatePortfolioSummary() {
  fetch('/portfolio-summary', { headers: { 'session-id': localStorage.getItem('sessionId') } })
      .then(response => response.json())
      .then(data => {
          document.getElementById('total-invested').innerText = `₹ ${data.totalInvested}`;
          document.getElementById('current-pnl').innerText = `₹ ${data.pnl} (${data.pnlPercentage}%)`;
          document.getElementById('current-pnl').style.color = data.pnl >= 0 ? 'green' : 'red';
      })
      .catch(err => console.error('Error fetching portfolio summary:', err));
}

// Auto-update every 3 seconds
setInterval(updatePortfolioSummary, 3000);
updatePortfolioSummary(); // Initial call
setInterval(() => {
  fetchStockData();
  fetchPortfolio();
}, 5000);

// Handle portfolio strength calculation
document.getElementById('checkStrengthButton').addEventListener('click', function() {
  const availableCash = parseFloat(document.getElementById('availableCash').textContent.replace('Cash: $', ''));
  let totalPortfolioValue = 0;
  let numOfStocks = 0;
  let stockValues = [];

  document.querySelectorAll('#portfolioBody tr').forEach(row => {
      const stockValueCell = row.cells[2];
      if (stockValueCell) {
          const stockValue = parseFloat(stockValueCell.textContent.replace('$', '').replace(',', ''));
          totalPortfolioValue += stockValue;
          numOfStocks++;
          stockValues.push(stockValue);
      }
  });

  const totalAssets = totalPortfolioValue + availableCash;
  const cashToStockRatio = (availableCash / totalAssets) * 100;
  const diversificationStrength = numOfStocks >= 5 ? 10 : 5;
  const maxStockValue = Math.max(...stockValues);
  const riskFactor = (maxStockValue / totalPortfolioValue) * 100;
  let portfolioStrength = 50 + (cashToStockRatio / 2) + diversificationStrength - (riskFactor / 2);
  portfolioStrength = Math.min(Math.max(portfolioStrength, 0), 100);

  let strengthText = `Portfolio Strength: ${portfolioStrength.toFixed(2)}%`;
  if (portfolioStrength > 80) {
      strengthText += ' (Strong portfolio with good diversification and liquidity)';
  } else if (portfolioStrength > 50) {
      strengthText += ' (Moderate portfolio with balanced risk and reward)';
  } else {
      strengthText += ' (Weak portfolio, may lack diversification or liquidity)';
  }

  document.getElementById('portfolioStrength').textContent = strengthText;
});

// Handle automatic order submission
document.getElementById('auto-trade-form').addEventListener('submit', function(event) {
  event.preventDefault();
  const company = document.getElementById('company').value;
  const price = document.getElementById('price').value;
  const quantity = document.getElementById('quantity').value;
  const type = document.getElementById('type').value;
  const sessionId = localStorage.getItem('sessionId');

  if (!sessionId) {
      console.error('Session ID not found');
      return;
  }

  fetch('/set-automatic-order', {
      method: 'POST',
      headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId
      },
      body: JSON.stringify({ company, price, quantity, type })
  })
  .then(response => response.json())
  .then(data => {
      document.getElementById('confirmation-message').textContent = data.message;
  })
  .catch(error => console.error('Error:', error));
});

// Fetch stored user details
const username = localStorage.getItem("username");
const email = localStorage.getItem("email");
if (username && email) {
  document.getElementById("profileUsername").innerText = "Username: " + username;
  document.getElementById("profileEmail").innerText = "Email: " + email;
}

// Toggle profile dropdown
document.getElementById("profileButton").addEventListener("click", function() {
  document.getElementById("profileDropdown").classList.toggle("show");
});

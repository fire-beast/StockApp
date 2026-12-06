document.addEventListener('DOMContentLoaded', () => {
    // Fetch market data from the API
    fetch('/stock-data')
      .then(response => response.json())
      .then(data => {
        // Convert the object into an array of stock data
        const marketData = Object.entries(data).map(([company, stock]) => ({
          company: company,
          price: stock.price,
          volume: stock.volume,
          remainingSupply: stock.remainingSupply,
          totalSupply: stock.totalSupply,
          change: stock.change
        }));
  
        // Get the table body element where data will be inserted
        const marketDataBody = document.getElementById('marketDataBody');
  
        // Update the table with the fetched data
        marketDataBody.innerHTML = marketData.map(stock => `
          <tr>
            <td>${stock.company}</td>
            <td>${stock.price.toFixed(2)}</td>
            <td>${stock.volume}</td>
            <td>${stock.remainingSupply}</td>
            <td>${stock.totalSupply}</td>
            <td>${stock.change}</td>
          </tr>
        `).join('');
      })
      .catch(error => {
        console.error('Error fetching market data:', error);
        const marketDataBody = document.getElementById('marketDataBody');
        marketDataBody.innerHTML = '<tr><td colspan="6">Failed to load market data</td></tr>';
      });
  });
  
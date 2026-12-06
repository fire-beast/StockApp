document.getElementById('runAlgo').addEventListener('click', function () {
    const smaShort = parseInt(document.getElementById('smaShort').value);
    const smaLong = parseInt(document.getElementById('smaLong').value);
    const rsiPeriod = parseInt(document.getElementById('rsiPeriod').value);
    const rsiOverbought = parseInt(document.getElementById('rsiOverbought').value);
    const rsiOversold = parseInt(document.getElementById('rsiOversold').value);
    const atrPeriod = parseInt(document.getElementById('atrPeriod').value);
    const trailingStop = parseFloat(document.getElementById('trailingStop').value);
    const leverage = parseInt(document.getElementById('leverage').value);
    const initialInvestment = parseFloat(document.getElementById('initialInvestment').value); // New input

    fetch('http://localhost:3000/run_algo', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            smaShort, smaLong, rsiPeriod, rsiOverbought, rsiOversold, atrPeriod, trailingStop, leverage
        })
    })
    .then(response => response.json())
    .then(data => {
        console.log('Data:', data); // ✅ Debugging line
        if (data && data.total_return !== undefined) {
            // Calculate final amount based on the total return percentage
            const finalAmount = initialInvestment * (1 + data.total_return / 100);
            const profit = finalAmount - initialInvestment;
            document.getElementById('output').innerHTML = `
    <h3>Algorithm Results:</h3>
    <p><strong>Initial Investment:</strong> ₹${initialInvestment.toFixed(2)}</p>
    <p><strong>Total Return:</strong> ${data.total_return.toFixed(2)}%</p>
    <p><strong>Final Amount:</strong> ₹${finalAmount.toFixed(2)}</p>
    <p><strong>Profit:</strong> ₹${profit.toFixed(2)}</p>
    <p><strong>Win Rate:</strong> ${data.win_rate.toFixed(2)}%</p>
    <p><strong>Max Drawdown:</strong> ${data.max_drawdown.toFixed(2)}%</p>
    <p><strong>Total Trades:</strong> ${data.total_trades}</p>
    <h4>Trade Details:</h4>
    <ul>
        ${data.trades.map(trade => {
            const entryDate = new Date(trade.entry).toISOString().split('T')[0]; // Removes time
            const exitDate = new Date(trade.exit).toISOString().split('T')[0];   // Removes time
            return `<li>Entry: ${entryDate}, Exit: ${exitDate}, PnL: ${trade.pnl.toFixed(2)}%</li>`;
        }).join('')}
    </ul>
`;

        } else {
            document.getElementById('output').innerHTML = `<p>No data received from the algorithm.</p>`;
        }
    })
    .catch(error => {
        console.error('Error:', error);
        document.getElementById('output').innerHTML = `<p>Error running the algorithm. Check console for details.</p>`;
    });
});

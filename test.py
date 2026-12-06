import sys
import json
import pandas as pd
import numpy as np

# Load Data
file_path = './public/full_cleaned_nifty50_data.csv'
data = pd.read_csv(file_path)
data['Date'] = pd.to_datetime(data['Date'], dayfirst=True)
data.set_index('Date', inplace=True)
data['Returns'] = data['Close'].pct_change()

# Read Parameters from Node.js
params = json.loads(sys.argv[1])

# Convert string inputs to numeric types
sma_short = int(params["smaShort"])
sma_long = int(params["smaLong"])
rsi_period = int(params["rsiPeriod"])
rsi_overbought = int(params["rsiOverbought"])
rsi_oversold = int(params["rsiOversold"])
atr_period = int(params["atrPeriod"])
trailing_stop_loss = float(params["trailingStop"]) / 100  # ✅ Fixed here
leverage = int(params["leverage"])

# Indicators
data['SMA_Short'] = data['Close'].rolling(window=sma_short).mean()
data['SMA_Long'] = data['Close'].rolling(window=sma_long).mean()
data['RSI'] = 100 - (100 / (1 + data['Returns'].rolling(window=rsi_period).mean()))
data['ATR'] = (data['High'] - data['Low']).rolling(window=atr_period).mean()
data['Momentum'] = data['Close'].diff(sma_short)

# Strategy Logic
def generate_signal(row, current_position):
    if current_position == 0:
        if (row['SMA_Short'] > row['SMA_Long']) and (row['RSI'] < rsi_oversold) and (row['Momentum'] > 0):
            return 1  # Buy
    elif current_position == 1:
        if (row['SMA_Short'] < row['SMA_Long']) or (row['RSI'] > rsi_overbought) or (row['Momentum'] < 0):
            return -1  # Sell
    return 0  # Hold

# Apply Signals
data['Signal'] = 0
position = 0
for i in range(len(data)):
    data.iloc[i, data.columns.get_loc('Signal')] = generate_signal(data.iloc[i], position)
    if data.iloc[i]['Signal'] == 1:
        position = 1
    elif data.iloc[i]['Signal'] == -1:
        position = 0

# Trailing Stop Loss and Trade Management
trades = []
initial_capital = 100000
equity_curve = [initial_capital]

def apply_trailing_stop(prices, signals, dates, stop_loss_pct):
    position = 0
    entry_price = 0
    entry_date = None
    trailing_stop = 0
    equity = initial_capital

    for i in range(len(prices)):
        if signals[i] == 1 and position == 0:
            position = 1
            entry_price = prices[i]
            entry_date = dates[i]
            trailing_stop = entry_price * (1 - stop_loss_pct)

        elif position == 1:
            trailing_stop = max(trailing_stop, prices[i] * (1 - stop_loss_pct))

            if prices[i] < trailing_stop or signals[i] == -1:
                exit_price = prices[i]
                exit_date = dates[i]
                pnl = ((exit_price - entry_price) / entry_price) * leverage * 100
                equity *= (1 + pnl / 100)
                trades.append((str(entry_date), str(exit_date), pnl))
                equity_curve.append(equity)
                position = 0

    if position == 1:
        pnl = ((prices[-1] - entry_price) / entry_price) * leverage * 100
        equity *= (1 + pnl / 100)
        trades.append((str(entry_date), str(dates[-1]), pnl))
        equity_curve.append(equity)

apply_trailing_stop(data['Close'].values, data['Signal'].values, data.index.values, trailing_stop_loss)

# Results
total_return = (equity_curve[-1] / initial_capital - 1) * 100
total_trades = len(trades)
win_rate = (sum(1 for _, _, pnl in trades if pnl > 0) / total_trades) * 100 if total_trades > 0 else 0
drawdowns = [(peak - equity) / peak * 100 for peak, equity in zip(np.maximum.accumulate(equity_curve), equity_curve)]
max_drawdown = max(drawdowns, default=0)

# Return Results as JSON
result = {
    "total_return": total_return,
    "win_rate": win_rate,
    "max_drawdown": max_drawdown,
    "total_trades": total_trades,
    "trades": [{"entry": entry, "exit": exit, "pnl": pnl} for entry, exit, pnl in trades]
}

print(json.dumps(result))

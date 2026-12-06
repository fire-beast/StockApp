import pandas as pd
import numpy as np
from datetime import date

# Load Data
file_path = './public/full_cleaned_nifty50_data.csv'
data = pd.read_csv(file_path)
data['Date'] = pd.to_datetime(data['Date'], dayfirst=True)
data.set_index('Date', inplace=True)
data['Returns'] = data['Close'].pct_change()

# Aggressive Strategy Parameters
sma_short = 5
sma_long = 22
rsi_period = 10
rsi_overbought = 70
rsi_oversold = 15
atr_period = 10
trailing_stop_loss = 0.01  # 1% tighter trailing stop
leverage = 6  # Increased leverage for higher returns

# Indicators
data['SMA_Short'] = data['Close'].rolling(window=sma_short).mean()
data['SMA_Long'] = data['Close'].rolling(window=sma_long).mean()
data['RSI'] = 100 - (100 / (1 + data['Returns'].rolling(window=rsi_period).mean()))
data['ATR'] = (data['High'] - data['Low']).rolling(window=atr_period).mean()
data['Momentum'] = data['Close'].diff(sma_short)

# Strategy Logic with Momentum Filter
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
trades = []  # To store entry/exit details
initial_capital = 100000  # Starting with 100,000 units of currency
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

            # Exit Conditions
            if prices[i] < trailing_stop or signals[i] == -1:
                exit_price = prices[i]
                exit_date = dates[i]
                pnl = ((exit_price - entry_price) / entry_price) * leverage * 100  # Apply leverage
                equity *= (1 + pnl / 100)  # Compounding
                trades.append((entry_date, exit_date, pnl))  # Store trade details
                equity_curve.append(equity)
                position = 0

    # If still holding a position at the end
    if position == 1:
        pnl = ((prices[-1] - entry_price) / entry_price) * leverage * 100
        equity *= (1 + pnl / 100)
        trades.append((entry_date, dates[-1], pnl))
        equity_curve.append(equity)

apply_trailing_stop(data['Close'].values, data['Signal'].values, data.index.values, trailing_stop_loss)

# Total Return Based on Final Equity
total_return = (equity_curve[-1] / initial_capital - 1) * 100

# Trade Statistics
buy_signals = (data['Signal'] == 1).sum()
sell_signals = (data['Signal'] == -1).sum()
total_trades = len(trades)

average_profit_per_trade = np.mean([pnl for _, _, pnl in trades]) if total_trades > 0 else 0
max_profit_trade = max([pnl for _, _, pnl in trades], default=0)
max_loss_trade = min([pnl for _, _, pnl in trades], default=0)

# Performance Metrics
def calculate_performance():
    win_rate = (sum(1 for _, _, pnl in trades if pnl > 0) / total_trades) * 100 if total_trades > 0 else 0
    drawdowns = [(peak - equity) / peak * 100 for peak, equity in zip(np.maximum.accumulate(equity_curve), equity_curve)]
    max_drawdown = max(drawdowns, default=0)
    return win_rate, max_drawdown

win_rate, max_drawdown = calculate_performance()

# Display Results
print("\nTrade Statistics:")
print(f"  Total Trades: {total_trades}")
print(f"  Buy Signals: {buy_signals}")
print(f"  Sell Signals: {sell_signals}")
print(f"  Average Profit per Trade: {average_profit_per_trade:.2f}%")
print(f"  Maximum Profit in a Single Trade: {max_profit_trade:.2f}%")
print(f"  Maximum Loss in a Single Trade: {max_loss_trade:.2f}%")

print("Aggressive Profit-Maximized Strategy:")
print(f"  Total Return: {total_return:.2f}%")
print(f"  Win Rate: {win_rate:.2f}%")
print(f"  Max Drawdown: {max_drawdown:.2f}%")

# Print Entry and Exit Dates with PnL
print("\nTrade Details:")
for entry_date, exit_date, pnl in trades:
    print(f"Entry: {pd.to_datetime(entry_date).date()}, Exit: {pd.to_datetime(exit_date).date()}, PnL: {pnl:.2f}%")
import pandas as pd
import numpy as np
from sklearn.linear_model import LinearRegression
from sklearn.preprocessing import StandardScaler

# Load the Nifty 50 data
file_path = "nifty50_10.csv"
df = pd.read_csv(file_path)

# Rename the relevant column for consistency
df = df.rename(columns={'Price': 'close_price'})

# Convert 'close_price' to numeric (removing any commas if present)
df['close_price'] = df['close_price'].astype(str).str.replace(',', '').astype(float)

# Sort by date in ascending order (assuming data is in descending order)
df = df[::-1].reset_index(drop=True)

# Prepare the dataset for prediction
def prepare_data(df, n_days=20):
    X, y = [], []
    prices = df['close_price'].values

    # Create feature set: Each input X[i] will be the last n_days closing prices
    for i in range(n_days, len(prices)):
        X.append(prices[i-n_days:i])
        y.append(prices[i])  # Predict the next price

    return np.array(X), np.array(y)

# Train Linear Regression model and predict future prices
def train_and_predict(df, n_days=20, predict_days=5):
    X, y = prepare_data(df, n_days)

    # Scale input features and target variable
    scaler_X = StandardScaler()
    scaler_y = StandardScaler()

    X_scaled = scaler_X.fit_transform(X)
    y_scaled = scaler_y.fit_transform(y.reshape(-1, 1)).flatten()

    model = LinearRegression()
    model.fit(X_scaled, y_scaled)

    # Predict future prices based on the last available window of prices
    last_n_prices = X[-1]  # Last n_days prices from the dataset
    predictions_scaled = []

    for _ in range(predict_days):
        # Reshape and scale the input window to predict next price
        last_n_prices_scaled = scaler_X.transform(last_n_prices.reshape(1, -1))
        next_price_scaled = model.predict(last_n_prices_scaled)[0]
        predictions_scaled.append(next_price_scaled)

        # Update last_n_prices with the predicted value (scaled correctly)
        next_price_unscaled = scaler_y.inverse_transform([[next_price_scaled]])[0, 0]
        last_n_prices = np.append(last_n_prices[1:], next_price_unscaled)

    # Inverse transform the scaled predictions to get actual price values
    predictions = scaler_y.inverse_transform(np.array(predictions_scaled).reshape(-1, 1)).flatten()

    return predictions

# Run the prediction
predicted_prices = train_and_predict(df)
print("Predicted prices for the next 5 days:", predicted_prices)

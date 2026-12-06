import requests
import spacy
from transformers import pipeline
import yfinance as yf

# Load spaCy's pre-trained model
nlp = spacy.load("en_core_web_sm")

# Load sentiment analysis and intent detection model
sentiment_analyzer = pipeline("sentiment-analysis")
intent_classifier = pipeline("zero-shot-classification")

# Function to extract stock names using NER
def extract_entities(message):
    doc = nlp(message)
    entities = [ent.text for ent in doc.ents if ent.label_ == "ORG"]  # ORG for company names
    return entities

# Function to detect sentiment in a message
def analyze_sentiment(message):
    sentiment = sentiment_analyzer(message)
    return sentiment[0]['label']

# Function to classify user intent
def classify_intent(message):
    candidate_labels = ["buy", "sell", "price", "trend"]
    result = intent_classifier(message, candidate_labels)
    return result['labels'][0]

# Function to fetch live stock data from Yahoo Finance
def get_stock_data(stock_symbol):
    try:
        # Send request to your backend server for stock data
        response = requests.get(f"http://localhost:3000/stock-data")
        data = response.json()
        # Check if stock data is available for the requested symbol
        if stock_symbol.lower() in data:
            stock_info = data[stock_symbol.lower()]
            price = stock_info["price"]
            change = stock_info["change"]
            volume = stock_info["volume"]
            remaining_supply = stock_info["remainingSupply"]
            total_supply = stock_info["totalSupply"]
            # Prepare a response with the stock data
            return f"Current price of {stock_symbol}: ${price:.2f}\n" \
                   f"Price change: ${change}\n" \
                   f"Volume: {volume}\n" \
                   f"Remaining Supply: {remaining_supply}\n" \
                   f"Total Supply: {total_supply}"
        else:
            return f"Sorry, I couldn't find data for {stock_symbol}."
    except Exception as e:
        return f"Error fetching stock data: {e}"
# Example usage of all components
def process_message(message):
    entities = extract_entities(message)
    sentiment = analyze_sentiment(message)
    intent = classify_intent(message)

    if "buy" in intent or "sell" in intent:
        # Example logic for handling buying/selling
        if "buy" in intent:
            return "You can buy stocks from the order section."
        elif "sell" in intent:
            return "You can sell stocks from the order section."
    
    if "price" in intent and entities:
        # Get the stock price if the user mentions a stock name
        stock_symbol = entities[0]  # Assuming the first entity is the stock
        try:
            price = get_stock_data(stock_symbol)
            return f"The current price of {stock_symbol} is ${price:.2f}."
        except:
            return "Sorry, I couldn't fetch the price for that stock."
    if "trend" in intent:
        # Sentiment analysis could help here (e.g., bullish or bearish sentiment)
        if sentiment == "POSITIVE":
            return "The market looks bullish right now."
        elif sentiment == "NEGATIVE":
            return "The market looks bearish right now."
        else:
            return "I'm not sure about the market trend right now."
    return "I'm not sure about that. Could you please rephrase?"
# Testing with a sample message
print(process_message("Should I buy Tesla?"))
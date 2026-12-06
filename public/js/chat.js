document.addEventListener("DOMContentLoaded", function () {
    let guestName = localStorage.getItem("guestName");

    if (!guestName) {
        guestName = "Guest" + Math.floor(Math.random() * 10000);
        localStorage.setItem("guestName", guestName); // Save it in localStorage
    }

    function fetchMessages() {
        fetch("/api/chat")
            .then(response => response.json())
            .then(data => {
                //console.log("Fetched messages:", data);

                let chatbox = document.getElementById("chatbox");
                if (!chatbox) {
                    console.error("Chatbox not found!");
                    return;
                }

                chatbox.innerHTML = "";

                if (data.length === 0) {
                    chatbox.innerHTML = "<p>No messages yet!</p>";
                }

                data.forEach(msg => {
                    if (msg.user && msg.text) {
                        let messageElement = document.createElement("p");
                        messageElement.innerHTML = `<strong>${msg.user}:</strong> ${msg.text}`;
                        chatbox.appendChild(messageElement);
                    } else {
                        console.error("Invalid message format:", msg);
                    }
                });

                chatbox.scrollTop = chatbox.scrollHeight;
            })
            .catch(error => console.error("Error fetching messages:", error));
    }

    function sendMessage() {
        let msgInput = document.getElementById("msgInput");
        let message = msgInput.value.trim();

        if (message !== "") {
            fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ user: guestName, message }), // Send guestName from frontend
            })
                .then(response => response.json())
                .then(() => {
                    msgInput.value = "";
                    fetchMessages(); // Refresh chat messages
                })
                .catch(error => console.error("Error sending message:", error));
        }
    }

    // Auto-refresh chat every 3 seconds
    setInterval(fetchMessages, 3000);

    document.getElementById("sendBtn").addEventListener("click", sendMessage);
    document.getElementById("msgInput").addEventListener("keypress", function (event) {
        if (event.key === "Enter") {
            sendMessage();
        }
    });

    fetchMessages(); // Load messages when page loads
});

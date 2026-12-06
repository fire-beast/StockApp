<?php
// Database credentials
$host = 'localhost'; // or your host
$dbname = 'stockx';
$username = 'root'; // replace with your database username
$password = ''; // replace with your database password

// Connect to the database
$conn = new mysqli($host, $username, $password, $dbname);

// Check connection
if ($conn->connect_error) {
    die("Connection failed: " . $conn->connect_error);
}

// Get username and password from the form
$user = $_POST['username'];
$pass = $_POST['password'];

// Prepare and execute the query
$sql = $conn->prepare("SELECT * FROM users WHERE username = ? AND password = ?");
$sql->bind_param("ss", $user, $pass);
$sql->execute();
$result = $sql->get_result();

// Check if user exists
if ($result->num_rows > 0) {
    // Redirect to home page
    header("Location: home.html");
    exit;
} else {
    // Display an error message
    echo "<script>alert('Invalid username or password'); window.location.href='login.html';</script>";
}

// Close connection
$conn->close();
?>

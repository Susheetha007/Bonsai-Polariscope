// Find the canvas element using the ID assigned in index.html.
const canvas = document.getElementById("gameCanvas");

// Get the 2D drawing tools for the canvas.
const context = canvas ? canvas.getContext("2d") : null;

// Initialize the game only when both the canvas and 2D context are available.
function initializeGame() {
    if (!canvas || !context) {
        console.error("Canvas or 2D drawing context is not available.");
        return;
    }

    // Set the canvas drawing size to 960 × 540 pixels.
    canvas.width = 960;
    canvas.height = 540;

    // Draw a soft green sky across the top of the garden.
    context.fillStyle = "#b8cf9f";
    context.fillRect(0, 0, canvas.width, 360);

    // Draw a darker green ground along the bottom.
    context.fillStyle = "#567d46";
    context.fillRect(0, 360, canvas.width, canvas.height - 360);
}

// Run initialization when this JavaScript file loads.
initializeGame();
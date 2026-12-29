// Parking slot sizes
const slotSizes = [
    "bike", "bike", "car", "car",
    "bike", "bike", "car", "car",
    "car", "car", "suv", "suv",
    "car", "car", "suv", "suv",
    "suv", "suv", "suv", "suv"
];

// Parking locations
const locations = [
    {
        id: 1,
        name: "City Center Parking",
        address: "Main Market",
        distance: 0.5,
        parking: Array(20).fill(false)
    },
    {
        id: 2,
        name: "Mall Parking",
        address: "Shopping Mall",
        distance: 1.2,
        parking: Array(20).fill(false)
    },
    {
        id: 3,
        name: "Bus Stand Parking",
        address: "Bus Stand",
        distance: 2.0,
        parking: Array(20).fill(false)
    },
    {
        id: 4,
        name: "Station Parking",
        address: "Railway Station",
        distance: 2.5,
        parking: Array(20).fill(false)
    }
];

// Sample occupied slots
locations[0].parking[2] = true;
locations[0].parking[5] = true;
locations[0].parking[10] = true;

locations[1].parking[1] = true;
locations[1].parking[7] = true;
locations[1].parking[15] = true;

locations[2].parking[3] = true;
locations[2].parking[8] = true;

locations[3].parking[0] = true;
locations[3].parking[12] = true;

// Selected location
let selectedLocation = null;


// Display parking locations
function displayLocations() {

    const container = document.getElementById("locationContainer");

    container.innerHTML = "";

    locations.forEach(location => {

        const available = location.parking.filter(slot => !slot).length;

        const card = document.createElement("div");

        card.className = "location-card";

        card.innerHTML = `
            <h3>📍 ${location.name}</h3>
            <p>Address: ${location.address}</p>
            <p>Distance: ${location.distance} km</p>
            <p>Available Slots: ${available}</p>

            <button onclick="selectLocation(${location.id})">
                Select Parking
            </button>
        `;

        container.appendChild(card);
    });
}


// Select parking location
function selectLocation(id) {

    selectedLocation = locations.find(location => location.id === id);

    document.getElementById("selectedLocationTitle").innerText =
        selectedLocation.name + " - Parking Slots";

    displaySlots();
}


// Display parking slots
function displaySlots() {

    if (!selectedLocation) {
        return;
    }

    const container = document.getElementById("parkingSlots");

    const vehicle = document.getElementById("vehicleType").value;

    container.innerHTML = "";

    let availableCount = 0;
    let occupiedCount = 0;

    selectedLocation.parking.forEach((isOccupied, index) => {

        if (slotSizes[index] !== vehicle) {
            return;
        }

        const slot = document.createElement("div");

        slot.classList.add("slot");

        if (isOccupied) {

            slot.classList.add("occupied");
            slot.innerText = `P${index + 1}\nOccupied`;
            occupiedCount++;

        } else {

            slot.classList.add("available");
            slot.innerText = `P${index + 1}\nAvailable`;
            availableCount++;
        }

        slot.onclick = function() {
            bookSlot(index);
        };

        container.appendChild(slot);
    });

    document.getElementById("total").innerText =
        availableCount + occupiedCount;

    document.getElementById("available").innerText =
        availableCount;

    document.getElementById("occupied").innerText =
        occupiedCount;
}


// Filter according to vehicle
function filterParking() {
    displaySlots();
}


// Book parking
function bookSlot(index) {

    if (selectedLocation.parking[index]) {
        alert("This slot is already occupied!");
        return;
    }

    // Book the selected slot
    selectedLocation.parking[index] = true;

    // Get vehicle type
    const vehicle = document.getElementById("vehicleType").value;

    let vehicleName;

    if (vehicle === "bike") {
        vehicleName = "Bike";
    } else if (vehicle === "car") {
        vehicleName = "Car";
    } else {
        vehicleName = "SUV";
    }

    // Show booking information
    document.getElementById("bookingLocation").innerText =
        selectedLocation.name;

    document.getElementById("bookingSlot").innerText =
        "P" + (index + 1);

    document.getElementById("bookingVehicle").innerText =
        vehicleName;

    // Open popup
    document.getElementById("bookingModal").style.display = "flex";

    // Refresh parking information
    displaySlots();
    displayLocations();
}


// Close booking popup
function closeBookingModal() {

    document.getElementById("bookingModal").style.display = "none";
}

// Start application
displayLocations();